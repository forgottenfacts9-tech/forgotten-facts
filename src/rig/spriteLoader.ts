import {
  APOSE_CHARACTER_IMAGE,
  DEFAULT_IMAGE_HEIGHT,
  DEFAULT_IMAGE_WIDTH,
  SHEET4_CHARACTER_IMAGE,
  TPOSE_CHARACTER_IMAGE,
} from './defaultRig';
import { clamp } from './kinematics';
import { CharacterVariant } from './types';

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

/**
 * Flood-fills solid white exterior background while keeping white head/hands/shoes enclosed by ink lines.
 */
function stripExteriorWhite(data: Uint8ClampedArray, w: number, h: number): void {
  const cornerIdx = [0, (w - 1) * 4, (h - 1) * w * 4, (h * w - 1) * 4];
  const hasOpaqueWhite = cornerIdx.every(
    (i) => data[i + 3] > 240 && data[i] > 235 && data[i + 1] > 235 && data[i + 2] > 235
  );
  if (!hasOpaqueWhite) return;

  const bg = new Uint8Array(w * h);
  const isBg = (p: number) => {
    const i = p * 4;
    const maxC = Math.max(data[i], data[i + 1], data[i + 2]);
    const minC = Math.min(data[i], data[i + 1], data[i + 2]);
    return minC > 228 && maxC - minC < 24;
  };

  const queue = new Int32Array(w * h);
  let qHead = 0;
  let qTail = 0;
  const seed = (p: number) => {
    if (!bg[p] && isBg(p)) {
      bg[p] = 1;
      queue[qTail++] = p;
    }
  };

  for (let x = 0; x < w; x++) {
    seed(x);
    seed((h - 1) * w + x);
  }
  for (let y = 0; y < h; y++) {
    seed(y * w);
    seed(y * w + (w - 1));
  }

  while (qHead < qTail) {
    const cur = queue[qHead++];
    const cx = cur % w;
    const cy = (cur / w) | 0;
    if (cx > 0) seed(cur - 1);
    if (cx < w - 1) seed(cur + 1);
    if (cy > 0) seed(cur - w);
    if (cy < h - 1) seed(cur + w);
  }

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      const i = p * 4;
      if (bg[p]) {
        data[i + 3] = 0;
        continue;
      }
      const touchesBg =
        (x > 0 && bg[p - 1]) ||
        (x < w - 1 && bg[p + 1]) ||
        (y > 0 && bg[p - w]) ||
        (y < h - 1 && bg[p + w]);
      if (touchesBg) {
        const lum = (data[i] + data[i + 1] + data[i + 2]) / 3;
        if (lum > 150) {
          data[i + 3] = Math.min(
            data[i + 3],
            Math.round(clamp((245 - lum) / 95, 0, 1) * 255)
          );
        }
      }
    }
  }
}

/**
 * Flood-fills solid black exterior background from Sheet 4 crops and softens sticker edges.
 */
function stripExteriorBlack(data: Uint8ClampedArray, w: number, h: number): void {
  const bg = new Uint8Array(w * h);
  const isBg = (p: number) => {
    const i = p * 4;
    return data[i] < 24 && data[i + 1] < 24 && data[i + 2] < 24;
  };

  const queue = new Int32Array(w * h);
  let qHead = 0;
  let qTail = 0;
  const seed = (p: number) => {
    if (!bg[p] && isBg(p)) {
      bg[p] = 1;
      queue[qTail++] = p;
    }
  };

  for (let x = 0; x < w; x++) {
    seed(x);
    seed((h - 1) * w + x);
  }
  for (let y = 0; y < h; y++) {
    seed(y * w);
    seed(y * w + (w - 1));
  }

  while (qHead < qTail) {
    const cur = queue[qHead++];
    const cx = cur % w;
    const cy = (cur / w) | 0;
    if (cx > 0) seed(cur - 1);
    if (cx < w - 1) seed(cur + 1);
    if (cy > 0) seed(cur - w);
    if (cy < h - 1) seed(cur + w);
  }

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      const i = p * 4;
      if (bg[p]) {
        data[i + 3] = 0;
        continue;
      }
      const touchesBg =
        (x > 0 && bg[p - 1]) ||
        (x < w - 1 && bg[p + 1]) ||
        (y > 0 && bg[p - w]) ||
        (y < h - 1 && bg[p + w]);
      if (touchesBg) {
        const lum = (data[i] + data[i + 1] + data[i + 2]) / 3;
        if (lum < 55) {
          data[i + 3] = Math.round(clamp((lum - 18) / 37, 0.15, 1) * 255);
        }
      }
    }
  }
}

/**
 * Loads and normalizes any of the 4 built-in character views onto a clean 1024x1536 transparent canvas.
 */
export async function loadVariantSpriteCanvas(
  variant: Exclude<CharacterVariant, 'custom'>
): Promise<HTMLCanvasElement> {
  const outW = DEFAULT_IMAGE_WIDTH;
  const outH = DEFAULT_IMAGE_HEIGHT;
  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;

  if (variant === 'tpose') {
    const img = await loadImage(TPOSE_CHARACTER_IMAGE);
    ctx.drawImage(img, 0, 0, outW, outH);
    const imgData = ctx.getImageData(0, 0, outW, outH);
    stripExteriorWhite(imgData.data, outW, outH);
    ctx.putImageData(imgData, 0, 0);
    return canvas;
  }

  if (variant === 'apose') {
    const img = await loadImage(APOSE_CHARACTER_IMAGE);
    ctx.drawImage(img, 0, 0, outW, outH);
    return canvas;
  }

  // Extract Back View or Side View cleanly from Sheet 4 (1241x1268)
  const sheet = await loadImage(SHEET4_CHARACTER_IMAGE);
  const crop =
    variant === 'back'
      ? { sx: 289, sy: 4, sw: 217, sh: 568, centerSrcX: 392 }
      : { sx: 512, sy: 14, sw: 150, sh: 558, centerSrcX: 582 };

  // Strip black background at native crop resolution first to avoid bilinear dark fringe
  const cropCanvas = document.createElement('canvas');
  cropCanvas.width = crop.sw;
  cropCanvas.height = crop.sh;
  const cCtx = cropCanvas.getContext('2d', { willReadFrequently: true })!;
  cCtx.drawImage(
    sheet,
    crop.sx,
    crop.sy,
    crop.sw,
    crop.sh,
    0,
    0,
    crop.sw,
    crop.sh
  );
  const cropData = cCtx.getImageData(0, 0, crop.sw, crop.sh);
  stripExteriorBlack(cropData.data, crop.sw, crop.sh);
  cCtx.putImageData(cropData, 0, 0);

  // Scale cleanly into normalized 1024x1536 stage coordinates
  const scale = 1440 / crop.sh;
  const localCenter = crop.centerSrcX - crop.sx;
  const destX = outW * 0.5 - localCenter * scale;
  const destY = 55;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(
    cropCanvas,
    0,
    0,
    crop.sw,
    crop.sh,
    destX,
    destY,
    crop.sw * scale,
    crop.sh * scale
  );

  return canvas;
}
