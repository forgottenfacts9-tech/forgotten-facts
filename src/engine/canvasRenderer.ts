import {
  DEFAULT_HERO_IMAGE,
  type CharacterExpression,
  type CharacterFacing,
  type CharacterRigPose,
  type CharacterStyle,
  type FilmProject,
  type FilmScene,
  type SceneArchetype,
  type SceneBackground,
  type VisualTheme,
} from '../types/film';
import { resolveComicSpriteForScene, type ComicSpriteRegion } from '../data/comicSprites';
import { drawSceneBackground } from './backgrounds';

function isArticulatedRigStyle(style: CharacterStyle): boolean {
  return (
    style === 'hoodie_hero' ||
    style === 'trench_detective' ||
    style === 'sketch_pencil' ||
    style === 'geometric_astronaut'
  );
}

function usesCharacterRigOrSprite(style: CharacterStyle): boolean {
  return isArticulatedRigStyle(style) || style === 'comic_hoodie';
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - clamp(t, 0, 1), 3);
}

function easeInOutSine(t: number): number {
  return -(Math.cos(Math.PI * clamp(t, 0, 1)) - 1) / 2;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const num = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16);
  if (Number.isNaN(num)) return `rgba(249, 115, 22, ${alpha})`;
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

const imageCache = new Map<string, HTMLImageElement>();

function getCachedImage(src: string): HTMLImageElement | null {
  const key = src.trim();
  if (!key) return null;

  const existing = imageCache.get(key);
  if (existing) {
    return existing.complete && existing.naturalWidth > 0 ? existing : null;
  }

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = key;
  imageCache.set(key, img);

  if (imageCache.size > 30) {
    const firstKey = imageCache.keys().next().value;
    if (firstKey) imageCache.delete(firstKey);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

function getCachedSvgImage(svgMarkup: string): HTMLImageElement | null {
  const trimmed = svgMarkup.trim();
  if (!trimmed.startsWith('<svg')) return null;
  return getCachedImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(trimmed)}`);
}

function seeded(n: number): number {
  const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export function getTotalDuration(project: FilmProject): number {
  return Math.max(1, project.scenes.reduce((acc, s) => acc + s.durationSec, 0));
}

export function getSceneAtTime(
  project: FilmProject,
  timeSec: number
): { scene: FilmScene; index: number; localTime: number; progress: number } {
  const scenes = project.scenes;
  if (scenes.length === 0) {
    return {
      scene: {
        id: 'empty',
        archetype: 'minimal_monolith',
        headline: 'Add a scene to begin.',
        highlightWord: 'begin',
        subtext: '',
        narration: '',
        durationSec: 5,
        sfxCue: 'none',
        cameraZoom: 'static',
      },
      index: 0,
      localTime: 0,
      progress: 0,
    };
  }

  let elapsed = 0;
  for (let i = 0; i < scenes.length; i++) {
    const s = scenes[i];
    if (timeSec < elapsed + s.durationSec || i === scenes.length - 1) {
      const local = clamp(timeSec - elapsed, 0, s.durationSec);
      return {
        scene: s,
        index: i,
        localTime: local,
        progress: clamp(local / s.durationSec, 0, 1),
      };
    }
    elapsed += s.durationSec;
  }

  const last = scenes[scenes.length - 1];
  return {
    scene: last,
    index: scenes.length - 1,
    localTime: last.durationSec,
    progress: 1,
  };
}

interface CharacterRigOptions {
  pose?: CharacterRigPose | 'closeup_head';
  expression?: CharacterExpression;
  facing?: CharacterFacing;
  style?: CharacterStyle;
  spritePoseId?: string;
  archetype?: SceneArchetype;
}

function resolveEffectivePose(
  requested: CharacterRigPose | 'closeup_head' | undefined,
  fallback: Exclude<CharacterRigPose, 'auto'> | 'closeup_head'
): Exclude<CharacterRigPose, 'auto'> | 'closeup_head' {
  if (!requested || requested === 'auto') return fallback;
  return requested;
}

function drawCapsulePath(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  r1: number,
  r2: number
) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 0.01) {
    ctx.beginPath();
    ctx.arc(x1, y1, Math.max(r1, r2), 0, Math.PI * 2);
    return;
  }
  const theta = Math.atan2(dy, dx);
  // Trace outer capsule boundary cleanly with zero self-intersection
  ctx.beginPath();
  ctx.arc(x2, y2, r2, theta + Math.PI / 2, theta - Math.PI / 2, true);
  ctx.arc(x1, y1, r1, theta - Math.PI / 2, theta + Math.PI / 2, true);
  ctx.closePath();
}

function drawLimbSegment(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  r1: number,
  r2: number,
  fill: string,
  stroke = '#07080B'
) {
  const border = 2.4;
  drawCapsulePath(ctx, x1, y1, x2, y2, r1 + border, r2 + border);
  ctx.fillStyle = stroke;
  ctx.fill();

  drawCapsulePath(ctx, x1, y1, x2, y2, r1, r2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function drawArticulatedLimb(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  jx: number,
  jy: number,
  x2: number,
  y2: number,
  r1: number,
  rJoint: number,
  r2: number,
  fill: string,
  stroke = '#07080B'
) {
  const border = 2.4;
  // Pass 1: Continuous outer silhouette outline (prevents internal joint rings/seams)
  ctx.fillStyle = stroke;
  drawCapsulePath(ctx, x1, y1, jx, jy, r1 + border, rJoint + border);
  ctx.fill();
  drawCapsulePath(ctx, jx, jy, x2, y2, rJoint + border, r2 + border);
  ctx.fill();

  // Pass 2: Seamless solid limb interior
  ctx.fillStyle = fill;
  drawCapsulePath(ctx, x1, y1, jx, jy, r1, rJoint);
  ctx.fill();
  drawCapsulePath(ctx, jx, jy, x2, y2, rJoint, r2);
  ctx.fill();
}

function solveTwoBoneIK(
  ox: number,
  oy: number,
  tx: number,
  ty: number,
  l1: number,
  l2: number,
  bendSign: 1 | -1
): { jx: number; jy: number; ex: number; ey: number; endAngle: number } {
  const dx = tx - ox;
  const dy = ty - oy;
  const rawDist = Math.hypot(dx, dy) || 0.001;
  const minDist = Math.abs(l1 - l2) + 0.5;
  const maxDist = l1 + l2 - 0.5;
  const dist = Math.max(minDist, Math.min(maxDist, rawDist));

  const baseAngle = Math.atan2(dy, dx);
  const cosA = Math.max(-1, Math.min(1, (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist)));
  const angleA = Math.acos(cosA);
  const a1 = baseAngle + bendSign * angleA;

  const jx = ox + Math.cos(a1) * l1;
  const jy = oy + Math.sin(a1) * l1;
  const a2 = Math.atan2(ty - jy, tx - jx);
  const ex = jx + Math.cos(a2) * l2;
  const ey = jy + Math.sin(a2) * l2;

  return { jx, jy, ex, ey, endAngle: a2 };
}

function drawSneakerFoot(
  ctx: CanvasRenderingContext2D,
  ax: number,
  ay: number,
  angle: number,
  flip = 1
) {
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(angle);
  ctx.scale(flip, 1);

  ctx.fillStyle = '#F8FAFC';
  ctx.strokeStyle = '#07080B';
  ctx.lineWidth = 2.5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-11, 2);
  ctx.lineTo(15, 2);
  ctx.quadraticCurveTo(17, -7, 6, -11);
  ctx.lineTo(-9, -11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#141720';
  ctx.fillRect(-8, -8, 10, 4.5);
  ctx.restore();
}

function drawHand(
  ctx: CanvasRenderingContext2D,
  hx: number,
  hy: number,
  angle: number,
  style: 'open' | 'fist' | 'point' = 'open'
) {
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(angle);
  ctx.fillStyle = '#F8FAFC';
  ctx.strokeStyle = '#07080B';
  ctx.lineWidth = 2.2;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  if (style === 'fist') {
    ctx.roundRect(-5.2, -4.8, 10.4, 9.6, 4);
  } else if (style === 'point') {
    ctx.moveTo(-5, -4);
    ctx.lineTo(9, -2.5);
    ctx.arc(9, -0.5, 2, -Math.PI / 2, Math.PI / 2);
    ctx.lineTo(3, 1.5);
    ctx.lineTo(3, 4.8);
    ctx.lineTo(-5, 4.8);
    ctx.closePath();
  } else {
    ctx.ellipse(0, 0, 6, 4.8, 0, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

interface KeyedSpriteRig {
  full: HTMLCanvasElement;
  legs: HTMLCanvasElement;
  torso: HTMLCanvasElement;
  head: HTMLCanvasElement;
  w: number;
  h: number;
  neckY: number;
  waistY: number;
  pivotX: number;
}

const comicSpriteCache = new Map<string, KeyedSpriteRig>();
const customImageRigCache = new Map<
  string,
  { isCutoutChar: boolean; rig?: KeyedSpriteRig }
>();

function smoothstep01(edge0: number, edge1: number, x: number): number {
  if (edge1 <= edge0) return x >= edge1 ? 1 : 0;
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function keyWhitePaperEdges(
  octx: CanvasRenderingContext2D,
  w: number,
  h: number
): ImageData {
  const imgData = octx.getImageData(0, 0, w, h);
  const data = imgData.data;
  const total = w * h;
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const isOuterPaperWhite = (pixelIdx: number) => {
    const o = pixelIdx * 4;
    const r = data[o];
    const g = data[o + 1];
    const b = data[o + 2];
    const a = data[o + 3];
    if (a < 20) return true;
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    return r >= 218 && g >= 218 && b >= 218 && maxC - minC <= 34;
  };

  const enqueue = (idx: number) => {
    if (visited[idx] === 0 && isOuterPaperWhite(idx)) {
      visited[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < w; x++) {
    enqueue(x);
    enqueue((h - 1) * w + x);
  }
  for (let y = 1; y < h - 1; y++) {
    enqueue(y * w);
    enqueue(y * w + (w - 1));
  }

  while (head < tail) {
    const curr = queue[head++];
    data[curr * 4 + 3] = 0;

    const cx = curr % w;
    const cy = (curr - cx) / w;
    if (cx > 0) enqueue(curr - 1);
    if (cx < w - 1) enqueue(curr + 1);
    if (cy > 0) enqueue(curr - w);
    if (cy < h - 1) enqueue(curr + w);
  }

  // Soften 1px anti-aliased fringe adjacent to removed background pixels
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      if (visited[idx] === 1) continue;
      const o = idx * 4;
      const r = data[o];
      const g = data[o + 1];
      const b = data[o + 2];
      const minC = Math.min(r, g, b);
      const maxC = Math.max(r, g, b);
      if (minC >= 190 && maxC - minC <= 28) {
        const hasBgNeighbor =
          visited[idx - 1] === 1 ||
          visited[idx + 1] === 1 ||
          visited[idx - w] === 1 ||
          visited[idx + w] === 1;
        if (hasBgNeighbor) {
          const whiteness = (minC - 190) / 65;
          data[o + 3] = Math.round(data[o + 3] * clamp(1 - whiteness * 0.82, 0.12, 1));
        }
      }
    }
  }

  octx.putImageData(imgData, 0, 0);
  return imgData;
}

function buildThreeBoneRig(
  fullCanvas: HTMLCanvasElement,
  headBottomRatio: number,
  torsoBottomRatio: number,
  pivotXRatio = 0.5
): KeyedSpriteRig {
  const w = fullCanvas.width;
  const h = fullCanvas.height;
  const neckY = Math.round(h * clamp(headBottomRatio, 0.18, 0.82));
  const waistY = Math.round(h * clamp(torsoBottomRatio, headBottomRatio + 0.1, 0.94));
  const pivotX = Math.round(w * pivotXRatio);
  const feather = Math.max(8, Math.round(h * 0.08));

  const fctx = fullCanvas.getContext('2d', { willReadFrequently: true });
  const srcData = fctx ? fctx.getImageData(0, 0, w, h).data : null;

  const makeLayer = (weightFn: (y: number) => number): HTMLCanvasElement => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const lctx = c.getContext('2d');
    if (!lctx || !srcData) return fullCanvas;
    const out = lctx.createImageData(w, h);
    const dst = out.data;
    for (let y = 0; y < h; y++) {
      const weight = weightFn(y);
      if (weight <= 0.004) continue;
      const rowStart = y * w * 4;
      for (let x = 0; x < w; x++) {
        const o = rowStart + x * 4;
        const a = srcData[o + 3];
        if (a === 0) continue;
        dst[o] = srcData[o];
        dst[o + 1] = srcData[o + 1];
        dst[o + 2] = srcData[o + 2];
        dst[o + 3] = Math.round(a * weight);
      }
    }
    lctx.putImageData(out, 0, 0);
    return c;
  };

  // Overlapping feathered regions guarantee zero visible joint gaps when rotating bones
  const legs = makeLayer((y) => {
    if (y >= waistY + 2) return 1;
    return smoothstep01(waistY - feather * 1.35, waistY + 2, y);
  });

  const torso = makeLayer((y) => {
    const topFade =
      y >= neckY + 2 ? 1 : smoothstep01(neckY - feather * 1.1, neckY + 2, y);
    const botFade =
      y <= waistY - 2 ? 1 : 1 - smoothstep01(waistY - 2, waistY + feather * 1.15, y);
    return topFade * botFade;
  });

  const head = makeLayer((y) => {
    if (y <= neckY - 2) return 1;
    return 1 - smoothstep01(neckY - 2, neckY + feather * 1.25, y);
  });

  return { full: fullCanvas, legs, torso, head, w, h, neckY, waistY, pivotX };
}

function getKeyedComicSpriteRig(region: ComicSpriteRegion): KeyedSpriteRig | null {
  const cacheKey = `${region.sheetUrl}::${region.id}`;
  const cached = comicSpriteCache.get(cacheKey);
  if (cached) return cached;

  const img = getCachedImage(region.sheetUrl);
  if (!img) return null;

  const offscreen = document.createElement('canvas');
  offscreen.width = region.sw;
  offscreen.height = region.sh;
  const octx = offscreen.getContext('2d', { willReadFrequently: true });
  if (!octx) return null;

  octx.drawImage(
    img,
    region.sx,
    region.sy,
    region.sw,
    region.sh,
    0,
    0,
    region.sw,
    region.sh
  );

  if (!region.hasFullBackdrop) {
    keyWhitePaperEdges(octx, region.sw, region.sh);
  }

  const rig = region.hasFullBackdrop
    ? {
        full: offscreen,
        legs: offscreen,
        torso: offscreen,
        head: offscreen,
        w: region.sw,
        h: region.sh,
        neckY: Math.round(region.sh * region.headBottomRatio),
        waistY: Math.round(region.sh * region.torsoBottomRatio),
        pivotX: Math.round(region.sw * (region.pivotXRatio ?? 0.5)),
      }
    : buildThreeBoneRig(
        offscreen,
        region.headBottomRatio,
        region.torsoBottomRatio,
        region.pivotXRatio ?? 0.5
      );

  comicSpriteCache.set(cacheKey, rig);
  if (comicSpriteCache.size > 64) {
    const oldest = comicSpriteCache.keys().next().value;
    if (oldest) comicSpriteCache.delete(oldest);
  }
  return rig;
}

function getCustomImageCutoutRig(src: string): { isCutoutChar: boolean; rig?: KeyedSpriteRig } | null {
  const cached = customImageRigCache.get(src);
  if (cached) return cached;

  const img = getCachedImage(src);
  if (!img) return null;

  const maxSide = 640;
  const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(32, Math.round(img.naturalWidth * scale));
  const h = Math.max(32, Math.round(img.naturalHeight * scale));

  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0, w, h);

  // Sample outer 8 border points to check if image is a white/light-paper character reference
  const data = ctx.getImageData(0, 0, w, h).data;
  const pts = [
    [2, 2],
    [w - 3, 2],
    [2, h - 3],
    [w - 3, h - 3],
    [Math.floor(w / 2), 2],
    [Math.floor(w / 2), h - 3],
    [2, Math.floor(h / 2)],
    [w - 3, Math.floor(h / 2)],
  ];
  let brightCount = 0;
  for (const [px, py] of pts) {
    const o = (py * w + px) * 4;
    const r = data[o];
    const g = data[o + 1];
    const b = data[o + 2];
    const a = data[o + 3];
    if (a < 25 || (r >= 224 && g >= 224 && b >= 224 && Math.max(r, g, b) - Math.min(r, g, b) <= 30)) {
      brightCount++;
    }
  }

  if (brightCount >= 5) {
    keyWhitePaperEdges(ctx, w, h);
    const rig = buildThreeBoneRig(c, 0.3, 0.6, 0.5);
    const result = { isCutoutChar: true, rig };
    customImageRigCache.set(src, result);
    return result;
  }

  const result = { isCutoutChar: false };
  customImageRigCache.set(src, result);
  return result;
}

function drawSpriteFxOverlay(
  ctx: CanvasRenderingContext2D,
  drawW: number,
  targetH: number,
  time: number,
  accent: string,
  fxType?: string
) {
  if (!fxType || fxType === 'none') return;

  ctx.save();
  if (fxType === 'speed_lines') {
    ctx.strokeStyle = hexToRgba(accent, 0.48);
    ctx.lineWidth = Math.max(1.5, drawW * 0.012);
    for (let i = 0; i < 6; i++) {
      const yPos = -targetH * (0.16 + ((i * 0.14 + time * 0.15) % 0.72));
      const sweep = ((time * 2.8 + i * 0.37) % 1) * drawW * 1.4;
      const len = drawW * (0.35 + (i % 3) * 0.16);
      const sx = -drawW * 0.8 + sweep;
      ctx.globalAlpha = 0.25 + (1 - Math.abs(sweep / (drawW * 1.4) - 0.5) * 2) * 0.45;
      ctx.beginPath();
      ctx.moveTo(sx, yPos);
      ctx.lineTo(sx - len, yPos);
      ctx.stroke();
    }
  } else if (fxType === 'blue_aura' || fxType === 'lightning' || fxType === 'purple_aura') {
    const auraColor =
      fxType === 'purple_aura' ? '#A855F7' : fxType === 'lightning' ? '#38BDF8' : accent;
    const pulse = 0.55 + Math.sin(time * 7.5) * 0.25;
    const auraGrad = ctx.createRadialGradient(0, -targetH * 0.52, drawW * 0.08, 0, -targetH * 0.52, drawW * 0.75);
    auraGrad.addColorStop(0, hexToRgba(auraColor, 0.28 * pulse));
    auraGrad.addColorStop(1, hexToRgba(auraColor, 0));
    ctx.fillStyle = auraGrad;
    ctx.beginPath();
    ctx.ellipse(0, -targetH * 0.52, drawW * 0.75, targetH * 0.58, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rising plasma motes & electric crackles
    for (let i = 0; i < 7; i++) {
      const life = (time * 1.3 + i * 0.23) % 1;
      const mx = Math.sin(i * 2.1 + time * 3.5) * drawW * 0.38;
      const my = -targetH * (0.1 + life * 0.88);
      ctx.fillStyle = hexToRgba(auraColor, (1 - life) * 0.75);
      ctx.beginPath();
      ctx.arc(mx, my, Math.max(1.5, drawW * 0.015 * (1 - life * 0.5)), 0, Math.PI * 2);
      ctx.fill();
    }

    if (fxType === 'lightning') {
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.85)';
      ctx.lineWidth = Math.max(1.4, drawW * 0.01);
      for (let b = 0; b < 2; b++) {
        const phase = Math.floor(time * 12) + b * 7;
        const bx = (seeded(phase) - 0.5) * drawW * 0.7;
        const by = -targetH * (0.2 + seeded(phase + 2) * 0.6);
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + (seeded(phase + 3) - 0.5) * 26, by - 18);
        ctx.lineTo(bx + (seeded(phase + 4) - 0.5) * 30, by - 36);
        ctx.stroke();
      }
    }
  } else if (fxType === 'fire_aura') {
    for (let i = 0; i < 10; i++) {
      const life = (time * 1.45 + i * 0.19) % 1;
      const ex = Math.sin(i * 1.9 + time * 4) * drawW * 0.42;
      const ey = -targetH * (0.08 + life * 0.92);
      ctx.fillStyle = life < 0.4 ? `rgba(251, 146, 60, ${1 - life})` : `rgba(239, 68, 68, ${(1 - life) * 0.9})`;
      ctx.beginPath();
      ctx.arc(ex, ey, Math.max(1.6, drawW * 0.02 * (1 - life * 0.6)), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (fxType === 'dust_impact') {
    for (let i = 0; i < 6; i++) {
      const life = (time * 1.6 + i * 0.17) % 1;
      const side = i % 2 === 0 ? -1 : 1;
      const dx = side * drawW * (0.14 + life * 0.42);
      const dy = -Math.sin(life * Math.PI) * targetH * 0.08;
      ctx.fillStyle = `rgba(226, 232, 240, ${(1 - life) * 0.34})`;
      ctx.beginPath();
      ctx.arc(dx, dy, drawW * (0.03 + life * 0.045), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (fxType === 'screen_glow') {
    const flicker = 0.42 + Math.sin(time * 9.5) * 0.14 + Math.cos(time * 14) * 0.08;
    const glow = ctx.createRadialGradient(drawW * 0.06, -targetH * 0.42, 4, drawW * 0.06, -targetH * 0.42, drawW * 0.55);
    glow.addColorStop(0, `rgba(56, 189, 248, ${flicker * 0.48})`);
    glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-drawW * 0.6, -targetH, drawW * 1.2, targetH);
  }
  ctx.restore();
}

function drawPuppetRiggedSprite(
  ctx: CanvasRenderingContext2D,
  rig: KeyedSpriteRig,
  drawW: number,
  targetH: number,
  time: number,
  accent: string,
  opts: CharacterRigOptions,
  rigMode: string,
  fxType?: string
) {
  const facingDir = opts.facing === 'left' ? -1 : 1;
  const pose = opts.pose === 'auto' || !opts.pose ? 'standing_idle' : opts.pose;
  const expr = opts.expression || 'determined';
  const isSpeaking = expr === 'talking' || pose === 'explaining';
  const talkBeat = isSpeaking ? Math.sin(time * 8.6) * 0.5 + Math.sin(time * 13.4) * 0.3 : 0;

  const scaleXRatio = drawW / rig.w;
  const scaleYRatio = targetH / rig.h;
  const waistCanvasY = -targetH + rig.waistY * scaleYRatio;
  const neckCanvasY = -targetH + rig.neckY * scaleYRatio;
  const pivotCanvasX = -drawW / 2 + rig.pivotX * scaleXRatio;

  // Compute true multi-bone kinematics per rig mode
  const breathe = Math.sin(time * 2.15);
  let rootX = 0;
  let rootY = 0;
  let legScaleX = 1;
  let legScaleY = 1;
  let legSkewX = 0;
  let torsoRot = 0;
  let torsoScaleX = 1;
  let torsoScaleY = 1;
  let headRot = 0;
  let headOffsetX = 0;
  let headOffsetY = 0;
  let headScaleX = 1;
  let headScaleY = 1;

  if (rigMode === 'action') {
    const isFast =
      fxType === 'speed_lines' || pose === 'walking' || pose === 'reaching_up';
    const freq = isFast ? 7.4 : 4.8;
    const stride = Math.sin(time * freq);
    const bounce = Math.abs(Math.sin(time * freq));
    rootX = Math.sin(time * freq * 0.5) * drawW * 0.018;
    rootY = -bounce * targetH * (fxType === 'speed_lines' ? 0.055 : 0.032);
    legScaleY = 1 - bounce * 0.045;
    legScaleX = 1 + bounce * 0.025;
    legSkewX = stride * (fxType === 'speed_lines' ? 0.11 : 0.065);
    torsoRot = 0.045 + Math.cos(time * freq) * 0.05 + talkBeat * 0.015;
    torsoScaleY = 1 + breathe * 0.024 + bounce * 0.02;
    torsoScaleX = 1 - breathe * 0.016;
    headRot = -Math.cos(time * freq) * 0.038 + Math.sin(time * 1.9) * 0.03 + talkBeat * 0.025;
    headOffsetY = Math.sin(time * freq * 2) * targetH * 0.008;
    headScaleY = 1 + Math.abs(talkBeat) * 0.022;
  } else if (rigMode === 'sitting') {
    rootX = 0;
    rootY = 0;
    legScaleY = 1;
    torsoRot = Math.sin(time * 1.25) * 0.028 + talkBeat * 0.016;
    torsoScaleY = 1 + breathe * 0.026;
    torsoScaleX = 1 - breathe * 0.016;
    headRot = Math.sin(time * 0.9) * 0.055 + talkBeat * 0.03;
    headOffsetY = breathe * targetH * 0.006;
    headScaleY = 1 + Math.abs(talkBeat) * 0.02;
  } else if (rigMode === 'lying') {
    torsoScaleY = 1 + breathe * 0.03;
    torsoScaleX = 1 - breathe * 0.012;
    headRot = Math.sin(time * 0.85) * 0.04 + talkBeat * 0.022;
    headOffsetY = breathe * targetH * 0.008;
  } else if (rigMode === 'closeup_head') {
    const tremor = expr === 'sad' ? Math.sin(time * 18) * 0.015 : 0;
    torsoScaleY = 1 + breathe * 0.02;
    headRot = Math.sin(time * 1.1) * 0.065 + talkBeat * 0.035 + tremor;
    headOffsetY = breathe * targetH * 0.012 - Math.abs(talkBeat) * targetH * 0.014;
    headScaleY = 1 + Math.abs(talkBeat) * 0.03;
    headScaleX = 1 - Math.abs(talkBeat) * 0.018;
  } else {
    // 'standing'
    rootX = Math.sin(time * 1.15) * drawW * 0.014;
    legScaleY = 1 + Math.sin(time * 2.3) * 0.014;
    legSkewX = Math.sin(time * 1.15) * 0.018;
    torsoRot = Math.sin(time * 1.15) * 0.032 + talkBeat * 0.02;
    torsoScaleY = 1 + breathe * 0.024;
    torsoScaleX = 1 - breathe * 0.015;
    headRot = Math.sin(time * 0.92) * 0.055 + talkBeat * 0.032;
    headOffsetX = Math.sin(time * 1.15) * drawW * 0.008;
    headOffsetY = breathe * targetH * 0.005 - Math.abs(talkBeat) * targetH * 0.008;
    headScaleY = 1 + Math.abs(talkBeat) * 0.02;
  }

  ctx.save();
  // Grounded contact shadow (stays at ground y=0, pulses cleanly with hops)
  if (rigMode !== 'closeup_head') {
    const shadowScale = 1 - Math.min(0.28, Math.abs(rootY) / (targetH * 0.16));
    ctx.fillStyle = 'rgba(0, 0, 0, 0.56)';
    ctx.beginPath();
    ctx.ellipse(
      rootX * 0.5,
      2,
      Math.max(26, drawW * 0.34 * shadowScale),
      Math.max(5, targetH * 0.04 * shadowScale),
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }

  ctx.scale(facingDir, 1);

  // Subtle rim aura behind hero
  ctx.shadowColor = hexToRgba(accent, 0.38);
  ctx.shadowBlur = Math.max(10, drawW * 0.11);

  // Bone 1: Lower Body / Legs anchored at ground contact (0, 0)
  ctx.save();
  ctx.translate(rootX, rootY);
  ctx.transform(legScaleX, 0, legSkewX, legScaleY, 0, 0);
  ctx.drawImage(rig.legs, -drawW / 2, -targetH, drawW, targetH);
  ctx.restore();

  // Bone 2: Torso & Arms pivoting from Waist (rootX + pivotCanvasX, rootY + waistCanvasY * legScaleY)
  ctx.save();
  const hipFollowX = legSkewX * waistCanvasY * 0.35;
  ctx.translate(rootX + pivotCanvasX + hipFollowX, rootY + waistCanvasY * legScaleY);
  ctx.rotate(torsoRot);
  ctx.scale(torsoScaleX, torsoScaleY);
  ctx.drawImage(
    rig.torso,
    -drawW / 2 - pivotCanvasX,
    -targetH - waistCanvasY,
    drawW,
    targetH
  );

  // Bone 3: Head pivoting independently from Neck (pivotCanvasX, neckCanvasY)
  const localNeckY = neckCanvasY - waistCanvasY;
  ctx.translate(headOffsetX, localNeckY + headOffsetY);
  ctx.rotate(headRot);
  ctx.scale(headScaleX, headScaleY);
  ctx.drawImage(
    rig.head,
    -drawW / 2 - pivotCanvasX,
    -targetH - neckCanvasY,
    drawW,
    targetH
  );
  ctx.restore();

  ctx.shadowBlur = 0;

  // Dynamic Energy / Speed / Dust FX Overlay
  drawSpriteFxOverlay(ctx, drawW, targetH, time, accent, fxType);
  ctx.restore();
}

function drawComicSpriteHero(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  charScale: number,
  time: number,
  accent: string,
  opts: CharacterRigOptions
): boolean {
  const region = resolveComicSpriteForScene(
    opts.spritePoseId,
    opts.pose === 'closeup_head' ? undefined : opts.pose,
    opts.expression,
    opts.archetype
  );
  const rig = getKeyedComicSpriteRig(region);
  if (!rig) return false;

  const targetH = region.hasFullBackdrop
    ? 200 * charScale
    : region.rigMode === 'closeup_head'
    ? 172 * charScale
    : 184 * charScale;
  const aspect = region.sw / region.sh;
  const drawW = targetH * aspect;
  const facingDir = opts.facing === 'left' ? -1 : 1;

  ctx.save();
  ctx.translate(x, y);

  if (region.hasFullBackdrop) {
    // 2.5D animated cinema card: Ken Burns drift + light beam sweep + aura particles
    const cardW = Math.min(278 * charScale, drawW * 1.08);
    const cardH = cardW / aspect;
    const cardX = -cardW / 2;
    const floatY = Math.sin(time * 1.9) * 3.2 * charScale;
    const cardY = -cardH + 8 * charScale + floatY;
    const kbScale = 1.04 + (Math.sin(time * 0.9) * 0.5 + 0.5) * 0.08;
    const kbPanX = Math.sin(time * 0.65) * cardW * 0.025;
    const kbPanY = Math.cos(time * 0.55) * cardH * 0.02;

    ctx.shadowColor = hexToRgba(accent, 0.45);
    ctx.shadowBlur = 24 * charScale;
    ctx.beginPath();
    ctx.roundRect(cardX, cardY, cardW, cardH, 14 * charScale);
    ctx.save();
    ctx.clip();
    ctx.translate(kbPanX, cardY + cardH / 2 + kbPanY);
    ctx.scale(facingDir * kbScale, kbScale);
    ctx.drawImage(rig.full, -cardW / 2, -cardH / 2, cardW, cardH);

    // Sweeping diagonal rim-light reflection across the card
    const sweepPos = ((time * 0.28) % 2) - 0.5;
    const beam = ctx.createLinearGradient(
      sweepPos * cardW,
      -cardH / 2,
      sweepPos * cardW + cardW * 0.36,
      cardH / 2
    );
    beam.addColorStop(0, 'rgba(255,255,255,0)');
    beam.addColorStop(0.5, hexToRgba(accent, 0.16));
    beam.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = beam;
    ctx.fillRect(-cardW, -cardH, cardW * 2, cardH * 2);
    ctx.restore();
    ctx.shadowBlur = 0;

    // Live foreground particles over card frame
    ctx.save();
    ctx.translate(0, cardY + cardH);
    drawSpriteFxOverlay(ctx, cardW, cardH, time, accent, region.fxType || 'blue_aura');
    ctx.restore();

    ctx.strokeStyle = hexToRgba(accent, 0.58);
    ctx.lineWidth = 2 * charScale;
    ctx.beginPath();
    ctx.roundRect(cardX, cardY, cardW, cardH, 14 * charScale);
    ctx.stroke();
  } else {
    drawPuppetRiggedSprite(
      ctx,
      rig,
      drawW,
      targetH,
      time,
      accent,
      opts,
      region.rigMode,
      region.fxType
    );
  }

  ctx.restore();
  return true;
}

/**
 * Hierarchical articulated IK/FK skeleton + facial rig for the round-head black hoodie character.
 * Origin (x, y) is the character's ground contact center.
 */
function drawHoodieHero(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  charScale: number,
  time: number,
  accent: string,
  options: CharacterRigOptions | 'crossed' | 'walking' | 'sitting' | 'closeup_head' = {}
) {
  // Global subject framing: enlarge the character so it reads as the main
  // on-screen subject instead of a tiny distant figure in 16:9 compositions.
  // All poses and character styles share this multiplier.
  charScale *= 2.75;

  const opts: CharacterRigOptions =
    typeof options === 'string'
      ? {
          pose:
            options === 'crossed'
              ? 'crossed_arms'
              : options === 'sitting'
              ? 'sitting_deep'
              : options,
        }
      : options;

  if (opts.style === 'comic_hoodie') {
    if (drawComicSpriteHero(ctx, x, y, charScale, time, accent, opts)) {
      return;
    }
  }

  const pose = opts.pose === 'auto' || !opts.pose ? 'standing_idle' : opts.pose;
  const expression: CharacterExpression =
    opts.expression ||
    (pose === 'explaining' ? 'talking' : pose === 'thinking' ? 'thoughtful' : 'determined');
  const facingDir = opts.facing === 'left' ? -1 : 1;
  const isTurned = opts.facing === 'left' || opts.facing === 'right';

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(charScale * facingDir, charScale);

  const breathe = Math.sin(time * 2.2) * 1.5;
  const cyclePos = (time * 0.31) % 1;
  const blinkAmount = cyclePos > 0.92 ? Math.sin(((cyclePos - 0.92) / 0.08) * Math.PI) : 0;

  // Spine & Root Rig
  let pelvisX = 0;
  let pelvisY = -63.5;
  let torsoLean = 0;
  let headTilt = 0;
  let headShiftY = 0;

  // Foot IK Targets (grounded at y = -5)
  let lFootTarget = { x: -12, y: -5 };
  let rFootTarget = { x: 12, y: -5 };
  let lFootAngle = 0;
  let rFootAngle = 0;
  let lLegBend: 1 | -1 = 1;
  let rLegBend: 1 | -1 = -1;

  // Hand Styles
  let lHandStyle: 'open' | 'fist' | 'point' = 'open';
  let rHandStyle: 'open' | 'fist' | 'point' = 'open';

  if (pose === 'standing_idle') {
    pelvisX = Math.sin(time * 1.1) * 1.5;
    pelvisY = -63.5 + breathe * 0.4;
    torsoLean = Math.sin(time * 1.1) * 0.025;
    headTilt = Math.sin(time * 0.85) * 0.04;
  } else if (pose === 'walking') {
    const walkPhase = time * 5.0;
    const stride = Math.sin(walkPhase);
    const liftL = Math.max(0, Math.cos(walkPhase));
    const liftR = Math.max(0, -Math.cos(walkPhase));
    pelvisY = -61.5 - Math.abs(stride) * 3;
    torsoLean = 0.08;
    headTilt = -0.04 + Math.sin(walkPhase * 2) * 0.02;

    lFootTarget = {
      x: -5 + stride * 19,
      y: -5 - liftL * 11,
    };
    rFootTarget = {
      x: 5 - stride * 19,
      y: -5 - liftR * 11,
    };
    lFootAngle = liftL * 0.22 - stride * 0.14;
    rFootAngle = liftR * 0.22 + stride * 0.14;
    lLegBend = -1;
    rLegBend = -1;
  } else if (pose === 'crossed_arms') {
    pelvisX = Math.sin(time * 0.9) * 1.2;
    pelvisY = -63.5 + breathe * 0.35;
    headTilt = Math.sin(time * 0.7) * 0.025;
    lFootTarget = { x: -14, y: -5 };
    rFootTarget = { x: 14, y: -5 };
  } else if (pose === 'thinking') {
    pelvisX = -1.5;
    pelvisY = -63.5 + breathe * 0.3;
    torsoLean = -0.02;
    headTilt = 0.11 + Math.sin(time * 0.9) * 0.03;
    rHandStyle = 'fist';
  } else if (pose === 'explaining') {
    pelvisY = -63.5 + breathe * 0.45;
    torsoLean = 0.04 + Math.sin(time * 3.4) * 0.025;
    headTilt = Math.cos(time * 2.7) * 0.055;
  } else if (pose === 'phone_scroll') {
    pelvisY = -61 + breathe * 0.25;
    torsoLean = 0.18;
    headTilt = 0.25 + Math.sin(time * 1.5) * 0.03;
    headShiftY = 2;
    lFootTarget = { x: -10, y: -5 };
    rFootTarget = { x: 12, y: -5 };
    lLegBend = -1;
    rLegBend = -1;
    rHandStyle = 'point';
  } else if (pose === 'sitting_deep') {
    pelvisX = -4;
    pelvisY = -35 + breathe * 0.35;
    torsoLean = 0.2;
    headTilt = 0.15 + Math.sin(time * 0.8) * 0.03;
    lFootTarget = { x: 11, y: -5 };
    rFootTarget = { x: 22, y: -5 };
    lLegBend = -1;
    rLegBend = -1;
  } else if (pose === 'reaching_up') {
    pelvisY = -63.5 + breathe * 0.4;
    torsoLean = -0.05;
    headTilt = -0.14;
    rHandStyle = 'open';
  }

  // Spine & Rotated Torso Attachment Points
  const torsoLen = 50;
  const cosT = Math.cos(torsoLean);
  const sinT = Math.sin(torsoLean);
  const toWorldTorso = (lx: number, ly: number) => ({
    x: pelvisX + lx * cosT - ly * sinT,
    y: pelvisY + lx * sinT + ly * cosT,
  });

  const shoulderCenter =
    pose === 'closeup_head' ? { x: 0, y: 20 } : toWorldTorso(0, -torsoLen + breathe * 0.5);
  const headX = pose === 'closeup_head' ? 0 : shoulderCenter.x + Math.sin(headTilt) * 7;
  const headY = pose === 'closeup_head' ? -10 : shoulderCenter.y - 29 + headShiftY;

  if (pose !== 'closeup_head') {
    // Ground contact shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.beginPath();
    ctx.ellipse(
      pose === 'sitting_deep' ? 5 : pelvisX,
      2,
      pose === 'sitting_deep' ? 38 : 34,
      7,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();

    // Solve 2-Bone IK for both legs (Thigh = 30, Calf = 29)
    const hipL = toWorldTorso(-9, 1);
    const hipR = toWorldTorso(9, 1);
    const legL = solveTwoBoneIK(hipL.x, hipL.y, lFootTarget.x, lFootTarget.y, 30, 29, lLegBend);
    const legR = solveTwoBoneIK(hipR.x, hipR.y, rFootTarget.x, rFootTarget.y, 30, 29, rLegBend);

    const isDirectionalStance =
      pose === 'walking' || pose === 'sitting_deep' || pose === 'phone_scroll';

    const styleMode = opts.style || 'hoodie_hero';
    const legPalette =
      styleMode === 'trench_detective'
        ? '#1C1922'
        : styleMode === 'geometric_astronaut'
        ? '#263449'
        : styleMode === 'sketch_pencil'
        ? '#E5E7EB'
        : '#131620';
    const armBackPalette =
      styleMode === 'trench_detective'
        ? '#25212B'
        : styleMode === 'geometric_astronaut'
        ? '#1E293B'
        : styleMode === 'sketch_pencil'
        ? '#F1F5F9'
        : '#141721';

    // Draw Left Leg seamlessly
    drawArticulatedLimb(ctx, hipL.x, hipL.y, legL.jx, legL.jy, legL.ex, legL.ey, 8.2, 6.8, 5.8, legPalette);
    drawSneakerFoot(ctx, legL.ex, legL.ey + 4, lFootAngle, isDirectionalStance ? 1 : -1);

    // Draw Right Leg seamlessly
    drawArticulatedLimb(ctx, hipR.x, hipR.y, legR.jx, legR.jy, legR.ex, legR.ey, 8.2, 6.8, 5.8, legPalette);
    drawSneakerFoot(ctx, legR.ex, legR.ey + 4, rFootAngle, 1);

    // Rotated Shoulder Origins
    const shL = toWorldTorso(-21, -torsoLen + 9 + breathe * 0.5);
    const shR = toWorldTorso(21, -torsoLen + 9 + breathe * 0.5);

    // Hand IK Targets & Anatomically Verified Elbow Bend Directions
    let lHandTarget = { x: shL.x - 5, y: shL.y + 42 };
    let rHandTarget = { x: shR.x + 5, y: shR.y + 42 };
    let lElbowBend: 1 | -1 = 1;
    let rElbowBend: 1 | -1 = -1;

    if (pose === 'standing_idle') {
      const sway = Math.sin(time * 1.3) * 2.5;
      lHandTarget = { x: shL.x - 5 + sway, y: shL.y + 42 };
      rHandTarget = { x: shR.x + 5 + sway, y: shR.y + 42 };
      lElbowBend = 1;
      rElbowBend = -1;
    } else if (pose === 'walking') {
      const stride = Math.sin(time * 5.0);
      lHandTarget = { x: shL.x - stride * 18, y: shL.y + 40 - Math.abs(stride) * 4 };
      rHandTarget = { x: shR.x + stride * 18, y: shR.y + 40 - Math.abs(stride) * 4 };
      lElbowBend = 1;
      rElbowBend = 1;
    } else if (pose === 'crossed_arms') {
      lHandTarget = { x: shoulderCenter.x + 10, y: shoulderCenter.y + 26 };
      rHandTarget = { x: shoulderCenter.x - 10, y: shoulderCenter.y + 24 };
      lElbowBend = 1;
      rElbowBend = -1;
    } else if (pose === 'thinking') {
      lHandTarget = { x: shoulderCenter.x + 4, y: shoulderCenter.y + 24 };
      rHandTarget = { x: headX + 4, y: headY + 27 };
      lElbowBend = 1;
      rElbowBend = -1;
    } else if (pose === 'explaining') {
      const g1 = Math.sin(time * 3.4);
      const g2 = Math.cos(time * 2.7);
      lHandTarget = { x: shL.x - 16 + g1 * 7, y: shL.y + 14 + g2 * 6 };
      rHandTarget = { x: shR.x + 16 + g2 * 7, y: shR.y + 14 - g1 * 6 };
      lElbowBend = -1;
      rElbowBend = 1;
    } else if (pose === 'phone_scroll') {
      const scrollY = Math.sin(time * 4.5) * 2.2;
      lHandTarget = { x: shoulderCenter.x + 22, y: shoulderCenter.y + 25 };
      rHandTarget = { x: shoulderCenter.x + 24, y: shoulderCenter.y + 20 + scrollY };
      lElbowBend = 1;
      rElbowBend = 1;
    } else if (pose === 'sitting_deep') {
      lHandTarget = { x: legL.jx - 4, y: legL.jy - 4 };
      rHandTarget = { x: legR.jx - 4, y: legR.jy - 3 };
      lElbowBend = 1;
      rElbowBend = 1;
    } else if (pose === 'reaching_up') {
      lHandTarget = { x: shL.x - 6, y: shL.y + 41 };
      rHandTarget = {
        x: shR.x + 16 + Math.sin(time * 1.8) * 3,
        y: shR.y - 36 + Math.cos(time * 1.8) * 2,
      };
      lElbowBend = 1;
      rElbowBend = 1;
    }

    const armL = solveTwoBoneIK(shL.x, shL.y, lHandTarget.x, lHandTarget.y, 24.5, 24, lElbowBend);
    const armR = solveTwoBoneIK(shR.x, shR.y, rHandTarget.x, rHandTarget.y, 24.5, 24, rElbowBend);

    // Draw Left Arm behind torso (unless crossed_arms or phone_scroll where it reaches across front)
    if (pose !== 'crossed_arms' && pose !== 'phone_scroll') {
      drawArticulatedLimb(ctx, shL.x, shL.y, armL.jx, armL.jy, armL.ex, armL.ey, 7, 5.8, 5, armBackPalette);
      drawHand(ctx, armL.ex, armL.ey, armL.endAngle, lHandStyle);
    }

    // Neck Bridge (prevents any gap between collar and head)
    drawLimbSegment(ctx, shoulderCenter.x, shoulderCenter.y + 2, headX, headY + 16, 10, 8.5, armBackPalette);

    // Articulated Torso Styled by Character Archetype
    ctx.save();
    ctx.translate(pelvisX, pelvisY);
    ctx.rotate(torsoLean);
    ctx.fillStyle =
      styleMode === 'trench_detective'
        ? '#2B2632'
        : styleMode === 'geometric_astronaut'
        ? '#1E293B'
        : styleMode === 'sketch_pencil'
        ? '#F8FAFC'
        : '#181C26';
    ctx.strokeStyle = '#07080B';
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    if (styleMode === 'trench_detective') {
      // Flared trench coat hem
      ctx.moveTo(-26, 22);
      ctx.lineTo(-24, -torsoLen + 4 + breathe * 0.5);
      ctx.quadraticCurveTo(0, -torsoLen - 6 + breathe * 0.5, 24, -torsoLen + 4 + breathe * 0.5);
      ctx.lineTo(26, 22);
    } else {
      ctx.moveTo(-20, 4);
      ctx.lineTo(-25, -torsoLen + 4 + breathe * 0.5);
      ctx.quadraticCurveTo(0, -torsoLen - 6 + breathe * 0.5, 25, -torsoLen + 4 + breathe * 0.5);
      ctx.lineTo(20, 4);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Accent rim light along shoulders
    ctx.strokeStyle = hexToRgba(accent, 0.55);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-23, -torsoLen + 6 + breathe * 0.5);
    ctx.quadraticCurveTo(0, -torsoLen - 4 + breathe * 0.5, 23, -torsoLen + 6 + breathe * 0.5);
    ctx.stroke();

    if (styleMode === 'trench_detective') {
      // Upturned detective collar & belt
      ctx.fillStyle = '#19161E';
      ctx.beginPath();
      ctx.moveTo(-18, -torsoLen + 2);
      ctx.lineTo(-7, -torsoLen + 18);
      ctx.lineTo(0, -torsoLen + 8);
      ctx.lineTo(7, -torsoLen + 18);
      ctx.lineTo(18, -torsoLen + 2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = hexToRgba(accent, 0.6);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-22, -4);
      ctx.lineTo(22, -4);
      ctx.stroke();
    } else if (styleMode === 'sketch_pencil') {
      // Hand-drawn ink cross-hatch shading strokes
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
      ctx.lineWidth = 1.4;
      for (let hIdx = -16; hIdx <= 14; hIdx += 6) {
        ctx.beginPath();
        ctx.moveTo(hIdx, -torsoLen + 14);
        ctx.lineTo(hIdx + 5, -4);
        ctx.stroke();
      }
    } else if (styleMode === 'geometric_astronaut') {
      // Tech suit chest panel & glowing core strip
      ctx.fillStyle = '#0F172A';
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.6;
      ctx.fillRect(-11, -torsoLen + 14, 22, 18);
      ctx.strokeRect(-11, -torsoLen + 14, 22, 18);
      ctx.fillStyle = accent;
      ctx.fillRect(-6, -torsoLen + 20, 12, 4);
    } else {
      // Classic hoodie zip line, collar & drawstrings
      ctx.strokeStyle = '#090B10';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(0, -torsoLen + 8);
      ctx.lineTo(0, 2);
      ctx.stroke();

      ctx.fillStyle = '#12151E';
      ctx.strokeStyle = '#07080B';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(0, -torsoLen + 2 + breathe * 0.5, 20, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      const stringSway = Math.sin(time * 2.8) * 1.8 - torsoLean * 12;
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-6, -torsoLen + 6 + breathe * 0.5);
      ctx.quadraticCurveTo(-7 + stringSway * 0.5, -torsoLen + 15, -7 + stringSway, -torsoLen + 24);
      ctx.moveTo(6, -torsoLen + 6 + breathe * 0.5);
      ctx.quadraticCurveTo(7 + stringSway * 0.5, -torsoLen + 15, 7 + stringSway, -torsoLen + 24);
      ctx.stroke();
    }
    ctx.restore();

    // Left Arm in front of torso for crossed_arms / phone_scroll
    if (pose === 'crossed_arms' || pose === 'phone_scroll') {
      drawArticulatedLimb(ctx, shL.x, shL.y, armL.jx, armL.jy, armL.ex, armL.ey, 7, 5.8, 5, '#171B26');
      drawHand(ctx, armL.ex, armL.ey, armL.endAngle, lHandStyle);
    }

    // Glowing Phone Prop held cleanly in hands with light beam cone
    if (pose === 'phone_scroll') {
      ctx.save();
      ctx.translate(armL.ex + 4, armL.ey - 9);
      ctx.rotate(-0.28);
      const cone = ctx.createLinearGradient(0, 0, -82, -32);
      cone.addColorStop(0, hexToRgba(accent, 0.52));
      cone.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = cone;
      ctx.beginPath();
      ctx.moveTo(-2, -13);
      ctx.lineTo(-82, -55);
      ctx.lineTo(-82, 22);
      ctx.lineTo(-2, 13);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#E0F2FE';
      ctx.strokeStyle = '#07080B';
      ctx.lineWidth = 1.6;
      ctx.shadowColor = accent;
      ctx.shadowBlur = 16;
      ctx.fillRect(-3, -14, 6, 28);
      ctx.shadowBlur = 0;
      ctx.strokeRect(-3, -14, 6, 28);
      ctx.restore();
    }

    // Right Arm (Foreground)
    const armFrontPalette =
      styleMode === 'trench_detective'
        ? '#322C3A'
        : styleMode === 'geometric_astronaut'
        ? '#263449'
        : styleMode === 'sketch_pencil'
        ? '#F8FAFC'
        : '#1C202B';
    drawArticulatedLimb(ctx, shR.x, shR.y, armR.jx, armR.jy, armR.ex, armR.ey, 7, 5.8, 5, armFrontPalette);
    drawHand(ctx, armR.ex, armR.ey, armR.endAngle, rHandStyle);
  }

  // Head & Facial Expression Rig
  const headStyle = opts.style || 'hoodie_hero';
  const headR = pose === 'closeup_head' ? 46 : 30;
  const eyeScale = pose === 'closeup_head' ? 1.45 : 1;

  ctx.save();
  ctx.translate(headX, headY);
  ctx.rotate(headTilt);

  // Subtle rim aura
  ctx.shadowColor = hexToRgba(accent, 0.42);
  ctx.shadowBlur = 16;

  ctx.fillStyle = '#F8FAFC';
  ctx.strokeStyle = '#07080B';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(0, 0, headR, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.stroke();

  // Comic shading crescent
  ctx.fillStyle = 'rgba(148, 163, 184, 0.25)';
  ctx.beginPath();
  ctx.arc(0, 0, headR - 2, Math.PI * 0.58, Math.PI * 1.42);
  ctx.fill();

  // Facial Rig: Gaze & Blink
  const gazeX =
    (isTurned ? 2.2 : 0) +
    (expression === 'thoughtful' ? 2.4 : 0) +
    Math.sin(time * 0.7) * 0.6;
  const gazeY =
    (pose === 'phone_scroll' ? 2.4 : expression === 'thoughtful' ? -1.8 : 0) +
    (expression === 'sad' ? 1.5 : 0);

  const eyeY = 2 * eyeScale;
  const eyeSpacing = (isTurned ? 9.5 : 11) * eyeScale;
  const eyeOffsetX = isTurned ? 3 * eyeScale : 0;

  if (blinkAmount > 0.45) {
    ctx.strokeStyle = '#07080B';
    ctx.lineWidth = 2.5 * eyeScale;
    ctx.beginPath();
    ctx.moveTo(eyeOffsetX - eyeSpacing - 5 * eyeScale, eyeY);
    ctx.lineTo(eyeOffsetX - eyeSpacing + 5 * eyeScale, eyeY);
    ctx.moveTo(eyeOffsetX + eyeSpacing - 5 * eyeScale, eyeY);
    ctx.lineTo(eyeOffsetX + eyeSpacing + 5 * eyeScale, eyeY);
    ctx.stroke();
  } else {
    const openH = Math.max(0.25, 1 - blinkAmount * 1.5);
    [-1, 1].forEach((side) => {
      const ex = eyeOffsetX + side * eyeSpacing;
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#07080B';
      ctx.lineWidth = 2 * eyeScale;
      ctx.beginPath();
      ctx.ellipse(ex, eyeY, 5.2 * eyeScale, 6.2 * eyeScale * openH, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#07080B';
      ctx.beginPath();
      ctx.ellipse(
        ex + gazeX * eyeScale,
        eyeY + gazeY * eyeScale,
        3 * eyeScale,
        4.1 * eyeScale * openH,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(
        ex + (gazeX - 1.1) * eyeScale,
        eyeY + (gazeY - 1.6) * eyeScale,
        1.35 * eyeScale,
        0,
        Math.PI * 2
      );
      ctx.fill();
    });
  }

  // Eyebrow Rig by Expression
  ctx.strokeStyle = '#07080B';
  ctx.lineWidth = 2.8 * eyeScale;
  ctx.lineCap = 'round';
  const browLift = expression === 'talking' ? Math.sin(time * 6) * 1.5 * eyeScale : 0;

  ctx.beginPath();
  if (expression === 'sad') {
    ctx.moveTo(eyeOffsetX - eyeSpacing - 6 * eyeScale, eyeY - 7 * eyeScale);
    ctx.lineTo(eyeOffsetX - eyeSpacing + 5 * eyeScale, eyeY - 10 * eyeScale);
    ctx.moveTo(eyeOffsetX + eyeSpacing + 6 * eyeScale, eyeY - 7 * eyeScale);
    ctx.lineTo(eyeOffsetX + eyeSpacing - 5 * eyeScale, eyeY - 10 * eyeScale);
  } else if (expression === 'calm' || expression === 'smiling') {
    ctx.moveTo(eyeOffsetX - eyeSpacing - 5.5 * eyeScale, eyeY - 9 * eyeScale);
    ctx.lineTo(eyeOffsetX - eyeSpacing + 5.5 * eyeScale, eyeY - 9 * eyeScale);
    ctx.moveTo(eyeOffsetX + eyeSpacing - 5.5 * eyeScale, eyeY - 9 * eyeScale);
    ctx.lineTo(eyeOffsetX + eyeSpacing + 5.5 * eyeScale, eyeY - 9 * eyeScale);
  } else if (expression === 'thoughtful') {
    ctx.moveTo(eyeOffsetX - eyeSpacing - 6 * eyeScale, eyeY - 9 * eyeScale);
    ctx.lineTo(eyeOffsetX - eyeSpacing + 5 * eyeScale, eyeY - 8 * eyeScale);
    ctx.moveTo(eyeOffsetX + eyeSpacing - 5 * eyeScale, eyeY - 11.5 * eyeScale);
    ctx.lineTo(eyeOffsetX + eyeSpacing + 6 * eyeScale, eyeY - 9.5 * eyeScale);
  } else {
    ctx.moveTo(eyeOffsetX - eyeSpacing - 7 * eyeScale, eyeY - 10 * eyeScale - browLift);
    ctx.lineTo(eyeOffsetX - eyeSpacing + 5 * eyeScale, eyeY - 6.5 * eyeScale - browLift * 0.4);
    ctx.moveTo(eyeOffsetX + eyeSpacing + 7 * eyeScale, eyeY - 10 * eyeScale - browLift);
    ctx.lineTo(eyeOffsetX + eyeSpacing - 5 * eyeScale, eyeY - 6.5 * eyeScale - browLift * 0.4);
  }
  ctx.stroke();

  // Mouth / Lip-Sync Rig by Expression
  ctx.lineWidth = 2.2 * eyeScale;
  const mouthX = eyeOffsetX;
  const mouthY = 15.5 * eyeScale;

  if (expression === 'talking') {
    const speakOpen = Math.abs(Math.sin(time * 9.5)) * 4.2 * eyeScale;
    ctx.fillStyle = '#07080B';
    ctx.beginPath();
    ctx.ellipse(
      mouthX,
      mouthY,
      4.8 * eyeScale,
      Math.max(1.2 * eyeScale, speakOpen),
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
  } else if (expression === 'smiling') {
    ctx.beginPath();
    ctx.arc(mouthX, mouthY - 3 * eyeScale, 6.5 * eyeScale, Math.PI * 0.18, Math.PI * 0.82);
    ctx.stroke();
  } else if (expression === 'calm' || expression === 'thoughtful') {
    ctx.beginPath();
    ctx.moveTo(mouthX - 4.5 * eyeScale, mouthY);
    ctx.lineTo(mouthX + 4.5 * eyeScale, mouthY);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(mouthX, mouthY + 2 * eyeScale, 6 * eyeScale, Math.PI * 1.2, Math.PI * 1.8);
    ctx.stroke();
  }

  // Style-specific headwear / visor / hair silhouette
  if (headStyle === 'trench_detective') {
    ctx.fillStyle = '#19161E';
    ctx.strokeStyle = '#07080B';
    ctx.lineWidth = 2.4;
    // Fedora brim
    ctx.beginPath();
    ctx.ellipse(0, -headR * 0.56, headR * 1.25, headR * 0.24, -0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Crown
    ctx.beginPath();
    ctx.moveTo(-headR * 0.72, -headR * 0.58);
    ctx.lineTo(-headR * 0.48, -headR * 1.24);
    ctx.lineTo(headR * 0.48, -headR * 1.24);
    ctx.lineTo(headR * 0.72, -headR * 0.58);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Accent hat band
    ctx.fillStyle = accent;
    ctx.fillRect(-headR * 0.65, -headR * 0.72, headR * 1.3, 4.5);
  } else if (headStyle === 'sketch_pencil') {
    // Expressive sketched hair tuft
    ctx.fillStyle = '#1E293B';
    ctx.strokeStyle = '#07080B';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-headR * 0.75, -headR * 0.55);
    ctx.lineTo(-headR * 0.4, -headR * 1.15);
    ctx.lineTo(-headR * 0.08, -headR * 0.88);
    ctx.lineTo(headR * 0.18, -headR * 1.22);
    ctx.lineTo(headR * 0.46, -headR * 0.85);
    ctx.lineTo(headR * 0.78, -headR * 0.52);
    ctx.quadraticCurveTo(0, -headR * 0.78, -headR * 0.75, -headR * 0.55);
    ctx.fill();
    ctx.stroke();
  } else if (headStyle === 'geometric_astronaut') {
    // Sleek cyber-explorer helmet shell + glowing visor strip
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(0, 0, headR + 3, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = hexToRgba(accent, 0.24);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-headR * 0.78, -headR * 0.34, headR * 1.56, headR * 0.68, headR * 0.28);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
  ctx.restore();
}

function drawVolumetricFog(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  time: number,
  accent: string
) {
  for (let i = 0; i < 3; i++) {
    const fogX = ((time * (14 + i * 7) + i * w * 0.4) % (w * 1.6)) - w * 0.3;
    const fogY = h * (0.38 + i * 0.14);
    const rad = ctx.createRadialGradient(fogX, fogY, 10, fogX, fogY, w * 0.42);
    rad.addColorStop(0, i === 1 ? hexToRgba(accent, 0.07) : 'rgba(180, 195, 220, 0.05)');
    rad.addColorStop(1, 'rgba(9, 10, 13, 0)');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, w, h);
  }
}

function drawRainStreaks(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  time: number,
  count: number,
  alpha = 0.14
) {
  ctx.strokeStyle = `rgba(210, 225, 245, ${alpha})`;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < count; i++) {
    const speed = 380 + seeded(i * 5.7) * 260;
    const x = (seeded(i * 3.3) * w - time * 75 + w * 4) % w;
    const y = (seeded(i * 9.1) * h + time * speed) % h;
    const len = 16 + seeded(i * 11.1) * 22;
    ctx.moveTo(x, y);
    ctx.lineTo(x - len * 0.22, y + len);
  }
  ctx.stroke();
}

function drawParticles(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  time: number,
  accent: string,
  count: number,
  verticalDrift: number
) {
  for (let i = 0; i < count; i++) {
    const baseX = seeded(i * 3.1) * w;
    const baseY = seeded(i * 7.7) * h;
    const speed = 10 + seeded(i * 11.3) * 20;
    const x = (baseX + Math.sin(time * 0.6 + i) * 18 + w) % w;
    const y = (baseY + time * speed * verticalDrift + h * 10) % h;
    const r = 0.7 + seeded(i * 17.9) * 1.9;
    const alpha = 0.08 + 0.18 * (0.5 + 0.5 * Math.sin(time * 1.4 + i));
    ctx.fillStyle = i % 4 === 0 ? hexToRgba(accent, alpha * 1.45) : `rgba(232, 234, 237, ${alpha})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPhoneGlowScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  progress: number,
  time: number,
  accent: string,
  characterStyle: CharacterStyle,
  rig?: CharacterRigOptions,
  effectiveBg?: Exclude<SceneBackground, 'auto'>
) {
  const cx = w * 0.5;
  const cy = h * 0.44;
  const scale = Math.min(w, h) / 720;

  if (effectiveBg === 'midnight_void') {
    // Faint bedroom window moonlight shaft
    const winX = w * 0.16;
    const winY = h * 0.12;
    const beam = ctx.createLinearGradient(winX, winY, cx, cy + 160 * scale);
    beam.addColorStop(0, 'rgba(148, 163, 184, 0.11)');
    beam.addColorStop(1, 'rgba(9, 10, 13, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(winX, winY);
    ctx.lineTo(winX + 90 * scale, winY);
    ctx.lineTo(cx + 40 * scale, cy + 170 * scale);
    ctx.lineTo(winX - 40 * scale, cy + 170 * scale);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
    ctx.lineWidth = 2 * scale;
    ctx.strokeRect(winX, winY, 90 * scale, 120 * scale);
  }

  // Intense phone screen glow pool
  const glowRadius = 280 * scale * (0.94 + 0.06 * Math.sin(time * 3.8));
  const rad = ctx.createRadialGradient(cx + 28 * scale, cy - 12 * scale, 8, cx, cy, glowRadius);
  rad.addColorStop(0, hexToRgba(accent, 0.42));
  rad.addColorStop(0.45, hexToRgba(accent, 0.12));
  rad.addColorStop(1, 'rgba(9, 10, 13, 0)');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#060709';
  ctx.fillRect(-w, cy + 118 * scale, w * 3, h * 2);

  const effectivePhonePose =
    usesCharacterRigOrSprite(characterStyle)
      ? resolveEffectivePose(rig?.pose, 'phone_scroll')
      : 'phone_scroll';

  if (usesCharacterRigOrSprite(characterStyle)) {
    drawHoodieHero(ctx, cx - 26 * scale, cy + 124 * scale, 1.25 * scale, time, accent, {
      pose: effectivePhonePose,
      expression: rig?.expression,
      facing: rig?.facing,
      style: characterStyle,
      spritePoseId: rig?.spritePoseId,
      archetype: 'phone_glow',
    });
  } else {
    const breathe = Math.sin(time * 1.4) * 2.5 * scale;
    const nod = Math.sin(time * 1.1) * 2.5 * scale;
    ctx.fillStyle = '#0B0C10';
    ctx.strokeStyle = hexToRgba(accent, 0.48);
    ctx.lineWidth = 2 * scale;
    ctx.beginPath();
    ctx.moveTo(cx - 135 * scale, cy + 126 * scale);
    ctx.quadraticCurveTo(cx - 108 * scale, cy + 6 * scale + breathe, cx - 26 * scale, cy - 22 * scale + breathe);
    ctx.quadraticCurveTo(cx + 22 * scale, cy - 12 * scale + breathe, cx + 68 * scale, cy + 54 * scale);
    ctx.lineTo(cx + 98 * scale, cy + 126 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx - 16 * scale, cy - 52 * scale + nod + breathe, 35 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Glowing phone hovering in front (when not already held in articulated rig's hands or comic sprite)
  const phoneX = cx + 64 * scale;
  const phoneY = cy - 16 * scale;
  if (
    characterStyle !== 'comic_hoodie' &&
    (!isArticulatedRigStyle(characterStyle) || effectivePhonePose !== 'phone_scroll')
  ) {
    ctx.save();
    ctx.translate(phoneX, phoneY);
    ctx.rotate(-0.28);

    const cone = ctx.createLinearGradient(0, 0, -105 * scale, -45 * scale);
    cone.addColorStop(0, hexToRgba(accent, 0.55));
    cone.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(-4 * scale, -24 * scale);
    ctx.lineTo(-105 * scale, -82 * scale);
    ctx.lineTo(-105 * scale, 34 * scale);
    ctx.lineTo(-4 * scale, 24 * scale);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#F8FAFC';
    ctx.shadowColor = accent;
    ctx.shadowBlur = 24 * scale;
    ctx.fillRect(-4 * scale, -28 * scale, 8 * scale, 56 * scale);
    ctx.restore();
  }

  // Floating notification ghosts
  for (let i = 0; i < 6; i++) {
    const t = (progress * 1.5 + i * 0.21) % 1;
    const ny = phoneY - 32 * scale - t * 185 * scale;
    const nx = phoneX + Math.sin(t * 6 + i) * 30 * scale;
    const alpha = Math.sin(t * Math.PI) * 0.55;
    ctx.strokeStyle = hexToRgba(accent, alpha);
    ctx.lineWidth = 1.5 * scale;
    ctx.strokeRect(nx - 12 * scale, ny - 7 * scale, 24 * scale, 14 * scale);
  }
}

function drawRootsScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  progress: number,
  time: number,
  accent: string,
  characterStyle: CharacterStyle,
  rig?: CharacterRigOptions
) {
  const cx = w * 0.5;
  const groundY = h * 0.36;
  const scale = Math.min(w, h) / 720;

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, w, groundY);
  ctx.clip();
  drawRainStreaks(ctx, w, groundY, time, 28, 0.16);
  ctx.restore();

  const soil = ctx.createLinearGradient(0, groundY, 0, h);
  soil.addColorStop(0, '#0C0D12');
  soil.addColorStop(1, '#060709');
  ctx.fillStyle = soil;
  ctx.fillRect(-w, groundY, w * 3, h * 2);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.lineWidth = 2 * scale;
  ctx.beginPath();
  ctx.moveTo(-w * 0.5, groundY);
  ctx.lineTo(w * 1.5, groundY);
  ctx.stroke();

  if (usesCharacterRigOrSprite(characterStyle)) {
    drawHoodieHero(ctx, cx - 105 * scale, groundY, 0.72 * scale, time, accent, {
      pose: resolveEffectivePose(rig?.pose, 'standing_idle'),
      expression: rig?.expression,
      facing: rig?.facing,
      style: characterStyle,
      spritePoseId: rig?.spritePoseId,
      archetype: 'roots_underground',
    });
  }

  const windSway = Math.sin(time * 2.3) * 8 * scale;
  const sproutGrow = easeOutCubic(clamp((progress - 0.1) / 0.75, 0.1, 1));
  ctx.strokeStyle = '#E8EAED';
  ctx.lineWidth = 3 * scale;
  ctx.beginPath();
  ctx.moveTo(cx, groundY);
  ctx.quadraticCurveTo(cx + windSway * 0.5, groundY - 24 * sproutGrow * scale, cx + windSway, groundY - (18 + sproutGrow * 48) * scale);
  ctx.stroke();

  if (sproutGrow > 0.2) {
    const tipX = cx + windSway;
    const tipY = groundY - (18 + sproutGrow * 48) * scale;
    const leafSize = 15 * sproutGrow * scale;
    ctx.fillStyle = hexToRgba(accent, 0.9);
    ctx.beginPath();
    ctx.ellipse(tipX - leafSize * 0.6, tipY + 6 * scale, leafSize * 0.75, leafSize * 0.32, -0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(tipX + leafSize * 0.6, tipY + 2 * scale, leafSize * 0.75, leafSize * 0.32, 0.45, 0, Math.PI * 2);
    ctx.fill();
  }

  const rootGrow = easeOutCubic(clamp(progress * 1.15, 0.12, 1));
  const drawBranch = (
    x: number,
    y: number,
    angle: number,
    len: number,
    depth: number,
    seedIdx: number
  ) => {
    if (depth <= 0 || len < 6) return;
    const sway = Math.sin(time * 0.9 + seedIdx) * 0.03;
    const endX = x + Math.cos(angle + sway) * len * rootGrow;
    const endY = y + Math.sin(angle + sway) * len * rootGrow;

    ctx.strokeStyle = hexToRgba(accent, 0.25 + depth * 0.14);
    ctx.lineWidth = Math.max(1, depth * 1.45 * scale);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(
      (x + endX) / 2 + (seeded(seedIdx) - 0.5) * 20 * scale,
      (y + endY) / 2,
      endX,
      endY
    );
    ctx.stroke();

    if (rootGrow > 0.32) {
      drawBranch(endX, endY, angle - 0.4, len * 0.73, depth - 1, seedIdx * 2 + 1);
      drawBranch(endX, endY, angle + 0.38, len * 0.73, depth - 1, seedIdx * 2 + 2);
    }
  };

  drawBranch(cx, groundY, Math.PI / 2, 78 * scale, 5, 1);
  drawBranch(cx, groundY, Math.PI / 2 - 0.38, 60 * scale, 4, 5);
  drawBranch(cx, groundY, Math.PI / 2 + 0.38, 60 * scale, 4, 9);
}

function drawOverthinkingSpiralScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  progress: number,
  time: number,
  accent: string,
  characterStyle: CharacterStyle,
  rig?: CharacterRigOptions
) {
  const cx = w * 0.5;
  const cy = h * 0.41;
  const scale = Math.min(w, h) / 720;

  for (let ring = 1; ring <= 6; ring++) {
    const radius = (62 + ring * 29) * scale;
    const speed = (ring % 2 === 0 ? 1 : -1) * (0.45 + ring * 0.22);
    const startAngle = time * speed + ring * 1.1;
    const arcLen = Math.PI * (0.6 + (ring % 3) * 0.38);

    ctx.strokeStyle =
      ring === 2 || ring === 5
        ? hexToRgba(accent, 0.62 - ring * 0.06)
        : `rgba(232, 234, 237, ${0.3 - ring * 0.035})`;
    ctx.lineWidth = (ring === 2 ? 2.6 : 1.4) * scale;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, startAngle, startAngle + arcLen);
    ctx.stroke();

    const dotX = cx + Math.cos(startAngle + arcLen) * radius;
    const dotY = cy + Math.sin(startAngle + arcLen) * radius;
    ctx.fillStyle = ring === 2 || ring === 5 ? accent : '#E8EAED';
    ctx.beginPath();
    ctx.arc(dotX, dotY, 3.2 * scale, 0, Math.PI * 2);
    ctx.fill();
  }

  if (usesCharacterRigOrSprite(characterStyle)) {
    const tremorX = Math.sin(time * 16) * 1.2 * scale;
    const effectivePose =
      characterStyle === 'comic_hoodie'
        ? resolveEffectivePose(rig?.pose, 'sitting_deep')
        : resolveEffectivePose(rig?.pose, 'closeup_head');
    const isCloseup = effectivePose === 'closeup_head' && characterStyle !== 'comic_hoodie';
    drawHoodieHero(
      ctx,
      cx + tremorX,
      isCloseup ? cy + 12 * scale : cy + 115 * scale,
      (isCloseup ? 1.05 : characterStyle === 'comic_hoodie' ? 0.96 : 0.85) * scale,
      time,
      accent,
      {
        pose: effectivePose,
        expression: rig?.expression || 'thoughtful',
        facing: rig?.facing,
        style: characterStyle,
        spritePoseId: rig?.spritePoseId,
        archetype: 'overthinking_spiral',
      }
    );
  } else {
    const tremorX = Math.sin(time * 18) * 1.2 * scale;
    ctx.save();
    ctx.translate(tremorX, 0);
    ctx.fillStyle = '#0B0C10';
    ctx.strokeStyle = 'rgba(232, 234, 237, 0.42)';
    ctx.lineWidth = 2 * scale;

    ctx.beginPath();
    ctx.moveTo(cx - 72 * scale, cy + 106 * scale);
    ctx.lineTo(cx - 56 * scale, cy + 28 * scale);
    ctx.lineTo(cx - 34 * scale, cy - 10 * scale);
    ctx.lineTo(cx + 34 * scale, cy - 10 * scale);
    ctx.lineTo(cx + 56 * scale, cy + 28 * scale);
    ctx.lineTo(cx + 72 * scale, cy + 106 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy - 4 * scale, 33 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const handAngle = progress * Math.PI * 8;
    ctx.strokeStyle = hexToRgba(accent, 0.9);
    ctx.lineWidth = 2.4 * scale;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 4 * scale);
    ctx.lineTo(cx + Math.cos(handAngle) * 21 * scale, cy - 4 * scale + Math.sin(handAngle) * 21 * scale);
    ctx.stroke();
    ctx.restore();
  }
}

function drawLonelyHorizonScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  progress: number,
  time: number,
  accent: string,
  characterStyle: CharacterStyle,
  rig?: CharacterRigOptions
) {
  const cx = w * 0.5;
  const horizonY = h * 0.54;
  const scale = Math.min(w, h) / 720;

  // Giant glowing moon/orb matching hero reference
  const orbY = horizonY - (48 + progress * 24) * scale;
  const orbRad = ctx.createRadialGradient(cx, orbY, 10, cx, orbY, 210 * scale);
  orbRad.addColorStop(0, hexToRgba(accent, 0.46));
  orbRad.addColorStop(0.5, hexToRgba(accent, 0.14));
  orbRad.addColorStop(1, 'rgba(9, 10, 13, 0)');
  ctx.fillStyle = orbRad;
  ctx.beginPath();
  ctx.arc(cx, orbY, 210 * scale, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = hexToRgba(accent, 0.72);
  ctx.lineWidth = 2.2 * scale;
  ctx.beginPath();
  ctx.arc(cx, orbY, 82 * scale, 0, Math.PI * 2);
  ctx.stroke();

  // Layered misty ridges / stone ruins
  ctx.fillStyle = 'rgba(14, 17, 24, 0.82)';
  ctx.beginPath();
  ctx.moveTo(-w, horizonY);
  ctx.lineTo(w * 0.2, horizonY - 48 * scale);
  ctx.lineTo(w * 0.44, horizonY - 14 * scale);
  ctx.lineTo(w * 0.7, horizonY - 62 * scale);
  ctx.lineTo(w * 2, horizonY - 12 * scale);
  ctx.lineTo(w * 2, h * 2);
  ctx.lineTo(-w, h * 2);
  ctx.closePath();
  ctx.fill();

  drawRainStreaks(ctx, w, h, time, 22, 0.11);

  // Foreground cliff ledge
  ctx.fillStyle = '#060709';
  ctx.beginPath();
  ctx.moveTo(-w, horizonY + 22 * scale);
  ctx.lineTo(cx + 68 * scale, horizonY + 14 * scale);
  ctx.lineTo(cx + 115 * scale, horizonY + 95 * scale);
  ctx.lineTo(-w, horizonY + 95 * scale);
  ctx.closePath();
  ctx.fill();

  if (usesCharacterRigOrSprite(characterStyle)) {
    drawHoodieHero(ctx, cx, horizonY + 18 * scale, 0.96 * scale, time, accent, {
      pose: resolveEffectivePose(rig?.pose, 'crossed_arms'),
      expression: rig?.expression,
      facing: rig?.facing,
      style: characterStyle,
      spritePoseId: rig?.spritePoseId,
      archetype: 'lonely_horizon',
    });
  } else {
    const figX = cx + 10 * scale;
    const figY = horizonY + 14 * scale;
    const breath = Math.sin(time * 1.5) * 1.5 * scale;
    const coatFlutter = Math.sin(time * 4.2) * 5 * scale;

    ctx.fillStyle = '#07080B';
    ctx.strokeStyle = hexToRgba(accent, 0.58);
    ctx.lineWidth = 1.6 * scale;

    ctx.beginPath();
    ctx.moveTo(figX - 16 * scale - coatFlutter, figY);
    ctx.lineTo(figX - 8 * scale, figY - 48 * scale + breath);
    ctx.lineTo(figX + 8 * scale, figY - 48 * scale + breath);
    ctx.lineTo(figX + 12 * scale, figY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(figX, figY - 59 * scale + breath, 9.5 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

function drawComparisonStairsScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  progress: number,
  time: number,
  accent: string,
  characterStyle: CharacterStyle,
  rig?: CharacterRigOptions
) {
  const scale = Math.min(w, h) / 720;
  const steps = 8;
  const startX = w * 0.14;
  const startY = h * 0.65;
  const stepW = (w * 0.72) / steps;
  const stepH = 32 * scale;

  ctx.fillStyle = '#0B0D12';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.lineWidth = 2 * scale;
  ctx.beginPath();
  ctx.moveTo(startX, h);
  ctx.lineTo(startX, startY);
  for (let i = 0; i < steps; i++) {
    const sx = startX + i * stepW;
    const sy = startY - i * stepH;
    ctx.lineTo(sx + stepW, sy);
    ctx.lineTo(sx + stepW, sy - stepH);
  }
  ctx.lineTo(startX + steps * stepW, h);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  for (let i = 2; i < steps; i += 2) {
    const fx = startX + i * stepW + stepW * 0.5;
    const fy = startY - i * stepH;
    ctx.fillStyle = 'rgba(232, 234, 237, 0.15)';
    ctx.fillRect(fx - 5 * scale, fy - 34 * scale, 10 * scale, 34 * scale);
    ctx.beginPath();
    ctx.arc(fx, fy - 42 * scale, 6 * scale, 0, Math.PI * 2);
    ctx.fill();
  }

  const climbStep = 1 + easeInOutSine(progress) * 1.4;
  const px = startX + climbStep * stepW;
  const py = startY - Math.floor(climbStep) * stepH - (climbStep % 1) * stepH;

  const beam = ctx.createLinearGradient(px, 0, px, py);
  beam.addColorStop(0, hexToRgba(accent, 0.25));
  beam.addColorStop(1, hexToRgba(accent, 0.04));
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(px - 34 * scale, 0);
  ctx.lineTo(px + 34 * scale, 0);
  ctx.lineTo(px + 65 * scale, py);
  ctx.lineTo(px - 65 * scale, py);
  ctx.closePath();
  ctx.fill();

  if (usesCharacterRigOrSprite(characterStyle)) {
    drawHoodieHero(ctx, px, py, 0.62 * scale, time, accent, {
      pose: resolveEffectivePose(rig?.pose, 'walking'),
      expression: rig?.expression,
      facing: rig?.facing || 'right',
      style: characterStyle,
      spritePoseId: rig?.spritePoseId,
      archetype: 'comparison_stairs',
    });
  } else {
    const bob = Math.abs(Math.sin(time * 3)) * 3 * scale;
    ctx.fillStyle = accent;
    ctx.fillRect(px - 6 * scale, py - 38 * scale - bob, 12 * scale, 38 * scale);
    ctx.beginPath();
    ctx.arc(px, py - 47 * scale - bob, 7 * scale, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawMinimalMonolithScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  progress: number,
  time: number,
  accent: string,
  characterStyle: CharacterStyle,
  rig?: CharacterRigOptions
) {
  const cx = w * 0.5;
  const cy = h * 0.42;
  const scale = Math.min(w, h) / 720;

  const doorOpen = easeOutCubic(clamp(progress * 1.35, 0.15, 1));
  const doorW = (28 + doorOpen * 54) * scale;
  const doorH = 210 * scale;

  const rays = ctx.createLinearGradient(cx, cy - doorH / 2, cx, cy + doorH);
  rays.addColorStop(0, hexToRgba(accent, 0.48));
  rays.addColorStop(0.65, hexToRgba(accent, 0.16));
  rays.addColorStop(1, 'rgba(9, 10, 13, 0)');
  ctx.fillStyle = rays;
  ctx.beginPath();
  ctx.moveTo(cx - doorW / 2, cy - doorH / 2);
  ctx.lineTo(cx + doorW / 2, cy - doorH / 2);
  ctx.lineTo(cx + doorW * 2.5, cy + doorH * 0.95);
  ctx.lineTo(cx - doorW * 2.5, cy + doorH * 0.95);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = hexToRgba(accent, 0.85);
  ctx.shadowColor = accent;
  ctx.shadowBlur = 32 * scale;
  ctx.fillRect(cx - doorW / 2, cy - doorH / 2, doorW, doorH);
  ctx.shadowBlur = 0;

  if (usesCharacterRigOrSprite(characterStyle)) {
    drawHoodieHero(ctx, cx, cy + doorH / 2 + 4 * scale, 0.72 * scale, time, accent, {
      pose: resolveEffectivePose(rig?.pose, 'crossed_arms'),
      expression: rig?.expression,
      facing: rig?.facing,
      style: characterStyle,
      spritePoseId: rig?.spritePoseId,
      archetype: 'minimal_monolith',
    });
  } else {
    const stepScale = 1 - progress * 0.08;
    ctx.fillStyle = '#07080A';
    ctx.fillRect(
      cx - 7 * scale * stepScale,
      cy + doorH / 2 - 42 * scale * stepScale,
      14 * scale * stepScale,
      42 * scale * stepScale
    );
    ctx.beginPath();
    ctx.arc(cx, cy + doorH / 2 - 51 * scale * stepScale, 7.5 * scale * stepScale, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 1.5 * scale;
  ctx.beginPath();
  ctx.moveTo(w * 0.12, cy + doorH / 2);
  ctx.lineTo(w * 0.88, cy + doorH / 2);
  ctx.stroke();
}

function drawImageCardScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  progress: number,
  time: number,
  accent: string,
  imageUrl?: string,
  scene?: FilmScene
) {
  const src = (imageUrl || DEFAULT_HERO_IMAGE).trim();

  const customBgImg =
    scene?.background === 'custom_image' && scene.backgroundImageUrl
      ? getCachedImage(scene.backgroundImageUrl)
      : null;

  // If user linked Sheet 1 or Sheet 2 directly in image_card mode, rig an animated pose instead of pasting the raw sheet grid
  if (src.includes('file_00000000c19481fa95ecdde8abaf6825') || src.includes('file_000000005e44823092150d115566ccf7')) {
    drawSceneBackground(
      ctx,
      w,
      h,
      progress,
      time,
      accent,
      scene?.background,
      scene?.archetype || 'lonely_horizon',
      customBgImg
    );
    drawVolumetricFog(ctx, w, h, time, accent);
    const scale = Math.min(w, h) / 720;
    const isSheet2 = src.includes('file_000000005e44823092150d115566ccf7');
    drawComicSpriteHero(ctx, w * 0.5, h * 0.62, 1.35 * scale, time, accent, {
      pose: scene?.characterPose,
      expression: scene?.characterExpression,
      facing: scene?.characterFacing,
      style: 'comic_hoodie',
      spritePoseId:
        scene?.spritePoseId && scene.spritePoseId !== 'auto'
          ? scene.spritePoseId
          : isSheet2
          ? 's2_standing_pockets'
          : 'standing_pockets',
      archetype: scene?.archetype,
    });
    drawParticles(ctx, w, h, time, accent, 32, -0.5);
    return;
  }

  const customInfo = getCustomImageCutoutRig(src);
  if (customInfo?.isCutoutChar && customInfo.rig) {
    // White-background custom reference photo -> auto keyed & 3-bone rigged over atmospheric world
    drawSceneBackground(
      ctx,
      w,
      h,
      progress,
      time,
      accent,
      scene?.background,
      scene?.archetype || 'minimal_monolith',
      customBgImg
    );
    drawVolumetricFog(ctx, w, h, time, accent);
    const scale = Math.min(w, h) / 720;
    const targetH = Math.min(h * 0.56, 400 * scale);
    const drawW = targetH * (customInfo.rig.w / customInfo.rig.h);
    ctx.save();
    ctx.translate(w * 0.5, h * 0.64);
    drawPuppetRiggedSprite(
      ctx,
      customInfo.rig,
      drawW,
      targetH,
      time,
      accent,
      {
        pose: scene?.characterPose,
        expression: scene?.characterExpression,
        facing: scene?.characterFacing,
      },
      scene?.characterPose === 'walking' ? 'action' : 'standing',
      scene?.characterPose === 'walking' ? 'dust_impact' : undefined
    );
    ctx.restore();
    drawParticles(ctx, w, h, time, accent, 30, -0.45);
    return;
  }

  const img = getCachedImage(src);
  if (img) {
    const imgRatio = img.naturalWidth / img.naturalHeight;
    const canvasRatio = w / h;
    let baseW = w;
    let baseH = h;
    if (imgRatio > canvasRatio) {
      baseH = h;
      baseW = h * imgRatio;
    } else {
      baseW = w;
      baseH = w / imgRatio;
    }

    const fade = easeOutCubic(clamp(progress / 0.14, 0, 1));
    // 2.5D Ken Burns + Layered Depth Parallax + Center Subject Breathing Rig (e.g. Image 3 Moonlight Ruins Hero)
    const camScale = 1.05 + easeInOutSine(progress) * 0.07;
    const panX = Math.sin(time * 0.55) * w * 0.014;
    const panY = Math.cos(time * 0.42) * h * 0.01;
    const drawW = baseW * camScale;
    const drawH = baseH * camScale;
    const dx = (w - drawW) / 2 + panX;
    const dy = (h - drawH) / 2 - h * 0.03 + panY;

    ctx.save();
    ctx.globalAlpha = fade;

    // Layer 1: Full Sky & Distant Ruins Backdrop
    ctx.drawImage(img, dx, dy, drawW, drawH);

    // Layer 2: Foreground Cliff Depth Separation (bottom 38% drifts at 1.35x parallax)
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, h * 0.6, w, h * 0.4);
    ctx.clip();
    const fgShiftX = panX * 0.35;
    const fgShiftY = Math.sin(time * 1.1) * 1.8;
    ctx.drawImage(img, dx + fgShiftX, dy + fgShiftY, drawW, drawH);
    ctx.restore();

    // Layer 3: Articulated Center Character Silhouette Breathing & Sway Rig (soft elliptical mask)
    const charRegionW = drawW * 0.24;
    const charRegionH = drawH * 0.48;
    const charCenterX = dx + drawW * 0.5;
    const charCenterY = dy + drawH * 0.62;
    const charBreatheY = 1 + Math.sin(time * 2.1) * 0.022;
    const charSwayRot = Math.sin(time * 1.35) * 0.018;

    ctx.save();
    ctx.beginPath();
    ctx.ellipse(charCenterX, charCenterY, charRegionW * 0.58, charRegionH * 0.56, 0, 0, Math.PI * 2);
    ctx.clip();
    ctx.translate(charCenterX, charCenterY + charRegionH * 0.42);
    ctx.rotate(charSwayRot);
    ctx.scale(1 - (charBreatheY - 1) * 0.4, charBreatheY);
    ctx.translate(-charCenterX, -(charCenterY + charRegionH * 0.42));
    ctx.drawImage(img, dx, dy, drawW, drawH);
    ctx.restore();

    // Layer 4: Pulsing Moonlight Rim Halo & Sweeping Beam
    const moonX = dx + drawW * 0.5;
    const moonY = dy + drawH * 0.28;
    const haloPulse = 0.72 + Math.sin(time * 1.8) * 0.28;
    const moonHalo = ctx.createRadialGradient(moonX, moonY, 8, moonX, moonY, w * 0.34);
    moonHalo.addColorStop(0, hexToRgba(accent, 0.22 * haloPulse));
    moonHalo.addColorStop(0.5, 'rgba(148, 163, 184, 0.08)');
    moonHalo.addColorStop(1, 'rgba(9, 10, 13, 0)');
    ctx.fillStyle = moonHalo;
    ctx.fillRect(0, 0, w, h);

    ctx.restore();
    drawVolumetricFog(ctx, w, h, time, accent);
  } else {
    drawLonelyHorizonScene(ctx, w, h, progress, time, accent, 'hoodie_hero');
  }

  drawParticles(ctx, w, h, time, accent, 36, -0.5);
}

function drawCustomSvgScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  progress: number,
  time: number,
  accent: string,
  svgMarkup?: string
) {
  const cx = w * 0.5;
  const cy = h * 0.42;
  const scale = Math.min(w, h) / 720;

  const glow = ctx.createRadialGradient(cx, cy, 12, cx, cy, 220 * scale);
  glow.addColorStop(0, hexToRgba(accent, 0.28));
  glow.addColorStop(1, 'rgba(9, 10, 13, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  const img = svgMarkup ? getCachedSvgImage(svgMarkup) : null;
  if (img) {
    const boxW = Math.min(w * 0.72, 540 * scale);
    const ratio = img.naturalHeight > 0 ? img.naturalWidth / img.naturalHeight : 4 / 3;
    const boxH = boxW / ratio;
    const floatY = Math.sin(time * 1.4) * 5 * scale;
    const fade = easeOutCubic(clamp(progress / 0.14, 0, 1));
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.drawImage(img, cx - boxW / 2, cy - boxH / 2 + floatY, boxW, boxH);
    ctx.restore();
  } else {
    drawMinimalMonolithScene(ctx, w, h, progress, time, accent, 'hoodie_hero');
  }
}

function resolveCaptionFont(font?: string): string {
  if (font === 'serif') return '"Playfair Display", Georgia, serif';
  if (font === 'mono') return '"JetBrains Mono", monospace';
  return '"Outfit", sans-serif';
}

function drawKineticTypography(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  scene: FilmScene,
  progress: number,
  accent: string,
  captionFont?: string,
  visualTheme: string = 'cinema_noir'
) {
  const isVertical = h > w;
  const scale = Math.min(w, h) / 720;
  const isWarmPaper = visualTheme === 'warm_paper';
  const isSepia = visualTheme === 'vintage_sepia';

  const fadeIn = easeOutCubic(clamp(progress / 0.14, 0, 1));
  const fadeOut = easeOutCubic(clamp((1 - progress) / 0.1, 0, 1));
  const alpha = fadeIn * fadeOut;

  const scrimTop = isVertical ? h * 0.54 : h * 0.56;
  const scrim = ctx.createLinearGradient(0, scrimTop, 0, h);
  if (isWarmPaper) {
    scrim.addColorStop(0, 'rgba(243, 239, 230, 0)');
    scrim.addColorStop(0.48, 'rgba(243, 239, 230, 0.38)');
    scrim.addColorStop(1, 'rgba(243, 239, 230, 0.58)');
  } else {
    scrim.addColorStop(0, 'rgba(9, 10, 13, 0)');
    scrim.addColorStop(0.48, 'rgba(9, 10, 13, 0.78)');
    scrim.addColorStop(1, 'rgba(9, 10, 13, 0.96)');
  }
  ctx.fillStyle = scrim;
  ctx.fillRect(0, scrimTop, w, h - scrimTop);

  ctx.save();
  ctx.globalAlpha = alpha;
  const slideY = (1 - fadeIn) * 14 * scale;

  const fontSize = (isVertical ? 34 : 38) * scale;
  const fontFamily = resolveCaptionFont(captionFont);
  ctx.font = `600 ${fontSize}px ${fontFamily}`;
  ctx.textBaseline = 'middle';

  const isSplitRightText = !isVertical && scene.layout === 'rule_of_thirds_left';
  const isSplitLeftText = !isVertical && scene.layout === 'rule_of_thirds_right';
  const textCenterX = isSplitRightText
    ? w * 0.63
    : isSplitLeftText
    ? w * 0.37
    : w / 2;
  const maxLineWidth = w * (isVertical ? 0.84 : isSplitRightText || isSplitLeftText ? 0.48 : 0.72);
  const words = scene.headline.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let currentLine = '';

  for (const word of words) {
    const testLine = currentLine ? `${currentLine} ${word}` : word;
    if (ctx.measureText(testLine).width > maxLineWidth && currentLine) {
      lines.push(currentLine);
      currentLine = word;
    } else {
      currentLine = testLine;
    }
  }
  if (currentLine) lines.push(currentLine);

  const lineHeight = fontSize * 1.26;
  const baseTextY = (isVertical ? h * 0.72 : h * 0.75) + slideY;
  const highlightLower = scene.highlightWord.trim().toLowerCase();

  // Editorial accent rule above headline on split/closeup compositions
  if (isSplitRightText || isSplitLeftText || scene.layout === 'cinematic_closeup') {
    ctx.fillStyle = hexToRgba(accent, 0.78);
    ctx.fillRect(
      textCenterX - 24 * scale,
      baseTextY - ((lines.length * lineHeight) / 2 + 16 * scale),
      48 * scale,
      2.2 * scale
    );
  }

  // Sequential word-by-word active illumination across first 78% of scene
  const totalWords = Math.max(1, words.length);
  const activeWordCursor = clamp((progress - 0.04) / 0.74, 0, 1) * totalWords;
  let globalWordIdx = 0;

  lines.forEach((line, lineIdx) => {
    const y = baseTextY + (lineIdx - (lines.length - 1) / 2) * lineHeight;
    const totalW = ctx.measureText(line).width;
    let cursorX = textCenterX - totalW / 2;

    const lineWords = line.split(' ');
    lineWords.forEach((word, wIdx) => {
      const clean = word.toLowerCase().replace(/[.,!?;:'"]/g, '');
      const isHighlight =
        highlightLower.length > 0 &&
        (clean === highlightLower || highlightLower.split(/\s+/).includes(clean));
      const isSpoken = globalWordIdx <= activeWordCursor;

      if (isHighlight) {
        ctx.fillStyle = isSpoken ? accent : hexToRgba(accent, 0.45);
      } else if (isWarmPaper) {
        ctx.fillStyle = isSpoken ? '#1C1917' : 'rgba(28, 25, 23, 0.42)';
      } else if (isSepia) {
        ctx.fillStyle = isSpoken ? '#FEF3C7' : 'rgba(254, 243, 199, 0.44)';
      } else {
        ctx.fillStyle = isSpoken ? '#F8FAFC' : 'rgba(243, 244, 246, 0.42)';
      }

      ctx.shadowColor = isHighlight && isSpoken
        ? hexToRgba(accent, isWarmPaper ? 0.28 : 0.5)
        : isWarmPaper
        ? 'rgba(243, 239, 230, 0.6)'
        : 'rgba(0,0,0,0.85)';
      ctx.shadowBlur = isHighlight && isSpoken ? 14 * scale : isWarmPaper ? 4 * scale : 8 * scale;
      ctx.fillText(word, cursorX, y);
      cursorX += ctx.measureText(word + (wIdx < lineWords.length - 1 ? ' ' : '')).width;
      globalWordIdx++;
    });
  });

  if (scene.subtext.trim()) {
    const subDelay = easeOutCubic(clamp((progress - 0.14) / 0.18, 0, 1));
    ctx.globalAlpha = alpha * subDelay * 0.84;
    const subSize = (isVertical ? 19 : 19) * scale;
    ctx.font = `400 ${subSize}px "DM Sans", sans-serif`;
    ctx.fillStyle = isWarmPaper ? '#57534E' : isSepia ? '#D6D3D1' : '#9CA3AF';
    ctx.shadowBlur = isWarmPaper ? 0 : 4 * scale;
    ctx.textAlign = 'center';
    const subY = baseTextY + ((lines.length + 0.75) * lineHeight) / 2 + 12 * scale;
    ctx.fillText(scene.subtext, textCenterX, subY, maxLineWidth * 1.15);
  }

  ctx.restore();
}

function drawFilmOverlays(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  time: number,
  project: FilmProject,
  scene: FilmScene,
  sceneLocalTime: number,
  sceneDuration: number,
  effectiveAccent: string,
  visualThemeOverride?: VisualTheme
) {
  const scale = Math.min(w, h) / 720;
  const totalDur = getTotalDuration(project);
  const visualTheme = visualThemeOverride || project.visualTheme || 'cinema_noir';
  const isWarmPaper = visualTheme === 'warm_paper';
  const isBlueprint = visualTheme === 'cyber_blueprint';
  const isSepia = visualTheme === 'vintage_sepia';

  // Vintage sepia color grade wash
  if (isSepia) {
    ctx.fillStyle = 'rgba(146, 84, 28, 0.16)';
    ctx.fillRect(0, 0, w, h);
  }

  // Cyber blueprint corner viewfinder crosshairs
  if (isBlueprint) {
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.34)';
    ctx.lineWidth = 1.5 * scale;
    const pad = 28 * scale;
    const arm = 18 * scale;
    // Top-left & Top-right
    ctx.beginPath();
    ctx.moveTo(pad, pad + arm);
    ctx.lineTo(pad, pad);
    ctx.lineTo(pad + arm, pad);
    ctx.moveTo(w - pad - arm, pad);
    ctx.lineTo(w - pad, pad);
    ctx.lineTo(w - pad, pad + arm);
    // Bottom-left & Bottom-right
    ctx.moveTo(pad, h - pad - arm);
    ctx.lineTo(pad, h - pad);
    ctx.lineTo(pad + arm, h - pad);
    ctx.moveTo(w - pad - arm, h - pad);
    ctx.lineTo(w - pad, h - pad);
    ctx.lineTo(w - pad, h - pad - arm);
    ctx.stroke();
    ctx.restore();
  }

  // Per-scene varied transition style
  const trans = scene.transition || 'dip_black';
  const veilRgb = isWarmPaper ? '243, 239, 230' : '4, 5, 7';
  if (trans === 'light_flash') {
    const flash = 1 - clamp(sceneLocalTime / 0.28, 0, 1);
    const exitFade = 1 - clamp((sceneDuration - sceneLocalTime) / 0.24, 0, 1);
    if (flash > 0.01) {
      ctx.fillStyle = hexToRgba(effectiveAccent, flash * 0.35);
      ctx.fillRect(0, 0, w, h);
    }
    if (exitFade > 0.01) {
      ctx.fillStyle = `rgba(${veilRgb}, ${exitFade * 0.82})`;
      ctx.fillRect(0, 0, w, h);
    }
  } else if (trans === 'cross_dissolve') {
    const enter = 1 - clamp(sceneLocalTime / 0.48, 0, 1);
    const exit = 1 - clamp((sceneDuration - sceneLocalTime) / 0.48, 0, 1);
    const veil = Math.max(enter, exit) * 0.62;
    if (veil > 0.01) {
      ctx.fillStyle = `rgba(${veilRgb}, ${veil})`;
      ctx.fillRect(0, 0, w, h);
    }
  } else if (trans === 'dip_black') {
    const fadeDur = 0.32;
    const enterDark = 1 - clamp(sceneLocalTime / fadeDur, 0, 1);
    const exitDark = 1 - clamp((sceneDuration - sceneLocalTime) / fadeDur, 0, 1);
    const dipAlpha = Math.max(enterDark, exitDark) * 0.85;
    if (dipAlpha > 0.01) {
      ctx.fillStyle = `rgba(${veilRgb}, ${dipAlpha})`;
      ctx.fillRect(0, 0, w, h);
    }
  }

  // Optional 2.39:1 Cinema Letterbox Bars
  const showBars = project.cinemaBars !== false;
  const barH = showBars && w > h ? Math.round(h * 0.055) : 0;
  if (barH > 0) {
    ctx.fillStyle = isWarmPaper ? '#1C1917' : '#040507';
    ctx.fillRect(0, 0, w, barH);
    ctx.fillRect(0, h - barH, w, barH);
  }

  // Radial Vignette
  const vig = ctx.createRadialGradient(
    w / 2,
    h / 2,
    Math.min(w, h) * 0.24,
    w / 2,
    h / 2,
    Math.max(w, h) * 0.75
  );
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(
    1,
    isWarmPaper ? 'rgba(120, 95, 65, 0.26)' : isSepia ? 'rgba(24, 14, 6, 0.76)' : 'rgba(0,0,0,0.72)'
  );
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);

  // 35mm Film Grain
  if (project.grainIntensity > 0.02) {
    const grainCount = Math.floor(280 * project.grainIntensity);
    const frameBucket = Math.floor(time * 24);
    for (let i = 0; i < grainCount; i++) {
      const gx = seeded(frameBucket * 13 + i * 3.7) * w;
      const gy = seeded(frameBucket * 29 + i * 5.3) * h;
      const alpha = (0.04 + seeded(i + frameBucket) * 0.075) * project.grainIntensity;
      ctx.fillStyle = i % 2 === 0 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha})`;
      ctx.fillRect(gx, gy, 2, 2);
    }
  }

  // Optional Channel Watermark
  const wm = project.watermarkText?.trim();
  if (wm) {
    ctx.save();
    ctx.font = `500 ${15 * scale}px "DM Sans", sans-serif`;
    ctx.fillStyle = isWarmPaper ? 'rgba(28, 25, 23, 0.48)' : 'rgba(248, 250, 252, 0.34)';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillText(wm, w - 26 * scale, (barH > 0 ? barH : 16 * scale) + 14 * scale);
    ctx.restore();
  }

  // Optional Subtle Hairline Film Progress Bar
  if (project.showProgressBar !== false) {
    const overallPct = clamp(time / totalDur, 0, 1);
    const barY = h - 3;
    ctx.fillStyle = isWarmPaper ? 'rgba(28, 25, 23, 0.14)' : 'rgba(255, 255, 255, 0.08)';
    ctx.fillRect(0, barY, w, 3);
    ctx.fillStyle = effectiveAccent;
    ctx.fillRect(0, barY, w * overallPct, 3);
  }
}

export function renderFilmFrame(
  ctx: CanvasRenderingContext2D,
  project: FilmProject,
  rawTimeSec: number
): void {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;

  const quantizedTime = Math.floor(rawTimeSec * project.fps) / project.fps;
  const { scene, index, localTime, progress } = getSceneAtTime(project, quantizedTime);
  const characterStyle: CharacterStyle =
    scene.characterStyleOverride && scene.characterStyleOverride !== 'auto'
      ? scene.characterStyleOverride
      : project.characterStyle || 'hoodie_hero';
  const visualTheme: VisualTheme =
    scene.visualThemeOverride && scene.visualThemeOverride !== 'auto'
      ? scene.visualThemeOverride
      : project.visualTheme || 'cinema_noir';
  const sceneCharImageUrl = scene.characterImageUrl?.trim() || project.characterImageUrl;
  const effectiveAccent =
    scene.accentOverride && /^#[0-9A-Fa-f]{6}$/.test(scene.accentOverride)
      ? scene.accentOverride
      : project.accentColor;

  ctx.fillStyle = visualTheme === 'warm_paper' ? '#F3EFE6' : '#08090C';
  ctx.fillRect(0, 0, w, h);

  let zoom = 1;
  if (scene.cameraZoom === 'in') {
    zoom = 1 + progress * 0.075;
  } else if (scene.cameraZoom === 'out') {
    zoom = 1.075 - progress * 0.075;
  }
  // Per-scene organic handheld drift phase
  const shakeX = Math.sin(quantizedTime * 2.1 + index * 1.7) * 1.6;
  const shakeY = Math.cos(quantizedTime * 1.7 + index * 2.3) * 1.5;

  ctx.save();
  ctx.translate(w / 2 + shakeX, h / 2 + shakeY);
  ctx.scale(zoom, zoom);
  ctx.translate(-w / 2, -h / 2);

  if (characterStyle === 'image_card') {
    drawImageCardScene(
      ctx,
      w,
      h,
      progress,
      quantizedTime,
      effectiveAccent,
      sceneCharImageUrl,
      scene
    );
  } else {
    const customBgImg =
      scene.background === 'custom_image' && scene.backgroundImageUrl
        ? getCachedImage(scene.backgroundImageUrl)
        : null;
    const effectiveBg = drawSceneBackground(
      ctx,
      w,
      h,
      progress,
      quantizedTime,
      effectiveAccent,
      scene.background,
      scene.archetype,
      customBgImg
    );

    if (visualTheme === 'warm_paper') {
      // Warm editorial sketchbook wash + crisp notebook rules
      ctx.fillStyle = 'rgba(243, 239, 230, 0.14)';
      ctx.fillRect(0, 0, w, h);
      ctx.save();
      ctx.strokeStyle = 'rgba(28, 25, 23, 0.045)';
      ctx.lineWidth = 1;
      const step = Math.max(24, Math.round(h / 20));
      for (let ry = step; ry < h; ry += step) {
        ctx.beginPath();
        ctx.moveTo(0, ry);
        ctx.lineTo(w, ry);
        ctx.stroke();
      }
      ctx.restore();
    } else if (visualTheme === 'cyber_blueprint') {
      // Cyan technical schematic wash + blueprint grid
      ctx.fillStyle = 'rgba(6, 22, 40, 0.34)';
      ctx.fillRect(0, 0, w, h);
      ctx.save();
      const gridStep = Math.max(32, Math.round(Math.min(w, h) / 14));
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx < w; gx += gridStep) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
        ctx.stroke();
      }
      for (let gy = 0; gy < h; gy += gridStep) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
        ctx.stroke();
      }
      ctx.restore();
    }

    drawVolumetricFog(ctx, w, h, quantizedTime + index * 1.3, effectiveAccent);
    drawParticles(ctx, w, h, quantizedTime + index * 0.8, effectiveAccent, 30, -0.45);

    // Per-scene camera framing layout transform for foreground subject
    const isVertical = h > w;
    let layoutShiftX = 0;
    let layoutShiftY = 0;
    let layoutZoom = 1;
    if (scene.layout === 'rule_of_thirds_left') {
      layoutShiftX = -w * (isVertical ? 0.08 : 0.16);
    } else if (scene.layout === 'rule_of_thirds_right') {
      layoutShiftX = w * (isVertical ? 0.08 : 0.16);
    } else if (scene.layout === 'cinematic_closeup') {
      layoutZoom = 1.28;
      layoutShiftY = h * 0.04;
    } else if (scene.layout === 'wide_establishing') {
      // Keep the subject readable; the background already establishes the wide shot.
      layoutZoom = 1.0;
      layoutShiftY = -h * 0.02;
    }

    ctx.save();
    ctx.translate(w / 2 + layoutShiftX, h * 0.44 + layoutShiftY);
    ctx.scale(layoutZoom, layoutZoom);
    ctx.translate(-w / 2, -h * 0.44);

    const rig: CharacterRigOptions = {
      pose: scene.characterPose,
      expression: scene.characterExpression,
      facing: scene.characterFacing,
      style: characterStyle,
      spritePoseId: scene.spritePoseId,
      archetype: scene.archetype,
    };

    switch (scene.archetype) {
      case 'phone_glow':
        drawPhoneGlowScene(ctx, w, h, progress, quantizedTime, effectiveAccent, characterStyle, rig, effectiveBg);
        break;
      case 'roots_underground':
        drawRootsScene(ctx, w, h, progress, quantizedTime, effectiveAccent, characterStyle, rig);
        break;
      case 'overthinking_spiral':
        drawOverthinkingSpiralScene(ctx, w, h, progress, quantizedTime, effectiveAccent, characterStyle, rig);
        break;
      case 'lonely_horizon':
        drawLonelyHorizonScene(ctx, w, h, progress, quantizedTime, effectiveAccent, characterStyle, rig);
        break;
      case 'comparison_stairs':
        drawComparisonStairsScene(ctx, w, h, progress, quantizedTime, effectiveAccent, characterStyle, rig);
        break;
      case 'custom_svg':
        drawCustomSvgScene(ctx, w, h, progress, quantizedTime, effectiveAccent, scene.customSvg);
        break;
      case 'minimal_monolith':
      default:
        drawMinimalMonolithScene(ctx, w, h, progress, quantizedTime, effectiveAccent, characterStyle, rig);
        break;
    }
    ctx.restore();
  }

  ctx.restore();

  drawKineticTypography(
    ctx,
    w,
    h,
    scene,
    progress,
    effectiveAccent,
    project.captionFont,
    visualTheme
  );
  drawFilmOverlays(
    ctx,
    w,
    h,
    quantizedTime,
    project,
    scene,
    localTime,
    scene.durationSec,
    effectiveAccent,
    visualTheme
  );
}

export function generateThumbnailDataUrl(project: FilmProject, sceneIndex = 0): string {
  const thumbCanvas = document.createElement('canvas');
  thumbCanvas.width = 1280;
  thumbCanvas.height = 720;
  const ctx = thumbCanvas.getContext('2d');
  if (!ctx) return '';

  const safeIdx = Math.max(0, Math.min(sceneIndex, project.scenes.length - 1));
  let startTime = 0;
  for (let i = 0; i < safeIdx; i++) {
    startTime += project.scenes[i].durationSec;
  }
  const scene = project.scenes[safeIdx];
  const sampleTime = startTime + scene.durationSec * 0.62;

  const cleanProject: FilmProject = {
    ...project,
    cinemaBars: false,
    showProgressBar: false,
  };
  renderFilmFrame(ctx, cleanProject, sampleTime);

  return thumbCanvas.toDataURL('image/png');
}

