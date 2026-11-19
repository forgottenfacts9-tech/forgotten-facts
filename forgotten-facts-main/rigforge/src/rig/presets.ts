import { buildClipLibrary } from './animationLibrary';
import { clonePose, createRestPose } from './defaultRig';
import { clamp, lerp, lerpAngle, syncIKTargetsFromPose } from './kinematics';
import {
  AnimationClip,
  BoneDef,
  CharacterVariant,
  FaceState,
  PoseState,
} from './types';

export function createStandingPose(
  bones: BoneDef[],
  variant: CharacterVariant
): PoseState {
  if (variant === 'apose' || variant === 'back' || variant === 'side') {
    return createRestPose(bones, variant);
  }
  const base = createRestPose(bones, variant);
  base.angles.upper_arm_l = -1.16;
  base.angles.forearm_l = -0.1;
  base.angles.hand_l = 0.08;
  base.angles.upper_arm_r = 1.16;
  base.angles.forearm_r = 0.1;
  base.angles.hand_r = -0.08;
  return syncIKTargetsFromPose(bones, base);
}

function interpolateFace(
  a: FaceState | undefined,
  b: FaceState | undefined,
  t: number
): FaceState | undefined {
  if (!a?.active && !b?.active) return undefined;
  const fa: FaceState = a ?? {
    active: true,
    eyeOpenL: 1,
    eyeOpenR: 1,
    gazeX: 0,
    gazeY: 0,
    browAngle: -0.2,
    browLift: 0,
    mouth: 'closed',
  };
  const fb: FaceState = b ?? {
    active: true,
    eyeOpenL: 1,
    eyeOpenR: 1,
    gazeX: 0,
    gazeY: 0,
    browAngle: -0.2,
    browLift: 0,
    mouth: 'closed',
  };
  return {
    active: true,
    eyeOpenL: lerp(fa.eyeOpenL, fb.eyeOpenL, t),
    eyeOpenR: lerp(fa.eyeOpenR, fb.eyeOpenR, t),
    gazeX: lerp(fa.gazeX, fb.gazeX, t),
    gazeY: lerp(fa.gazeY, fb.gazeY, t),
    browAngle: lerp(fa.browAngle, fb.browAngle, t),
    browLift: lerp(fa.browLift, fb.browLift, t),
    tears: lerp(fa.tears ?? 0, fb.tears ?? 0, t),
    blush: lerp(fa.blush ?? 0, fb.blush ?? 0, t),
    sweat: lerp(fa.sweat ?? 0, fb.sweat ?? 0, t),
    mouth: t < 0.5 ? fa.mouth : fb.mouth,
    irisHeartOrStar: t < 0.5 ? fa.irisHeartOrStar : fb.irisHeartOrStar,
  };
}

export function interpolatePoses(
  bones: BoneDef[],
  a: PoseState,
  b: PoseState,
  t: number
): PoseState {
  const smoothT = 0.5 - 0.5 * Math.cos(clamp(t, 0, 1) * Math.PI);
  const out = clonePose(a);
  out.rootOffset = {
    x: lerp(a.rootOffset.x, b.rootOffset.x, smoothT),
    y: lerp(a.rootOffset.y, b.rootOffset.y, smoothT),
  };

  for (const bone of bones) {
    const id = bone.id;
    out.angles[id] = lerpAngle(a.angles[id] ?? 0, b.angles[id] ?? 0, smoothT);
    out.scaleX[id] = lerp(a.scaleX[id] ?? 1, b.scaleX[id] ?? 1, smoothT);
    out.scaleY[id] = lerp(a.scaleY[id] ?? 1, b.scaleY[id] ?? 1, smoothT);
  }

  out.layerZ = smoothT < 0.5 ? { ...a.layerZ } : { ...b.layerZ };
  out.face = interpolateFace(a.face, b.face, smoothT);
  out.handGestureL = smoothT < 0.5 ? a.handGestureL : b.handGestureL;
  out.handGestureR = smoothT < 0.5 ? a.handGestureR : b.handGestureR;

  if (a.prop && b.prop && a.prop.kind === b.prop.kind) {
    out.prop = {
      kind: a.prop.kind,
      x: lerp(a.prop.x, b.prop.x, smoothT),
      y: lerp(a.prop.y, b.prop.y, smoothT),
      angle: lerp(a.prop.angle ?? 0, b.prop.angle ?? 0, smoothT),
      scale: lerp(a.prop.scale ?? 1, b.prop.scale ?? 1, smoothT),
    };
  } else {
    out.prop = smoothT < 0.5 ? (a.prop ? { ...a.prop } : undefined) : (b.prop ? { ...b.prop } : undefined);
  }

  if (a.partner && b.partner && a.partner.kind === b.partner.kind) {
    out.partner = {
      kind: a.partner.kind,
      x: lerp(a.partner.x, b.partner.x, smoothT),
      y: lerp(a.partner.y, b.partner.y, smoothT),
      lean: lerp(a.partner.lean ?? 0, b.partner.lean ?? 0, smoothT),
      armReach: lerp(a.partner.armReach ?? 0, b.partner.armReach ?? 0, smoothT),
    };
  } else {
    out.partner =
      smoothT < 0.5
        ? a.partner
          ? { ...a.partner }
          : undefined
        : b.partner
        ? { ...b.partner }
        : undefined;
  }

  return syncIKTargetsFromPose(bones, out);
}

function catmullRom(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

function interpolatePosesSpline(
  bones: BoneDef[],
  p0: PoseState,
  p1: PoseState,
  p2: PoseState,
  p3: PoseState,
  t: number
): PoseState {
  const u = clamp(t, 0, 1);
  const out = clonePose(u < 0.5 ? p1 : p2);
  out.rootOffset = {
    x: catmullRom(p0.rootOffset.x, p1.rootOffset.x, p2.rootOffset.x, p3.rootOffset.x, u),
    y: catmullRom(p0.rootOffset.y, p1.rootOffset.y, p2.rootOffset.y, p3.rootOffset.y, u),
  };

  for (const bone of bones) {
    const id = bone.id;
    out.angles[id] = catmullRom(
      p0.angles[id] ?? 0,
      p1.angles[id] ?? 0,
      p2.angles[id] ?? 0,
      p3.angles[id] ?? 0,
      u
    );
    out.scaleX[id] = clamp(
      catmullRom(
        p0.scaleX[id] ?? 1,
        p1.scaleX[id] ?? 1,
        p2.scaleX[id] ?? 1,
        p3.scaleX[id] ?? 1,
        u
      ),
      0.35,
      1.6
    );
    out.scaleY[id] = clamp(
      catmullRom(
        p0.scaleY[id] ?? 1,
        p1.scaleY[id] ?? 1,
        p2.scaleY[id] ?? 1,
        p3.scaleY[id] ?? 1,
        u
      ),
      0.35,
      1.6
    );
  }

  out.layerZ = u < 0.5 ? { ...p1.layerZ } : { ...p2.layerZ };
  out.face = interpolateFace(p1.face, p2.face, u);
  out.handGestureL = u < 0.5 ? p1.handGestureL : p2.handGestureL;
  out.handGestureR = u < 0.5 ? p1.handGestureR : p2.handGestureR;
  out.prop = u < 0.5 ? (p1.prop ? { ...p1.prop } : undefined) : (p2.prop ? { ...p2.prop } : undefined);
  out.partner = u < 0.5 ? (p1.partner ? { ...p1.partner } : undefined) : (p2.partner ? { ...p2.partner } : undefined);

  return syncIKTargetsFromPose(bones, out);
}

export function evaluateAnimationClip(
  clip: AnimationClip,
  frame: number,
  bones: BoneDef[]
): PoseState {
  const kfs = [...clip.keyframes].sort((a, b) => a.frame - b.frame);
  if (kfs.length === 0) return createRestPose(bones);
  if (kfs.length === 1) return clonePose(kfs[0].pose);

  const f = clamp(frame, 0, clip.totalFrames);

  // Cyclic or multi-point spline mode eliminates easing slowdowns at contact/passing frames
  if (clip.interpolation === 'spline' && kfs.length >= 4) {
    const isClosedLoop =
      clip.loop &&
      kfs[0].frame === 0 &&
      kfs[kfs.length - 1].frame === clip.totalFrames;
    const uniqueCount = isClosedLoop ? kfs.length - 1 : kfs.length;

    let segIdx = kfs.length - 2;
    for (let i = 0; i < kfs.length - 1; i++) {
      if (f >= kfs[i].frame && f <= kfs[i + 1].frame) {
        segIdx = i;
        break;
      }
    }

    const curr = kfs[segIdx];
    const next = kfs[segIdx + 1];
    const span = next.frame - curr.frame;
    const t = span > 0 ? (f - curr.frame) / span : 0;

    const getPoseAt = (idx: number): PoseState => {
      if (isClosedLoop) {
        const m = ((idx % uniqueCount) + uniqueCount) % uniqueCount;
        return kfs[m].pose;
      }
      return kfs[clamp(idx, 0, kfs.length - 1)].pose;
    };

    return interpolatePosesSpline(
      bones,
      getPoseAt(segIdx - 1),
      getPoseAt(segIdx),
      getPoseAt(segIdx + 1),
      getPoseAt(segIdx + 2),
      t
    );
  }

  if (f <= kfs[0].frame) {
    if (clip.loop && kfs[kfs.length - 1].frame < clip.totalFrames) {
      const last = kfs[kfs.length - 1];
      const span = clip.totalFrames - last.frame + kfs[0].frame;
      const t = span > 0 ? (f + (clip.totalFrames - last.frame)) / span : 0;
      return interpolatePoses(bones, last.pose, kfs[0].pose, t);
    }
    return clonePose(kfs[0].pose);
  }

  for (let i = 0; i < kfs.length - 1; i++) {
    const curr = kfs[i];
    const next = kfs[i + 1];
    if (f >= curr.frame && f <= next.frame) {
      const span = next.frame - curr.frame;
      const t = span > 0 ? (f - curr.frame) / span : 0;
      return interpolatePoses(bones, curr.pose, next.pose, t);
    }
  }

  const last = kfs[kfs.length - 1];
  if (clip.loop) {
    const span = clip.totalFrames - last.frame + kfs[0].frame;
    const t = span > 0 ? (f - last.frame) / span : 0;
    return interpolatePoses(bones, last.pose, kfs[0].pose, t);
  }
  return clonePose(last.pose);
}

export function createPresetClips(
  bones: BoneDef[],
  variant: CharacterVariant = 'tpose'
): AnimationClip[] {
  return buildClipLibrary(bones, variant);
}
