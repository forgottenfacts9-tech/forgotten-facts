import express from 'express';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import JSZip from 'jszip';
import { createServer as createViteServer } from 'vite';
import { ARTWORK_PART_ORDER } from './src/rig/artworkParts';
import { AnimationScript } from './src/rig/scriptController';
import {
  checkFfmpegAvailable,
  encodeFramesWithFfmpeg,
  FfmpegVideoFormat,
  verifyVideoIntegrity,
} from './src/headless/ffmpegExporter';
import { verifyPngBuffer } from './src/headless/pngCodec';
import { runHeadlessScriptPipeline } from './src/headless/renderCli';

const PORT = 3000;

async function startServer() {
  const app = express();
  // Allow large base64 PNG sequence payloads for FFmpeg encoding
  app.use(express.json({ limit: '250mb' }));

  app.get('/api/health', (_req, res) => {
    const ffmpeg = checkFfmpegAvailable();
    res.json({
      ok: true,
      ffmpegAvailable: ffmpeg.available,
      ffmpegVersion: ffmpeg.version,
    });
  });

  /**
   * Reliable verified ZIP bundle for any character view (tpose | apose | side | back).
   * Guarantees non-zero, non-truncated 18 parts, 6 deformation layers, and JSON packages.
   */
  app.get('/api/export/bundle/:variant', async (req, res) => {
    try {
      const variant = req.params.variant;
      if (!['tpose', 'apose', 'side', 'back'].includes(variant)) {
        res.status(400).json({ error: 'Invalid variant' });
        return;
      }

      const viewDir = path.resolve('public', 'rig-data', variant);
      if (!fs.existsSync(viewDir)) {
        res.status(404).json({ error: `View data not found: ${variant}` });
        return;
      }

      const zip = new JSZip();

      for (const jf of ['complete-rig-package.json', 'mesh-weights.json', 'qc-report.json']) {
        const p = path.join(viewDir, jf);
        if (!fs.existsSync(p) || fs.statSync(p).size === 0) {
          res.status(500).json({ error: `Export integrity check failed: ${jf} is 0 bytes.` });
          return;
        }
        zip.file(jf, fs.readFileSync(p));
      }

      for (const lid of ['head', 'torso', 'arm_l', 'arm_r', 'leg_l', 'leg_r']) {
        const p = path.join(viewDir, 'layers', `${lid}.png`);
        const buf = fs.existsSync(p) ? fs.readFileSync(p) : Buffer.alloc(0);
        const chk = verifyPngBuffer(buf);
        if (!chk.valid || chk.opaquePixels < 500) {
          res.status(500).json({
            error: `Deformation layer ${lid}.png failed integrity check (${chk.opaquePixels} opaque px).`,
          });
          return;
        }
        zip.file(`layers/${lid}.png`, buf);
      }

      ARTWORK_PART_ORDER.forEach((partId, idx) => {
        const num = String(idx + 1).padStart(2, '0');
        const p = path.join(viewDir, 'parts', `${num}_${partId}.png`);
        const buf = fs.existsSync(p) ? fs.readFileSync(p) : Buffer.alloc(0);
        if (buf.length === 0) {
          throw new Error(`Part PNG ${num}_${partId}.png is 0 bytes`);
        }
        zip.file(`parts/${num}_${partId}.png`, buf);
      });

      const outZip = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="rigforge-${variant}-verified-bundle.zip"`
      );
      res.send(outZip);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : String(err),
      });
    }
  });

  /**
   * FFmpeg Video Export API: encodes browser-rendered RGBA PNG frames into MP4 or Transparent WebM.
   */
  app.post('/api/export/ffmpeg', (req, res) => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'rigforge-ffmpeg-'));
    try {
      const {
        frames,
        fps = 24,
        width = 720,
        height = 1080,
        format = 'mp4',
        backgroundColor = '#1E2430',
        filenameBase = 'rigforge-animation',
      } = req.body as {
        frames?: string[];
        fps?: number;
        width?: number;
        height?: number;
        format?: FfmpegVideoFormat;
        backgroundColor?: string;
        filenameBase?: string;
      };

      if (!Array.isArray(frames) || frames.length === 0) {
        res.status(400).json({ error: 'No RGBA PNG frames provided' });
        return;
      }

      const framesDir = path.join(tmpRoot, 'frames');
      fs.mkdirSync(framesDir, { recursive: true });

      for (let i = 0; i < frames.length; i++) {
        const b64 = frames[i].replace(/^data:image\/png;base64,/, '');
        const buf = Buffer.from(b64, 'base64');
        const chk = verifyPngBuffer(buf);
        if (!chk.valid) {
          throw new Error(`Invalid PNG at frame ${i}: ${chk.error}`);
        }
        fs.writeFileSync(
          path.join(framesDir, `frame_${String(i).padStart(5, '0')}.png`),
          buf
        );
      }

      const ext = format === 'mp4' ? 'mp4' : 'webm';
      const outFile = path.join(tmpRoot, `output.${ext}`);
      encodeFramesWithFfmpeg({
        framesDir,
        outputPath: outFile,
        fps,
        width,
        height,
        format,
        backgroundColor,
      });

      const integrity = verifyVideoIntegrity(outFile, frames.length);
      if (!integrity.valid) {
        throw new Error(`FFmpeg video integrity test failed: ${integrity.errors.join('; ')}`);
      }

      const videoBuf = fs.readFileSync(outFile);
      const mime = ext === 'mp4' ? 'video/mp4' : 'video/webm';
      const safeName = filenameBase.replace(/[^a-zA-Z0-9_-]/g, '_');
      const suffix = format === 'webm_alpha' ? '-transparent' : '';

      res.setHeader('Content-Type', mime);
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${safeName}${suffix}.${ext}"`
      );
      res.setHeader('X-RigForge-Decoded-Frames', String(integrity.decodedFrames));
      res.setHeader('X-RigForge-Codec', integrity.codec);
      res.send(videoBuf);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : String(err),
      });
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });

  /**
   * Headless JSON Script Render API: renders script.json on Linux server without browser & returns MP4 / WebM / ZIP.
   */
  app.post('/api/export/script-render', async (req, res) => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'rigforge-script-'));
    try {
      const {
        script,
        deliver = 'mp4',
      } = req.body as {
        script: Partial<AnimationScript>;
        deliver?: 'mp4' | 'webm_alpha' | 'png_sequence';
      };

      const report = await runHeadlessScriptPipeline({
        script: script ?? {},
        outDir: tmpRoot,
        maxSceneRetries: 3,
      });

      if (!report.overallPassed) {
        res.status(500).json({
          error: 'Headless script QC pipeline failed',
          report,
        });
        return;
      }

      if (deliver === 'png_sequence') {
        const buf = fs.readFileSync(report.outputs.pngSequenceZip);
        res.setHeader('Content-Type', 'application/zip');
        res.setHeader(
          'Content-Disposition',
          `attachment; filename="rigforge-${report.variant}-script-png-sequence.zip"`
        );
        res.send(buf);
        return;
      }

      if (deliver === 'webm_alpha' && report.outputs.webmTransparent) {
        const buf = fs.readFileSync(report.outputs.webmTransparent.filePath);
        res.setHeader('Content-Type', 'video/webm');
        res.setHeader(
          'Content-Disposition',
          `attachment; filename="rigforge-${report.variant}-script-transparent.webm"`
        );
        res.send(buf);
        return;
      }

      if (report.outputs.mp4WithBackground) {
        const buf = fs.readFileSync(report.outputs.mp4WithBackground.filePath);
        res.setHeader('Content-Type', 'video/mp4');
        res.setHeader(
          'Content-Disposition',
          `attachment; filename="rigforge-${report.variant}-script-final.mp4"`
        );
        res.send(buf);
        return;
      }

      res.json(report);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : String(err),
      });
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve('dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RigForge 2D server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
