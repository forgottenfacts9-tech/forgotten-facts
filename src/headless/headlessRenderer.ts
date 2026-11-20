import fs from 'node:fs';
import path from 'node:path';
import { BONE_INDEX_MAP, DEFAULT_IMAGE_HEIGHT, DEFAULT_IMAGE_WIDTH } from '../rig/defaultRig';
import { clamp, solveFK } from '../rig/kinematics';
import {
  AnimationClip,
  BoneDef,
  CharacterVariant,
  FaceState,
  HandGesture,
  LayerId,
  LayerMesh,
  MeshVertex,
  PoseState,
} from '../rig/types';
import {
  buildBoneDualQuats,
  getOrderedLayerIds,
  skinMeshVertices,
} from '../rig/webglRenderer';
import { decodePngFile } from './pngCodec';

export interface HeadlessTexture {
  width: number;
  height: number;
  // Premultiplied float RGBA [0..1] for exact WebGL2 UNPACK_PREMULTIPLY_ALPHA parity
  premul: Float32Array;
}

export interface HeadlessRigBundle {
  variant: Exclude<CharacterVariant, 'custom'>;
  sourceWidth: number;
  sourceHeight: number;
  bones: BoneDef[];
  meshes: Record<LayerId, LayerMesh>;
  textures: Record<LayerId, HeadlessTexture>;
  clips: AnimationClip[];
}

function makeTextureFromRgba(
  width: number,
  height: number,
  rgba: Uint8ClampedArray
): HeadlessTexture {
  const premul = new Float32Array(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const o = i * 4;
    const a = rgba[o + 3] / 255;
    premul[o] = (rgba[o] / 255) * a;
    premul[o + 1] = (rgba[o + 1] / 255) * a;
    premul[o + 2] = (rgba[o + 2] / 255) * a;
    premul[o + 3] = a;
  }
  return { width, height, premul };
}

/**
 * Loads a character rig & meshes strictly from exported JSON + PNG layer textures on disk
 * (zero dependency on browser or RigForge Editor UI).
 */
export function loadHeadlessRigFromJson(rigPackageOrDir: string): HeadlessRigBundle {
  const resolved = path.resolve(rigPackageOrDir);
  const pkgPath = fs.statSync(resolved).isDirectory()
    ? path.join(resolved, 'complete-rig-package.json')
    : resolved;

  if (!fs.existsSync(pkgPath)) {
    throw new Error(`Rig JSON package not found: ${pkgPath}`);
  }

  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8')) as {
    variant: Exclude<CharacterVariant, 'custom'>;
    renderingData?: { canvasWidth?: number; canvasHeight?: number };
    skeletonAndRigData: { bones: BoneDef[] };
    meshAndSkinningData: {
      layers: Record<
        LayerId,
        {
          id: LayerId;
          label: string;
          textureFile: string;
          meshVertices: Array<{ index: number; x: number; y: number; mask: number }>;
          uvCoordinates: Array<[number, number]>;
          triangleIndices: number[];
          weightData: Array<{
            vertexIndex: number;
            b0: number;
            w0: number;
            b1: number;
            w1: number;
          }>;
        }
      >;
    };
    animationData: {
      animations: Array<{
        id: string;
        name: string;
        subtitle: string;
        category: AnimationClip['category'];
        fps: number;
        totalFrames: number;
        interpolation?: AnimationClip['interpolation'];
        loop: boolean;
        keyframes: Array<{ frame: number; pose: PoseState }>;
      }>;
    };
  };

  const baseDir = path.dirname(pkgPath);
  const layersDir = path.join(baseDir, 'layers');
  const layerIds: LayerId[] = ['leg_l', 'leg_r', 'torso', 'head', 'arm_l', 'arm_r'];

  const meshes = {} as Record<LayerId, LayerMesh>;
  const textures = {} as Record<LayerId, HeadlessTexture>;

  for (const lid of layerIds) {
    const ld = pkg.meshAndSkinningData.layers[lid];
    const vertices: MeshVertex[] = ld.meshVertices.map((mv, idx) => {
      const uv = ld.uvCoordinates[idx] ?? [0, 0];
      const wt = ld.weightData[idx];
      return {
        x: mv.x,
        y: mv.y,
        u: uv[0],
        v: uv[1],
        mask: mv.mask,
        b0: wt?.b0 ?? 0,
        w0: wt?.w0 ?? 1,
        b1: wt?.b1 ?? 0,
        w1: wt?.w1 ?? 0,
      };
    });

    meshes[lid] = {
      id: lid,
      label: ld.label,
      vertices,
      indices: new Uint16Array(ld.triangleIndices),
    };

    const texFile = path.join(layersDir, ld.textureFile || `${lid}.png`);
    if (!fs.existsSync(texFile)) {
      throw new Error(`Missing layer PNG texture: ${texFile}`);
    }
    const png = decodePngFile(texFile);
    textures[lid] = makeTextureFromRgba(png.width, png.height, png.data);
  }

  const clips: AnimationClip[] = (pkg.animationData?.animations ?? []).map((a) => ({
    id: a.id,
    name: a.name,
    subtitle: a.subtitle,
    category: a.category,
    fps: a.fps,
    totalFrames: a.totalFrames,
    interpolation: a.interpolation === 'spline' ? 'spline' : 'ease',
    loop: a.loop,
    keyframes: a.keyframes.map((k) => ({ frame: k.frame, pose: k.pose })),
  }));

  return {
    variant: pkg.variant,
    sourceWidth: pkg.renderingData?.canvasWidth ?? DEFAULT_IMAGE_WIDTH,
    sourceHeight: pkg.renderingData?.canvasHeight ?? DEFAULT_IMAGE_HEIGHT,
    bones: pkg.skeletonAndRigData.bones,
    meshes,
    textures,
    clips,
  };
}

// Lightweight anti-aliased software 2D drawing helpers for headless facial & hand overlays
function blendPremulPixel(
  fb: Float32Array,
  w: number,
  h: number,
  x: number,
  y: number,
  sr: number,
  sg: number,
  sb: number,
  sa: number
) {
  if (x < 0 || x >= w || y < 0 || y >= h || sa <= 0.004) return;
  const idx = (y * w + x) * 4;
  const invA = 1 - sa;
  fb[idx] = sr * sa + fb[idx] * invA;
  fb[idx + 1] = sg * sa + fb[idx + 1] * invA;
  fb[idx + 2] = sb * sa + fb[idx + 2] * invA;
  fb[idx + 3] = sa + fb[idx + 3] * invA;
}

function drawSoftDisc(
  fb: Float32Array,
  w: number,
  h: number,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  r: number,
  g: number,
  b: number,
  a: number
) {
  if (rx <= 0.5 || ry <= 0.5) return;
  const x0 = Math.max(0, Math.floor(cx - rx - 2));
  const x1 = Math.min(w - 1, Math.ceil(cx + rx + 2));
  const y0 = Math.max(0, Math.floor(cy - ry - 2));
  const y1 = Math.min(h - 1, Math.ceil(cy + ry + 2));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = (x + 0.5 - cx) / rx;
      const dy = (y + 0.5 - cy) / ry;
      const dist = Math.hypot(dx, dy);
      if (dist <= 1.0 + 1.2 / Math.min(rx, ry)) {
        const aa = clamp((1.0 - dist) * Math.min(rx, ry) + 0.5, 0, 1);
        blendPremulPixel(fb, w, h, x, y, r, g, b, a * aa);
      }
    }
  }
}

function drawSoftSegment(
  fb: Float32Array,
  w: number,
  h: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  radius: number,
  r: number,
  g: number,
  b: number,
  a: number
) {
  const x0 = Math.max(0, Math.floor(Math.min(ax, bx) - radius - 2));
  const x1 = Math.min(w - 1, Math.ceil(Math.max(ax, bx) + radius + 2));
  const y0 = Math.max(0, Math.floor(Math.min(ay, by) - radius - 2));
  const y1 = Math.min(h - 1, Math.ceil(Math.max(ay, by) + radius + 2));
  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = Math.max(1e-5, abx * abx + aby * aby);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const px = x + 0.5 - ax;
      const py = y + 0.5 - ay;
      const t = clamp((px * abx + py * aby) / lenSq, 0, 1);
      const dist = Math.hypot(px - abx * t, py - aby * t);
      if (dist <= radius + 1.0) {
        const aa = clamp(radius + 0.5 - dist, 0, 1);
        blendPremulPixel(fb, w, h, x, y, r, g, b, a * aa);
      }
    }
  }
}

function renderHeadlessFaceOverlay(
  fb: Float32Array,
  w: number,
  h: number,
  cx: number,
  cy: number,
  angle: number,
  qSize: number,
  face: FaceState,
  zoom: number
) {
  const scale = (qSize / 256) * zoom;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const xf = (lx: number, ly: number): [number, number] => [
    cx + (lx * cos - ly * sin) * scale,
    cy + (lx * sin + ly * cos) * scale,
  ];

  // Radial feathered face mask matching renderFacePatchCanvas (covers full brow/mouth region cleanly)
  const [maskCx, maskCy] = xf(0, 2);
  const maskR = 114 * scale;
  const x0 = Math.max(0, Math.floor(maskCx - maskR - 2));
  const x1 = Math.min(w - 1, Math.ceil(maskCx + maskR + 2));
  const y0 = Math.max(0, Math.floor(maskCy - maskR - 2));
  const y1 = Math.min(h - 1, Math.ceil(maskCy + maskR + 2));
  for (let py = y0; py <= y1; py++) {
    for (let px = x0; px <= x1; px++) {
      const dist = Math.hypot(px + 0.5 - maskCx, py + 0.5 - maskCy);
      if (dist <= maskR) {
        const ratio = dist / maskR;
        const aa = ratio <= 0.88 ? 1 : clamp((1 - ratio) / 0.12, 0, 1);
        blendPremulPixel(fb, w, h, px, py, 0.98, 0.976, 0.996, aa);
      }
    }
  }

  if ((face.blush ?? 0) > 0.05) {
    const ba = clamp(face.blush ?? 0, 0, 1) * 0.4;
    const [blX, blY] = xf(-48, 28);
    const [brX, brY] = xf(48, 28);
    drawSoftDisc(fb, w, h, blX, blY, 17 * scale, 8 * scale, 0.98, 0.44, 0.52, ba);
    drawSoftDisc(fb, w, h, brX, brY, 17 * scale, 8 * scale, 0.98, 0.44, 0.52, ba);
  }

  // Left & Right Eyes
  for (const [ex, open, isLeft] of [
    [-34, face.eyeOpenL, true],
    [34, face.eyeOpenR, false],
  ] as const) {
    const [eCx, eCy] = xf(ex, 4);
    if (open < 0.16) {
      const [p1x, p1y] = xf(ex - 16, 6);
      const [p2x, p2y] = xf(ex + 16, 6);
      drawSoftSegment(fb, w, h, p1x, p1y, p2x, p2y, 2.6 * scale, 0.07, 0.07, 0.1, 1);
    } else {
      const effRy = 18 * clamp(open, 0.22, 1.38) * scale;
      const effRx = 18 * scale;
      drawSoftDisc(fb, w, h, eCx, eCy, effRx + 2 * scale, effRy + 2 * scale, 0.07, 0.07, 0.1, 1);
      drawSoftDisc(fb, w, h, eCx, eCy, effRx, effRy, 1, 1, 1, 1);
      const ix = clamp(face.gazeX, -1, 1) * 6;
      const iy = clamp(face.gazeY, -1, 1) * 5;
      const [pCx, pCy] = xf(ex + ix, 4 + iy);
      const irisR = 11 * scale;
      drawSoftDisc(fb, w, h, pCx, pCy, irisR, irisR, 0.07, 0.07, 0.1, 1);
      const [cCx, cCy] = xf(ex + ix - 3, 4 + iy - 3);
      drawSoftDisc(fb, w, h, cCx, cCy, 3.2 * scale, 3.2 * scale, 1, 1, 1, 1);
      void isLeft;
    }

    // Eyebrows
    const dir = isLeft ? 1 : -1;
    const tilt = dir * (-face.browAngle * 7);
    const by = -26 - face.browLift * 12;
    const [b1x, b1y] = xf(ex - 17, by - tilt);
    const [b2x, b2y] = xf(ex + 17, by + tilt);
    drawSoftSegment(fb, w, h, b1x, b1y, b2x, b2y, 3.2 * scale, 0.07, 0.07, 0.1, 1);
  }

  // Mouth
  const my = 46;
  const openMouth = ['open', 'A', 'O', 'U', 'E', 'shout', 'grin'].includes(face.mouth);
  if (openMouth) {
    const mRx = (face.mouth === 'U' ? 9 : face.mouth === 'grin' ? 22 : 16) * scale;
    const mRy = (face.mouth === 'shout' ? 16 : face.mouth === 'E' ? 8 : 12) * scale;
    const [mCx, mCy] = xf(0, my + 2);
    drawSoftDisc(fb, w, h, mCx, mCy, mRx + 2 * scale, mRy + 2 * scale, 0.07, 0.07, 0.1, 1);
    drawSoftDisc(fb, w, h, mCx, mCy, mRx, mRy, 0.72, 0.24, 0.3, 1);
  } else {
    const curve = face.mouth === 'smile' ? 4 : face.mouth === 'frown' ? -4 : 0;
    const [m1x, m1y] = xf(-14, my - curve * 0.4);
    const [mMidX, mMidY] = xf(0, my + curve);
    const [m2x, m2y] = xf(14, my - curve * 0.4);
    drawSoftSegment(fb, w, h, m1x, m1y, mMidX, mMidY, 2.3 * scale, 0.07, 0.07, 0.1, 1);
    drawSoftSegment(fb, w, h, mMidX, mMidY, m2x, m2y, 2.3 * scale, 0.07, 0.07, 0.1, 1);
  }
}

function renderHeadlessHandOverlay(
  fb: Float32Array,
  w: number,
  h: number,
  cx: number,
  cy: number,
  angle: number,
  gesture: HandGesture,
  zoom: number
) {
  if (gesture === 'default') return;
  const scale = (190 / 144) * zoom;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const xf = (lx: number, ly: number): [number, number] => [
    cx + (lx * cos - ly * sin) * scale,
    cy + (lx * sin + ly * cos) * scale,
  ];

  // Palm anchored cleanly into wrist cuff (-34..+8 along bone axis)
  const [pCx, pCy] = xf(-16, 0);
  drawSoftDisc(fb, w, h, pCx, pCy, 22 * scale, 22 * scale, 0.07, 0.07, 0.1, 1);
  drawSoftDisc(fb, w, h, pCx, pCy, 18 * scale, 18 * scale, 0.98, 0.976, 0.996, 1);

  const fingerCount =
    gesture === 'open' || gesture === 'count_5'
      ? 4
      : gesture === 'count_4'
      ? 4
      : gesture === 'count_3'
      ? 3
      : gesture === 'peace' || gesture === 'count_2'
      ? 2
      : gesture === 'point' || gesture === 'count_1'
      ? 1
      : 0;

  for (let i = 0; i < fingerCount; i++) {
    const oy = -15 + i * 10;
    const [f1x, f1y] = xf(2, oy);
    const [f2x, f2y] = xf(34, oy + (i - 1.5) * 4);
    drawSoftSegment(fb, w, h, f1x, f1y, f2x, f2y, 6.2 * scale, 0.07, 0.07, 0.1, 1);
    drawSoftSegment(fb, w, h, f1x, f1y, f2x, f2y, 3.7 * scale, 0.98, 0.976, 0.996, 1);
  }

  if (gesture === 'thumb_up' || gesture === 'open' || gesture === 'count_5') {
    const [t1x, t1y] = xf(-12, -14);
    const [t2x, t2y] = xf(-14, -36);
    drawSoftSegment(fb, w, h, t1x, t1y, t2x, t2y, 6.4 * scale, 0.07, 0.07, 0.1, 1);
    drawSoftSegment(fb, w, h, t1x, t1y, t2x, t2y, 3.8 * scale, 0.98, 0.976, 0.996, 1);
  }
}

export class HeadlessRigRenderer {
  private bundle: HeadlessRigBundle;
  private scratchBuffers: Partial<Record<LayerId, Float32Array>> = {};
  private fb: Float32Array;
  private outWidth: number;
  private outHeight: number;

  constructor(bundle: HeadlessRigBundle, outWidth: number, outHeight: number) {
    this.bundle = bundle;
    this.outWidth = outWidth;
    this.outHeight = outHeight;
    this.fb = new Float32Array(outWidth * outHeight * 4);
    for (const lid of ['leg_l', 'leg_r', 'torso', 'head', 'arm_l', 'arm_r'] as LayerId[]) {
      this.scratchBuffers[lid] = new Float32Array(bundle.meshes[lid].vertices.length * 5);
    }
  }

  renderFrameRgba(
    pose: PoseState,
    camera?: { x?: number; y?: number; zoom?: number },
    backgroundHex?: string | null
  ): Uint8ClampedArray {
    const { outWidth: vw, outHeight: vh, bundle, fb } = this;
    fb.fill(0);

    const baseScale =
      Math.min(vw / bundle.sourceWidth, vh / bundle.sourceHeight) * 0.92;
    const zoom = baseScale * (camera?.zoom ?? 1.0);
    const camOffX = ((camera?.x ?? bundle.sourceWidth * 0.5) - bundle.sourceWidth * 0.5) * zoom;
    const camOffY = ((camera?.y ?? bundle.sourceHeight * 0.5) - bundle.sourceHeight * 0.5) * zoom;
    const panX = (vw - bundle.sourceWidth * zoom) * 0.5 - camOffX;
    const panY = (vh - bundle.sourceHeight * zoom) * 0.5 - camOffY;

    const worldTransforms = solveFK(bundle.bones, pose);
    const dqs = buildBoneDualQuats(worldTransforms);
    const orderedIds = getOrderedLayerIds(pose.layerZ);

    for (const lid of orderedIds) {
      const mesh = bundle.meshes[lid];
      const buf = this.scratchBuffers[lid]!;
      const tex = bundle.textures[lid];

      const customHandR =
        lid === 'arm_r' &&
        pose.handGestureR &&
        pose.handGestureR !== 'default' &&
        bundle.variant !== 'back';
      const customHandL =
        lid === 'arm_l' &&
        pose.handGestureL &&
        pose.handGestureL !== 'default' &&
        bundle.variant !== 'back';
      const hideBoneIdx = customHandR
        ? BONE_INDEX_MAP.hand_r
        : customHandL
        ? BONE_INDEX_MAP.hand_l
        : -1;

      skinMeshVertices(mesh, dqs, buf, hideBoneIdx);

      const tw = tex.width;
      const th = tex.height;
      const tPremul = tex.premul;
      const indices = mesh.indices;

      for (let t = 0; t < indices.length; t += 3) {
        const i0 = indices[t] * 5;
        const i1 = indices[t + 1] * 5;
        const i2 = indices[t + 2] * 5;

        const x0 = buf[i0] * zoom + panX;
        const y0 = buf[i0 + 1] * zoom + panY;
        const u0 = buf[i0 + 2];
        const v0 = buf[i0 + 3];
        const a0 = buf[i0 + 4];

        const x1 = buf[i1] * zoom + panX;
        const y1 = buf[i1 + 1] * zoom + panY;
        const u1 = buf[i1 + 2];
        const v1 = buf[i1 + 3];
        const a1 = buf[i1 + 4];

        const x2 = buf[i2] * zoom + panX;
        const y2 = buf[i2 + 1] * zoom + panY;
        const u2 = buf[i2 + 2];
        const v2 = buf[i2 + 3];
        const a2 = buf[i2 + 4];

        const area = (x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0);
        if (Math.abs(area) < 1e-4) continue;
        const invArea = 1 / area;
        const sign = area > 0 ? 1 : -1;

        const minX = Math.max(0, Math.floor(Math.min(x0, x1, x2)));
        const maxX = Math.min(vw - 1, Math.ceil(Math.max(x0, x1, x2)));
        const minY = Math.max(0, Math.floor(Math.min(y0, y1, y2)));
        const maxY = Math.min(vh - 1, Math.ceil(Math.max(y0, y1, y2)));

        for (let py = minY; py <= maxY; py++) {
          const cy = py + 0.5;
          for (let px = minX; px <= maxX; px++) {
            const cx = px + 0.5;
            const e0 = ((x2 - x1) * (cy - y1) - (y2 - y1) * (cx - x1)) * sign;
            if (e0 < -1e-4) continue;
            const e1 = ((x0 - x2) * (cy - y2) - (y0 - y2) * (cx - x2)) * sign;
            if (e1 < -1e-4) continue;
            const e2 = ((x1 - x0) * (cy - y0) - (y1 - y0) * (cx - x0)) * sign;
            if (e2 < -1e-4) continue;

            const w0 = e0 * sign * invArea;
            const w1 = e1 * sign * invArea;
            const w2 = 1 - w0 - w1;

            const vAlpha = w0 * a0 + w1 * a1 + w2 * a2;
            if (vAlpha < 0.004) continue;

            const u = clamp(w0 * u0 + w1 * u1 + w2 * u2, 0, 1);
            const v = clamp(w0 * v0 + w1 * v1 + w2 * v2, 0, 1);

            // Bilinear texture lookup matching GL_LINEAR + CLAMP_TO_EDGE
            const fx = clamp(u * (tw - 1), 0, tw - 1);
            const fy = clamp(v * (th - 1), 0, th - 1);
            const ix0 = Math.floor(fx);
            const iy0 = Math.floor(fy);
            const ix1 = Math.min(tw - 1, ix0 + 1);
            const iy1 = Math.min(th - 1, iy0 + 1);
            const tx = fx - ix0;
            const ty = fy - iy0;

            const o00 = (iy0 * tw + ix0) * 4;
            const o10 = (iy0 * tw + ix1) * 4;
            const o01 = (iy1 * tw + ix0) * 4;
            const o11 = (iy1 * tw + ix1) * 4;

            const k00 = (1 - tx) * (1 - ty);
            const k10 = tx * (1 - ty);
            const k01 = (1 - tx) * ty;
            const k11 = tx * ty;

            const sa =
              (tPremul[o00 + 3] * k00 +
                tPremul[o10 + 3] * k10 +
                tPremul[o01 + 3] * k01 +
                tPremul[o11 + 3] * k11) *
              vAlpha;
            if (sa < 0.004) continue;

            const sr =
              (tPremul[o00] * k00 +
                tPremul[o10] * k10 +
                tPremul[o01] * k01 +
                tPremul[o11] * k11) *
              vAlpha;
            const sg =
              (tPremul[o00 + 1] * k00 +
                tPremul[o10 + 1] * k10 +
                tPremul[o01 + 1] * k01 +
                tPremul[o11 + 1] * k11) *
              vAlpha;
            const sb =
              (tPremul[o00 + 2] * k00 +
                tPremul[o10 + 2] * k10 +
                tPremul[o01 + 2] * k01 +
                tPremul[o11 + 2] * k11) *
              vAlpha;

            const dIdx = (py * vw + px) * 4;
            const invSa = 1 - sa;
            fb[dIdx] = sr + fb[dIdx] * invSa;
            fb[dIdx + 1] = sg + fb[dIdx + 1] * invSa;
            fb[dIdx + 2] = sb + fb[dIdx + 2] * invSa;
            fb[dIdx + 3] = sa + fb[dIdx + 3] * invSa;
          }
        }
      }

      if (
        lid === 'head' &&
        pose.face?.active &&
        bundle.variant !== 'back' &&
        bundle.variant !== 'side'
      ) {
        const hw = worldTransforms.head;
        if (hw) {
          const fcx = (hw.worldHead.x + (hw.worldTail.x - hw.worldHead.x) * 0.5) * zoom + panX;
          const fcy = (hw.worldHead.y + (hw.worldTail.y - hw.worldHead.y) * 0.5) * zoom + panY;
          const qSize = bundle.variant === 'apose' ? 274 : 244;
          renderHeadlessFaceOverlay(
            fb,
            vw,
            vh,
            fcx,
            fcy,
            hw.worldAngle + Math.PI * 0.5,
            qSize,
            pose.face,
            zoom
          );
        }
      }

      if (customHandR) {
        const hr = worldTransforms.hand_r;
        if (hr) {
          const midX = (hr.worldHead.x + (hr.worldTail.x - hr.worldHead.x) * 0.42) * zoom + panX;
          const midY = (hr.worldHead.y + (hr.worldTail.y - hr.worldHead.y) * 0.42) * zoom + panY;
          renderHeadlessHandOverlay(
            fb,
            vw,
            vh,
            midX,
            midY,
            hr.worldAngle,
            pose.handGestureR!,
            zoom
          );
        }
      }

      if (customHandL) {
        const hl = worldTransforms.hand_l;
        if (hl) {
          const midX = (hl.worldHead.x + (hl.worldTail.x - hl.worldHead.x) * 0.42) * zoom + panX;
          const midY = (hl.worldHead.y + (hl.worldTail.y - hl.worldHead.y) * 0.42) * zoom + panY;
          renderHeadlessHandOverlay(
            fb,
            vw,
            vh,
            midX,
            midY,
            hl.worldAngle,
            pose.handGestureL!,
            zoom
          );
        }
      }
    }

    // Un-premultiply back to straight RGBA8 (or composite over backgroundHex if requested)
    let bgR = 0;
    let bgG = 0;
    let bgB = 0;
    let hasBg = false;
    if (backgroundHex && /^#[0-9a-fA-F]{6}$/.test(backgroundHex)) {
      hasBg = true;
      bgR = parseInt(backgroundHex.slice(1, 3), 16) / 255;
      bgG = parseInt(backgroundHex.slice(3, 5), 16) / 255;
      bgB = parseInt(backgroundHex.slice(5, 7), 16) / 255;
    }

    const out = new Uint8ClampedArray(vw * vh * 4);
    for (let i = 0; i < vw * vh; i++) {
      const o = i * 4;
      const a = clamp(fb[o + 3], 0, 1);
      if (hasBg) {
        const inv = 1 - a;
        out[o] = Math.round(clamp(fb[o] + bgR * inv, 0, 1) * 255);
        out[o + 1] = Math.round(clamp(fb[o + 1] + bgG * inv, 0, 1) * 255);
        out[o + 2] = Math.round(clamp(fb[o + 2] + bgB * inv, 0, 1) * 255);
        out[o + 3] = 255;
      } else if (a > 0.002) {
        const invA = 1 / a;
        out[o] = Math.round(clamp(fb[o] * invA, 0, 1) * 255);
        out[o + 1] = Math.round(clamp(fb[o + 1] * invA, 0, 1) * 255);
        out[o + 2] = Math.round(clamp(fb[o + 2] * invA, 0, 1) * 255);
        out[o + 3] = Math.round(a * 255);
      }
    }
    return out;
  }
}
