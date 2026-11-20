import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export type FfmpegVideoFormat = 'mp4' | 'webm_alpha' | 'webm_bg';

export interface FfmpegEncodeOptions {
  framesDir: string;
  framePattern?: string; // default 'frame_%05d.png'
  outputPath: string;
  fps: number;
  width: number;
  height: number;
  format: FfmpegVideoFormat;
  backgroundColor?: string; // hex e.g. '#1E2430'
}

export interface VideoIntegrityResult {
  valid: boolean;
  filePath: string;
  fileSizeBytes: number;
  codec: string;
  pixFmt: string;
  width: number;
  height: number;
  durationSec: number;
  decodedFrames: number;
  errors: string[];
}

export function checkFfmpegAvailable(): { available: boolean; version: string } {
  const res = spawnSync('ffmpeg', ['-version'], { encoding: 'utf8' });
  if (res.status !== 0) {
    return { available: false, version: '' };
  }
  const firstLine = (res.stdout || '').split('\n')[0] ?? '';
  return { available: true, version: firstLine.trim() };
}

function normalizeHexForFfmpeg(hex: string | undefined): string {
  const clean = (hex || '#1E2430').replace('#', '').trim();
  return /^[0-9a-fA-F]{6}$/.test(clean) ? `0x${clean}` : '0x1E2430';
}

export function encodeFramesWithFfmpeg(opts: FfmpegEncodeOptions): void {
  const pattern = opts.framePattern ?? 'frame_%05d.png';
  const inputPattern = path.join(opts.framesDir, pattern);
  const fps = Math.max(1, Math.round(opts.fps));
  // H.264 / YUV420p requires even width and height
  const evenW = opts.width % 2 === 0 ? opts.width : opts.width + 1;
  const evenH = opts.height % 2 === 0 ? opts.height : opts.height + 1;

  fs.mkdirSync(path.dirname(opts.outputPath), { recursive: true });

  const args: string[] = ['-y', '-framerate', String(fps), '-i', inputPattern];

  if (opts.format === 'webm_alpha') {
    args.push(
      '-vf',
      `scale=${evenW}:${evenH}:flags=lanczos,format=rgba`,
      '-c:v',
      'libvpx-vp9',
      '-pix_fmt',
      'yuva420p',
      '-auto-alt-ref',
      '0',
      '-b:v',
      '2M',
      '-crf',
      '24',
      opts.outputPath
    );
  } else if (opts.format === 'webm_bg') {
    const bg = normalizeHexForFfmpeg(opts.backgroundColor);
    args.push(
      '-f',
      'lavfi',
      '-i',
      `color=c=${bg}:s=${evenW}x${evenH}:r=${fps}`,
      '-filter_complex',
      `[0:v]scale=${evenW}:${evenH}:flags=lanczos[fg];[1:v][fg]overlay=shortest=1:format=auto,format=yuv420p`,
      '-c:v',
      'libvpx-vp9',
      '-b:v',
      '2M',
      '-crf',
      '24',
      opts.outputPath
    );
  } else {
    // mp4 with solid background (H.264 yuv420p)
    const bg = normalizeHexForFfmpeg(opts.backgroundColor);
    args.push(
      '-f',
      'lavfi',
      '-i',
      `color=c=${bg}:s=${evenW}x${evenH}:r=${fps}`,
      '-filter_complex',
      `[0:v]scale=${evenW}:${evenH}:flags=lanczos[fg];[1:v][fg]overlay=shortest=1:format=auto,format=yuv420p`,
      '-c:v',
      'libx264',
      '-preset',
      'medium',
      '-crf',
      '18',
      '-pix_fmt',
      'yuv420p',
      '-movflags',
      '+faststart',
      opts.outputPath
    );
  }

  const res = spawnSync('ffmpeg', args, { encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 });
  if (res.status !== 0) {
    throw new Error(
      `FFmpeg failed (exit ${res.status}): ${res.stderr || res.stdout}`
    );
  }
}

export function verifyVideoIntegrity(
  videoPath: string,
  expectedMinFrames = 1
): VideoIntegrityResult {
  const errors: string[] = [];
  if (!fs.existsSync(videoPath)) {
    return {
      valid: false,
      filePath: videoPath,
      fileSizeBytes: 0,
      codec: '',
      pixFmt: '',
      width: 0,
      height: 0,
      durationSec: 0,
      decodedFrames: 0,
      errors: [`Missing output file: ${videoPath}`],
    };
  }

  const stat = fs.statSync(videoPath);
  if (stat.size <= 0) {
    errors.push('Output video file is 0 bytes');
  }

  // Probe stream metadata + packet count via ffprobe
  const probe = spawnSync(
    'ffprobe',
    [
      '-v',
      'error',
      '-select_streams',
      'v:0',
      '-count_frames',
      '-show_entries',
      'stream=codec_name,pix_fmt,width,height,nb_read_frames,duration',
      '-show_entries',
      'format=duration',
      '-of',
      'json',
      videoPath,
    ],
    { encoding: 'utf8' }
  );

  let codec = '';
  let pixFmt = '';
  let width = 0;
  let height = 0;
  let durationSec = 0;
  let decodedFrames = 0;

  if (probe.status !== 0) {
    errors.push(`ffprobe failed: ${probe.stderr}`);
  } else {
    try {
      const parsed = JSON.parse(probe.stdout) as {
        streams?: Array<{
          codec_name?: string;
          pix_fmt?: string;
          width?: number;
          height?: number;
          nb_read_frames?: string;
          duration?: string;
        }>;
        format?: { duration?: string };
      };
      const st = parsed.streams?.[0];
      if (!st) {
        errors.push('No video stream detected');
      } else {
        codec = st.codec_name ?? '';
        pixFmt = st.pix_fmt ?? '';
        width = Number(st.width ?? 0);
        height = Number(st.height ?? 0);
        decodedFrames = Number(st.nb_read_frames ?? 0);
        durationSec = Number(st.duration ?? parsed.format?.duration ?? 0);
      }
    } catch (e) {
      errors.push(`Failed to parse ffprobe output: ${String(e)}`);
    }
  }

  // Full decode verification using ffmpeg -v error -i <video> -f null -
  const decodeCheck = spawnSync(
    'ffmpeg',
    ['-v', 'error', '-i', videoPath, '-f', 'null', '-'],
    { encoding: 'utf8' }
  );
  if (decodeCheck.status !== 0 || (decodeCheck.stderr && decodeCheck.stderr.trim().length > 0)) {
    errors.push(`Decode integrity check error: ${decodeCheck.stderr.trim()}`);
  }

  if (decodedFrames < expectedMinFrames) {
    errors.push(
      `Decoded frames (${decodedFrames}) < expected minimum (${expectedMinFrames})`
    );
  }
  if (width <= 0 || height <= 0) {
    errors.push(`Invalid video resolution ${width}x${height}`);
  }

  return {
    valid: errors.length === 0,
    filePath: videoPath,
    fileSizeBytes: stat.size,
    codec,
    pixFmt,
    width,
    height,
    durationSec: Number(durationSec.toFixed(3)),
    decodedFrames,
    errors,
  };
}
