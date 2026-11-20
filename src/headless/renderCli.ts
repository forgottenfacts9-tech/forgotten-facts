import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import JSZip from 'jszip';
import { ARTWORK_PART_ORDER } from '../rig/artworkParts';
import { solveFK } from '../rig/kinematics';
import {
  AnimationScript,
  buildScriptTimeline,
  createDefaultAnimationScript,
  evaluateScriptAtFrame,
} from '../rig/scriptController';
import { LayerId } from '../rig/types';
import {
  checkFfmpegAvailable,
  encodeFramesWithFfmpeg,
  verifyVideoIntegrity,
  VideoIntegrityResult,
} from './ffmpegExporter';
import {
  HeadlessRigRenderer,
  loadHeadlessRigFromJson,
} from './headlessRenderer';
import { decodePngFile, encodePngBuffer, verifyPngBuffer } from './pngCodec';

export interface SceneRenderReport {
  sceneId: string;
  title: string;
  animationId: string;
  attempts: number;
  expectedFrames: number;
  missingFrames: number[];
  corruptFrames: number[];
  passed: boolean;
}

export interface HeadlessPipelineReport {
  generatedAt: string;
  scriptTitle: string;
  variant: string;
  ffmpegVersion: string;
  totalFrames: number;
  fps: number;
  durationSec: number;
  sceneReports: SceneRenderReport[];
  outputs: {
    pngSequenceZip: string;
    mp4WithBackground: VideoIntegrityResult | null;
    webmTransparent: VideoIntegrityResult | null;
  };
  overallPassed: boolean;
}

export function verifyAllRigExportsOnDisk(rigDataRoot = 'public/rig-data'): {
  passed: boolean;
  details: Array<{
    variant: string;
    passed: boolean;
    issues: string[];
  }>;
} {
  const variants = ['tpose', 'apose', 'side', 'back'] as const;
  const layerIds: LayerId[] = ['head', 'torso', 'arm_l', 'arm_r', 'leg_l', 'leg_r'];
  const details: Array<{ variant: string; passed: boolean; issues: string[] }> = [];

  for (const variant of variants) {
    const dir = path.resolve(rigDataRoot, variant);
    const issues: string[] = [];

    for (const jf of ['complete-rig-package.json', 'mesh-weights.json', 'qc-report.json']) {
      const p = path.join(dir, jf);
      if (!fs.existsSync(p) || fs.statSync(p).size === 0) {
        issues.push(`Missing or 0-byte JSON: ${jf}`);
      } else {
        try {
          JSON.parse(fs.readFileSync(p, 'utf8'));
        } catch (err) {
          issues.push(`Invalid JSON in ${jf}: ${String(err)}`);
        }
      }
    }

    for (const lid of layerIds) {
      const lp = path.join(dir, 'layers', `${lid}.png`);
      if (!fs.existsSync(lp) || fs.statSync(lp).size === 0) {
        issues.push(`Missing or 0-byte layer texture: layers/${lid}.png`);
      } else {
        const dec = decodePngFile(lp);
        let opaque = 0;
        for (let i = 3; i < dec.data.length; i += 4) if (dec.data[i] > 8) opaque++;
        if (opaque < 500) {
          issues.push(`Deformation layer ${lid}.png is empty (${opaque} opaque px)`);
        }
      }
    }

    ARTWORK_PART_ORDER.forEach((partId, idx) => {
      const num = String(idx + 1).padStart(2, '0');
      const pp = path.join(dir, 'parts', `${num}_${partId}.png`);
      if (!fs.existsSync(pp) || fs.statSync(pp).size === 0) {
        issues.push(`Missing or 0-byte part PNG: parts/${num}_${partId}.png`);
      }
    });

    details.push({ variant, passed: issues.length === 0, issues });
  }

  return {
    passed: details.every((d) => d.passed),
    details,
  };
}

export async function runHeadlessScriptPipeline(options: {
  script: Partial<AnimationScript>;
  outDir: string;
  maxSceneRetries?: number;
}): Promise<HeadlessPipelineReport> {
  const ffmpeg = checkFfmpegAvailable();
  if (!ffmpeg.available) {
    throw new Error('FFmpeg binary not found in PATH.');
  }

  const variant = options.script.character?.variant ?? 'apose';
  const rigPath =
    options.script.character?.rigPackagePath ??
    `public/rig-data/${variant}/complete-rig-package.json`;

  const bundle = loadHeadlessRigFromJson(rigPath);
  const timeline = buildScriptTimeline(options.script, bundle.clips);
  const { width, height, backgroundColor, formats } = timeline.script.output;
  const maxRetries = options.maxSceneRetries ?? 3;

  const outDir = path.resolve(options.outDir);
  const framesDir = path.join(outDir, 'frames');
  fs.rmSync(framesDir, { recursive: true, force: true });
  fs.mkdirSync(framesDir, { recursive: true });

  const renderer = new HeadlessRigRenderer(bundle, width, height);
  const sceneReports: SceneRenderReport[] = [];

  for (const span of timeline.spans) {
    let attempts = 0;
    let missingFrames: number[] = [];
    let corruptFrames: number[] = [];
    let scenePassed = false;

    while (attempts < maxRetries && !scenePassed) {
      attempts++;
      // Render every frame of this scene
      for (let f = span.startFrame; f < span.endFrame; f++) {
        const evalFrame = evaluateScriptAtFrame(timeline, f, bundle.bones);
        const rgba = renderer.renderFrameRgba(evalFrame.pose, evalFrame.camera, null);
        const pngBuf = encodePngBuffer(width, height, rgba);
        const fname = `frame_${String(f).padStart(5, '0')}.png`;
        fs.writeFileSync(path.join(framesDir, fname), pngBuf);
      }

      // Missing Frame Detection & PNG Integrity Test
      missingFrames = [];
      corruptFrames = [];
      for (let f = span.startFrame; f < span.endFrame; f++) {
        const fp = path.join(framesDir, `frame_${String(f).padStart(5, '0')}.png`);
        if (!fs.existsSync(fp)) {
          missingFrames.push(f);
          continue;
        }
        const buf = fs.readFileSync(fp);
        const check = verifyPngBuffer(buf);
        if (!check.valid || check.opaquePixels < 150) {
          corruptFrames.push(f);
        }
      }

      scenePassed = missingFrames.length === 0 && corruptFrames.length === 0;
      if (!scenePassed && attempts < maxRetries) {
        console.warn(
          `[Headless QC] Scene "${span.scene.id}" failed (missing=${missingFrames.length}, corrupt=${corruptFrames.length}). Retrying (${attempts + 1}/${maxRetries})…`
        );
      }
    }

    sceneReports.push({
      sceneId: span.scene.id,
      title: span.scene.title ?? span.scene.animationId,
      animationId: span.scene.animationId,
      attempts,
      expectedFrames: span.frameCount,
      missingFrames,
      corruptFrames,
      passed: scenePassed,
    });
  }

  // Build Full PNG Sequence ZIP (no 24-frame limit!)
  const zip = new JSZip();
  for (let f = 0; f < timeline.totalFrames; f++) {
    const fname = `frame_${String(f).padStart(5, '0')}.png`;
    const fp = path.join(framesDir, fname);
    if (fs.existsSync(fp)) {
      zip.file(fname, fs.readFileSync(fp));
    }
  }
  const zipPath = path.join(outDir, 'png-sequence.zip');
  const zipBuf = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
  fs.writeFileSync(zipPath, zipBuf);

  // Encode Videos via FFmpeg
  let mp4Result: VideoIntegrityResult | null = null;
  let webmAlphaResult: VideoIntegrityResult | null = null;

  if (formats.includes('mp4')) {
    const mp4Path = path.join(outDir, 'final-animation.mp4');
    encodeFramesWithFfmpeg({
      framesDir,
      outputPath: mp4Path,
      fps: timeline.fps,
      width,
      height,
      format: 'mp4',
      backgroundColor,
    });
    mp4Result = verifyVideoIntegrity(mp4Path, timeline.totalFrames);
  }

  if (formats.includes('webm_alpha')) {
    const webmPath = path.join(outDir, 'transparent-character.webm');
    encodeFramesWithFfmpeg({
      framesDir,
      outputPath: webmPath,
      fps: timeline.fps,
      width,
      height,
      format: 'webm_alpha',
    });
    webmAlphaResult = verifyVideoIntegrity(webmPath, timeline.totalFrames);
  }

  const allScenesPass = sceneReports.every((s) => s.passed);
  const videosPass =
    (mp4Result ? mp4Result.valid : true) &&
    (webmAlphaResult ? webmAlphaResult.valid : true);

  const report: HeadlessPipelineReport = {
    generatedAt: new Date().toISOString(),
    scriptTitle: timeline.script.title,
    variant: bundle.variant,
    ffmpegVersion: ffmpeg.version,
    totalFrames: timeline.totalFrames,
    fps: timeline.fps,
    durationSec: timeline.totalDurationSec,
    sceneReports,
    outputs: {
      pngSequenceZip: zipPath,
      mp4WithBackground: mp4Result,
      webmTransparent: webmAlphaResult,
    },
    overallPassed: allScenesPass && videosPass && zipBuf.length > 0,
  };

  fs.writeFileSync(
    path.join(outDir, 'qc-pipeline-report.json'),
    JSON.stringify(report, null, 2)
  );
  return report;
}

export function runHeadlessStressTest(options: {
  rigPackagePath: string;
  durationSeconds: number;
  outDir: string;
}): {
  passed: boolean;
  durationSeconds: number;
  framesProcessed: number;
  pngFramesVerified: number;
  invalidPoses: number;
  corruptPngs: number;
  peakRssMb: number;
  sampleMp4Valid: boolean;
} {
  const bundle = loadHeadlessRigFromJson(options.rigPackagePath);
  const w = 512;
  const h = 768;
  const renderer = new HeadlessRigRenderer(bundle, w, h);
  const script = createDefaultAnimationScript(bundle.variant);
  const timeline = buildScriptTimeline(script, bundle.clips);

  const stressFramesDir = path.join(path.resolve(options.outDir), 'stress-frames');
  fs.rmSync(stressFramesDir, { recursive: true, force: true });
  fs.mkdirSync(stressFramesDir, { recursive: true });

  const startMs = Date.now();
  const endMs = startMs + options.durationSeconds * 1000;
  let frameCursor = 0;
  let framesProcessed = 0;
  let pngFramesVerified = 0;
  let invalidPoses = 0;
  let corruptPngs = 0;
  let peakRssMb = 0;
  const sampleFrameLimit = 48;

  while (Date.now() < endMs || framesProcessed < 24) {
    const evalF = evaluateScriptAtFrame(
      timeline,
      frameCursor % timeline.totalFrames,
      bundle.bones
    );
    const fk = solveFK(bundle.bones, evalF.pose);
    const hasNaN = Object.values(fk).some(
      (b) => !Number.isFinite(b.worldHead.x) || !Number.isFinite(b.worldTail.y)
    );
    if (hasNaN) invalidPoses++;

    // Full DQS + texture rasterization + PNG encode on every step or periodic cadence
    if (framesProcessed % 4 === 0 || framesProcessed < sampleFrameLimit) {
      const rgba = renderer.renderFrameRgba(evalF.pose, evalF.camera, null);
      const pngBuf = encodePngBuffer(w, h, rgba);
      const chk = verifyPngBuffer(pngBuf);
      if (!chk.valid || chk.opaquePixels < 100) {
        corruptPngs++;
      } else {
        pngFramesVerified++;
      }
      if (pngFramesVerified <= sampleFrameLimit) {
        const fname = `frame_${String(pngFramesVerified - 1).padStart(5, '0')}.png`;
        fs.writeFileSync(path.join(stressFramesDir, fname), pngBuf);
      }
    }

    const rssMb = Math.round(process.memoryUsage().rss / (1024 * 1024));
    if (rssMb > peakRssMb) peakRssMb = rssMb;

    framesProcessed++;
    frameCursor++;
    if (Date.now() >= endMs && framesProcessed >= 24) break;
  }

  const sampleMp4 = path.join(path.resolve(options.outDir), 'stress-sample.mp4');
  encodeFramesWithFfmpeg({
    framesDir: stressFramesDir,
    outputPath: sampleMp4,
    fps: 24,
    width: w,
    height: h,
    format: 'mp4',
    backgroundColor: '#1E2430',
  });
  const integrity = verifyVideoIntegrity(sampleMp4, Math.min(sampleFrameLimit, pngFramesVerified));

  return {
    passed: invalidPoses === 0 && corruptPngs === 0 && integrity.valid,
    durationSeconds: Number(((Date.now() - startMs) / 1000).toFixed(2)),
    framesProcessed,
    pngFramesVerified,
    invalidPoses,
    corruptPngs,
    peakRssMb,
    sampleMp4Valid: integrity.valid,
  };
}

async function runCli() {
  const args = process.argv.slice(2);
  const getArg = (flag: string): string | undefined => {
    const idx = args.indexOf(flag);
    return idx >= 0 && idx + 1 < args.length ? args[idx + 1] : undefined;
  };

  if (args.includes('--verify-exports')) {
    const res = verifyAllRigExportsOnDisk(getArg('--rig-data') ?? 'public/rig-data');
    console.log(JSON.stringify(res, null, 2));
    if (!res.passed) process.exit(1);
    if (!args.includes('--script') && !args.includes('--stress-minutes') && !args.includes('--stress-seconds')) {
      return;
    }
  }

  const outDir = getArg('--out') ?? 'dist-render';

  if (args.includes('--stress-minutes') || args.includes('--stress-seconds')) {
    const mins = Number(getArg('--stress-minutes') ?? '0');
    const secs = Number(getArg('--stress-seconds') ?? '0');
    const totalSec = Math.max(1, mins * 60 + secs);
    const rigPkg = getArg('--rig') ?? 'public/rig-data/apose/complete-rig-package.json';
    console.log(`[Stress Test] Running headless DQS + PNG stress test for ${totalSec}s…`);
    const stressRes = runHeadlessStressTest({
      rigPackagePath: rigPkg,
      durationSeconds: totalSec,
      outDir,
    });
    fs.mkdirSync(path.resolve(outDir), { recursive: true });
    fs.writeFileSync(
      path.join(path.resolve(outDir), 'stress-report.json'),
      JSON.stringify(stressRes, null, 2)
    );
    console.log(JSON.stringify(stressRes, null, 2));
    if (!stressRes.passed) process.exit(1);
    return;
  }

  const scriptPath = getArg('--script') ?? 'public/rig-data/script.json';
  let script: Partial<AnimationScript>;
  if (fs.existsSync(scriptPath)) {
    script = JSON.parse(fs.readFileSync(scriptPath, 'utf8')) as Partial<AnimationScript>;
  } else {
    script = createDefaultAnimationScript('apose');
  }

  console.log(`[Headless Render] Starting script "${script.title ?? 'default'}" -> ${outDir}`);
  const report = await runHeadlessScriptPipeline({ script, outDir, maxSceneRetries: 3 });
  console.log(JSON.stringify(report, null, 2));
  if (!report.overallPassed) {
    process.exit(1);
  }
}

const isEntryPoint =
  typeof process !== 'undefined' &&
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isEntryPoint) {
  runCli().catch((err) => {
    console.error('[Headless CLI Error]', err);
    process.exit(1);
  });
}
