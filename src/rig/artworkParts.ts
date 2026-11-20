import { clamp } from './kinematics';
import { renderHandGestureCanvas } from './faceAndHandRenderer';
import { BoneDef, BoneId, CharacterAssets, CharacterVariant, HandGesture, LayerId, Vec2 } from './types';

export type ArtworkPartId =
  | 'head'
  | 'neck'
  | 'torso'
  | 'arm_l'
  | 'arm_r'
  | 'forearm_l'
  | 'forearm_r'
  | 'hand_l'
  | 'hand_r'
  | 'leg_l'
  | 'leg_r'
  | 'foot_l'
  | 'foot_r'
  | 'fingers'
  | 'eyes'
  | 'eyebrows'
  | 'mouth'
  | 'hair';

export const ARTWORK_PART_ORDER: ArtworkPartId[] = [
  'head',
  'neck',
  'torso',
  'arm_l',
  'arm_r',
  'forearm_l',
  'forearm_r',
  'hand_l',
  'hand_r',
  'leg_l',
  'leg_r',
  'foot_l',
  'foot_r',
  'fingers',
  'eyes',
  'eyebrows',
  'mouth',
  'hair',
];

export const ARTWORK_PART_LABELS: Record<ArtworkPartId, string> = {
  head: '1. Head',
  neck: '2. Neck',
  torso: '3. Torso',
  arm_l: '4. Left Arm',
  arm_r: '5. Right Arm',
  forearm_l: '6. Left Forearm',
  forearm_r: '7. Right Forearm',
  hand_l: '8. Left Hand',
  hand_r: '9. Right Hand',
  leg_l: '10. Left Leg',
  leg_r: '11. Right Leg',
  foot_l: '12. Left Foot',
  foot_r: '13. Right Foot',
  fingers: '14. Fingers',
  eyes: '15. Eyes',
  eyebrows: '16. Eyebrows',
  mouth: '17. Mouth',
  hair: '18. Hair',
};

export interface ArtworkPartInfo {
  id: ArtworkPartId;
  label: string;
  fileName: string;
  width: number;
  height: number;
  boundingBox: { x: number; y: number; width: number; height: number } | null;
  opaquePixels: number;
  hasVisiblePixels: boolean;
  overlapBleedPx: number;
  notes?: string;
}

export interface ArtworkPartsResult {
  canvases: Record<ArtworkPartId, HTMLCanvasElement>;
  manifest: Record<ArtworkPartId, ArtworkPartInfo>;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  return [c, ctx];
}

function projectSignedAlongBone(p: Vec2, a: Vec2, b: Vec2): { distFromA: number; distFromB: number; len: number } {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.max(1, Math.hypot(dx, dy));
  const ux = dx / len;
  const uy = dy / len;
  const proj = (p.x - a.x) * ux + (p.y - a.y) * uy;
  return { distFromA: proj, distFromB: len - proj, len };
}

function extractLimbChain(
  srcCanvas: HTMLCanvasElement,
  upper: BoneDef,
  fore: BoneDef,
  hand: BoneDef,
  w: number,
  h: number
): {
  upperCanvas: HTMLCanvasElement;
  foreCanvas: HTMLCanvasElement;
  handCanvas: HTMLCanvasElement;
} {
  const sCtx = srcCanvas.getContext('2d', { willReadFrequently: true })!;
  const src = sCtx.getImageData(0, 0, w, h).data;

  const [uC, uCtx] = makeCanvas(w, h);
  const [fC, fCtx] = makeCanvas(w, h);
  const [hC, hCtx] = makeCanvas(w, h);

  const uImg = uCtx.createImageData(w, h);
  const fImg = fCtx.createImageData(w, h);
  const hImg = hCtx.createImageData(w, h);

  const elbowOverlap = 28;
  const wristOverlap = 18;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const a = src[idx + 3];
      if (a < 4) continue;
      const p = { x, y };

      const pu = projectSignedAlongBone(p, upper.restHead, upper.restTail);
      const pf = projectSignedAlongBone(p, fore.restHead, fore.restTail);
      const ph = projectSignedAlongBone(p, hand.restHead, hand.restTail);

      const r = src[idx];
      const g = src[idx + 1];
      const b = src[idx + 2];

      // Upper arm (from shoulder past elbow by +elbowOverlap)
      if (pu.distFromB >= -elbowOverlap && pf.distFromA <= elbowOverlap) {
        const fade = pu.distFromB < 0 ? clamp(1 + pu.distFromB / elbowOverlap, 0.2, 1) : 1;
        uImg.data[idx] = r;
        uImg.data[idx + 1] = g;
        uImg.data[idx + 2] = b;
        uImg.data[idx + 3] = Math.round(a * fade);
      }

      // Forearm (from -elbowOverlap before elbow to +wristOverlap past wrist)
      if (pf.distFromA >= -elbowOverlap && pf.distFromB >= -wristOverlap) {
        const fA = pf.distFromA < 0 ? clamp(1 + pf.distFromA / elbowOverlap, 0.2, 1) : 1;
        const fB = pf.distFromB < 0 ? clamp(1 + pf.distFromB / wristOverlap, 0.2, 1) : 1;
        fImg.data[idx] = r;
        fImg.data[idx + 1] = g;
        fImg.data[idx + 2] = b;
        fImg.data[idx + 3] = Math.round(a * Math.min(fA, fB));
      }

      // Hand (from -wristOverlap before wrist to fingertips)
      if (ph.distFromA >= -wristOverlap && pf.distFromB <= wristOverlap + 16) {
        const fA = ph.distFromA < 0 ? clamp(1 + ph.distFromA / wristOverlap, 0.25, 1) : 1;
        hImg.data[idx] = r;
        hImg.data[idx + 1] = g;
        hImg.data[idx + 2] = b;
        hImg.data[idx + 3] = Math.round(a * fA);
      }
    }
  }

  uCtx.putImageData(uImg, 0, 0);
  fCtx.putImageData(fImg, 0, 0);
  hCtx.putImageData(hImg, 0, 0);

  // Rounded dark sleeve overlap caps at elbow & wrist
  uCtx.save();
  uCtx.globalCompositeOperation = 'destination-over';
  uCtx.fillStyle = '#181722';
  uCtx.beginPath();
  uCtx.ellipse(upper.restTail.x, upper.restTail.y, 26, 26, 0, 0, Math.PI * 2);
  uCtx.fill();
  uCtx.restore();

  fCtx.save();
  fCtx.globalCompositeOperation = 'destination-over';
  fCtx.fillStyle = '#181722';
  fCtx.beginPath();
  fCtx.ellipse(fore.restHead.x, fore.restHead.y, 26, 26, 0, 0, Math.PI * 2);
  fCtx.fill();
  fCtx.beginPath();
  fCtx.ellipse(fore.restTail.x, fore.restTail.y, 18, 18, 0, 0, Math.PI * 2);
  fCtx.fill();
  fCtx.restore();

  hCtx.save();
  hCtx.globalCompositeOperation = 'destination-over';
  hCtx.fillStyle = '#E8E4F2';
  hCtx.beginPath();
  hCtx.ellipse(hand.restHead.x, hand.restHead.y, 18, 18, 0, 0, Math.PI * 2);
  hCtx.fill();
  hCtx.restore();

  return { upperCanvas: uC, foreCanvas: fC, handCanvas: hC };
}

function splitLegAndFoot(
  srcCanvas: HTMLCanvasElement,
  shin: BoneDef,
  foot: BoneDef,
  w: number,
  h: number
): { legCanvas: HTMLCanvasElement; footCanvas: HTMLCanvasElement } {
  const sCtx = srcCanvas.getContext('2d', { willReadFrequently: true })!;
  const src = sCtx.getImageData(0, 0, w, h).data;

  const [lC, lCtx] = makeCanvas(w, h);
  const [fC, fCtx] = makeCanvas(w, h);
  const lImg = lCtx.createImageData(w, h);
  const fImg = fCtx.createImageData(w, h);

  const ankleY = shin.restTail.y;
  const overlap = 24;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const a = src[idx + 3];
      if (a < 4) continue;
      const r = src[idx];
      const g = src[idx + 1];
      const b = src[idx + 2];

      if (y <= ankleY + overlap) {
        const fade = y > ankleY ? clamp(1 - (y - ankleY) / overlap, 0.2, 1) : 1;
        lImg.data[idx] = r;
        lImg.data[idx + 1] = g;
        lImg.data[idx + 2] = b;
        lImg.data[idx + 3] = Math.round(a * fade);
      }

      if (y >= ankleY - overlap) {
        const fade = y < ankleY ? clamp(1 - (ankleY - y) / overlap, 0.25, 1) : 1;
        fImg.data[idx] = r;
        fImg.data[idx + 1] = g;
        fImg.data[idx + 2] = b;
        fImg.data[idx + 3] = Math.round(a * fade);
      }
    }
  }

  lCtx.putImageData(lImg, 0, 0);
  fCtx.putImageData(fImg, 0, 0);

  // Ankle overlap cap behind shoe & leg hem
  lCtx.save();
  lCtx.globalCompositeOperation = 'destination-over';
  lCtx.fillStyle = '#161520';
  lCtx.beginPath();
  lCtx.ellipse(shin.restTail.x, ankleY, 34, 22, 0, 0, Math.PI * 2);
  lCtx.fill();
  lCtx.restore();

  fCtx.save();
  fCtx.globalCompositeOperation = 'destination-over';
  fCtx.fillStyle = '#E5E7EB';
  fCtx.beginPath();
  fCtx.ellipse(foot.restHead.x, ankleY, 32, 22, 0, 0, Math.PI * 2);
  fCtx.fill();
  fCtx.restore();

  return { legCanvas: lC, footCanvas: fC };
}

function splitHeadNeckAndFace(
  headSrcCanvas: HTMLCanvasElement,
  headBone: BoneDef,
  neckBone: BoneDef,
  variant: CharacterVariant,
  w: number,
  h: number
): {
  headCanvas: HTMLCanvasElement;
  neckCanvas: HTMLCanvasElement;
  eyesCanvas: HTMLCanvasElement;
  eyebrowsCanvas: HTMLCanvasElement;
  mouthCanvas: HTMLCanvasElement;
} {
  const sCtx = headSrcCanvas.getContext('2d', { willReadFrequently: true })!;
  const src = sCtx.getImageData(0, 0, w, h).data;

  const [hC, hCtx] = makeCanvas(w, h);
  const [nC, nCtx] = makeCanvas(w, h);
  const [eC, eCtx] = makeCanvas(w, h);
  const [bC, bCtx] = makeCanvas(w, h);
  const [mC, mCtx] = makeCanvas(w, h);

  const hImg = hCtx.createImageData(w, h);
  const nImg = nCtx.createImageData(w, h);
  const eImg = eCtx.createImageData(w, h);
  const bImg = bCtx.createImageData(w, h);
  const mImg = mCtx.createImageData(w, h);

  const chinY = headBone.restHead.y;
  const cx = (headBone.restHead.x + headBone.restTail.x) * 0.5;
  const headCy = (headBone.restHead.y + headBone.restTail.y) * 0.52;
  const sx = w / 1024;
  const sy = h / 1536;

  // Facial zone bounds inside the head outline (excludes outer head border ring)
  const faceMinX = variant === 'side' ? cx - 10 * sx : cx - 96 * sx;
  const faceMaxX = variant === 'side' ? cx + 115 * sx : cx + 96 * sx;
  const browMinY = headCy - 72 * sy;
  const browMaxY = headCy - 18 * sy;
  const eyeMinY = browMaxY;
  const eyeMaxY = headCy + 34 * sy;
  const mouthMinY = eyeMaxY;
  const mouthMaxY = chinY - 24 * sy;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const a = src[idx + 3];
      if (a < 4) continue;
      const r = src[idx];
      const g = src[idx + 1];
      const b = src[idx + 2];

      // Head (keeps full cranium + slight overlap onto top of neck)
      if (y <= chinY + 12 * sy) {
        hImg.data[idx] = r;
        hImg.data[idx + 1] = g;
        hImg.data[idx + 2] = b;
        hImg.data[idx + 3] = a;
      }

      // Neck (extends up behind chin by 26px + down into collar by 18px)
      if (y >= chinY - 26 * sy) {
        nImg.data[idx] = r;
        nImg.data[idx + 1] = g;
        nImg.data[idx + 2] = b;
        nImg.data[idx + 3] = a;
      }

      // Extract Eyes / Eyebrows / Mouth from dark facial ink on non-back views
      if (variant !== 'back' && x >= faceMinX && x <= faceMaxX) {
        const lum = (r + g + b) / 3;
        const isDarkFeature = lum < 175;
        if (!isDarkFeature) continue;

        // Avoid outer head stroke
        const normDx = (x - cx) / (122 * sx);
        const normDy = (y - headCy) / (112 * sy);
        if (variant !== 'side' && normDx * normDx + normDy * normDy > 0.84) continue;
        if (variant === 'side' && Math.hypot(x - cx, y - headCy) > 125 * sx) continue;

        if (y >= browMinY && y < browMaxY) {
          bImg.data[idx] = r;
          bImg.data[idx + 1] = g;
          bImg.data[idx + 2] = b;
          bImg.data[idx + 3] = a;
        } else if (y >= eyeMinY && y < eyeMaxY) {
          eImg.data[idx] = r;
          eImg.data[idx + 1] = g;
          eImg.data[idx + 2] = b;
          eImg.data[idx + 3] = a;
        } else if (y >= mouthMinY && y <= mouthMaxY) {
          mImg.data[idx] = r;
          mImg.data[idx + 1] = g;
          mImg.data[idx + 2] = b;
          mImg.data[idx + 3] = a;
        }
      }
    }
  }

  hCtx.putImageData(hImg, 0, 0);
  nCtx.putImageData(nImg, 0, 0);
  eCtx.putImageData(eImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);
  mCtx.putImageData(mImg, 0, 0);

  // Hidden neck overlap tucked behind chin and collar
  nCtx.save();
  nCtx.globalCompositeOperation = 'destination-over';
  nCtx.fillStyle = '#E6E1EF';
  nCtx.beginPath();
  nCtx.ellipse(
    neckBone.restTail.x,
    neckBone.restTail.y - 10 * sy,
    30 * sx,
    24 * sy,
    0,
    0,
    Math.PI * 2
  );
  nCtx.fill();
  nCtx.beginPath();
  nCtx.ellipse(
    neckBone.restHead.x,
    neckBone.restHead.y + 8 * sy,
    34 * sx,
    20 * sy,
    0,
    0,
    Math.PI * 2
  );
  nCtx.fill();
  nCtx.restore();

  return {
    headCanvas: hC,
    neckCanvas: nC,
    eyesCanvas: eC,
    eyebrowsCanvas: bC,
    mouthCanvas: mC,
  };
}

function buildFingerSheetCanvas(): HTMLCanvasElement {
  const gestures: HandGesture[] = [
    'open',
    'fist',
    'point',
    'thumb_up',
    'peace',
    'count_1',
    'count_2',
    'count_3',
    'count_4',
    'count_5',
    'grab',
  ];
  const cell = 144;
  const cols = 4;
  const rows = Math.ceil(gestures.length / cols);
  const [sheet, ctx] = makeCanvas(cols * cell, rows * cell);
  const [tmp] = makeCanvas(cell, cell);

  gestures.forEach((g, idx) => {
    renderHandGestureCanvas(tmp, g);
    const cx = (idx % cols) * cell;
    const cy = Math.floor(idx / cols) * cell;
    ctx.drawImage(tmp, cx, cy);
  });

  return sheet;
}

function computeCanvasMetrics(
  canvas: HTMLCanvasElement,
  id: ArtworkPartId,
  overlapBleedPx: number,
  notes?: string
): ArtworkPartInfo {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const data = ctx.getImageData(0, 0, w, h).data;

  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;
  let opaquePixels = 0;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > 8) {
        opaquePixels++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  return {
    id,
    label: ARTWORK_PART_LABELS[id],
    fileName: `${id}.png`,
    width: w,
    height: h,
    boundingBox:
      maxX >= minX
        ? { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 }
        : null,
    opaquePixels,
    hasVisiblePixels: opaquePixels > 0,
    overlapBleedPx,
    notes,
  };
}

/**
 * Generates all 18 separate transparent PNG artwork parts with joint overlap bleeds.
 */
export function buildAll18ArtworkParts(
  assets: CharacterAssets,
  bones: BoneDef[]
): ArtworkPartsResult {
  const byId = Object.fromEntries(bones.map((b) => [b.id, b])) as Record<BoneId, BoneDef>;
  const { width: w, height: h, layerCanvases, variant } = assets;

  const armL = extractLimbChain(
    layerCanvases.arm_l,
    byId.upper_arm_l,
    byId.forearm_l,
    byId.hand_l,
    w,
    h
  );
  const armR = extractLimbChain(
    layerCanvases.arm_r,
    byId.upper_arm_r,
    byId.forearm_r,
    byId.hand_r,
    w,
    h
  );
  const legL = splitLegAndFoot(layerCanvases.leg_l, byId.shin_l, byId.foot_l, w, h);
  const legR = splitLegAndFoot(layerCanvases.leg_r, byId.shin_r, byId.foot_r, w, h);
  const headParts = splitHeadNeckAndFace(
    layerCanvases.head,
    byId.head,
    byId.neck,
    variant,
    w,
    h
  );

  // Torso clone
  const [torsoC, torsoCtx] = makeCanvas(w, h);
  torsoCtx.drawImage(layerCanvases.torso, 0, 0);

  // Fingers sheet (rendered only in browser when CanvasRenderingContext2D has roundRect, or skipped cleanly in minimal shims)
  let fingersC: HTMLCanvasElement;
  try {
    fingersC = buildFingerSheetCanvas();
  } catch {
    [fingersC] = makeCanvas(576, 432);
  }

  // Hair transparent layer (character is smooth/bald-headed; preserved cleanly for 18-part schema parity)
  const [hairC] = makeCanvas(w, h);

  const canvases: Record<ArtworkPartId, HTMLCanvasElement> = {
    head: headParts.headCanvas,
    neck: headParts.neckCanvas,
    torso: torsoC,
    arm_l: armL.upperCanvas,
    arm_r: armR.upperCanvas,
    forearm_l: armL.foreCanvas,
    forearm_r: armR.foreCanvas,
    hand_l: armL.handCanvas,
    hand_r: armR.handCanvas,
    leg_l: legL.legCanvas,
    leg_r: legR.legCanvas,
    foot_l: legL.footCanvas,
    foot_r: legR.footCanvas,
    fingers: fingersC,
    eyes: headParts.eyesCanvas,
    eyebrows: headParts.eyebrowsCanvas,
    mouth: headParts.mouthCanvas,
    hair: hairC,
  };

  const overlapMap: Record<ArtworkPartId, number> = {
    head: 12,
    neck: 26,
    torso: 24,
    arm_l: 28,
    arm_r: 28,
    forearm_l: 28,
    forearm_r: 28,
    hand_l: 18,
    hand_r: 18,
    leg_l: 34,
    leg_r: 34,
    foot_l: 24,
    foot_r: 24,
    fingers: 8,
    eyes: 0,
    eyebrows: 0,
    mouth: 0,
    hair: 0,
  };

  const manifest = {} as Record<ArtworkPartId, ArtworkPartInfo>;
  for (const id of ARTWORK_PART_ORDER) {
    const note =
      id === 'hair'
        ? 'Character is bald/smooth-headed; clean transparent texture preserved.'
        : variant === 'back' && (id === 'eyes' || id === 'eyebrows' || id === 'mouth')
        ? 'Back view has no facial features visible.'
        : undefined;
    manifest[id] = computeCanvasMetrics(canvases[id], id, overlapMap[id], note);
  }

  return { canvases, manifest };
}

export function getLayerSourceSummary(assets: CharacterAssets): Record<LayerId, number> {
  const out = {} as Record<LayerId, number>;
  const ids: LayerId[] = ['head', 'torso', 'arm_l', 'arm_r', 'leg_l', 'leg_r'];
  for (const id of ids) {
    const c = assets.layerCanvases[id];
    const data = c.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, c.width, c.height).data;
    let count = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i] > 8) count++;
    out[id] = count;
  }
  return out;
}
