import { BONE_INDEX_MAP, DEFAULT_IMAGE_HEIGHT, DEFAULT_IMAGE_WIDTH } from './defaultRig';
import { clamp } from './kinematics';
import {
  BoneDef,
  BoneId,
  CharacterAssets,
  CharacterVariant,
  LayerId,
  LayerMesh,
  MeshVertex,
  Vec2,
} from './types';

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function projectOntoSegment(p: Vec2, a: Vec2, b: Vec2): { t: number; dist: number } {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const lenSq = abx * abx + aby * aby;
  if (lenSq < 1e-6) {
    return { t: 0, dist: Math.hypot(p.x - a.x, p.y - a.y) };
  }
  const tRaw = ((p.x - a.x) * abx + (p.y - a.y) * aby) / lenSq;
  const t = clamp(tRaw, 0, 1);
  const px = a.x + abx * t;
  const py = a.y + aby * t;
  return { t: tRaw, dist: Math.hypot(p.x - px, p.y - py) };
}

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  return [c, ctx];
}

/**
 * Removes solid white exterior background via corner BFS flood-fill + anti-aliased edge feathering,
 * preserving white character internals (head, hands, shoes) enclosed inside black ink outlines.
 */
function removeExteriorWhiteBackground(src: Uint8ClampedArray, w: number, h: number): void {
  const cornerIdx = [0, (w - 1) * 4, ((h - 1) * w) * 4, (h * w - 1) * 4];
  const hasOpaqueWhiteCorners = cornerIdx.every(
    (i) => src[i + 3] > 240 && src[i] > 235 && src[i + 1] > 235 && src[i + 2] > 235
  );
  if (!hasOpaqueWhiteCorners) return;

  const bg = new Uint8Array(w * h);
  const isBgWhite = (pixIdx: number) => {
    const i = pixIdx * 4;
    const r = src[i];
    const g = src[i + 1];
    const b = src[i + 2];
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    return minC > 228 && maxC - minC < 24;
  };

  const queue = new Int32Array(w * h);
  let qHead = 0;
  let qTail = 0;

  const seed = (pixIdx: number) => {
    if (!bg[pixIdx] && isBgWhite(pixIdx)) {
      bg[pixIdx] = 1;
      queue[qTail++] = pixIdx;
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

  // Zero out background & anti-alias 1px boundary pixels
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      const i = p * 4;
      if (bg[p]) {
        src[i + 3] = 0;
        continue;
      }
      const touchesBg =
        (x > 0 && bg[p - 1]) ||
        (x < w - 1 && bg[p + 1]) ||
        (y > 0 && bg[p - w]) ||
        (y < h - 1 && bg[p + w]);
      if (touchesBg) {
        const lum = (src[i] + src[i + 1] + src[i + 2]) / 3;
        if (lum > 150) {
          const alpha = Math.round(clamp((245 - lum) / 95, 0, 1) * 255);
          src[i + 3] = Math.min(src[i + 3], alpha);
        }
      }
    }
  }
}

/**
 * Exact anatomical boundary for A-Pose Left Arm (1795059530451_9c0085b2.png).
 */
function isAPoseLeftArmPixel(nx: number, ny: number): { inside: boolean; alphaMul: number } {
  if (ny < 390 || ny > 895) return { inside: false, alphaMul: 0 };
  if (ny < 436) {
    const t = (ny - 390) / 46;
    const maxX = 336 + t * 40;
    if (nx > maxX) return { inside: false, alphaMul: 0 };
    return { inside: true, alphaMul: clamp((maxX - nx) / 8 + 0.3, 0, 1) };
  }
  if (ny < 585) {
    const maxX = 378 - ((ny - 436) / 149) * 8;
    if (nx > maxX) return { inside: false, alphaMul: 0 };
    return { inside: true, alphaMul: clamp((maxX - nx) / 8 + 0.35, 0, 1) };
  }
  const gapCenterMaxX = 365 - ((ny - 585) / 310) * 75;
  if (nx <= gapCenterMaxX) return { inside: true, alphaMul: 1 };
  return { inside: false, alphaMul: 0 };
}

function interpSeam(y: number, pts: ReadonlyArray<[number, number]>): number {
  if (y <= pts[0][0]) return pts[0][1];
  for (let i = 0; i < pts.length - 1; i++) {
    const [y0, x0] = pts[i];
    const [y1, x1] = pts[i + 1];
    if (y <= y1) {
      const t = (y - y0) / Math.max(1e-4, y1 - y0);
      return x0 + (x1 - x0) * t;
    }
  }
  return pts[pts.length - 1][1];
}

function isBackArmPixel(
  nx: number,
  ny: number,
  isLeft: boolean
): { inside: boolean; alphaMul: number } {
  if (ny < 395 || ny > 752) return { inside: false, alphaMul: 0 };
  if (isLeft) {
    const maxX = interpSeam(ny, [
      [395, 354],
      [455, 366],
      [520, 368],
      [600, 372],
      [645, 376],
      [685, 370],
      [715, 358],
      [752, 344],
    ]);
    if (nx > maxX) return { inside: false, alphaMul: 0 };
    const mul = nx > maxX - 8 ? clamp((maxX - nx) / 8 + 0.35, 0, 1) : 1;
    return { inside: true, alphaMul: mul };
  }
  const minX = interpSeam(ny, [
    [395, 654],
    [455, 640],
    [520, 616],
    [600, 626],
    [655, 634],
    [700, 650],
    [752, 672],
  ]);
  if (nx < minX) return { inside: false, alphaMul: 0 };
  const mul = nx < minX + 8 ? clamp((nx - minX) / 8 + 0.35, 0, 1) : 1;
  return { inside: true, alphaMul: mul };
}

function isSideArmPixel(nx: number, ny: number): { inside: boolean; alphaMul: number } {
  if (ny < 424 || ny > 778) return { inside: false, alphaMul: 0 };
  // Keep hanging back hood (nx < hoodCutX above y=494) on torso layer
  if (ny <= 494) {
    const hoodCutX = interpSeam(ny, [
      [424, 444],
      [465, 438],
      [494, 408],
    ]);
    if (nx < hoodCutX) return { inside: false, alphaMul: 0 };
  }
  const frontSeamX = interpSeam(ny, [
    [424, 514],
    [480, 532],
    [540, 520],
    [582, 514],
    [620, 524],
    [660, 564],
    [700, 578],
    [745, 582],
    [778, 572],
  ]);
  if (nx > frontSeamX) return { inside: false, alphaMul: 0 };
  const mul = nx > frontSeamX - 8 ? clamp((frontSeamX - nx) / 8 + 0.35, 0, 1) : 1;
  return { inside: true, alphaMul: mul };
}

/**
 * Segments the loaded character PNG or normalized Canvas into 6 clean RGBA layer canvases.
 */
export function segmentCharacterImage(
  source: HTMLImageElement | HTMLCanvasElement,
  bones: BoneDef[],
  variant: CharacterVariant
): CharacterAssets {
  const w =
    (source instanceof HTMLImageElement ? source.naturalWidth : source.width) ||
    DEFAULT_IMAGE_WIDTH;
  const h =
    (source instanceof HTMLImageElement ? source.naturalHeight : source.height) ||
    DEFAULT_IMAGE_HEIGHT;

  const [, srcCtx] = createCanvas(w, h);
  srcCtx.drawImage(source, 0, 0, w, h);
  const srcData = srcCtx.getImageData(0, 0, w, h);
  const src = srcData.data;

  removeExteriorWhiteBackground(src, w, h);

  const layerIds: LayerId[] = ['leg_l', 'leg_r', 'torso', 'head', 'arm_l', 'arm_r'];
  const layerCanvases = {} as Record<LayerId, HTMLCanvasElement>;
  const layerImageData = {} as Record<LayerId, ImageData>;
  const layerBuffers = {} as Record<LayerId, Uint8ClampedArray>;
  const layerCtxs = {} as Record<LayerId, CanvasRenderingContext2D>;

  for (const id of layerIds) {
    const [c, ctx] = createCanvas(w, h);
    const imgData = ctx.createImageData(w, h);
    layerCanvases[id] = c;
    layerCtxs[id] = ctx;
    layerImageData[id] = imgData;
    layerBuffers[id] = imgData.data;
  }

  const sx = w / 1024;
  const sy = h / 1536;

  if (variant === 'tpose') {
    for (let y = 0; y < h; y++) {
      const ny = y / sy;
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        const a = src[idx + 3];
        if (a < 4) continue;

        const nx = x / sx;
        const r = src[idx];
        const g = src[idx + 1];
        const b = src[idx + 2];

        // 1. Head & Neck (chin outline sits at y=340, neck enters collar y=342..386)
        const dxH = (nx - 512) / 142;
        const dyH = (ny - 208) / 138;
        const inHead = ny < 312 || (dxH * dxH + dyH * dyH <= 1.0 && ny <= 345);
        const inNeck =
          ny > 330 &&
          ny <= 386 &&
          Math.abs(nx - 512) <= 44 &&
          (r > 135 || ny <= 362);

        if (inHead || inNeck) {
          const isHoodFlap = ny > 314 && Math.abs(nx - 512) > 88 && r < 110;
          if (!isHoodFlap) {
            layerBuffers.head[idx] = r;
            layerBuffers.head[idx + 1] = g;
            layerBuffers.head[idx + 2] = b;
            layerBuffers.head[idx + 3] = a;
            continue;
          }
        }

        // 2. Horizontal Left Arm (y=382..512, x <= 398)
        if (ny >= 382 && ny <= 512 && nx <= 398) {
          const alphaMul = nx > 388 ? clamp((398 - nx) / 10 + 0.35, 0, 1) : 1;
          layerBuffers.arm_l[idx] = r;
          layerBuffers.arm_l[idx + 1] = g;
          layerBuffers.arm_l[idx + 2] = b;
          layerBuffers.arm_l[idx + 3] = Math.round(a * alphaMul);
          if (alphaMul < 0.99) {
            layerBuffers.torso[idx] = r;
            layerBuffers.torso[idx + 1] = g;
            layerBuffers.torso[idx + 2] = b;
            layerBuffers.torso[idx + 3] = Math.round(a * (1 - alphaMul * 0.3));
          }
          continue;
        }

        // 3. Horizontal Right Arm (y=382..512, x >= 626)
        if (ny >= 382 && ny <= 512 && nx >= 626) {
          const alphaMul = nx < 636 ? clamp((nx - 626) / 10 + 0.35, 0, 1) : 1;
          layerBuffers.arm_r[idx] = r;
          layerBuffers.arm_r[idx + 1] = g;
          layerBuffers.arm_r[idx + 2] = b;
          layerBuffers.arm_r[idx + 3] = Math.round(a * alphaMul);
          if (alphaMul < 0.99) {
            layerBuffers.torso[idx] = r;
            layerBuffers.torso[idx + 1] = g;
            layerBuffers.torso[idx + 2] = b;
            layerBuffers.torso[idx + 3] = Math.round(a * (1 - alphaMul * 0.3));
          }
          continue;
        }

        // 4. Torso & Zip Hoodie (down to hoodie hem y=778)
        if (ny <= 778) {
          layerBuffers.torso[idx] = r;
          layerBuffers.torso[idx + 1] = g;
          layerBuffers.torso[idx + 2] = b;
          layerBuffers.torso[idx + 3] = a;
          continue;
        }

        // 5. Legs & Shoes (y > 778)
        if (nx < 512) {
          layerBuffers.leg_l[idx] = r;
          layerBuffers.leg_l[idx + 1] = g;
          layerBuffers.leg_l[idx + 2] = b;
          layerBuffers.leg_l[idx + 3] = a;
        } else {
          layerBuffers.leg_r[idx] = r;
          layerBuffers.leg_r[idx + 1] = g;
          layerBuffers.leg_r[idx + 2] = b;
          layerBuffers.leg_r[idx + 3] = a;
        }
      }
    }

    for (const id of layerIds) {
      layerCtxs[id].putImageData(layerImageData[id], 0, 0);
    }

    // Interior seam bleeds so head/arms/legs never expose holes when bent
    const tCtx = layerCtxs.torso;
    tCtx.save();
    tCtx.globalCompositeOperation = 'destination-over';
    tCtx.fillStyle = '#15141D';
    // Behind neck collar
    tCtx.beginPath();
    tCtx.ellipse(512 * sx, 355 * sy, 68 * sx, 34 * sy, 0, 0, Math.PI * 2);
    tCtx.fill();
    // Behind left & right shoulder sockets
    tCtx.beginPath();
    tCtx.ellipse(396 * sx, 446 * sy, 22 * sx, 50 * sy, 0, 0, Math.PI * 2);
    tCtx.fill();
    tCtx.beginPath();
    tCtx.ellipse(628 * sx, 446 * sy, 22 * sx, 50 * sy, 0, 0, Math.PI * 2);
    tCtx.fill();
    // Pelvis bridge behind crotch
    tCtx.fillStyle = '#14131C';
    tCtx.beginPath();
    tCtx.ellipse(512 * sx, 788 * sy, 48 * sx, 34 * sy, 0, 0, Math.PI * 2);
    tCtx.fill();
    tCtx.restore();

    // Rounded dark shoulder cap on arm_l & arm_r
    for (const [armId, cx] of [
      ['arm_l', 388],
      ['arm_r', 636],
    ] as const) {
      const aCtx = layerCtxs[armId];
      aCtx.save();
      aCtx.globalCompositeOperation = 'destination-over';
      aCtx.fillStyle = '#181722';
      aCtx.beginPath();
      aCtx.ellipse(cx * sx, 446 * sy, 28 * sx, 50 * sy, 0, 0, Math.PI * 2);
      aCtx.fill();
      aCtx.restore();
    }

    // Rounded hip cap on leg_l & leg_r tucked under hoodie hem y=755..790
    for (const [legId, cx] of [
      ['leg_l', 440],
      ['leg_r', 584],
    ] as const) {
      const lCtx = layerCtxs[legId];
      lCtx.save();
      lCtx.globalCompositeOperation = 'destination-over';
      lCtx.fillStyle = '#171621';
      lCtx.beginPath();
      lCtx.ellipse(cx * sx, 782 * sy, 68 * sx, 34 * sy, 0, 0, Math.PI * 2);
      lCtx.fill();
      lCtx.restore();
    }
  } else if (variant === 'apose') {
    for (let y = 0; y < h; y++) {
      const ny = y / sy;
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        const a = src[idx + 3];
        if (a < 4) continue;

        const nx = x / sx;
        const r = src[idx];
        const g = src[idx + 1];
        const b = src[idx + 2];

        const dxH = (nx - 512) / 162;
        const dyH = (ny - 148) / 151;
        const inHeadOval = ny < 267 || (dxH * dxH + dyH * dyH <= 1.0 && ny <= 298);
        const inNeckCollar =
          ny > 280 &&
          ny <= 346 &&
          Math.abs(nx - 512) <= 44 &&
          (r > 135 || ny <= 318);

        if (inHeadOval || inNeckCollar) {
          const isHoodFlap = ny > 266 && Math.abs(nx - 512) > 96 && r < 110;
          if (!isHoodFlap) {
            layerBuffers.head[idx] = r;
            layerBuffers.head[idx + 1] = g;
            layerBuffers.head[idx + 2] = b;
            layerBuffers.head[idx + 3] = a;
            continue;
          }
        }

        const armLCheck = isAPoseLeftArmPixel(nx, ny);
        if (armLCheck.inside) {
          layerBuffers.arm_l[idx] = r;
          layerBuffers.arm_l[idx + 1] = g;
          layerBuffers.arm_l[idx + 2] = b;
          layerBuffers.arm_l[idx + 3] = Math.round(a * armLCheck.alphaMul);
          if (armLCheck.alphaMul < 0.99 && ny < 585) {
            layerBuffers.torso[idx] = r;
            layerBuffers.torso[idx + 1] = g;
            layerBuffers.torso[idx + 2] = b;
            layerBuffers.torso[idx + 3] = Math.round(a * (1 - armLCheck.alphaMul * 0.35));
          }
          continue;
        }

        const armRCheck = isAPoseLeftArmPixel(1024 - nx, ny);
        if (armRCheck.inside) {
          layerBuffers.arm_r[idx] = r;
          layerBuffers.arm_r[idx + 1] = g;
          layerBuffers.arm_r[idx + 2] = b;
          layerBuffers.arm_r[idx + 3] = Math.round(a * armRCheck.alphaMul);
          if (armRCheck.alphaMul < 0.99 && ny < 585) {
            layerBuffers.torso[idx] = r;
            layerBuffers.torso[idx + 1] = g;
            layerBuffers.torso[idx + 2] = b;
            layerBuffers.torso[idx + 3] = Math.round(a * (1 - armRCheck.alphaMul * 0.35));
          }
          continue;
        }

        if (ny <= 754) {
          layerBuffers.torso[idx] = r;
          layerBuffers.torso[idx + 1] = g;
          layerBuffers.torso[idx + 2] = b;
          layerBuffers.torso[idx + 3] = a;
          continue;
        }

        if (nx < 512) {
          layerBuffers.leg_l[idx] = r;
          layerBuffers.leg_l[idx + 1] = g;
          layerBuffers.leg_l[idx + 2] = b;
          layerBuffers.leg_l[idx + 3] = a;
        } else {
          layerBuffers.leg_r[idx] = r;
          layerBuffers.leg_r[idx + 1] = g;
          layerBuffers.leg_r[idx + 2] = b;
          layerBuffers.leg_r[idx + 3] = a;
        }
      }
    }

    for (const id of layerIds) {
      layerCtxs[id].putImageData(layerImageData[id], 0, 0);
    }

    const tCtx = layerCtxs.torso;
    tCtx.save();
    tCtx.globalCompositeOperation = 'destination-over';
    tCtx.fillStyle = '#15141D';
    tCtx.beginPath();
    tCtx.ellipse(512 * sx, 310 * sy, 74 * sx, 38 * sy, 0, 0, Math.PI * 2);
    tCtx.fill();
    tCtx.beginPath();
    tCtx.ellipse(364 * sx, 468 * sy, 28 * sx, 76 * sy, 0.14, 0, Math.PI * 2);
    tCtx.fill();
    tCtx.beginPath();
    tCtx.ellipse(660 * sx, 468 * sy, 28 * sx, 76 * sy, -0.14, 0, Math.PI * 2);
    tCtx.fill();
    tCtx.fillStyle = '#14131C';
    tCtx.beginPath();
    tCtx.ellipse(512 * sx, 770 * sy, 52 * sx, 44 * sy, 0, 0, Math.PI * 2);
    tCtx.fill();
    tCtx.restore();

    for (const [armId, cx, tilt] of [
      ['arm_l', 346, 0.18],
      ['arm_r', 678, -0.18],
    ] as const) {
      const aCtx = layerCtxs[armId];
      aCtx.save();
      aCtx.globalCompositeOperation = 'destination-over';
      aCtx.fillStyle = '#1B1A26';
      aCtx.beginPath();
      aCtx.ellipse(cx * sx, 465 * sy, 34 * sx, 68 * sy, tilt, 0, Math.PI * 2);
      aCtx.fill();
      aCtx.restore();
    }

    for (const [legId, cx] of [
      ['leg_l', 436],
      ['leg_r', 588],
    ] as const) {
      const lCtx = layerCtxs[legId];
      lCtx.save();
      lCtx.globalCompositeOperation = 'destination-over';
      lCtx.fillStyle = '#171621';
      lCtx.beginPath();
      lCtx.ellipse(cx * sx, 764 * sy, 74 * sx, 38 * sy, 0, 0, Math.PI * 2);
      lCtx.fill();
      lCtx.restore();
    }
  } else if (variant === 'back') {
    for (let y = 0; y < h; y++) {
      const ny = y / sy;
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        const a = src[idx + 3];
        if (a < 4) continue;

        const nx = x / sx;
        const r = src[idx];
        const g = src[idx + 1];
        const b = src[idx + 2];

        // 1. Head (back view: white head sits above folded hood y=300..324)
        const dxH = (nx - 512) / 154;
        const dyH = (ny - 190) / 132;
        const inHeadOval =
          ny < 288 || (dxH * dxH + dyH * dyH <= 1.0 && ny <= 322 && r > 115);
        const inNeckCollar =
          ny >= 288 && ny <= 332 && Math.abs(nx - 512) <= 44 && r > 120;

        if (inHeadOval || inNeckCollar) {
          layerBuffers.head[idx] = r;
          layerBuffers.head[idx + 1] = g;
          layerBuffers.head[idx + 2] = b;
          layerBuffers.head[idx + 3] = a;
          continue;
        }

        // 2. Left Arm
        const armLCheck = isBackArmPixel(nx, ny, true);
        if (armLCheck.inside) {
          layerBuffers.arm_l[idx] = r;
          layerBuffers.arm_l[idx + 1] = g;
          layerBuffers.arm_l[idx + 2] = b;
          layerBuffers.arm_l[idx + 3] = Math.round(a * armLCheck.alphaMul);
          if (armLCheck.alphaMul < 0.99 && ny < 500) {
            layerBuffers.torso[idx] = r;
            layerBuffers.torso[idx + 1] = g;
            layerBuffers.torso[idx + 2] = b;
            layerBuffers.torso[idx + 3] = Math.round(a * (1 - armLCheck.alphaMul * 0.3));
          }
          continue;
        }

        // 3. Right Arm
        const armRCheck = isBackArmPixel(nx, ny, false);
        if (armRCheck.inside) {
          layerBuffers.arm_r[idx] = r;
          layerBuffers.arm_r[idx + 1] = g;
          layerBuffers.arm_r[idx + 2] = b;
          layerBuffers.arm_r[idx + 3] = Math.round(a * armRCheck.alphaMul);
          if (armRCheck.alphaMul < 0.99 && ny < 500) {
            layerBuffers.torso[idx] = r;
            layerBuffers.torso[idx + 1] = g;
            layerBuffers.torso[idx + 2] = b;
            layerBuffers.torso[idx + 3] = Math.round(a * (1 - armRCheck.alphaMul * 0.3));
          }
          continue;
        }

        // 4. Torso & Back Hoodie (down to waistband y=785)
        if (ny <= 785) {
          layerBuffers.torso[idx] = r;
          layerBuffers.torso[idx + 1] = g;
          layerBuffers.torso[idx + 2] = b;
          layerBuffers.torso[idx + 3] = a;
          continue;
        }

        // 5. Legs & Shoes
        if (nx < 514) {
          layerBuffers.leg_l[idx] = r;
          layerBuffers.leg_l[idx + 1] = g;
          layerBuffers.leg_l[idx + 2] = b;
          layerBuffers.leg_l[idx + 3] = a;
        } else {
          layerBuffers.leg_r[idx] = r;
          layerBuffers.leg_r[idx + 1] = g;
          layerBuffers.leg_r[idx + 2] = b;
          layerBuffers.leg_r[idx + 3] = a;
        }
      }
    }

    for (const id of layerIds) {
      layerCtxs[id].putImageData(layerImageData[id], 0, 0);
    }

    // Back View seam bleeds
    const tCtx = layerCtxs.torso;
    tCtx.save();
    tCtx.globalCompositeOperation = 'destination-over';
    tCtx.fillStyle = '#16151F';
    tCtx.beginPath();
    tCtx.ellipse(512 * sx, 314 * sy, 74 * sx, 32 * sy, 0, 0, Math.PI * 2);
    tCtx.fill();
    tCtx.beginPath();
    tCtx.ellipse(362 * sx, 460 * sy, 26 * sx, 64 * sy, 0.14, 0, Math.PI * 2);
    tCtx.fill();
    tCtx.beginPath();
    tCtx.ellipse(652 * sx, 460 * sy, 26 * sx, 64 * sy, -0.14, 0, Math.PI * 2);
    tCtx.fill();
    tCtx.fillStyle = '#14131C';
    tCtx.beginPath();
    tCtx.ellipse(512 * sx, 795 * sy, 52 * sx, 38 * sy, 0, 0, Math.PI * 2);
    tCtx.fill();
    tCtx.restore();

    for (const [armId, cx, tilt] of [
      ['arm_l', 352, 0.18],
      ['arm_r', 662, -0.18],
    ] as const) {
      const aCtx = layerCtxs[armId];
      aCtx.save();
      aCtx.globalCompositeOperation = 'destination-over';
      aCtx.fillStyle = '#1A1925';
      aCtx.beginPath();
      aCtx.ellipse(cx * sx, 452 * sy, 32 * sx, 58 * sy, tilt, 0, Math.PI * 2);
      aCtx.fill();
      aCtx.restore();
    }

    for (const [legId, cx] of [
      ['leg_l', 444],
      ['leg_r', 584],
    ] as const) {
      const lCtx = layerCtxs[legId];
      lCtx.save();
      lCtx.globalCompositeOperation = 'destination-over';
      lCtx.fillStyle = '#171621';
      lCtx.beginPath();
      lCtx.ellipse(cx * sx, 792 * sy, 68 * sx, 34 * sy, 0, 0, Math.PI * 2);
      lCtx.fill();
      lCtx.restore();
    }
  } else if (variant === 'side') {
    for (let y = 0; y < h; y++) {
      const ny = y / sy;
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        const a = src[idx + 3];
        if (a < 4) continue;

        const nx = x / sx;
        const r = src[idx];
        const g = src[idx + 1];
        const b = src[idx + 2];

        // 1. Head & Neck (facing right; exclude hanging back hood nx < 455 below y=310)
        const dxH = (nx - 546) / 154;
        const dyH = (ny - 200) / 138;
        const inHeadOval =
          ny < 306 || (dxH * dxH + dyH * dyH <= 1.0 && ny <= 332 && nx >= 455);
        const inNeckCollar =
          ny >= 306 &&
          ny <= 378 &&
          nx >= 485 &&
          nx <= 628 &&
          (r > 130 || ny <= 350);

        if (inHeadOval || inNeckCollar) {
          layerBuffers.head[idx] = r;
          layerBuffers.head[idx + 1] = g;
          layerBuffers.head[idx + 2] = b;
          layerBuffers.head[idx + 3] = a;
          continue;
        }

        // 2. Side-view Near Arm (arm_r) + shaded duplicate on Far Arm (arm_l)
        const armCheck = isSideArmPixel(nx, ny);
        if (armCheck.inside) {
          const armAlpha = Math.round(a * armCheck.alphaMul);
          layerBuffers.arm_r[idx] = r;
          layerBuffers.arm_r[idx + 1] = g;
          layerBuffers.arm_r[idx + 2] = b;
          layerBuffers.arm_r[idx + 3] = armAlpha;

          // Far-side arm darkened for clear depth separation when swinging
          layerBuffers.arm_l[idx] = Math.round(r * 0.74);
          layerBuffers.arm_l[idx + 1] = Math.round(g * 0.74);
          layerBuffers.arm_l[idx + 2] = Math.round(b * 0.78);
          layerBuffers.arm_l[idx + 3] = armAlpha;

          if (armCheck.alphaMul < 0.99) {
            layerBuffers.torso[idx] = r;
            layerBuffers.torso[idx + 1] = g;
            layerBuffers.torso[idx + 2] = b;
            layerBuffers.torso[idx + 3] = Math.round(a * (1 - armCheck.alphaMul * 0.35));
          }
          continue;
        }

        // 3. Torso + Hanging Hood (down to hoodie hem y=785)
        if (ny <= 785) {
          layerBuffers.torso[idx] = r;
          layerBuffers.torso[idx + 1] = g;
          layerBuffers.torso[idx + 2] = b;
          layerBuffers.torso[idx + 3] = a;
          continue;
        }

        // 4. Side-view Near Leg (leg_r) + shaded duplicate on Far Leg (leg_l)
        layerBuffers.leg_r[idx] = r;
        layerBuffers.leg_r[idx + 1] = g;
        layerBuffers.leg_r[idx + 2] = b;
        layerBuffers.leg_r[idx + 3] = a;

        layerBuffers.leg_l[idx] = Math.round(r * 0.74);
        layerBuffers.leg_l[idx + 1] = Math.round(g * 0.74);
        layerBuffers.leg_l[idx + 2] = Math.round(b * 0.78);
        layerBuffers.leg_l[idx + 3] = a;
      }
    }

    for (const id of layerIds) {
      layerCtxs[id].putImageData(layerImageData[id], 0, 0);
    }

    // Side View interior torso backing behind near arm & neck so swinging the arm never leaves a void
    const tCtx = layerCtxs.torso;
    tCtx.save();
    tCtx.globalCompositeOperation = 'destination-over';
    tCtx.fillStyle = '#161520';
    // Neck collar backing
    tCtx.beginPath();
    tCtx.ellipse(548 * sx, 365 * sy, 60 * sx, 30 * sy, 0, 0, Math.PI * 2);
    tCtx.fill();
    // Back/chest silhouette behind near arm (so torso remains solid when arm swings up/forward)
    tCtx.beginPath();
    tCtx.moveTo(465 * sx, 430 * sy);
    tCtx.lineTo(548 * sx, 430 * sy);
    tCtx.lineTo(590 * sx, 778 * sy);
    tCtx.lineTo(448 * sx, 772 * sy);
    tCtx.quadraticCurveTo(426 * sx, 595 * sy, 465 * sx, 430 * sy);
    tCtx.closePath();
    tCtx.fill();
    // Pelvis bridge behind hip
    tCtx.fillStyle = '#14131C';
    tCtx.beginPath();
    tCtx.ellipse(535 * sx, 795 * sy, 58 * sx, 34 * sy, 0, 0, Math.PI * 2);
    tCtx.fill();
    tCtx.restore();

    // Rounded hip caps on both leg_r and leg_l tucked under hoodie hem
    for (const [legId, shade] of [
      ['leg_r', '#171621'],
      ['leg_l', '#111019'],
    ] as const) {
      const lCtx = layerCtxs[legId];
      lCtx.save();
      lCtx.globalCompositeOperation = 'destination-over';
      lCtx.fillStyle = shade;
      lCtx.beginPath();
      lCtx.ellipse(535 * sx, 795 * sy, 68 * sx, 36 * sy, 0, 0, Math.PI * 2);
      lCtx.fill();
      lCtx.restore();
    }
  } else {
    // Generic auto-segmentation for user-uploaded sprites
    const boneToLayer: Record<BoneId, LayerId> = {
      root: 'torso',
      spine: 'torso',
      chest: 'torso',
      neck: 'head',
      head: 'head',
      upper_arm_l: 'arm_l',
      forearm_l: 'arm_l',
      hand_l: 'arm_l',
      upper_arm_r: 'arm_r',
      forearm_r: 'arm_r',
      hand_r: 'arm_r',
      thigh_l: 'leg_l',
      shin_l: 'leg_l',
      foot_l: 'leg_l',
      thigh_r: 'leg_r',
      shin_r: 'leg_r',
      foot_r: 'leg_r',
    };

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        const a = src[idx + 3];
        if (a < 4) continue;

        let bestLayer: LayerId = 'torso';
        let bestDist = Infinity;
        for (const b of bones) {
          const { dist } = projectOntoSegment({ x, y }, b.restHead, b.restTail);
          if (dist < bestDist) {
            bestDist = dist;
            bestLayer = boneToLayer[b.id];
          }
        }
        const buf = layerBuffers[bestLayer];
        buf[idx] = src[idx];
        buf[idx + 1] = src[idx + 1];
        buf[idx + 2] = src[idx + 2];
        buf[idx + 3] = a;
      }
    }

    for (const id of layerIds) {
      layerCtxs[id].putImageData(layerImageData[id], 0, 0);
    }
  }

  return {
    width: w,
    height: h,
    isDefaultCharacter: variant !== 'custom',
    variant,
    layerCanvases,
  };
}

function computeVertexSkinWeights(
  layerId: LayerId,
  p: Vec2,
  byId: Record<BoneId, BoneDef>,
  blendRadius: number,
  isTPose: boolean
): { b0: number; w0: number; b1: number; w1: number } {
  const idx = (id: BoneId) => BONE_INDEX_MAP[id];

  if (layerId === 'head') {
    const neck = byId.neck;
    const head = byId.head;
    const chinY = head.restHead.y;
    const t = smoothstep(neck.restHead.y + 8, chinY - 10, p.y);
    return {
      b0: idx('head'),
      w0: t,
      b1: idx('neck'),
      w1: 1 - t,
    };
  }

  if (layerId === 'torso') {
    const root = byId.root;
    const spine = byId.spine;
    const yMidSpine = spine.restTail.y;
    const yRoot = root.restHead.y;

    if (p.y >= yMidSpine) {
      const wSpine = smoothstep(yRoot - 12, yMidSpine + 20, p.y);
      return {
        b0: idx('spine'),
        w0: wSpine,
        b1: idx('root'),
        w1: 1 - wSpine,
      };
    } else {
      const wChest = smoothstep(yMidSpine + 55, yMidSpine - 55, p.y);
      return {
        b0: idx('chest'),
        w0: wChest,
        b1: idx('spine'),
        w1: 1 - wChest,
      };
    }
  }

  if (layerId === 'arm_l' || layerId === 'arm_r') {
    const upperId: BoneId = layerId === 'arm_l' ? 'upper_arm_l' : 'upper_arm_r';
    const foreId: BoneId = layerId === 'arm_l' ? 'forearm_l' : 'forearm_r';
    const handId: BoneId = layerId === 'arm_l' ? 'hand_l' : 'hand_r';

    const upper = byId[upperId];
    const fore = byId[foreId];
    const hand = byId[handId];

    const dToElbow = Math.hypot(p.x - upper.restTail.x, p.y - upper.restTail.y);
    const dToWrist = Math.hypot(p.x - fore.restTail.x, p.y - fore.restTail.y);

    // Smooth shoulder socket anchoring on T-pose so lowering horizontal arms folds naturally into chest
    if (isTPose) {
      const shoulderX = upper.restHead.x;
      const distFromSocket =
        layerId === 'arm_l' ? shoulderX - p.x : p.x - shoulderX;
      if (distFromSocket < 34) {
        const wArm = smoothstep(-14, 34, distFromSocket);
        return {
          b0: idx(upperId),
          w0: wArm,
          b1: idx('chest'),
          w1: 1 - wArm,
        };
      }
    }

    const upperDx = upper.restTail.x - upper.restHead.x;
    const upperDy = upper.restTail.y - upper.restHead.y;
    const upperLen = Math.hypot(upperDx, upperDy) || 1;
    const uUpperX = upperDx / upperLen;
    const uUpperY = upperDy / upperLen;

    const foreDx = fore.restTail.x - fore.restHead.x;
    const foreDy = fore.restTail.y - fore.restHead.y;
    const foreLen = Math.hypot(foreDx, foreDy) || 1;
    const uForeX = foreDx / foreLen;
    const uForeY = foreDy / foreLen;

    const handDx = hand.restTail.x - hand.restHead.x;
    const handDy = hand.restTail.y - hand.restHead.y;
    const handLen = Math.hypot(handDx, handDy) || 1;
    const uHandX = handDx / handLen;
    const uHandY = handDy / handLen;

    // C1-continuous bisector planes centered at wrist and elbow joints
    let wrBx = uForeX + uHandX;
    let wrBy = uForeY + uHandY;
    const wrBLen = Math.hypot(wrBx, wrBy);
    if (wrBLen < 1e-4) {
      wrBx = uHandX;
      wrBy = uHandY;
    } else {
      wrBx /= wrBLen;
      wrBy /= wrBLen;
    }
    const wristSigned =
      (p.x - fore.restTail.x) * wrBx + (p.y - fore.restTail.y) * wrBy;
    const wristHalf = blendRadius * 0.52 * 0.65;

    if (wristSigned > -wristHalf && dToWrist < dToElbow) {
      const wHand = smoothstep(-wristHalf, wristHalf, wristSigned);
      return {
        b0: idx(handId),
        w0: wHand,
        b1: idx(foreId),
        w1: 1 - wHand,
      };
    }

    let elBx = uUpperX + uForeX;
    let elBy = uUpperY + uForeY;
    const elBLen = Math.hypot(elBx, elBy);
    if (elBLen < 1e-4) {
      elBx = uForeX;
      elBy = uForeY;
    } else {
      elBx /= elBLen;
      elBy /= elBLen;
    }
    const elbowSigned =
      (p.x - upper.restTail.x) * elBx + (p.y - upper.restTail.y) * elBy;
    const elbowHalf = blendRadius * 0.9;

    const wFore = smoothstep(-elbowHalf, elbowHalf, elbowSigned);
    return {
      b0: idx(foreId),
      w0: wFore,
      b1: idx(upperId),
      w1: 1 - wFore,
    };
  }

  // Legs
  const thighId: BoneId = layerId === 'leg_l' ? 'thigh_l' : 'thigh_r';
  const shinId: BoneId = layerId === 'leg_l' ? 'shin_l' : 'shin_r';
  const footId: BoneId = layerId === 'leg_l' ? 'foot_l' : 'foot_r';

  const thigh = byId[thighId];
  const shin = byId[shinId];
  const foot = byId[footId];

  const kneeY = thigh.restTail.y;
  const ankleY = shin.restTail.y;
  const kneeBlend = blendRadius * 1.1;
  const ankleBlend = blendRadius * 0.65;

  if (Math.abs(p.y - kneeY) <= kneeBlend) {
    const wShin = smoothstep(kneeY - kneeBlend, kneeY + kneeBlend, p.y);
    return {
      b0: idx(shinId),
      w0: wShin,
      b1: idx(thighId),
      w1: 1 - wShin,
    };
  }

  if (p.y >= ankleY - ankleBlend) {
    const pFoot = projectOntoSegment(p, foot.restHead, foot.restTail);
    const pShin = projectOntoSegment(p, shin.restHead, shin.restTail);
    if (p.y > ankleY + ankleBlend * 0.55 || pFoot.dist < pShin.dist - 12) {
      const wFoot = smoothstep(ankleY - ankleBlend, ankleY + ankleBlend * 0.55, p.y);
      return {
        b0: idx(footId),
        w0: wFoot,
        b1: idx(shinId),
        w1: 1 - wFoot,
      };
    }
    const wFoot = smoothstep(ankleY - ankleBlend, ankleY + ankleBlend, p.y);
    return {
      b0: idx(footId),
      w0: wFoot,
      b1: idx(shinId),
      w1: 1 - wFoot,
    };
  }

  if (p.y < kneeY) {
    return { b0: idx(thighId), w0: 1, b1: idx(shinId), w1: 0 };
  }
  return { b0: idx(shinId), w0: 1, b1: idx(thighId), w1: 0 };
}

/**
 * Generates an adaptive triangulated mesh for each segmented character layer
 * and computes smooth dual-bone skinning weights.
 */
export function buildLayerMeshes(
  assets: CharacterAssets,
  bones: BoneDef[],
  blendRadius = 46,
  isTPose = true
): Record<LayerId, LayerMesh> {
  const byId = Object.fromEntries(bones.map((b) => [b.id, b])) as Record<BoneId, BoneDef>;
  const { width: w, height: h, layerCanvases } = assets;
  const cell = Math.max(12, Math.round(Math.min(w, h) / 72));
  const cols = Math.ceil(w / cell);
  const rows = Math.ceil(h / cell);

  const layerIds: LayerId[] = ['leg_l', 'leg_r', 'torso', 'head', 'arm_l', 'arm_r'];
  const labels: Record<LayerId, string> = {
    leg_l: 'Left Leg',
    leg_r: 'Right Leg',
    torso: 'Torso & Hoodie',
    head: 'Head & Neck',
    arm_l: 'Left Arm',
    arm_r: 'Right Arm',
  };

  const result = {} as Record<LayerId, LayerMesh>;

  for (const id of layerIds) {
    const canvas = layerCanvases[id];
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    const data = ctx.getImageData(0, 0, w, h).data;

    const activeCell = new Uint8Array(cols * rows);
    for (let gy = 0; gy < rows; gy++) {
      const y0 = gy * cell;
      const y1 = Math.min(h, y0 + cell);
      for (let gx = 0; gx < cols; gx++) {
        const x0 = gx * cell;
        const x1 = Math.min(w, x0 + cell);
        let found = false;
        for (let py = y0; py < y1 && !found; py += 2) {
          for (let px = x0; px < x1; px += 2) {
            if (data[(py * w + px) * 4 + 3] > 6) {
              found = true;
              break;
            }
          }
        }
        if (found) activeCell[gy * cols + gx] = 1;
      }
    }

    const vertMap = new Int32Array((cols + 1) * (rows + 1)).fill(-1);
    const vertices: MeshVertex[] = [];
    const indicesList: number[] = [];

    const getOrAddVertex = (vxIdx: number, vyIdx: number): number => {
      const key = vyIdx * (cols + 1) + vxIdx;
      const existing = vertMap[key];
      if (existing !== -1) return existing;

      const x = Math.min(w, vxIdx * cell);
      const y = Math.min(h, vyIdx * cell);
      const weights = computeVertexSkinWeights(id, { x, y }, byId, blendRadius, isTPose);
      const index = vertices.length;
      vertices.push({
        x,
        y,
        u: x / w,
        v: y / h,
        mask: 1,
        ...weights,
      });
      vertMap[key] = index;
      return index;
    };

    for (let gy = 0; gy < rows; gy++) {
      for (let gx = 0; gx < cols; gx++) {
        if (!activeCell[gy * cols + gx]) continue;
        const tl = getOrAddVertex(gx, gy);
        const tr = getOrAddVertex(gx + 1, gy);
        const bl = getOrAddVertex(gx, gy + 1);
        const br = getOrAddVertex(gx + 1, gy + 1);
        if ((gx + gy) % 2 === 0) {
          indicesList.push(tl, tr, br, tl, br, bl);
        } else {
          indicesList.push(tl, tr, bl, tr, br, bl);
        }
      }
    }

    result[id] = {
      id,
      label: labels[id],
      vertices,
      indices: new Uint16Array(indicesList),
    };
  }

  return result;
}
