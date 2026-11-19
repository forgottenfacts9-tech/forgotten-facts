import { createRestPose } from './defaultRig';
import { syncIKTargetsFromPose } from './kinematics';
import {
  AnimationCategoryId,
  AnimationClip,
  BoneDef,
  BoneId,
  CharacterVariant,
  FaceState,
  HandGesture,
  Keyframe,
  PartnerOverlayState,
  PoseState,
  PropOverlayState,
} from './types';

export interface CategoryMeta {
  id: AnimationCategoryId;
  label: string;
  bnLabel: string;
  count: number;
}

export const ANIMATION_CATEGORIES: CategoryMeta[] = [
  { id: 'basic_body', label: '1. Basic Body', bnLabel: 'সাধারণ নড়াচড়া', count: 15 },
  { id: 'hand_arm', label: '2. Hand & Arm', bnLabel: 'হাত ও বাহু', count: 15 },
  { id: 'finger', label: '3. Finger Pose', bnLabel: 'আঙুলের ভঙ্গি', count: 8 },
  { id: 'leg_foot', label: '4. Leg & Foot', bnLabel: 'পা ও হাঁটা', count: 10 },
  { id: 'facial', label: '5. Facial Expr', bnLabel: 'মুখের ভাব', count: 15 },
  { id: 'eye_brow', label: '6. Eye & Brow', bnLabel: 'চোখ ও ভ্রু', count: 10 },
  { id: 'mouth_lip', label: '7. Lip Sync', bnLabel: 'মুখ ও লিপ-সিঙ্ক', count: 10 },
  { id: 'head_move', label: '8. Head Move', bnLabel: 'মাথার নড়াচড়া', count: 10 },
  { id: 'emotional', label: '9. Emotion Body', bnLabel: 'আবেগের প্রতিক্রিয়া', count: 10 },
  { id: 'advanced_action', label: '10. Action', bnLabel: 'অ্যাকশন ও স্ট্যান্ট', count: 15 },
  { id: 'interaction', label: '11. Interaction', bnLabel: 'ইন্টারঅ্যাকশন', count: 10 },
];

export interface PosePatch {
  rootOffset?: { x: number; y: number };
  angles?: Partial<Record<BoneId, number>>;
  scaleX?: Partial<Record<BoneId, number>>;
  scaleY?: Partial<Record<BoneId, number>>;
  face?: Partial<FaceState>;
  handGestureL?: HandGesture;
  handGestureR?: HandGesture;
  prop?: PropOverlayState;
  partner?: PartnerOverlayState;
  armLInFront?: boolean;
  armRInFront?: boolean;
}

function defaultFace(overrides?: Partial<FaceState>): FaceState {
  return {
    active: true,
    eyeOpenL: 1,
    eyeOpenR: 1,
    gazeX: 0,
    gazeY: 0,
    browAngle: -0.2,
    browLift: 0,
    mouth: 'closed',
    tears: 0,
    blush: 0,
    sweat: 0,
    irisHeartOrStar: 'none',
    ...overrides,
  };
}

export function buildClipLibrary(
  bones: BoneDef[],
  variant: CharacterVariant
): AnimationClip[] {
  const isSide = variant === 'side';
  const isStandRest = variant === 'apose' || variant === 'back';
  const baseL = isStandRest ? 0 : isSide ? 0 : -1.16;
  const baseR = isStandRest ? 0 : isSide ? 0 : 1.16;

  const mk = (patch: PosePatch): PoseState => {
    const base = createRestPose(bones, variant);
    // For T-pose, start arms down unless explicitly overridden
    if (variant === 'tpose' || variant === 'custom') {
      base.angles.upper_arm_l = baseL;
      base.angles.upper_arm_r = baseR;
      base.angles.forearm_l = -0.08;
      base.angles.forearm_r = 0.08;
    }
    if (patch.rootOffset) {
      base.rootOffset = { ...patch.rootOffset };
    }
    if (patch.angles) {
      for (const [k, v] of Object.entries(patch.angles)) {
        if (typeof v === 'number') base.angles[k as BoneId] = v;
      }
    }
    if (patch.scaleX) {
      for (const [k, v] of Object.entries(patch.scaleX)) {
        if (typeof v === 'number') base.scaleX[k as BoneId] = v;
      }
    }
    if (patch.scaleY) {
      for (const [k, v] of Object.entries(patch.scaleY)) {
        if (typeof v === 'number') base.scaleY[k as BoneId] = v;
      }
    }
    if (patch.face) {
      base.face = defaultFace(patch.face);
    }
    if (patch.handGestureL) base.handGestureL = patch.handGestureL;
    if (patch.handGestureR) base.handGestureR = patch.handGestureR;
    if (patch.prop) base.prop = { ...patch.prop };
    if (patch.partner) base.partner = { ...patch.partner };
    if (typeof patch.armLInFront === 'boolean') base.layerZ.armLInFront = patch.armLInFront;
    if (typeof patch.armRInFront === 'boolean') base.layerZ.armRInFront = patch.armRInFront;
    return syncIKTargetsFromPose(bones, base);
  };

  const clip = (
    id: string,
    name: string,
    subtitle: string,
    category: AnimationCategoryId,
    totalFrames: number,
    loop: boolean,
    frames: Array<[number, PosePatch]>,
    fps = 24,
    interpolation: 'ease' | 'spline' = 'ease'
  ): AnimationClip => ({
    id,
    name,
    subtitle,
    category,
    fps,
    totalFrames,
    loop,
    interpolation,
    keyframes: frames.map(([frame, patch]): Keyframe => ({ frame, pose: mk(patch) })),
  });

  // Neutral resting patch helper
  const rest: PosePatch = { rootOffset: { x: 0, y: 0 } };

  // 8-phase biomechanical walk cycle (Contact -> Down -> Passing -> Up -> Contact -> Down -> Passing -> Up)
  const walkFrames = (strideMul: number, bobMul: number, armMul: number): Array<[number, PosePatch]> => {
    const s = strideMul;
    const b = bobMul;
    const a = armMul;

    if (isSide) {
      const contactR: PosePatch = {
        rootOffset: { x: 0, y: 4 * b },
        angles: {
          spine: 0.06 * s,
          chest: 0.03 * s,
          head: -0.06 * s,
          thigh_r: -0.34 * s,
          shin_r: 0.06,
          foot_r: -0.22 * s,
          thigh_l: 0.26 * s,
          shin_l: 0.32 * s,
          foot_l: 0.24 * s,
          upper_arm_r: 0.28 * a,
          forearm_r: 0.18 * a,
          upper_arm_l: -0.32 * a,
          forearm_l: -0.18 * a,
        },
      };
      const downR: PosePatch = {
        rootOffset: { x: 0, y: 18 * b },
        angles: {
          spine: 0.08 * s,
          chest: 0.04 * s,
          head: -0.07 * s,
          thigh_r: -0.22 * s,
          shin_r: 0.26 * s,
          foot_r: 0.02,
          thigh_l: 0.22 * s,
          shin_l: 0.62 * s,
          foot_l: 0.34 * s,
          upper_arm_r: 0.36 * a,
          forearm_r: 0.22 * a,
          upper_arm_l: -0.38 * a,
          forearm_l: -0.26 * a,
        },
      };
      const passR: PosePatch = {
        rootOffset: { x: 0, y: -6 * b },
        angles: {
          spine: 0.04 * s,
          chest: 0.02 * s,
          head: -0.04 * s,
          thigh_r: -0.02,
          shin_r: 0.06,
          foot_r: 0,
          thigh_l: -0.18 * s,
          shin_l: 0.86 * s,
          foot_l: 0.16,
          upper_arm_r: 0.06 * a,
          forearm_r: -0.05,
          upper_arm_l: -0.06 * a,
          forearm_l: -0.05,
        },
      };
      const upR: PosePatch = {
        rootOffset: { x: 0, y: -14 * b },
        angles: {
          spine: 0.05 * s,
          chest: 0.03 * s,
          head: -0.05 * s,
          thigh_r: 0.16 * s,
          shin_r: 0.14,
          foot_r: 0.22 * s,
          thigh_l: -0.36 * s,
          shin_l: 0.16 * s,
          foot_l: -0.14 * s,
          upper_arm_r: -0.22 * a,
          forearm_r: -0.12 * a,
          upper_arm_l: 0.2 * a,
          forearm_l: 0.14 * a,
        },
      };
      const contactL: PosePatch = {
        rootOffset: { x: 0, y: 4 * b },
        angles: {
          spine: 0.06 * s,
          chest: 0.03 * s,
          head: -0.06 * s,
          thigh_l: -0.34 * s,
          shin_l: 0.06,
          foot_l: -0.22 * s,
          thigh_r: 0.26 * s,
          shin_r: 0.32 * s,
          foot_r: 0.24 * s,
          upper_arm_l: 0.28 * a,
          forearm_l: 0.18 * a,
          upper_arm_r: -0.32 * a,
          forearm_r: -0.18 * a,
        },
      };
      const downL: PosePatch = {
        rootOffset: { x: 0, y: 18 * b },
        angles: {
          spine: 0.08 * s,
          chest: 0.04 * s,
          head: -0.07 * s,
          thigh_l: -0.22 * s,
          shin_l: 0.26 * s,
          foot_l: 0.02,
          thigh_r: 0.22 * s,
          shin_r: 0.62 * s,
          foot_r: 0.34 * s,
          upper_arm_l: 0.36 * a,
          forearm_l: 0.22 * a,
          upper_arm_r: -0.38 * a,
          forearm_r: -0.26 * a,
        },
      };
      const passL: PosePatch = {
        rootOffset: { x: 0, y: -6 * b },
        angles: {
          spine: 0.04 * s,
          chest: 0.02 * s,
          head: -0.04 * s,
          thigh_l: -0.02,
          shin_l: 0.06,
          foot_l: 0,
          thigh_r: -0.18 * s,
          shin_r: 0.86 * s,
          foot_r: 0.16,
          upper_arm_l: 0.06 * a,
          forearm_l: -0.05,
          upper_arm_r: -0.06 * a,
          forearm_r: -0.05,
        },
      };
      const upL: PosePatch = {
        rootOffset: { x: 0, y: -14 * b },
        angles: {
          spine: 0.05 * s,
          chest: 0.03 * s,
          head: -0.05 * s,
          thigh_l: 0.16 * s,
          shin_l: 0.14,
          foot_l: 0.22 * s,
          thigh_r: -0.36 * s,
          shin_r: 0.16 * s,
          foot_r: -0.14 * s,
          upper_arm_l: -0.22 * a,
          forearm_l: -0.12 * a,
          upper_arm_r: 0.2 * a,
          forearm_r: 0.14 * a,
        },
      };
      return [
        [0, contactR],
        [4, downR],
        [8, passR],
        [12, upR],
        [16, contactL],
        [20, downL],
        [24, passL],
        [28, upL],
        [32, contactR],
      ];
    }

    // Front / A-Pose / Back view: natural depth-foreshortened stride without sideways leg flare
    const contactL: PosePatch = {
      rootOffset: { x: -5 * s, y: 4 * b },
      angles: {
        root: -0.02 * s,
        spine: 0.025 * s,
        chest: 0.02 * s,
        head: -0.02 * s,
        upper_arm_l: baseL + 0.04 * a,
        forearm_l: 0.16 * a,
        upper_arm_r: baseR - 0.08 * a,
        forearm_r: -0.28 * a,
        thigh_l: 0.02,
        shin_l: -0.02,
        foot_l: -0.05 * s,
        thigh_r: -0.01,
        shin_r: 0.02,
        foot_r: 0.06 * s,
      },
      scaleX: {
        thigh_l: 1 - 0.12 * s,
        shin_l: 1 - 0.06 * s,
        upper_arm_r: 1 - 0.1 * a,
        forearm_r: 1 - 0.12 * a,
      },
    };
    const downL: PosePatch = {
      rootOffset: { x: -7 * s, y: 15 * b },
      angles: {
        root: -0.03 * s,
        spine: 0.03 * s,
        chest: 0.025 * s,
        head: -0.025 * s,
        upper_arm_l: baseL + 0.05 * a,
        forearm_l: 0.12 * a,
        upper_arm_r: baseR - 0.1 * a,
        forearm_r: -0.34 * a,
        thigh_l: 0.03,
        shin_l: -0.03,
        foot_l: 0,
        thigh_r: -0.02,
        shin_r: 0.03,
        foot_r: 0.1 * s,
      },
      scaleX: {
        thigh_l: 1 - 0.06 * s,
        thigh_r: 1 - 0.09 * s,
        shin_r: 1 - 0.07 * s,
        upper_arm_r: 1 - 0.12 * a,
        forearm_r: 1 - 0.15 * a,
      },
    };
    const passL: PosePatch = {
      rootOffset: { x: -2 * s, y: -6 * b },
      angles: {
        root: -0.01,
        spine: 0.01,
        chest: 0.005,
        head: -0.01,
        upper_arm_l: baseL + 0.01,
        forearm_l: 0.06,
        upper_arm_r: baseR - 0.02,
        forearm_r: -0.08,
        thigh_l: 0.01,
        shin_l: -0.01,
        foot_l: 0,
        thigh_r: 0.03 * s,
        shin_r: -0.04,
        foot_r: 0.08 * s,
      },
      scaleX: {
        thigh_r: 1 - 0.22 * s,
        shin_r: 1 - 0.15 * s,
      },
    };
    const upL: PosePatch = {
      rootOffset: { x: 3 * s, y: -12 * b },
      angles: {
        root: 0.015 * s,
        spine: -0.015 * s,
        chest: -0.015 * s,
        head: 0.015 * s,
        upper_arm_l: baseL - 0.06 * a,
        forearm_l: 0.24 * a,
        upper_arm_r: baseR + 0.03 * a,
        forearm_r: -0.16 * a,
        thigh_l: 0.01,
        shin_l: -0.02,
        foot_l: -0.06 * s,
        thigh_r: 0.02,
        shin_r: -0.03,
        foot_r: 0.06 * s,
      },
      scaleX: {
        thigh_r: 1 - 0.18 * s,
        shin_r: 1 - 0.1 * s,
        upper_arm_l: 1 - 0.08 * a,
        forearm_l: 1 - 0.1 * a,
      },
    };
    const contactR: PosePatch = {
      rootOffset: { x: 5 * s, y: 4 * b },
      angles: {
        root: 0.02 * s,
        spine: -0.025 * s,
        chest: -0.02 * s,
        head: 0.02 * s,
        upper_arm_r: baseR - 0.04 * a,
        forearm_r: -0.16 * a,
        upper_arm_l: baseL + 0.08 * a,
        forearm_l: 0.28 * a,
        thigh_r: -0.02,
        shin_r: 0.02,
        foot_r: 0.05 * s,
        thigh_l: 0.01,
        shin_l: -0.02,
        foot_l: -0.06 * s,
      },
      scaleX: {
        thigh_r: 1 - 0.12 * s,
        shin_r: 1 - 0.06 * s,
        upper_arm_l: 1 - 0.1 * a,
        forearm_l: 1 - 0.12 * a,
      },
    };
    const downR: PosePatch = {
      rootOffset: { x: 7 * s, y: 15 * b },
      angles: {
        root: 0.03 * s,
        spine: -0.03 * s,
        chest: -0.025 * s,
        head: 0.025 * s,
        upper_arm_r: baseR - 0.05 * a,
        forearm_r: -0.12 * a,
        upper_arm_l: baseL + 0.1 * a,
        forearm_l: 0.34 * a,
        thigh_r: -0.03,
        shin_r: 0.03,
        foot_r: 0,
        thigh_l: 0.02,
        shin_l: -0.03,
        foot_l: -0.1 * s,
      },
      scaleX: {
        thigh_r: 1 - 0.06 * s,
        thigh_l: 1 - 0.09 * s,
        shin_l: 1 - 0.07 * s,
        upper_arm_l: 1 - 0.12 * a,
        forearm_l: 1 - 0.15 * a,
      },
    };
    const passR: PosePatch = {
      rootOffset: { x: 2 * s, y: -6 * b },
      angles: {
        root: 0.01,
        spine: -0.01,
        chest: -0.005,
        head: 0.01,
        upper_arm_r: baseR - 0.01,
        forearm_r: -0.06,
        upper_arm_l: baseL + 0.02,
        forearm_l: 0.08,
        thigh_r: -0.01,
        shin_r: 0.01,
        foot_r: 0,
        thigh_l: -0.03 * s,
        shin_l: 0.04,
        foot_l: -0.08 * s,
      },
      scaleX: {
        thigh_l: 1 - 0.22 * s,
        shin_l: 1 - 0.15 * s,
      },
    };
    const upR: PosePatch = {
      rootOffset: { x: -3 * s, y: -12 * b },
      angles: {
        root: -0.015 * s,
        spine: 0.015 * s,
        chest: 0.015 * s,
        head: -0.015 * s,
        upper_arm_r: baseR + 0.06 * a,
        forearm_r: -0.24 * a,
        upper_arm_l: baseL - 0.03 * a,
        forearm_l: 0.16 * a,
        thigh_r: -0.01,
        shin_r: 0.02,
        foot_r: 0.06 * s,
        thigh_l: -0.02,
        shin_l: 0.03,
        foot_l: -0.06 * s,
      },
      scaleX: {
        thigh_l: 1 - 0.18 * s,
        shin_l: 1 - 0.1 * s,
        upper_arm_r: 1 - 0.08 * a,
        forearm_r: 1 - 0.1 * a,
      },
    };
    return [
      [0, contactL],
      [4, downL],
      [8, passL],
      [12, upL],
      [16, contactR],
      [20, downR],
      [24, passR],
      [28, upR],
      [32, contactL],
    ];
  };

  // Dedicated 8-phase athletic run cycle with cushion, drive, heel kick-up, and airborne flight phase
  const runFrames = (speedMul = 1, totalFrames = 24): Array<[number, PosePatch]> => {
    const k = speedMul;
    const f = (ratio: number) => Math.round(ratio * totalFrames);

    if (isSide) {
      const strikeR: PosePatch = {
        rootOffset: { x: 0, y: 6 },
        angles: {
          spine: 0.22 * k,
          chest: 0.11 * k,
          head: -0.25 * k,
          thigh_r: -0.5 * k,
          shin_r: 0.34,
          foot_r: -0.1,
          thigh_l: 0.44 * k,
          shin_l: 1.02 * k,
          foot_l: 0.34,
          upper_arm_r: 0.56 * k,
          forearm_r: -0.45,
          upper_arm_l: -0.58 * k,
          forearm_l: -0.78,
        },
        handGestureL: 'grab',
        handGestureR: 'grab',
      };
      const cushionR: PosePatch = {
        rootOffset: { x: 0, y: 22 },
        angles: {
          spine: 0.25 * k,
          chest: 0.13 * k,
          head: -0.27 * k,
          thigh_r: -0.3 * k,
          shin_r: 0.56,
          foot_r: 0.05,
          thigh_l: 0.08,
          shin_l: 1.44 * k,
          foot_l: 0.32,
          upper_arm_r: 0.66 * k,
          forearm_r: -0.42,
          upper_arm_l: -0.66 * k,
          forearm_l: -0.82,
        },
        handGestureL: 'grab',
        handGestureR: 'grab',
      };
      const driveR: PosePatch = {
        rootOffset: { x: 0, y: -12 },
        angles: {
          spine: 0.23 * k,
          chest: 0.11 * k,
          head: -0.25 * k,
          thigh_r: 0.38 * k,
          shin_r: 0.14,
          foot_r: 0.36,
          thigh_l: -0.64 * k,
          shin_l: 1.1 * k,
          foot_l: 0.08,
          upper_arm_r: 0.02,
          forearm_r: -0.62,
          upper_arm_l: -0.02,
          forearm_l: -0.62,
        },
        handGestureL: 'grab',
        handGestureR: 'grab',
      };
      const flightR: PosePatch = {
        rootOffset: { x: 0, y: -40 * k },
        angles: {
          spine: 0.2 * k,
          chest: 0.1 * k,
          head: -0.22 * k,
          thigh_r: 0.52 * k,
          shin_r: 0.88 * k,
          foot_r: 0.38,
          thigh_l: -0.74 * k,
          shin_l: 0.54,
          foot_l: -0.08,
          upper_arm_r: -0.48 * k,
          forearm_r: -0.74,
          upper_arm_l: 0.48 * k,
          forearm_l: -0.44,
        },
        handGestureL: 'grab',
        handGestureR: 'grab',
      };
      const strikeL: PosePatch = {
        rootOffset: { x: 0, y: 6 },
        angles: {
          spine: 0.22 * k,
          chest: 0.11 * k,
          head: -0.25 * k,
          thigh_l: -0.5 * k,
          shin_l: 0.34,
          foot_l: -0.1,
          thigh_r: 0.44 * k,
          shin_r: 1.02 * k,
          foot_r: 0.34,
          upper_arm_l: 0.56 * k,
          forearm_l: -0.45,
          upper_arm_r: -0.58 * k,
          forearm_r: -0.78,
        },
        handGestureL: 'grab',
        handGestureR: 'grab',
      };
      const cushionL: PosePatch = {
        rootOffset: { x: 0, y: 22 },
        angles: {
          spine: 0.25 * k,
          chest: 0.13 * k,
          head: -0.27 * k,
          thigh_l: -0.3 * k,
          shin_l: 0.56,
          foot_l: 0.05,
          thigh_r: 0.08,
          shin_r: 1.44 * k,
          foot_r: 0.32,
          upper_arm_l: 0.66 * k,
          forearm_l: -0.42,
          upper_arm_r: -0.66 * k,
          forearm_r: -0.82,
        },
        handGestureL: 'grab',
        handGestureR: 'grab',
      };
      const driveL: PosePatch = {
        rootOffset: { x: 0, y: -12 },
        angles: {
          spine: 0.23 * k,
          chest: 0.11 * k,
          head: -0.25 * k,
          thigh_l: 0.38 * k,
          shin_l: 0.14,
          foot_l: 0.36,
          thigh_r: -0.64 * k,
          shin_r: 1.1 * k,
          foot_r: 0.08,
          upper_arm_l: 0.02,
          forearm_l: -0.62,
          upper_arm_r: -0.02,
          forearm_r: -0.62,
        },
        handGestureL: 'grab',
        handGestureR: 'grab',
      };
      const flightL: PosePatch = {
        rootOffset: { x: 0, y: -40 * k },
        angles: {
          spine: 0.2 * k,
          chest: 0.1 * k,
          head: -0.22 * k,
          thigh_l: 0.52 * k,
          shin_l: 0.88 * k,
          foot_l: 0.38,
          thigh_r: -0.74 * k,
          shin_r: 0.54,
          foot_r: -0.08,
          upper_arm_l: -0.48 * k,
          forearm_l: -0.74,
          upper_arm_r: 0.48 * k,
          forearm_r: -0.44,
        },
        handGestureL: 'grab',
        handGestureR: 'grab',
      };
      return [
        [0, strikeR],
        [f(0.125), cushionR],
        [f(0.25), driveR],
        [f(0.375), flightR],
        [f(0.5), strikeL],
        [f(0.625), cushionL],
        [f(0.75), driveL],
        [f(0.875), flightL],
        [totalFrames, strikeR],
      ];
    }

    // Front / A-Pose / Back Run Cycle
    const strikeL: PosePatch = {
      rootOffset: { x: -6 * k, y: 6 },
      angles: {
        root: -0.03 * k,
        spine: 0.04 * k,
        chest: 0.03 * k,
        head: -0.03 * k,
        upper_arm_l: baseL + 0.1 * k,
        forearm_l: 0.48,
        upper_arm_r: baseR - 0.16 * k,
        forearm_r: -0.62,
        thigh_l: 0.03,
        shin_l: -0.03,
        foot_l: -0.08,
        thigh_r: -0.02,
        shin_r: 0.03,
        foot_r: 0.1,
      },
      scaleX: {
        thigh_l: 0.82,
        shin_l: 0.9,
        upper_arm_r: 0.8,
        forearm_r: 0.78,
      },
      handGestureL: 'grab',
      handGestureR: 'grab',
    };
    const cushionL: PosePatch = {
      rootOffset: { x: -8 * k, y: 20 },
      angles: {
        root: -0.04 * k,
        spine: 0.05 * k,
        chest: 0.04 * k,
        head: -0.04 * k,
        upper_arm_l: baseL + 0.12 * k,
        forearm_l: 0.42,
        upper_arm_r: baseR - 0.2 * k,
        forearm_r: -0.68,
        thigh_l: 0.04,
        shin_l: -0.04,
        foot_l: 0,
        thigh_r: 0.03,
        shin_r: -0.05,
        foot_r: 0.14,
      },
      scaleX: {
        thigh_l: 0.88,
        thigh_r: 0.74,
        shin_r: 0.78,
        upper_arm_r: 0.76,
        forearm_r: 0.72,
      },
      handGestureL: 'grab',
      handGestureR: 'grab',
    };
    const driveL: PosePatch = {
      rootOffset: { x: -2, y: -12 },
      angles: {
        root: -0.01,
        spine: 0.02,
        chest: 0.01,
        head: -0.01,
        upper_arm_l: baseL + 0.05,
        forearm_l: 0.52,
        upper_arm_r: baseR - 0.05,
        forearm_r: -0.52,
        thigh_l: 0.01,
        shin_l: -0.01,
        foot_l: 0.08,
        thigh_r: 0.04,
        shin_r: -0.06,
        foot_r: 0.12,
      },
      scaleX: {
        thigh_r: 0.66,
        shin_r: 0.72,
      },
      handGestureL: 'grab',
      handGestureR: 'grab',
    };
    const flightL: PosePatch = {
      rootOffset: { x: 4 * k, y: -34 * k },
      angles: {
        root: 0.02 * k,
        spine: -0.03 * k,
        chest: -0.02 * k,
        head: 0.02 * k,
        upper_arm_l: baseL - 0.14 * k,
        forearm_l: 0.6,
        upper_arm_r: baseR + 0.08 * k,
        forearm_r: -0.46,
        thigh_l: 0.02,
        shin_l: -0.03,
        foot_l: -0.1,
        thigh_r: -0.03,
        shin_r: 0.04,
        foot_r: 0.08,
      },
      scaleX: {
        thigh_r: 0.68,
        shin_r: 0.84,
        thigh_l: 0.82,
        shin_l: 0.76,
        upper_arm_l: 0.82,
        forearm_l: 0.8,
      },
      handGestureL: 'grab',
      handGestureR: 'grab',
    };
    const strikeR: PosePatch = {
      rootOffset: { x: 6 * k, y: 6 },
      angles: {
        root: 0.03 * k,
        spine: -0.04 * k,
        chest: -0.03 * k,
        head: 0.03 * k,
        upper_arm_r: baseR - 0.1 * k,
        forearm_r: -0.48,
        upper_arm_l: baseL + 0.16 * k,
        forearm_l: 0.62,
        thigh_r: -0.03,
        shin_r: 0.03,
        foot_r: 0.08,
        thigh_l: 0.02,
        shin_l: -0.03,
        foot_l: -0.1,
      },
      scaleX: {
        thigh_r: 0.82,
        shin_r: 0.9,
        upper_arm_l: 0.8,
        forearm_l: 0.78,
      },
      handGestureL: 'grab',
      handGestureR: 'grab',
    };
    const cushionR: PosePatch = {
      rootOffset: { x: 8 * k, y: 20 },
      angles: {
        root: 0.04 * k,
        spine: -0.05 * k,
        chest: -0.04 * k,
        head: 0.04 * k,
        upper_arm_r: baseR - 0.12 * k,
        forearm_r: -0.42,
        upper_arm_l: baseL + 0.2 * k,
        forearm_l: 0.68,
        thigh_r: -0.04,
        shin_r: 0.04,
        foot_r: 0,
        thigh_l: -0.03,
        shin_l: 0.05,
        foot_l: -0.14,
      },
      scaleX: {
        thigh_r: 0.88,
        thigh_l: 0.74,
        shin_l: 0.78,
        upper_arm_l: 0.76,
        forearm_l: 0.72,
      },
      handGestureL: 'grab',
      handGestureR: 'grab',
    };
    const driveR: PosePatch = {
      rootOffset: { x: 2, y: -12 },
      angles: {
        root: 0.01,
        spine: -0.02,
        chest: -0.01,
        head: 0.01,
        upper_arm_r: baseR - 0.05,
        forearm_r: -0.52,
        upper_arm_l: baseL + 0.05,
        forearm_l: 0.52,
        thigh_r: -0.01,
        shin_r: 0.01,
        foot_r: -0.08,
        thigh_l: -0.04,
        shin_l: 0.06,
        foot_l: -0.12,
      },
      scaleX: {
        thigh_l: 0.66,
        shin_l: 0.72,
      },
      handGestureL: 'grab',
      handGestureR: 'grab',
    };
    const flightR: PosePatch = {
      rootOffset: { x: -4 * k, y: -34 * k },
      angles: {
        root: -0.02 * k,
        spine: 0.03 * k,
        chest: 0.02 * k,
        head: -0.02 * k,
        upper_arm_r: baseR + 0.14 * k,
        forearm_r: -0.6,
        upper_arm_l: baseL - 0.08 * k,
        forearm_l: 0.46,
        thigh_r: -0.02,
        shin_r: 0.03,
        foot_r: 0.1,
        thigh_l: 0.03,
        shin_l: -0.04,
        foot_l: -0.08,
      },
      scaleX: {
        thigh_l: 0.68,
        shin_l: 0.84,
        thigh_r: 0.82,
        shin_r: 0.76,
        upper_arm_r: 0.82,
        forearm_r: 0.8,
      },
      handGestureL: 'grab',
      handGestureR: 'grab',
    };
    return [
      [0, strikeL],
      [f(0.125), cushionL],
      [f(0.25), driveL],
      [f(0.375), flightL],
      [f(0.5), strikeR],
      [f(0.625), cushionR],
      [f(0.75), driveR],
      [f(0.875), flightR],
      [totalFrames, strikeL],
    ];
  };

  const crouchPatch = (depthY: number): PosePatch =>
    isSide
      ? {
          rootOffset: { x: 0, y: depthY },
          angles: {
            spine: 0.24,
            chest: 0.16,
            head: -0.24,
            upper_arm_r: -0.35,
            forearm_r: 0.1,
            upper_arm_l: -0.2,
            thigh_r: -0.85,
            shin_r: 1.45,
            foot_r: -0.58,
            thigh_l: -0.78,
            shin_l: 1.35,
            foot_l: -0.54,
          },
        }
      : {
          rootOffset: { x: 0, y: depthY },
          angles: {
            spine: 0.04,
            chest: 0.06,
            head: -0.08,
            upper_arm_l: baseL + 0.25,
            forearm_l: -0.45,
            upper_arm_r: baseR - 0.25,
            forearm_r: 0.45,
            thigh_l: 0.46,
            shin_l: -0.84,
            foot_l: 0.36,
            thigh_r: -0.46,
            shin_r: 0.84,
            foot_r: -0.36,
          },
        };

  const sitPatch: PosePatch = isSide
    ? {
        rootOffset: { x: -16, y: 175 },
        angles: {
          spine: 0.06,
          chest: 0.04,
          head: -0.06,
          upper_arm_r: -0.45,
          forearm_r: -0.1,
          thigh_r: -1.42,
          shin_r: 1.48,
          foot_r: -0.05,
          thigh_l: -1.35,
          shin_l: 1.42,
          foot_l: -0.05,
        },
      }
    : {
        rootOffset: { x: 0, y: 165 },
        angles: {
          spine: 0.02,
          chest: 0.03,
          head: -0.04,
          upper_arm_l: baseL + 0.18,
          forearm_l: -0.52,
          upper_arm_r: baseR - 0.18,
          forearm_r: 0.52,
          thigh_l: 0.78,
          shin_l: -0.92,
          foot_l: 0.18,
          thigh_r: -0.78,
          shin_r: 0.92,
          foot_r: -0.18,
        },
      };

  const jumpPeakPatch: PosePatch = isSide
    ? {
        rootOffset: { x: 0, y: -135 },
        angles: {
          spine: -0.08,
          chest: -0.05,
          head: 0.06,
          upper_arm_r: -1.52,
          forearm_r: -0.25,
          upper_arm_l: -1.15,
          forearm_l: -0.2,
          thigh_r: -0.72,
          shin_r: 1.25,
          foot_r: 0.18,
          thigh_l: 0.25,
          shin_l: 0.55,
          foot_l: 0.25,
        },
        scaleY: { spine: 1.04, chest: 1.03 },
      }
    : {
        rootOffset: { x: 0, y: -125 },
        angles: {
          spine: -0.01,
          chest: -0.01,
          head: -0.03,
          upper_arm_l: baseL + 1.55,
          forearm_l: 0.35,
          upper_arm_r: baseR - 1.55,
          forearm_r: -0.35,
          thigh_l: 0.22,
          shin_l: -0.52,
          foot_l: -0.15,
          thigh_r: -0.22,
          shin_r: 0.52,
          foot_r: 0.15,
        },
        scaleY: { spine: 1.03, chest: 1.03 },
      };

  const raiseRightArmPose = (
    gesture: HandGesture,
    uArmR: number,
    fArmR: number,
    handR = 0,
    prop?: PropOverlayState
  ): PosePatch => ({
    rootOffset: { x: 0, y: 2 },
    angles: isSide
      ? {
          spine: -0.02,
          upper_arm_r: uArmR,
          forearm_r: fArmR,
          hand_r: handR,
        }
      : {
          spine: -0.02,
          upper_arm_l: baseL - 0.05,
          forearm_l: -0.12,
          upper_arm_r: baseR + uArmR,
          forearm_r: fArmR,
          hand_r: handR,
        },
    handGestureR: gesture,
    prop,
  });

  // =====================================================================
  // 1. BASIC BODY MOVEMENT (15)
  // =====================================================================
  const basicBody: AnimationClip[] = [
    clip('idle', 'Idle', 'স্বাভাবিকভাবে দাঁড়িয়ে থাকা', 'basic_body', 48, true, [
      [0, { ...rest, angles: { spine: 0.01, chest: -0.01, head: -0.02 } }],
      [
        24,
        {
          rootOffset: { x: 0, y: 6 },
          angles: { spine: -0.01, chest: 0.025, head: 0.025 },
          scaleX: { chest: 1.02 },
          scaleY: { chest: 1.025 },
        },
      ],
      [48, { ...rest, angles: { spine: 0.01, chest: -0.01, head: -0.02 } }],
    ]),
    clip('walking', 'Walking', 'হাঁটা', 'basic_body', 32, true, walkFrames(1, 1, 1), 24, 'spline'),
    clip(
      'running',
      'Running',
      'দৌড়ানো',
      'basic_body',
      24,
      true,
      runFrames(1, 24),
      26,
      'spline'
    ),
    clip(
      'fast_running',
      'Fast Running',
      'দ্রুত দৌড়ানো',
      'basic_body',
      18,
      true,
      runFrames(1.2, 18).map(([f, p]) => [
        f,
        {
          ...p,
          angles: {
            ...p.angles,
            spine: (p.angles?.spine ?? 0) + (isSide ? 0.08 : 0.02),
            chest: (p.angles?.chest ?? 0) + (isSide ? 0.05 : 0.02),
          },
          face: { browAngle: -0.5, mouth: 'E' },
        },
      ]),
      30,
      'spline'
    ),
    clip('slow_walking', 'Slow Walking', 'ধীরে হাঁটা', 'basic_body', 48, true,
      walkFrames(0.72, 0.55, 0.65).map(([f, p]) => [Math.round((f / 32) * 48), p]),
      22,
      'spline'
    ),
    clip('jumping', 'Jumping', 'লাফ দেওয়া', 'basic_body', 44, true, [
      [0, rest],
      [10, crouchPatch(70)],
      [22, jumpPeakPatch],
      [34, crouchPatch(54)],
      [44, rest],
    ]),
    clip('landing', 'Landing', 'মাটিতে নামা', 'basic_body', 34, true, [
      [0, jumpPeakPatch],
      [12, crouchPatch(86)],
      [22, { rootOffset: { x: 0, y: 20 }, angles: { spine: 0.04, head: 0.05 } }],
      [34, rest],
    ]),
    clip('sitting', 'Sitting', 'বসা', 'basic_body', 40, true, [
      [0, sitPatch],
      [20, { ...sitPatch, rootOffset: { x: sitPatch.rootOffset!.x, y: sitPatch.rootOffset!.y + 5 }, angles: { ...sitPatch.angles, head: -0.02 } }],
      [40, sitPatch],
    ]),
    clip('standing_up', 'Standing Up', 'উঠে দাঁড়ানো', 'basic_body', 36, false, [
      [0, sitPatch],
      [14, crouchPatch(85)],
      [28, rest],
      [36, rest],
    ]),
    clip('crouching', 'Crouching', 'নিচু হওয়া', 'basic_body', 44, true, [
      [0, rest],
      [14, crouchPatch(105)],
      [28, crouchPatch(112)],
      [44, rest],
    ]),
    clip('turning_left', 'Turning Left', 'বামে ঘোরা', 'basic_body', 36, true, [
      [0, rest],
      [10, { angles: { head: -0.22, chest: -0.08, root: -0.04 }, scaleX: { spine: 0.9, chest: 0.85, head: 0.92 }, face: { gazeX: -0.9 } }],
      [22, { angles: { head: -0.32, chest: -0.14, root: -0.06 }, scaleX: { spine: 0.78, chest: 0.76, head: 0.86 }, face: { gazeX: -1 } }],
      [36, rest],
    ]),
    clip('turning_right', 'Turning Right', 'ডানে ঘোরা', 'basic_body', 36, true, [
      [0, rest],
      [10, { angles: { head: 0.22, chest: 0.08, root: 0.04 }, scaleX: { spine: 0.9, chest: 0.85, head: 0.92 }, face: { gazeX: 0.9 } }],
      [22, { angles: { head: 0.32, chest: 0.14, root: 0.06 }, scaleX: { spine: 0.78, chest: 0.76, head: 0.86 }, face: { gazeX: 1 } }],
      [36, rest],
    ]),
    clip('falling', 'Falling', 'পড়ে যাওয়া', 'basic_body', 40, false, [
      [0, rest],
      [10, { rootOffset: { x: -24, y: 12 }, angles: { root: -0.32, spine: -0.15, upper_arm_l: baseL + 1.2, upper_arm_r: baseR - 1.2, head: 0.2 }, face: { eyeOpenL: 1.28, eyeOpenR: 1.28, browLift: 0.8, mouth: 'shout' } }],
      [24, { rootOffset: { x: -165, y: 215 }, angles: { root: -1.18, spine: -0.2, upper_arm_l: baseL + 0.8, upper_arm_r: baseR - 0.9, thigh_l: 0.25, thigh_r: -0.25 }, face: { eyeOpenL: 1.25, eyeOpenR: 1.25, mouth: 'O' } }],
      [34, { rootOffset: { x: -225, y: 315 }, angles: { root: -1.48, spine: -0.08, head: 0.18, upper_arm_l: baseL + 0.4, upper_arm_r: baseR - 0.5 }, face: { eyeOpenL: 0.1, eyeOpenR: 0.1, mouth: 'wavy' } }],
      [40, { rootOffset: { x: -225, y: 315 }, angles: { root: -1.48, spine: -0.08, head: 0.18 }, face: { eyeOpenL: 0.1, eyeOpenR: 0.1, mouth: 'wavy' } }],
    ]),
    clip('getting_up', 'Getting Up', 'পড়ে গিয়ে উঠে দাঁড়ানো', 'basic_body', 48, false, [
      [0, { rootOffset: { x: -210, y: 300 }, angles: { root: -1.42, spine: -0.1, head: 0.2 }, face: { eyeOpenL: 0.5, eyeOpenR: 0.5, mouth: 'frown' } }],
      [18, { rootOffset: { x: -90, y: 175 }, angles: { root: -0.6, spine: 0.25, upper_arm_r: baseR - 0.8, forearm_r: -0.5, thigh_r: -0.6, shin_r: 0.9 } }],
      [34, crouchPatch(95)],
      [48, rest],
    ]),
    clip('body_stretching', 'Body Stretching', 'শরীর প্রসারিত করা', 'basic_body', 52, true, [
      [0, rest],
      [18, { rootOffset: { x: 0, y: -16 }, angles: { spine: -0.08, chest: -0.1, head: -0.18, upper_arm_l: baseL + 2.45, forearm_l: 0.15, upper_arm_r: baseR - 2.45, forearm_r: -0.15 }, scaleY: { spine: 1.07, chest: 1.06 }, face: { eyeOpenL: 0.1, eyeOpenR: 0.1, mouth: 'O' } }],
      [34, { rootOffset: { x: 0, y: -20 }, angles: { spine: -0.1, chest: -0.12, head: -0.22, upper_arm_l: baseL + 2.55, upper_arm_r: baseR - 2.55 }, scaleY: { spine: 1.08, chest: 1.07 }, face: { eyeOpenL: 0.1, eyeOpenR: 0.1, mouth: 'smile' } }],
      [52, rest],
    ]),
  ];

  // =====================================================================
  // 2. HAND & ARM MOVEMENT (15)
  // =====================================================================
  const handArm: AnimationClip[] = [
    clip('waving', 'Waving', 'হাত নাড়ানো', 'hand_arm', 44, true, [
      [0, { angles: { upper_arm_r: isSide ? -1.15 : baseR - 1.65, forearm_r: -0.7 }, handGestureR: 'open', face: { mouth: 'smile', browLift: 0.3 } }],
      [11, { angles: { upper_arm_r: isSide ? -1.25 : baseR - 1.78, forearm_r: -0.22, hand_r: 0.2 }, handGestureR: 'open', face: { mouth: 'grin', browLift: 0.35 } }],
      [22, { angles: { upper_arm_r: isSide ? -1.08 : baseR - 1.55, forearm_r: -1.02, hand_r: -0.22 }, handGestureR: 'open', face: { mouth: 'smile', browLift: 0.3 } }],
      [33, { angles: { upper_arm_r: isSide ? -1.25 : baseR - 1.78, forearm_r: -0.22, hand_r: 0.2 }, handGestureR: 'open', face: { mouth: 'grin', browLift: 0.35 } }],
      [44, { angles: { upper_arm_r: isSide ? -1.15 : baseR - 1.65, forearm_r: -0.7 }, handGestureR: 'open', face: { mouth: 'smile', browLift: 0.3 } }],
    ]),
    clip('pointing_left', 'Pointing Left', 'বামে আঙুল দেখানো', 'hand_arm', 36, true, [
      [0, rest],
      [12, { angles: { head: -0.2, upper_arm_l: isSide ? -1.15 : -0.05, forearm_l: isSide ? -0.35 : 0.05, chest: -0.06 }, handGestureL: 'point', face: { gazeX: -0.9 } }],
      [26, { angles: { head: -0.22, upper_arm_l: isSide ? -1.2 : -0.02, forearm_l: 0.02, chest: -0.08 }, handGestureL: 'point', face: { gazeX: -1 } }],
      [36, rest],
    ]),
    clip('pointing_right', 'Pointing Right', 'ডানে আঙুল দেখানো', 'hand_arm', 36, true, [
      [0, rest],
      [12, { angles: { head: 0.2, upper_arm_r: isSide ? -1.18 : 0.05, forearm_r: isSide ? -0.38 : -0.05, chest: 0.06 }, handGestureR: 'point', face: { gazeX: 0.9 } }],
      [26, { angles: { head: 0.22, upper_arm_r: isSide ? -1.24 : 0.02, forearm_r: isSide ? -0.4 : -0.02, chest: 0.08 }, handGestureR: 'point', face: { gazeX: 1 } }],
      [36, rest],
    ]),
    clip('pointing_up', 'Pointing Up', 'ওপরে দেখানো', 'hand_arm', 36, true, [
      [0, rest],
      [12, { angles: { head: -0.26, upper_arm_r: isSide ? -1.95 : baseR - 2.35, forearm_r: -0.18 }, handGestureR: 'point', face: { gazeY: -0.95, browLift: 0.45 } }],
      [26, { angles: { head: -0.3, upper_arm_r: isSide ? -2.02 : baseR - 2.45, forearm_r: -0.12 }, handGestureR: 'point', face: { gazeY: -1, browLift: 0.5 } }],
      [36, rest],
    ]),
    clip('pointing_down', 'Pointing Down', 'নিচে দেখানো', 'hand_arm', 36, true, [
      [0, rest],
      [12, { angles: { spine: 0.08, head: 0.28, upper_arm_r: isSide ? -0.42 : baseR - 0.35, forearm_r: 0.18 }, handGestureR: 'point', face: { gazeY: 0.9 } }],
      [26, { angles: { spine: 0.1, head: 0.32, upper_arm_r: isSide ? -0.38 : baseR - 0.3, forearm_r: 0.2 }, handGestureR: 'point', face: { gazeY: 1 } }],
      [36, rest],
    ]),
    clip('holding_object', 'Holding Object', 'কিছু ধরা', 'hand_arm', 44, true, [
      [0, { angles: { upper_arm_l: baseL + 0.18, forearm_l: 0.85, upper_arm_r: baseR - 0.18, forearm_r: -0.85 }, handGestureL: 'grab', handGestureR: 'grab', prop: { kind: 'box', x: isSide ? 660 : 512, y: 675, scale: 1 } }],
      [22, { rootOffset: { x: 0, y: 6 }, angles: { upper_arm_l: baseL + 0.22, forearm_l: 0.9, upper_arm_r: baseR - 0.22, forearm_r: -0.9 }, handGestureL: 'grab', handGestureR: 'grab', prop: { kind: 'box', x: isSide ? 660 : 512, y: 685, scale: 1 } }],
      [44, { angles: { upper_arm_l: baseL + 0.18, forearm_l: 0.85, upper_arm_r: baseR - 0.18, forearm_r: -0.85 }, handGestureL: 'grab', handGestureR: 'grab', prop: { kind: 'box', x: isSide ? 660 : 512, y: 675, scale: 1 } }],
    ]),
    clip('picking_up', 'Picking Up', 'কিছু তোলা', 'hand_arm', 48, false, [
      [0, { ...rest, prop: { kind: 'box', x: isSide ? 650 : 560, y: 1380, scale: 1 } }],
      [18, { ...crouchPatch(145), angles: { ...crouchPatch(145).angles, upper_arm_r: baseR - 0.55, forearm_r: -0.25 }, handGestureR: 'open', prop: { kind: 'box', x: isSide ? 650 : 560, y: 1380, scale: 1 } }],
      [32, { ...crouchPatch(70), angles: { ...crouchPatch(70).angles, upper_arm_r: baseR - 0.4, forearm_r: -0.8 }, handGestureR: 'grab', prop: { kind: 'box', x: isSide ? 655 : 540, y: 1020, scale: 1 } }],
      [48, { angles: { upper_arm_r: baseR - 0.2, forearm_r: -0.95 }, handGestureR: 'grab', prop: { kind: 'box', x: isSide ? 660 : 535, y: 680, scale: 1 } }],
    ]),
    clip('putting_down', 'Putting Down', 'কিছু নামানো', 'hand_arm', 48, false, [
      [0, { angles: { upper_arm_r: baseR - 0.2, forearm_r: -0.95 }, handGestureR: 'grab', prop: { kind: 'box', x: isSide ? 660 : 535, y: 680, scale: 1 } }],
      [18, { ...crouchPatch(75), angles: { ...crouchPatch(75).angles, upper_arm_r: baseR - 0.45, forearm_r: -0.65 }, handGestureR: 'grab', prop: { kind: 'box', x: isSide ? 655 : 550, y: 1040, scale: 1 } }],
      [34, { ...crouchPatch(145), angles: { ...crouchPatch(145).angles, upper_arm_r: baseR - 0.55, forearm_r: -0.2 }, handGestureR: 'open', prop: { kind: 'box', x: isSide ? 650 : 560, y: 1380, scale: 1 } }],
      [48, { ...rest, prop: { kind: 'box', x: isSide ? 650 : 560, y: 1380, scale: 1 } }],
    ]),
    clip('throwing', 'Throwing', 'ছুড়ে মারা', 'hand_arm', 36, true, [
      [0, { angles: { spine: -0.14, upper_arm_r: isSide ? 0.65 : baseR - 2.1, forearm_r: -0.9 }, handGestureR: 'grab', prop: { kind: 'ball', x: isSide ? 420 : 695, y: 390, scale: 0.85 } }],
      [12, { angles: { spine: 0.16, chest: 0.12, upper_arm_r: isSide ? -1.45 : baseR - 0.75, forearm_r: -0.15 }, handGestureR: 'open', prop: { kind: 'ball', x: isSide ? 710 : 815, y: 460, scale: 0.85 } }],
      [24, { angles: { spine: 0.2, upper_arm_r: isSide ? -0.85 : baseR - 0.35, forearm_r: 0.1 }, handGestureR: 'open', prop: { kind: 'ball', x: 1090, y: 310, scale: 0.85 } }],
      [36, { angles: { spine: -0.14, upper_arm_r: isSide ? 0.65 : baseR - 2.1, forearm_r: -0.9 }, handGestureR: 'grab', prop: { kind: 'ball', x: isSide ? 420 : 695, y: 390, scale: 0.85 } }],
    ]),
    clip('catching', 'Catching', 'ধরে ফেলা', 'hand_arm', 38, true, [
      [0, { angles: { upper_arm_l: baseL + 0.65, forearm_l: 0.35, upper_arm_r: baseR - 0.65, forearm_r: -0.35 }, handGestureL: 'open', handGestureR: 'open', prop: { kind: 'ball', x: 960, y: 380, scale: 0.85 } }],
      [14, { rootOffset: { x: -8, y: 14 }, angles: { spine: -0.06, upper_arm_l: baseL + 0.55, forearm_l: 0.75, upper_arm_r: baseR - 0.55, forearm_r: -0.75 }, handGestureL: 'grab', handGestureR: 'grab', prop: { kind: 'ball', x: isSide ? 660 : 540, y: 565, scale: 0.85 }, face: { eyeOpenL: 1.2, eyeOpenR: 1.2, mouth: 'O' } }],
      [26, { rootOffset: { x: 0, y: 6 }, angles: { spine: 0.02, upper_arm_l: baseL + 0.3, forearm_l: 0.95, upper_arm_r: baseR - 0.3, forearm_r: -0.95 }, handGestureL: 'grab', handGestureR: 'grab', prop: { kind: 'ball', x: isSide ? 635 : 512, y: 625, scale: 0.85 }, face: { mouth: 'smile' } }],
      [38, { angles: { upper_arm_l: baseL + 0.65, forearm_l: 0.35, upper_arm_r: baseR - 0.65, forearm_r: -0.35 }, handGestureL: 'open', handGestureR: 'open', prop: { kind: 'ball', x: 960, y: 380, scale: 0.85 } }],
    ]),
    clip('pushing', 'Pushing', 'ধাক্কা দেওয়া', 'hand_arm', 36, true, [
      [0, { rootOffset: { x: -16, y: 16 }, angles: { spine: 0.1, upper_arm_r: isSide ? -0.72 : baseR - 0.85, forearm_r: -0.95, upper_arm_l: isSide ? -0.65 : baseL + 0.85, forearm_l: isSide ? -0.85 : 0.95, thigh_r: -0.2, thigh_l: 0.2 }, handGestureR: 'open', face: { browAngle: -0.5, mouth: 'disgust' } }],
      [16, { rootOffset: { x: 28, y: 24 }, angles: { spine: 0.24, chest: 0.12, upper_arm_r: isSide ? -1.28 : baseR - 1.25, forearm_r: -0.1, upper_arm_l: isSide ? -1.18 : baseL + 1.25, forearm_l: isSide ? -0.1 : 0.1, thigh_r: -0.38, shin_r: 0.35, thigh_l: 0.32 }, handGestureR: 'open', face: { browAngle: -0.7, mouth: 'shout' } }],
      [36, { rootOffset: { x: -16, y: 16 }, angles: { spine: 0.1, upper_arm_r: isSide ? -0.72 : baseR - 0.85, forearm_r: -0.95, upper_arm_l: isSide ? -0.65 : baseL + 0.85, forearm_l: isSide ? -0.85 : 0.95 }, handGestureR: 'open' }],
    ]),
    clip('pulling', 'Pulling', 'টানা', 'hand_arm', 36, true, [
      [0, { rootOffset: { x: 18, y: 16 }, angles: { spine: 0.16, upper_arm_r: isSide ? -1.25 : baseR - 1.15, forearm_r: -0.15, upper_arm_l: isSide ? -1.15 : baseL + 1.15, forearm_l: isSide ? -0.15 : 0.15 }, handGestureR: 'grab' }],
      [18, { rootOffset: { x: -34, y: 26 }, angles: { spine: -0.26, chest: -0.14, upper_arm_r: isSide ? -0.35 : baseR - 0.55, forearm_r: -1.1, upper_arm_l: isSide ? -0.25 : baseL + 0.55, forearm_l: isSide ? -1.0 : 1.1, thigh_r: -0.35, shin_r: 0.45 }, handGestureR: 'grab', face: { browAngle: -0.6, mouth: 'disgust' } }],
      [36, { rootOffset: { x: 18, y: 16 }, angles: { spine: 0.16, upper_arm_r: isSide ? -1.25 : baseR - 1.15, forearm_r: -0.15 }, handGestureR: 'grab' }],
    ]),
    clip('clapping', 'Clapping', 'হাততালি দেওয়া', 'hand_arm', 24, true, [
      [0, { angles: { upper_arm_l: baseL + 0.48, forearm_l: 0.92, upper_arm_r: baseR - 0.48, forearm_r: -0.92 }, handGestureL: 'open', handGestureR: 'open', face: { mouth: 'smile' } }],
      [6, { angles: { upper_arm_l: baseL + 0.25, forearm_l: 1.25, upper_arm_r: baseR - 0.25, forearm_r: -1.25 }, handGestureL: 'open', handGestureR: 'open', face: { mouth: 'grin', browLift: 0.25 } }],
      [12, { angles: { upper_arm_l: baseL + 0.52, forearm_l: 0.85, upper_arm_r: baseR - 0.52, forearm_r: -0.85 }, handGestureL: 'open', handGestureR: 'open', face: { mouth: 'smile' } }],
      [18, { angles: { upper_arm_l: baseL + 0.25, forearm_l: 1.25, upper_arm_r: baseR - 0.25, forearm_r: -1.25 }, handGestureL: 'open', handGestureR: 'open', face: { mouth: 'grin', browLift: 0.25 } }],
      [24, { angles: { upper_arm_l: baseL + 0.48, forearm_l: 0.92, upper_arm_r: baseR - 0.48, forearm_r: -0.92 }, handGestureL: 'open', handGestureR: 'open', face: { mouth: 'smile' } }],
    ]),
    clip('hand_shaking', 'Hand Shaking', 'হাত মেলানো', 'hand_arm', 32, true, [
      [0, { angles: { spine: 0.05, upper_arm_r: isSide ? -0.92 : baseR - 0.72, forearm_r: -0.45 }, handGestureR: 'open', face: { mouth: 'smile' } }],
      [8, { angles: { spine: 0.07, upper_arm_r: isSide ? -0.82 : baseR - 0.62, forearm_r: -0.58 }, handGestureR: 'grab', face: { mouth: 'smile' } }],
      [16, { angles: { spine: 0.05, upper_arm_r: isSide ? -1.04 : baseR - 0.82, forearm_r: -0.32 }, handGestureR: 'grab', face: { mouth: 'smile' } }],
      [24, { angles: { spine: 0.07, upper_arm_r: isSide ? -0.82 : baseR - 0.62, forearm_r: -0.58 }, handGestureR: 'grab', face: { mouth: 'smile' } }],
      [32, { angles: { spine: 0.05, upper_arm_r: isSide ? -0.92 : baseR - 0.72, forearm_r: -0.45 }, handGestureR: 'open', face: { mouth: 'smile' } }],
    ]),
    clip('arms_crossed', 'Arms Crossed', 'হাত বুকের ওপর রাখা', 'hand_arm', 40, true, [
      [0, { angles: { upper_arm_l: baseL + 0.24, forearm_l: 1.55, upper_arm_r: baseR - 0.24, forearm_r: -1.55, chest: -0.02 }, armLInFront: true, armRInFront: true, face: { browAngle: -0.45, mouth: 'frown' } }],
      [20, { rootOffset: { x: 0, y: 4 }, angles: { upper_arm_l: baseL + 0.26, forearm_l: 1.58, upper_arm_r: baseR - 0.26, forearm_r: -1.58, chest: 0.02, head: 0.03 }, armLInFront: true, armRInFront: true, face: { browAngle: -0.45, mouth: 'frown' } }],
      [40, { angles: { upper_arm_l: baseL + 0.24, forearm_l: 1.55, upper_arm_r: baseR - 0.24, forearm_r: -1.55, chest: -0.02 }, armLInFront: true, armRInFront: true, face: { browAngle: -0.45, mouth: 'frown' } }],
    ]),
  ];

  // =====================================================================
  // 3. FINGER ANIMATION (8)
  // =====================================================================
  const finger: AnimationClip[] = [
    clip('open_hand', 'Open Hand', 'খোলা হাত (৫ আঙুল)', 'finger', 36, true, [
      [0, raiseRightArmPose('open', isSide ? -1.1 : -1.05, -0.55)],
      [18, raiseRightArmPose('open', isSide ? -1.16 : -1.12, -0.48, 0.12)],
      [36, raiseRightArmPose('open', isSide ? -1.1 : -1.05, -0.55)],
    ]),
    clip('closed_fist', 'Closed Fist', 'মুষ্টিবদ্ধ হাত', 'finger', 36, true, [
      [0, raiseRightArmPose('fist', isSide ? -1.05 : -0.95, -0.82)],
      [18, raiseRightArmPose('fist', isSide ? -1.15 : -1.08, -0.72)],
      [36, raiseRightArmPose('fist', isSide ? -1.05 : -0.95, -0.82)],
    ]),
    clip('pointing_finger', 'Pointing Finger', 'তর্জনী নির্দেশ', 'finger', 36, true, [
      [0, raiseRightArmPose('point', isSide ? -1.12 : -0.95, -0.35)],
      [18, raiseRightArmPose('point', isSide ? -1.2 : -1.05, -0.25)],
      [36, raiseRightArmPose('point', isSide ? -1.12 : -0.95, -0.35)],
    ]),
    clip('thumb_up', 'Thumb Up', 'থাম্বস আপ', 'finger', 36, true, [
      [0, { ...raiseRightArmPose('thumb_up', isSide ? -1.05 : -0.98, -0.75), face: { mouth: 'grin', eyeOpenL: 0.9, eyeOpenR: 0.9 } }],
      [18, { ...raiseRightArmPose('thumb_up', isSide ? -1.15 : -1.1, -0.62), face: { mouth: 'grin', browLift: 0.35 } }],
      [36, { ...raiseRightArmPose('thumb_up', isSide ? -1.05 : -0.98, -0.75), face: { mouth: 'grin', eyeOpenL: 0.9, eyeOpenR: 0.9 } }],
    ]),
    clip('peace_sign', 'Peace Sign', 'ভিক্টোরি / পিস সাইন', 'finger', 36, true, [
      [0, { ...raiseRightArmPose('peace', isSide ? -1.18 : -1.18, -0.65), face: { mouth: 'smile', eyeOpenL: 1.05, eyeOpenR: 0.1 } }],
      [18, { ...raiseRightArmPose('peace', isSide ? -1.26 : -1.26, -0.52), face: { mouth: 'grin', eyeOpenL: 1.05, eyeOpenR: 0.1 } }],
      [36, { ...raiseRightArmPose('peace', isSide ? -1.18 : -1.18, -0.65), face: { mouth: 'smile', eyeOpenL: 1.05, eyeOpenR: 0.1 } }],
    ]),
    clip('counting_fingers', 'Counting Fingers', 'আঙুল গোনা (১-৫)', 'finger', 60, true, [
      [0, raiseRightArmPose('count_1', isSide ? -1.08 : -1.02, -0.68)],
      [12, raiseRightArmPose('count_2', isSide ? -1.1 : -1.04, -0.65)],
      [24, raiseRightArmPose('count_3', isSide ? -1.12 : -1.06, -0.62)],
      [36, raiseRightArmPose('count_4', isSide ? -1.14 : -1.08, -0.6)],
      [48, raiseRightArmPose('count_5', isSide ? -1.16 : -1.1, -0.58)],
      [60, raiseRightArmPose('count_1', isSide ? -1.08 : -1.02, -0.68)],
    ]),
    clip('finger_movement', 'Finger Movement', 'আঙুল নাড়াচাড়া', 'finger', 40, true, [
      [0, raiseRightArmPose('open', isSide ? -1.08 : -1.04, -0.62)],
      [10, raiseRightArmPose('grab', isSide ? -1.12 : -1.06, -0.58)],
      [20, raiseRightArmPose('peace', isSide ? -1.1 : -1.08, -0.6)],
      [30, raiseRightArmPose('point', isSide ? -1.12 : -1.06, -0.58)],
      [40, raiseRightArmPose('open', isSide ? -1.08 : -1.04, -0.62)],
    ]),
    clip('grabbing_object', 'Grabbing Object', 'বস্তু আঁকড়ে ধরা', 'finger', 40, true, [
      [0, raiseRightArmPose('open', isSide ? -1.05 : -0.92, -0.5, 0, { kind: 'ball', x: isSide ? 660 : 735, y: 545, scale: 0.72 })],
      [18, raiseRightArmPose('grab', isSide ? -1.1 : -0.96, -0.58, 0, { kind: 'ball', x: isSide ? 645 : 715, y: 550, scale: 0.72 })],
      [40, raiseRightArmPose('open', isSide ? -1.05 : -0.92, -0.5, 0, { kind: 'ball', x: isSide ? 660 : 735, y: 545, scale: 0.72 })],
    ]),
  ];

  // =====================================================================
  // 4. LEG & FOOT MOVEMENT (10)
  // =====================================================================
  const legFoot: AnimationClip[] = [
    clip('leg_normal_walking', 'Normal Walking', 'স্বাভাবিক হাঁটা', 'leg_foot', 32, true, walkFrames(1, 0.95, 0.9), 24, 'spline'),
    clip('leg_running', 'Running', 'দৌড়ানো', 'leg_foot', 24, true, runFrames(1.05, 24), 26, 'spline'),
    clip('leg_jumping', 'Jumping', 'লাফ দেওয়া', 'leg_foot', 44, true, [
      [0, rest],
      [10, crouchPatch(72)],
      [22, jumpPeakPatch],
      [34, crouchPatch(56)],
      [44, rest],
    ]),
    clip('leg_kicking', 'Kicking', 'লাথি মারা', 'leg_foot', 36, true, [
      [0, rest],
      [10, isSide
        ? { rootOffset: { x: 0, y: 18 }, angles: { spine: -0.06, thigh_r: -0.96, shin_r: 1.35, foot_r: 0.16, upper_arm_r: -0.75, forearm_r: -0.7 } }
        : { rootOffset: { x: 24, y: 20 }, angles: { root: 0.07, spine: 0.04, head: -0.12, upper_arm_l: baseL - 0.45, forearm_l: -1.2, upper_arm_r: baseR - 0.65, forearm_r: -1.0, thigh_l: 0.65, shin_l: -1.15, foot_l: 0.26, thigh_r: -0.1, shin_r: 0.12 } }],
      [18, isSide
        ? { rootOffset: { x: 16, y: 12 }, angles: { spine: -0.2, head: 0.2, thigh_r: -1.36, shin_r: 0.08, foot_r: 0.26, upper_arm_r: 0.35, forearm_r: -0.65 }, face: { browAngle: -0.6, mouth: 'shout' } }
        : { rootOffset: { x: 42, y: 10 }, angles: { root: 0.2, spine: 0.12, head: -0.28, upper_arm_l: baseL - 0.38, forearm_l: -1.35, upper_arm_r: baseR - 0.9, forearm_r: -0.55, thigh_l: 1.12, shin_l: -0.06, foot_l: -0.28, thigh_r: -0.2, shin_r: 0.04 }, face: { browAngle: -0.6, mouth: 'shout' } }],
      [26, isSide
        ? { rootOffset: { x: 0, y: 18 }, angles: { spine: -0.06, thigh_r: -0.96, shin_r: 1.35 } }
        : { rootOffset: { x: 24, y: 20 }, angles: { root: 0.07, thigh_l: 0.65, shin_l: -1.15 } }],
      [36, rest],
    ]),
    clip('kneeling', 'Kneeling', 'হাঁটু গেড়ে বসা', 'leg_foot', 44, true, [
      [0, rest],
      [16, isSide
        ? { rootOffset: { x: -10, y: 190 }, angles: { spine: 0.05, thigh_r: -1.35, shin_r: 1.38, foot_r: 0, thigh_l: 0.18, shin_l: 1.45, foot_l: 0.35 } }
        : { rootOffset: { x: 0, y: 168 }, angles: { spine: 0.03, thigh_l: 0.65, shin_l: -0.82, thigh_r: -0.35, shin_r: 1.05, foot_r: -0.55 } }],
      [32, isSide
        ? { rootOffset: { x: -10, y: 195 }, angles: { spine: 0.07, thigh_r: -1.36, shin_r: 1.4, thigh_l: 0.18, shin_l: 1.46 } }
        : { rootOffset: { x: 0, y: 172 }, angles: { spine: 0.04, thigh_l: 0.66, shin_l: -0.84, thigh_r: -0.36, shin_r: 1.08 } }],
      [44, rest],
    ]),
    clip('squatting', 'Squatting', 'স্কোয়াট করা', 'leg_foot', 40, true, [
      [0, rest],
      [14, crouchPatch(150)],
      [26, crouchPatch(156)],
      [40, rest],
    ]),
    clip('leg_crawling', 'Crawling', 'হামাগুড়ি দেওয়া', 'leg_foot', 36, true, [
      [0, { rootOffset: { x: -20, y: 255 }, angles: { root: 1.25, head: -0.95, upper_arm_r: -1.15, forearm_r: 0.1, upper_arm_l: -0.75, forearm_l: 0.2, thigh_r: -0.85, shin_r: 1.25, thigh_l: -0.25, shin_l: 1.1 } }],
      [18, { rootOffset: { x: 20, y: 255 }, angles: { root: 1.25, head: -0.95, upper_arm_r: -0.75, forearm_r: 0.2, upper_arm_l: -1.15, forearm_l: 0.1, thigh_r: -0.25, shin_r: 1.1, thigh_l: -0.85, shin_l: 1.25 } }],
      [36, { rootOffset: { x: -20, y: 255 }, angles: { root: 1.25, head: -0.95, upper_arm_r: -1.15, forearm_r: 0.1, upper_arm_l: -0.75, forearm_l: 0.2, thigh_r: -0.85, shin_r: 1.25, thigh_l: -0.25, shin_l: 1.1 } }],
    ]),
    clip('tiptoe_walking', 'Tiptoe Walking', 'পায়ের আঙুলে হাঁটা', 'leg_foot', 36, true, [
      [0, { rootOffset: { x: 0, y: -26 }, angles: { spine: 0.08, thigh_r: isSide ? -0.22 : -0.04, shin_r: isSide ? 0.25 : 0.06, foot_r: 0.42, thigh_l: isSide ? 0.18 : 0.05, shin_l: isSide ? 0.2 : -0.05, foot_l: isSide ? 0.42 : -0.42, upper_arm_l: baseL + 0.25, forearm_l: -0.9, upper_arm_r: baseR - 0.25, forearm_r: 0.9 } }],
      [18, { rootOffset: { x: 0, y: -32 }, angles: { spine: 0.08, thigh_r: isSide ? 0.18 : 0.05, shin_r: isSide ? 0.2 : -0.05, foot_r: 0.42, thigh_l: isSide ? -0.22 : -0.04, shin_l: isSide ? 0.25 : 0.06, foot_l: isSide ? 0.42 : -0.42, upper_arm_l: baseL + 0.35, forearm_l: -1.0, upper_arm_r: baseR - 0.35, forearm_r: 1.0 } }],
      [36, { rootOffset: { x: 0, y: -26 }, angles: { spine: 0.08, thigh_r: isSide ? -0.22 : -0.04, shin_r: isSide ? 0.25 : 0.06, foot_r: 0.42, thigh_l: isSide ? 0.18 : 0.05, shin_l: isSide ? 0.2 : -0.05, foot_l: isSide ? 0.42 : -0.42 } }],
    ]),
    clip('foot_stamping', 'Foot Stamping', 'মাটিতে পা ঠোকা', 'leg_foot', 28, true, [
      [0, rest],
      [9, { rootOffset: { x: -6, y: -10 }, angles: { thigh_r: isSide ? -0.52 : -0.18, shin_r: isSide ? 0.72 : 0.35, foot_r: 0.2 } }],
      [16, { rootOffset: { x: 0, y: 22 }, angles: { spine: 0.06, head: 0.08, thigh_r: isSide ? -0.08 : -0.04, shin_r: 0.06, foot_r: -0.05 }, face: { browAngle: -0.75, mouth: 'frown' } }],
      [28, rest],
    ]),
    clip('leg_stretching', 'Leg Stretching', 'পা স্ট্রেচ করা', 'leg_foot', 48, true, [
      [0, rest],
      [18, isSide
        ? { rootOffset: { x: -12, y: 120 }, angles: { spine: 0.2, thigh_r: -0.92, shin_r: 0.05, foot_r: -0.3, thigh_l: 0.55, shin_l: 0.75, upper_arm_r: -0.95, forearm_r: -0.1 } }
        : { rootOffset: { x: 0, y: 95 }, angles: { spine: 0.04, thigh_l: 0.55, shin_l: -0.08, foot_l: 0.22, thigh_r: -0.52, shin_r: 0.08, foot_r: -0.22 } }],
      [34, isSide
        ? { rootOffset: { x: -12, y: 128 }, angles: { spine: 0.24, thigh_r: -0.98, shin_r: 0.05, foot_r: -0.35, thigh_l: 0.58, shin_l: 0.78 } }
        : { rootOffset: { x: 0, y: 102 }, angles: { spine: 0.05, thigh_l: 0.58, shin_l: -0.08, thigh_r: -0.56, shin_r: 0.08 } }],
      [48, rest],
    ]),
  ];

  // =====================================================================
  // 5. FACIAL EXPRESSION (15)
  // =====================================================================
  const makeFaceClip = (
    id: string,
    name: string,
    subtitle: string,
    faceA: Partial<FaceState>,
    faceB: Partial<FaceState>,
    bodyA: PosePatch = {},
    bodyB: PosePatch = {}
  ): AnimationClip =>
    clip(id, name, subtitle, 'facial', 40, true, [
      [0, { ...bodyA, face: faceA }],
      [20, { ...bodyB, face: faceB }],
      [40, { ...bodyA, face: faceA }],
    ]);

  const facial: AnimationClip[] = [
    makeFaceClip('face_normal', 'Normal', 'স্বাভাবিক মুখ', { browAngle: 0, mouth: 'closed' }, { browAngle: 0, eyeOpenL: 0.06, eyeOpenR: 0.06, mouth: 'closed' }),
    makeFaceClip('face_happy', 'Happy', 'খুশি', { browAngle: 0.2, browLift: 0.35, mouth: 'smile', blush: 0.35 }, { browAngle: 0.2, browLift: 0.45, mouth: 'grin', blush: 0.45 }, {}, { rootOffset: { x: 0, y: -8 }, angles: { head: 0.04 } }),
    makeFaceClip('face_sad', 'Sad', 'দুঃখিত', { browAngle: 0.7, browLift: -0.2, gazeY: 0.4, mouth: 'frown' }, { browAngle: 0.85, browLift: -0.3, gazeY: 0.55, mouth: 'wavy' }, { angles: { head: 0.14, spine: 0.04 } }, { rootOffset: { x: 0, y: 8 }, angles: { head: 0.18, spine: 0.06 } }),
    makeFaceClip('face_angry', 'Angry', 'রাগান্বিত', { browAngle: -0.9, browLift: -0.5, mouth: 'frown' }, { browAngle: -1, browLift: -0.65, mouth: 'disgust' }, { angles: { head: 0.08 } }, { angles: { head: 0.1, chest: 0.03 } }),
    makeFaceClip('face_surprised', 'Surprised', 'অবাক', { eyeOpenL: 1.24, eyeOpenR: 1.24, browLift: 0.85, mouth: 'O' }, { eyeOpenL: 1.3, eyeOpenR: 1.3, browLift: 0.95, mouth: 'open' }, {}, { rootOffset: { x: 0, y: -10 }, angles: { head: -0.06 } }),
    makeFaceClip('face_scared', 'Scared', 'ভীত', { eyeOpenL: 1.25, eyeOpenR: 1.25, browAngle: 0.65, browLift: 0.7, mouth: 'wavy', sweat: 0.85 }, { eyeOpenL: 1.3, eyeOpenR: 1.3, browAngle: 0.75, browLift: 0.75, mouth: 'O', sweat: 1 }, { rootOffset: { x: -4, y: 10 } }, { rootOffset: { x: 4, y: 14 }, angles: { head: -0.05 } }),
    makeFaceClip('face_confused', 'Confused', 'বিভ্রান্ত', { browAngle: -0.25, browLift: 0.5, gazeX: 0.4, gazeY: -0.2, mouth: 'wavy' }, { browAngle: 0.35, browLift: 0.65, gazeX: -0.3, gazeY: -0.2, mouth: 'wavy' }, { angles: { head: -0.14 } }, { angles: { head: 0.16 } }),
    makeFaceClip('face_shocked', 'Shocked', 'হতভম্ব', { eyeOpenL: 1.35, eyeOpenR: 1.35, browLift: 1, mouth: 'shout', sweat: 0.9 }, { eyeOpenL: 1.35, eyeOpenR: 1.35, browLift: 1, mouth: 'shout', sweat: 1 }, { rootOffset: { x: -4, y: -12 }, angles: { spine: -0.06 } }, { rootOffset: { x: 4, y: -8 }, angles: { spine: -0.08 } }),
    makeFaceClip('face_laughing', 'Laughing', 'হাসছে', { eyeOpenL: 0.05, eyeOpenR: 0.05, browLift: 0.45, mouth: 'grin', blush: 0.55 }, { eyeOpenL: 0.05, eyeOpenR: 0.05, browLift: 0.55, mouth: 'shout', blush: 0.65 }, { rootOffset: { x: 0, y: 0 }, angles: { head: -0.08 } }, { rootOffset: { x: 0, y: -14 }, angles: { head: -0.14 } }),
    makeFaceClip('face_crying', 'Crying', 'কাঁদছে', { eyeOpenL: 0.12, eyeOpenR: 0.12, browAngle: 0.85, mouth: 'wavy', tears: 0.9 }, { eyeOpenL: 0.05, eyeOpenR: 0.05, browAngle: 0.95, mouth: 'shout', tears: 1 }, { rootOffset: { x: -3, y: 12 }, angles: { head: 0.15 } }, { rootOffset: { x: 3, y: 18 }, angles: { head: 0.2 } }),
    makeFaceClip('face_smiling', 'Smiling', 'মুচকি হাসি', { browAngle: 0.15, browLift: 0.15, mouth: 'smile', blush: 0.25 }, { browAngle: 0.15, browLift: 0.22, mouth: 'smile', blush: 0.3 }),
    makeFaceClip('face_serious', 'Serious', 'গম্ভীর', { eyeOpenL: 0.78, eyeOpenR: 0.78, browAngle: -0.55, browLift: -0.3, mouth: 'closed' }, { eyeOpenL: 0.74, eyeOpenR: 0.74, browAngle: -0.6, browLift: -0.35, mouth: 'closed' }),
    makeFaceClip('face_worried', 'Worried', 'চিন্তিত', { browAngle: 0.75, browLift: 0.2, gazeX: -0.3, mouth: 'wavy', sweat: 0.65 }, { browAngle: 0.85, browLift: 0.25, gazeX: 0.3, mouth: 'frown', sweat: 0.8 }),
    makeFaceClip('face_disgusted', 'Disgusted', 'বিরক্ত / ঘৃণা', { eyeOpenL: 0.6, eyeOpenR: 0.6, browAngle: -0.85, browLift: -0.45, mouth: 'disgust' }, { eyeOpenL: 0.52, eyeOpenR: 0.52, browAngle: -0.95, browLift: -0.5, mouth: 'disgust' }, { angles: { head: -0.06, spine: -0.04 } }, { angles: { head: -0.1, spine: -0.06 } }),
    makeFaceClip('face_excited', 'Excited', 'উত্তেজিত', { eyeOpenL: 1.2, eyeOpenR: 1.2, browLift: 0.7, mouth: 'grin', irisHeartOrStar: 'sparkle', blush: 0.45 }, { eyeOpenL: 1.26, eyeOpenR: 1.26, browLift: 0.85, mouth: 'shout', irisHeartOrStar: 'sparkle', blush: 0.6 }, { rootOffset: { x: 0, y: 0 } }, { rootOffset: { x: 0, y: -22 }, angles: { upper_arm_l: baseL + 0.55, upper_arm_r: baseR - 0.55 } }),
  ];

  // =====================================================================
  // 6. EYE & EYEBROW ANIMATION (10)
  // =====================================================================
  const eyeBrow: AnimationClip[] = [
    clip('eye_blinking', 'Blinking', 'চোখ পিটপিট করা', 'eye_brow', 36, true, [
      [0, { face: { eyeOpenL: 1, eyeOpenR: 1, mouth: 'closed' } }],
      [14, { face: { eyeOpenL: 1, eyeOpenR: 1, mouth: 'closed' } }],
      [18, { face: { eyeOpenL: 0.04, eyeOpenR: 0.04, mouth: 'closed' } }],
      [22, { face: { eyeOpenL: 1, eyeOpenR: 1, mouth: 'closed' } }],
      [36, { face: { eyeOpenL: 1, eyeOpenR: 1, mouth: 'closed' } }],
    ]),
    clip('eye_look_left', 'Looking Left', 'বামে তাকানো', 'eye_brow', 36, true, [
      [0, { face: { gazeX: 0, mouth: 'closed' } }],
      [10, { face: { gazeX: -1, mouth: 'closed' } }],
      [26, { face: { gazeX: -1, mouth: 'closed' } }],
      [36, { face: { gazeX: 0, mouth: 'closed' } }],
    ]),
    clip('eye_look_right', 'Looking Right', 'ডানে তাকানো', 'eye_brow', 36, true, [
      [0, { face: { gazeX: 0, mouth: 'closed' } }],
      [10, { face: { gazeX: 1, mouth: 'closed' } }],
      [26, { face: { gazeX: 1, mouth: 'closed' } }],
      [36, { face: { gazeX: 0, mouth: 'closed' } }],
    ]),
    clip('eye_look_up', 'Looking Up', 'ওপরে তাকানো', 'eye_brow', 36, true, [
      [0, { face: { gazeY: 0, browLift: 0, mouth: 'closed' } }],
      [10, { face: { gazeY: -1, browLift: 0.45, mouth: 'closed' } }],
      [26, { face: { gazeY: -1, browLift: 0.45, mouth: 'closed' } }],
      [36, { face: { gazeY: 0, browLift: 0, mouth: 'closed' } }],
    ]),
    clip('eye_look_down', 'Looking Down', 'নিচে তাকানো', 'eye_brow', 36, true, [
      [0, { face: { gazeY: 0, browLift: 0, mouth: 'closed' } }],
      [10, { face: { gazeY: 1, browLift: -0.25, mouth: 'closed' } }],
      [26, { face: { gazeY: 1, browLift: -0.25, mouth: 'closed' } }],
      [36, { face: { gazeY: 0, browLift: 0, mouth: 'closed' } }],
    ]),
    clip('eye_widening', 'Eye Widening', 'চোখ বড় করা', 'eye_brow', 36, true, [
      [0, { face: { eyeOpenL: 1, eyeOpenR: 1, browLift: 0, mouth: 'closed' } }],
      [12, { face: { eyeOpenL: 1.32, eyeOpenR: 1.32, browLift: 0.85, mouth: 'open' } }],
      [26, { face: { eyeOpenL: 1.32, eyeOpenR: 1.32, browLift: 0.85, mouth: 'open' } }],
      [36, { face: { eyeOpenL: 1, eyeOpenR: 1, browLift: 0, mouth: 'closed' } }],
    ]),
    clip('eye_closing', 'Eye Closing', 'চোখ বন্ধ করা', 'eye_brow', 40, true, [
      [0, { face: { eyeOpenL: 1, eyeOpenR: 1, mouth: 'closed' } }],
      [14, { face: { eyeOpenL: 0.04, eyeOpenR: 0.04, mouth: 'smile' } }],
      [28, { face: { eyeOpenL: 0.04, eyeOpenR: 0.04, mouth: 'smile' } }],
      [40, { face: { eyeOpenL: 1, eyeOpenR: 1, mouth: 'closed' } }],
    ]),
    clip('eyebrow_raising', 'Eyebrow Raising', 'ভ্রু তোলা', 'eye_brow', 32, true, [
      [0, { face: { browLift: 0, browAngle: 0, mouth: 'closed' } }],
      [10, { face: { browLift: 0.95, browAngle: 0.15, mouth: 'closed' } }],
      [22, { face: { browLift: 0.95, browAngle: 0.15, mouth: 'closed' } }],
      [32, { face: { browLift: 0, browAngle: 0, mouth: 'closed' } }],
    ]),
    clip('eyebrow_frowning', 'Eyebrow Frowning', 'ভ্রু কুঁচকানো', 'eye_brow', 32, true, [
      [0, { face: { browAngle: -0.2, browLift: 0, mouth: 'closed' } }],
      [12, { face: { browAngle: -0.95, browLift: -0.65, eyeOpenL: 0.75, eyeOpenR: 0.75, mouth: 'frown' } }],
      [24, { face: { browAngle: -0.95, browLift: -0.65, eyeOpenL: 0.75, eyeOpenR: 0.75, mouth: 'frown' } }],
      [32, { face: { browAngle: -0.2, browLift: 0, mouth: 'closed' } }],
    ]),
    clip('eye_movement', 'Eye Movement', 'চোখের চারদিকে নড়াচড়া', 'eye_brow', 48, true, [
      [0, { face: { gazeX: -0.95, gazeY: 0, mouth: 'closed' } }],
      [12, { face: { gazeX: 0, gazeY: -0.9, mouth: 'closed' } }],
      [24, { face: { gazeX: 0.95, gazeY: 0, mouth: 'closed' } }],
      [36, { face: { gazeX: 0, gazeY: 0.9, mouth: 'closed' } }],
      [48, { face: { gazeX: -0.95, gazeY: 0, mouth: 'closed' } }],
    ]),
  ];

  // =====================================================================
  // 7. MOUTH & LIP SYNC (10)
  // =====================================================================
  const makeLipClip = (
    id: string,
    name: string,
    subtitle: string,
    mouthPeak: FaceState['mouth'],
    mouthRest: FaceState['mouth'] = 'closed'
  ): AnimationClip =>
    clip(id, name, subtitle, 'mouth_lip', 28, true, [
      [0, { face: { mouth: mouthRest } }],
      [7, { angles: { head: -0.02 }, face: { mouth: mouthPeak, browLift: 0.15 } }],
      [14, { face: { mouth: mouthRest } }],
      [21, { angles: { head: -0.02 }, face: { mouth: mouthPeak, browLift: 0.15 } }],
      [28, { face: { mouth: mouthRest } }],
    ]);

  const mouthLip: AnimationClip[] = [
    clip('mouth_closed', 'Mouth Closed', 'মুখ বন্ধ', 'mouth_lip', 32, true, [
      [0, { face: { mouth: 'closed' } }],
      [16, { face: { mouth: 'closed', eyeOpenL: 0.05, eyeOpenR: 0.05 } }],
      [32, { face: { mouth: 'closed' } }],
    ]),
    makeLipClip('mouth_open', 'Mouth Open', 'মুখ খোলা', 'open', 'closed'),
    makeLipClip('talking_a', 'Talking A', 'আ (A) ধ্বনি', 'A', 'closed'),
    makeLipClip('talking_e', 'Talking E', 'ই (E) ধ্বনি', 'E', 'closed'),
    makeLipClip('talking_o', 'Talking O', 'ও (O) ধ্বনি', 'O', 'closed'),
    makeLipClip('talking_u', 'Talking U', 'উ (U) ধ্বনি', 'U', 'closed'),
    makeLipClip('talking_mbp', 'Talking M/B/P', 'ম/ব/প (M/B/P) ধ্বনি', 'M', 'A'),
    makeLipClip('talking_fv', 'Talking F/V', 'ফ/ভ (F/V) ধ্বনি', 'F', 'closed'),
    makeLipClip('talking_l', 'Talking L', 'ল (L) ধ্বনি', 'L', 'closed'),
    clip('smile_mouth', 'Smile Mouth', 'হাসি মুখ', 'mouth_lip', 36, true, [
      [0, { face: { mouth: 'smile', blush: 0.25 } }],
      [18, { face: { mouth: 'grin', blush: 0.35, browLift: 0.2 } }],
      [36, { face: { mouth: 'smile', blush: 0.25 } }],
    ]),
  ];

  // =====================================================================
  // 8. HEAD MOVEMENT (10)
  // =====================================================================
  const headMove: AnimationClip[] = [
    clip('head_nod', 'Head Nod', 'হ্যাঁ-সূচক মাথা নাড়া', 'head_move', 32, true, [
      [0, { angles: { head: -0.06, neck: -0.04 } }],
      [8, { angles: { head: 0.22, neck: 0.1 } }],
      [16, { angles: { head: -0.06, neck: -0.04 } }],
      [24, { angles: { head: 0.22, neck: 0.1 } }],
      [32, { angles: { head: -0.06, neck: -0.04 } }],
    ]),
    clip('head_shake', 'Head Shake', 'না-সূচক মাথা নাড়া', 'head_move', 32, true, [
      [0, { angles: { head: 0 }, scaleX: { head: 1 } }],
      [8, { angles: { head: -0.14 }, scaleX: { head: 0.88 }, face: { gazeX: -0.6 } }],
      [16, { angles: { head: 0.14 }, scaleX: { head: 0.88 }, face: { gazeX: 0.6 } }],
      [24, { angles: { head: -0.14 }, scaleX: { head: 0.88 }, face: { gazeX: -0.6 } }],
      [32, { angles: { head: 0 }, scaleX: { head: 1 } }],
    ]),
    clip('head_tilt_left', 'Head Tilt Left', 'বামে মাথা কাত করা', 'head_move', 36, true, [
      [0, rest],
      [14, { angles: { head: -0.32, neck: -0.1 } }],
      [24, { angles: { head: -0.34, neck: -0.1 } }],
      [36, rest],
    ]),
    clip('head_tilt_right', 'Head Tilt Right', 'ডানে মাথা কাত করা', 'head_move', 36, true, [
      [0, rest],
      [14, { angles: { head: 0.32, neck: 0.1 } }],
      [24, { angles: { head: 0.34, neck: 0.1 } }],
      [36, rest],
    ]),
    clip('head_look_back', 'Looking Back', 'পিছনে তাকানো', 'head_move', 40, true, [
      [0, rest],
      [14, { angles: { head: isSide ? -0.25 : -0.38, chest: isSide ? -0.15 : -0.1 }, scaleX: { head: 0.82 }, face: { gazeX: -1 } }],
      [28, { angles: { head: isSide ? -0.28 : -0.4, chest: isSide ? -0.16 : -0.12 }, scaleX: { head: 0.8 }, face: { gazeX: -1 } }],
      [40, rest],
    ]),
    clip('head_look_forward', 'Looking Forward', 'সামনে তাকানো', 'head_move', 36, true, [
      [0, { angles: { head: 0.08 } }],
      [16, { angles: { head: 0, neck: 0 }, scaleX: { head: 1.04 }, scaleY: { head: 1.04 }, face: { gazeX: 0, gazeY: 0, eyeOpenL: 1.08, eyeOpenR: 1.08 } }],
      [36, { angles: { head: 0.08 } }],
    ]),
    clip('head_look_up', 'Looking Up', 'ওপরে তাকানো', 'head_move', 36, true, [
      [0, rest],
      [14, { angles: { head: -0.36, neck: -0.16 }, face: { gazeY: -0.95, browLift: 0.4 } }],
      [26, { angles: { head: -0.38, neck: -0.16 }, face: { gazeY: -1, browLift: 0.45 } }],
      [36, rest],
    ]),
    clip('head_look_down', 'Looking Down', 'নিচে তাকানো', 'head_move', 36, true, [
      [0, rest],
      [14, { angles: { head: 0.36, neck: 0.16 }, face: { gazeY: 0.95 } }],
      [26, { angles: { head: 0.38, neck: 0.16 }, face: { gazeY: 1 } }],
      [36, rest],
    ]),
    clip('head_rotation', 'Head Rotation', 'মাথা ঘোরানো', 'head_move', 48, true, [
      [0, { angles: { head: -0.26, neck: -0.1 } }],
      [12, { angles: { head: 0, neck: 0.15 }, scaleY: { head: 0.95 } }],
      [24, { angles: { head: 0.26, neck: 0.1 } }],
      [36, { angles: { head: 0, neck: -0.16 } }],
      [48, { angles: { head: -0.26, neck: -0.1 } }],
    ]),
    clip('head_reaction', 'Head Reaction', 'হঠাৎ মাথা সরানো প্রতিক্রিয়া', 'head_move', 30, true, [
      [0, rest],
      [7, { rootOffset: { x: -12, y: -6 }, angles: { head: -0.34, neck: -0.14, chest: -0.06 }, face: { eyeOpenL: 1.3, eyeOpenR: 1.3, browLift: 0.85, mouth: 'O' } }],
      [18, { angles: { head: -0.18, neck: -0.08 }, face: { eyeOpenL: 1.2, eyeOpenR: 1.2 } }],
      [30, rest],
    ]),
  ];

  // =====================================================================
  // 9. EMOTIONAL BODY REACTION (10)
  // =====================================================================
  const emotional: AnimationClip[] = [
    clip('shock_reaction', 'Shock Reaction', 'চমকে ওঠা', 'emotional', 36, true, [
      [0, rest],
      [8, { rootOffset: { x: -14, y: -24 }, angles: { spine: -0.12, head: -0.18, upper_arm_l: baseL + 1.05, forearm_l: -0.6, upper_arm_r: baseR - 1.05, forearm_r: 0.6 }, face: { eyeOpenL: 1.35, eyeOpenR: 1.35, browLift: 1, mouth: 'shout', sweat: 0.9 } }],
      [22, { rootOffset: { x: -10, y: 6 }, angles: { spine: -0.06, head: -0.1, upper_arm_l: baseL + 0.75, upper_arm_r: baseR - 0.75 }, face: { eyeOpenL: 1.3, eyeOpenR: 1.3, mouth: 'O', sweat: 1 } }],
      [36, rest],
    ]),
    clip('fear_reaction', 'Fear Reaction', 'ভয়ে কুঁকড়ে যাওয়া', 'emotional', 32, true, [
      [0, { rootOffset: { x: -8, y: 42 }, angles: { spine: 0.14, chest: 0.1, head: -0.12, upper_arm_l: baseL + 0.4, forearm_l: -1.35, upper_arm_r: baseR - 0.4, forearm_r: 1.35, thigh_l: 0.25, shin_l: -0.45, thigh_r: -0.25, shin_r: 0.45 }, face: { eyeOpenL: 1.3, eyeOpenR: 1.3, browAngle: 0.75, mouth: 'wavy', sweat: 1 } }],
      [8, { rootOffset: { x: 8, y: 46 }, angles: { spine: 0.16, head: -0.08, upper_arm_l: baseL + 0.44, forearm_l: -1.4, upper_arm_r: baseR - 0.44, forearm_r: 1.4 }, face: { eyeOpenL: 1.3, eyeOpenR: 1.3, browAngle: 0.8, mouth: 'wavy', sweat: 1 } }],
      [16, { rootOffset: { x: -8, y: 42 }, angles: { spine: 0.14, head: -0.12, upper_arm_l: baseL + 0.4, forearm_l: -1.35, upper_arm_r: baseR - 0.4, forearm_r: 1.35 }, face: { eyeOpenL: 1.3, eyeOpenR: 1.3, browAngle: 0.75, mouth: 'wavy', sweat: 1 } }],
      [24, { rootOffset: { x: 8, y: 46 }, angles: { spine: 0.16, head: -0.08 }, face: { eyeOpenL: 1.3, eyeOpenR: 1.3, browAngle: 0.8, mouth: 'wavy', sweat: 1 } }],
      [32, { rootOffset: { x: -8, y: 42 }, angles: { spine: 0.14, head: -0.12 }, face: { eyeOpenL: 1.3, eyeOpenR: 1.3, browAngle: 0.75, mouth: 'wavy', sweat: 1 } }],
    ]),
    clip('angry_reaction', 'Angry Reaction', 'রাগে ফেটে পড়া', 'emotional', 36, true, [
      [0, { rootOffset: { x: 0, y: 12 }, angles: { spine: 0.12, chest: 0.08, head: 0.14, upper_arm_l: baseL + 0.3, forearm_l: -0.8, upper_arm_r: baseR - 0.3, forearm_r: 0.8 }, handGestureL: 'fist', handGestureR: 'fist', face: { browAngle: -1, browLift: -0.7, mouth: 'disgust' } }],
      [18, { rootOffset: { x: 0, y: -4 }, angles: { spine: 0.16, chest: 0.12, head: 0.18, upper_arm_l: baseL + 0.48, forearm_l: -0.65, upper_arm_r: baseR - 0.48, forearm_r: 0.65 }, handGestureL: 'fist', handGestureR: 'fist', face: { browAngle: -1, browLift: -0.8, mouth: 'shout' } }],
      [36, { rootOffset: { x: 0, y: 12 }, angles: { spine: 0.12, chest: 0.08, head: 0.14, upper_arm_l: baseL + 0.3, forearm_l: -0.8, upper_arm_r: baseR - 0.3, forearm_r: 0.8 }, handGestureL: 'fist', handGestureR: 'fist', face: { browAngle: -1, browLift: -0.7, mouth: 'disgust' } }],
    ]),
    clip('sad_reaction', 'Sad Reaction', 'মন খারাপ হওয়া', 'emotional', 48, true, [
      [0, { rootOffset: { x: 0, y: 24 }, angles: { spine: 0.18, chest: 0.12, head: 0.28, upper_arm_l: baseL - 0.05, upper_arm_r: baseR + 0.05 }, face: { browAngle: 0.85, mouth: 'frown', gazeY: 0.6 } }],
      [24, { rootOffset: { x: 0, y: 32 }, angles: { spine: 0.22, chest: 0.16, head: 0.34 }, face: { browAngle: 0.95, mouth: 'wavy', gazeY: 0.7, tears: 0.5 } }],
      [48, { rootOffset: { x: 0, y: 24 }, angles: { spine: 0.18, chest: 0.12, head: 0.28 }, face: { browAngle: 0.85, mouth: 'frown', gazeY: 0.6 } }],
    ]),
    clip('happy_reaction', 'Happy Reaction', 'আনন্দে লাফানো', 'emotional', 36, true, [
      [0, { rootOffset: { x: 0, y: 14 }, angles: { spine: -0.02, thigh_l: 0.14, shin_l: -0.24, thigh_r: -0.14, shin_r: 0.24 }, face: { mouth: 'grin', blush: 0.45 } }],
      [14, { rootOffset: { x: 0, y: -56 }, angles: { spine: -0.04, head: -0.1, upper_arm_l: baseL + 1.9, forearm_l: 0.2, upper_arm_r: baseR - 1.9, forearm_r: -0.2 }, face: { eyeOpenL: 0.08, eyeOpenR: 0.08, mouth: 'grin', blush: 0.55 } }],
      [28, { rootOffset: { x: 0, y: 16 }, angles: { spine: 0.04, upper_arm_l: baseL + 0.5, upper_arm_r: baseR - 0.5 }, face: { mouth: 'smile', blush: 0.45 } }],
      [36, { rootOffset: { x: 0, y: 14 }, angles: { spine: -0.02 }, face: { mouth: 'grin', blush: 0.45 } }],
    ]),
    clip('laughing_reaction', 'Laughing Reaction', 'অট্টহাসি', 'emotional', 28, true, [
      [0, { rootOffset: { x: 0, y: 8 }, angles: { spine: -0.08, head: -0.16, upper_arm_l: baseL + 0.3, forearm_l: -1.1, upper_arm_r: baseR - 0.3, forearm_r: 1.1 }, face: { eyeOpenL: 0.05, eyeOpenR: 0.05, mouth: 'shout', blush: 0.6 } }],
      [7, { rootOffset: { x: 0, y: -8 }, angles: { spine: -0.12, head: -0.24, upper_arm_l: baseL + 0.35, forearm_l: -1.2, upper_arm_r: baseR - 0.35, forearm_r: 1.2 }, face: { eyeOpenL: 0.05, eyeOpenR: 0.05, mouth: 'grin', blush: 0.65 } }],
      [14, { rootOffset: { x: 0, y: 8 }, angles: { spine: -0.08, head: -0.16 }, face: { eyeOpenL: 0.05, eyeOpenR: 0.05, mouth: 'shout', blush: 0.6 } }],
      [21, { rootOffset: { x: 0, y: -8 }, angles: { spine: -0.12, head: -0.24 }, face: { eyeOpenL: 0.05, eyeOpenR: 0.05, mouth: 'grin', blush: 0.65 } }],
      [28, { rootOffset: { x: 0, y: 8 }, angles: { spine: -0.08, head: -0.16 }, face: { eyeOpenL: 0.05, eyeOpenR: 0.05, mouth: 'shout', blush: 0.6 } }],
    ]),
    clip('crying_reaction', 'Crying Reaction', 'কান্নার প্রতিক্রিয়া', 'emotional', 36, true, [
      [0, { rootOffset: { x: 0, y: 24 }, angles: { spine: 0.14, head: 0.22, upper_arm_l: baseL + 0.45, forearm_l: -1.75, upper_arm_r: baseR - 0.45, forearm_r: 1.75 }, face: { eyeOpenL: 0.08, eyeOpenR: 0.08, browAngle: 0.9, mouth: 'wavy', tears: 1 } }],
      [12, { rootOffset: { x: -4, y: 30 }, angles: { spine: 0.18, head: 0.28, upper_arm_l: baseL + 0.5, forearm_l: -1.8, upper_arm_r: baseR - 0.5, forearm_r: 1.8 }, face: { eyeOpenL: 0.05, eyeOpenR: 0.05, browAngle: 0.95, mouth: 'shout', tears: 1 } }],
      [24, { rootOffset: { x: 4, y: 26 }, angles: { spine: 0.16, head: 0.24 }, face: { eyeOpenL: 0.08, eyeOpenR: 0.08, browAngle: 0.9, mouth: 'wavy', tears: 1 } }],
      [36, { rootOffset: { x: 0, y: 24 }, angles: { spine: 0.14, head: 0.22 }, face: { eyeOpenL: 0.08, eyeOpenR: 0.08, browAngle: 0.9, mouth: 'wavy', tears: 1 } }],
    ]),
    clip('shivering', 'Shivering', 'শীতে বা ভয়ে কাঁপা', 'emotional', 16, true, [
      [0, { rootOffset: { x: -6, y: 12 }, angles: { upper_arm_l: baseL + 0.2, forearm_l: -1.45, upper_arm_r: baseR - 0.2, forearm_r: 1.45 }, face: { browAngle: 0.7, mouth: 'disgust', sweat: 0.6 } }],
      [4, { rootOffset: { x: 6, y: 14 }, angles: { upper_arm_l: baseL + 0.24, forearm_l: -1.48, upper_arm_r: baseR - 0.24, forearm_r: 1.48 }, face: { browAngle: 0.7, mouth: 'wavy', sweat: 0.6 } }],
      [8, { rootOffset: { x: -6, y: 12 }, angles: { upper_arm_l: baseL + 0.2, forearm_l: -1.45, upper_arm_r: baseR - 0.2, forearm_r: 1.45 }, face: { browAngle: 0.7, mouth: 'disgust', sweat: 0.6 } }],
      [12, { rootOffset: { x: 6, y: 14 }, angles: { upper_arm_l: baseL + 0.24, forearm_l: -1.48, upper_arm_r: baseR - 0.24, forearm_r: 1.48 }, face: { browAngle: 0.7, mouth: 'wavy', sweat: 0.6 } }],
      [16, { rootOffset: { x: -6, y: 12 }, angles: { upper_arm_l: baseL + 0.2, forearm_l: -1.45, upper_arm_r: baseR - 0.2, forearm_r: 1.45 }, face: { browAngle: 0.7, mouth: 'disgust', sweat: 0.6 } }],
    ], 30),
    clip('breathing', 'Breathing', 'গভীর শ্বাস নেওয়া', 'emotional', 56, true, [
      [0, { rootOffset: { x: 0, y: 4 }, angles: { spine: 0.03, head: 0.04 }, scaleX: { chest: 0.98 }, scaleY: { chest: 0.98 } }],
      [28, { rootOffset: { x: 0, y: -6 }, angles: { spine: -0.04, chest: -0.04, head: -0.06, upper_arm_l: baseL + 0.08, upper_arm_r: baseR - 0.08 }, scaleX: { chest: 1.07 }, scaleY: { chest: 1.07 } }],
      [56, { rootOffset: { x: 0, y: 4 }, angles: { spine: 0.03, head: 0.04 }, scaleX: { chest: 0.98 }, scaleY: { chest: 0.98 } }],
    ]),
    clip('trembling', 'Trembling', 'থরথর করে কাঁপা', 'emotional', 16, true, [
      [0, { rootOffset: { x: -7, y: 22 }, angles: { spine: 0.14, head: -0.06, thigh_l: 0.15, shin_l: -0.3, thigh_r: -0.15, shin_r: 0.3 }, face: { eyeOpenL: 1.25, eyeOpenR: 1.25, mouth: 'wavy', sweat: 0.9 } }],
      [4, { rootOffset: { x: 7, y: 20 }, angles: { spine: 0.16, head: 0.06, thigh_l: 0.18, shin_l: -0.34, thigh_r: -0.18, shin_r: 0.34 }, face: { eyeOpenL: 1.25, eyeOpenR: 1.25, mouth: 'wavy', sweat: 0.9 } }],
      [8, { rootOffset: { x: -7, y: 22 }, angles: { spine: 0.14, head: -0.06 }, face: { eyeOpenL: 1.25, eyeOpenR: 1.25, mouth: 'wavy', sweat: 0.9 } }],
      [12, { rootOffset: { x: 7, y: 20 }, angles: { spine: 0.16, head: 0.06 }, face: { eyeOpenL: 1.25, eyeOpenR: 1.25, mouth: 'wavy', sweat: 0.9 } }],
      [16, { rootOffset: { x: -7, y: 22 }, angles: { spine: 0.14, head: -0.06 }, face: { eyeOpenL: 1.25, eyeOpenR: 1.25, mouth: 'wavy', sweat: 0.9 } }],
    ], 30),
  ];

  // =====================================================================
  // 10. ADVANCED ACTION ANIMATION (15)
  // =====================================================================
  const advancedAction: AnimationClip[] = [
    clip('punching', 'Punching', 'ঘুষি মারা', 'advanced_action', 30, true, [
      [0, { rootOffset: { x: -12, y: 20 }, angles: { spine: -0.12, upper_arm_r: isSide ? 0.45 : baseR - 0.55, forearm_r: -1.45, upper_arm_l: isSide ? -0.65 : baseL + 0.55, forearm_l: -1.1 }, handGestureR: 'fist', handGestureL: 'fist', face: { browAngle: -0.85, mouth: 'frown' } }],
      [10, { rootOffset: { x: 34, y: 14 }, angles: { spine: 0.2, chest: 0.14, upper_arm_r: isSide ? -1.42 : baseR - 1.48, forearm_r: 0.18, upper_arm_l: isSide ? 0.3 : baseL + 0.35, forearm_l: -1.25, thigh_r: -0.3, thigh_l: 0.25 }, handGestureR: 'fist', face: { browAngle: -1, mouth: 'shout' } }],
      [20, { rootOffset: { x: 10, y: 16 }, angles: { spine: 0.05, upper_arm_r: isSide ? -0.9 : baseR - 0.85, forearm_r: -0.85 }, handGestureR: 'fist' }],
      [30, { rootOffset: { x: -12, y: 20 }, angles: { spine: -0.12, upper_arm_r: isSide ? 0.45 : baseR - 0.55, forearm_r: -1.45 }, handGestureR: 'fist' }],
    ]),
    clip('fighting', 'Fighting', 'লড়াই করার ভঙ্গি', 'advanced_action', 32, true, [
      [0, { rootOffset: { x: -10, y: 34 }, angles: { spine: 0.12, upper_arm_r: isSide ? -0.85 : baseR - 0.7, forearm_r: -1.25, upper_arm_l: isSide ? -1.1 : baseL + 0.7, forearm_l: isSide ? -1.0 : 1.25, thigh_r: -0.35, shin_r: 0.45, thigh_l: 0.35, shin_l: 0.2 }, handGestureL: 'fist', handGestureR: 'fist', face: { browAngle: -0.9, mouth: 'disgust' } }],
      [8, { rootOffset: { x: 18, y: 22 }, angles: { spine: 0.18, upper_arm_r: isSide ? -1.4 : baseR - 1.4, forearm_r: 0.15, upper_arm_l: isSide ? -0.7 : baseL + 0.65, forearm_l: -1.2 }, handGestureL: 'fist', handGestureR: 'fist', face: { browAngle: -1, mouth: 'shout' } }],
      [16, { rootOffset: { x: -10, y: 34 }, angles: { spine: 0.12, upper_arm_r: isSide ? -0.85 : baseR - 0.7, forearm_r: -1.25, upper_arm_l: isSide ? -1.1 : baseL + 0.7, forearm_l: isSide ? -1.0 : 1.25 }, handGestureL: 'fist', handGestureR: 'fist' }],
      [24, { rootOffset: { x: 18, y: 22 }, angles: { spine: 0.18, upper_arm_l: isSide ? -1.4 : baseL + 1.4, forearm_l: isSide ? 0.15 : -0.15, upper_arm_r: isSide ? -0.7 : baseR - 0.65, forearm_r: -1.2 }, handGestureL: 'fist', handGestureR: 'fist' }],
      [32, { rootOffset: { x: -10, y: 34 }, angles: { spine: 0.12, upper_arm_r: isSide ? -0.85 : baseR - 0.7, forearm_r: -1.25 }, handGestureL: 'fist', handGestureR: 'fist' }],
    ]),
    clip('blocking', 'Blocking', 'আক্রমণ আটকানো (ব্লক)', 'advanced_action', 36, true, [
      [0, rest],
      [10, { rootOffset: { x: -16, y: 42 }, angles: { spine: -0.06, head: 0.1, upper_arm_l: baseL + 0.85, forearm_l: -1.65, upper_arm_r: baseR - 0.85, forearm_r: 1.65, thigh_r: -0.3, shin_r: 0.55 }, face: { browAngle: -0.9, eyeOpenL: 0.7, eyeOpenR: 0.7, mouth: 'disgust' } }],
      [26, { rootOffset: { x: -20, y: 46 }, angles: { spine: -0.08, head: 0.12, upper_arm_l: baseL + 0.9, forearm_l: -1.7, upper_arm_r: baseR - 0.9, forearm_r: 1.7, thigh_r: -0.34, shin_r: 0.6 }, face: { browAngle: -0.95, mouth: 'disgust' } }],
      [36, rest],
    ]),
    clip('dodging', 'Dodging', 'আক্রমণ এড়িয়ে যাওয়া', 'advanced_action', 32, true, [
      [0, rest],
      [10, { rootOffset: { x: -75, y: 55 }, angles: { root: -0.25, spine: -0.22, head: 0.25, upper_arm_l: baseL + 0.5, upper_arm_r: baseR - 0.6, thigh_r: -0.45, shin_r: 0.75 }, face: { eyeOpenL: 1.2, eyeOpenR: 1.2, mouth: 'E' } }],
      [22, { rootOffset: { x: -65, y: 40 }, angles: { root: -0.2, spine: -0.18, head: 0.2 } }],
      [32, rest],
    ]),
    clip('rolling', 'Rolling', 'গড়িয়ে যাওয়া (রোল)', 'advanced_action', 32, true, [
      [0, crouchPatch(110)],
      [8, { rootOffset: { x: 40, y: 190 }, angles: { root: 1.57, spine: 0.35, head: 0.3, thigh_r: -0.9, shin_r: 1.5, thigh_l: -0.9, shin_l: 1.5 } }],
      [16, { rootOffset: { x: 80, y: 185 }, angles: { root: 3.14, spine: 0.35, head: 0.3, thigh_r: -0.9, shin_r: 1.5, thigh_l: -0.9, shin_l: 1.5 } }],
      [24, { rootOffset: { x: 110, y: 190 }, angles: { root: 4.71, spine: 0.35, head: 0.3, thigh_r: -0.9, shin_r: 1.5, thigh_l: -0.9, shin_l: 1.5 } }],
      [32, crouchPatch(110)],
    ]),
    clip('sneaking', 'Sneaking', 'চুপিচুপি হাঁটা', 'advanced_action', 44, true, [
      [0, { rootOffset: { x: 0, y: 68 }, angles: { spine: 0.28, chest: 0.14, head: -0.28, thigh_r: isSide ? -0.58 : -0.18, shin_r: isSide ? 0.78 : 0.35, thigh_l: isSide ? 0.22 : 0.28, shin_l: isSide ? 0.65 : -0.45, upper_arm_r: isSide ? -0.45 : baseR - 0.35, forearm_r: -0.95, upper_arm_l: isSide ? 0.1 : baseL + 0.35, forearm_l: 0.85 }, face: { gazeX: 0.75, browAngle: -0.4, mouth: 'closed' } }],
      [22, { rootOffset: { x: 0, y: 78 }, angles: { spine: 0.3, chest: 0.16, head: -0.3, thigh_r: isSide ? 0.22 : 0.28, shin_r: isSide ? 0.65 : 0.45, thigh_l: isSide ? -0.58 : -0.18, shin_l: isSide ? 0.78 : -0.35, upper_arm_r: isSide ? 0.1 : baseR - 0.2, forearm_r: -0.85, upper_arm_l: isSide ? -0.45 : baseL + 0.45, forearm_l: 0.95 }, face: { gazeX: -0.75, browAngle: -0.4, mouth: 'closed' } }],
      [44, { rootOffset: { x: 0, y: 68 }, angles: { spine: 0.28, chest: 0.14, head: -0.28, thigh_r: isSide ? -0.58 : -0.18, shin_r: isSide ? 0.78 : 0.35, thigh_l: isSide ? 0.22 : 0.28, shin_l: isSide ? 0.65 : -0.45 } }],
    ]),
    clip('climbing', 'Climbing', 'ওপরে ওঠা / ক্লাইম্বিং', 'advanced_action', 36, true, [
      [0, { rootOffset: { x: 0, y: 20 }, angles: { spine: 0.08, head: -0.24, upper_arm_r: isSide ? -2.2 : baseR - 2.35, forearm_r: -0.25, upper_arm_l: isSide ? -0.9 : baseL + 1.25, forearm_l: -0.85, thigh_r: isSide ? -0.85 : -0.45, shin_r: isSide ? 1.25 : 0.85, thigh_l: isSide ? 0.1 : 0.1, shin_l: 0.2 } }],
      [18, { rootOffset: { x: 0, y: -35 }, angles: { spine: 0.08, head: -0.24, upper_arm_l: isSide ? -2.2 : baseL + 2.35, forearm_l: isSide ? -0.25 : 0.25, upper_arm_r: isSide ? -0.9 : baseR - 1.25, forearm_r: 0.85, thigh_l: isSide ? -0.85 : 0.45, shin_l: isSide ? 1.25 : -0.85, thigh_r: isSide ? 0.1 : -0.1, shin_r: 0.2 } }],
      [36, { rootOffset: { x: 0, y: 20 }, angles: { spine: 0.08, head: -0.24, upper_arm_r: isSide ? -2.2 : baseR - 2.35, forearm_r: -0.25, upper_arm_l: isSide ? -0.9 : baseL + 1.25, forearm_l: -0.85, thigh_r: isSide ? -0.85 : -0.45, shin_r: isSide ? 1.25 : 0.85 } }],
    ]),
    clip('swimming', 'Swimming', 'সাঁতার কাটা', 'advanced_action', 36, true, [
      [0, { rootOffset: { x: 0, y: 120 }, angles: { root: 1.48, head: -0.75, upper_arm_r: -1.9, forearm_r: -0.2, upper_arm_l: 0.65, forearm_l: 0.3, thigh_r: -0.2, shin_r: 0.35, thigh_l: 0.25, shin_l: 0.15 } }],
      [18, { rootOffset: { x: 0, y: 108 }, angles: { root: 1.48, head: -0.85, upper_arm_r: 0.65, forearm_r: 0.3, upper_arm_l: -1.9, forearm_l: -0.2, thigh_r: 0.25, shin_r: 0.15, thigh_l: -0.2, shin_l: 0.35 } }],
      [36, { rootOffset: { x: 0, y: 120 }, angles: { root: 1.48, head: -0.75, upper_arm_r: -1.9, forearm_r: -0.2, upper_arm_l: 0.65, forearm_l: 0.3, thigh_r: -0.2, shin_r: 0.35, thigh_l: 0.25, shin_l: 0.15 } }],
    ]),
    clip('dancing', 'Dancing', 'নাচা', 'advanced_action', 32, true, [
      [0, { rootOffset: { x: -24, y: 22 }, angles: { root: -0.06, spine: 0.12, head: -0.14, upper_arm_l: baseL + 1.4, forearm_l: 0.55, upper_arm_r: baseR - 0.65, forearm_r: -1.1, thigh_l: 0.18, shin_l: -0.35 }, face: { mouth: 'grin', blush: 0.4 } }],
      [8, { rootOffset: { x: 0, y: -12 }, angles: { root: 0, spine: 0, head: 0, upper_arm_l: baseL + 1.1, forearm_l: -0.4, upper_arm_r: baseR - 1.1, forearm_r: 0.4 }, face: { mouth: 'smile', blush: 0.4 } }],
      [16, { rootOffset: { x: 24, y: 22 }, angles: { root: 0.06, spine: -0.12, head: 0.14, upper_arm_l: baseL + 0.65, forearm_l: 1.1, upper_arm_r: baseR - 1.4, forearm_r: -0.55, thigh_r: -0.18, shin_r: 0.35 }, face: { mouth: 'grin', blush: 0.4 } }],
      [24, { rootOffset: { x: 0, y: -12 }, angles: { root: 0, spine: 0, head: 0, upper_arm_l: baseL + 1.1, forearm_l: -0.4, upper_arm_r: baseR - 1.1, forearm_r: 0.4 }, face: { mouth: 'smile', blush: 0.4 } }],
      [32, { rootOffset: { x: -24, y: 22 }, angles: { root: -0.06, spine: 0.12, head: -0.14, upper_arm_l: baseL + 1.4, forearm_l: 0.55, upper_arm_r: baseR - 0.65, forearm_r: -1.1 }, face: { mouth: 'grin', blush: 0.4 } }],
    ]),
    clip('sleeping', 'Sleeping', 'ঘুমানো', 'advanced_action', 56, true, [
      [0, { rootOffset: { x: -165, y: 315 }, angles: { root: -1.52, spine: 0.04, head: 0.16, upper_arm_r: baseR - 0.45, forearm_r: -1.25, thigh_r: -0.35, shin_r: 0.65 }, face: { eyeOpenL: 0.04, eyeOpenR: 0.04, mouth: 'O' } }],
      [28, { rootOffset: { x: -165, y: 310 }, angles: { root: -1.52, spine: 0.02, head: 0.12, upper_arm_r: baseR - 0.45, forearm_r: -1.25 }, scaleX: { chest: 1.04 }, scaleY: { chest: 1.04 }, face: { eyeOpenL: 0.04, eyeOpenR: 0.04, mouth: 'closed' } }],
      [56, { rootOffset: { x: -165, y: 315 }, angles: { root: -1.52, spine: 0.04, head: 0.16, upper_arm_r: baseR - 0.45, forearm_r: -1.25 }, face: { eyeOpenL: 0.04, eyeOpenR: 0.04, mouth: 'O' } }],
    ]),
    clip('waking_up', 'Waking Up', 'ঘুম থেকে ওঠা', 'advanced_action', 54, false, [
      [0, { rootOffset: { x: -155, y: 310 }, angles: { root: -1.5, spine: 0.04, head: 0.16 }, face: { eyeOpenL: 0.04, eyeOpenR: 0.04, mouth: 'closed' } }],
      [20, { rootOffset: { x: -75, y: 205 }, angles: { root: -0.65, spine: 0.2, head: -0.1, upper_arm_r: baseR - 0.9, forearm_r: -1.1 }, face: { eyeOpenL: 0.55, eyeOpenR: 0.55, mouth: 'O' } }],
      [38, { rootOffset: { x: 0, y: 25 }, angles: { spine: -0.08, upper_arm_l: baseL + 2.25, upper_arm_r: baseR - 2.25 }, face: { eyeOpenL: 0.25, eyeOpenR: 0.25, mouth: 'open' } }],
      [54, { ...rest, face: { eyeOpenL: 1, eyeOpenR: 1, mouth: 'smile' } }],
    ]),
    clip('action_crawling', 'Crawling', 'দ্রুত হামাগুড়ি', 'advanced_action', 32, true, [
      [0, { rootOffset: { x: -24, y: 255 }, angles: { root: 1.25, head: -0.95, upper_arm_r: -1.25, forearm_r: 0.1, upper_arm_l: -0.65, forearm_l: 0.2, thigh_r: -0.9, shin_r: 1.3, thigh_l: -0.2, shin_l: 1.0 } }],
      [16, { rootOffset: { x: 24, y: 255 }, angles: { root: 1.25, head: -0.95, upper_arm_r: -0.65, forearm_r: 0.2, upper_arm_l: -1.25, forearm_l: 0.1, thigh_r: -0.2, shin_r: 1.0, thigh_l: -0.9, shin_l: 1.3 } }],
      [32, { rootOffset: { x: -24, y: 255 }, angles: { root: 1.25, head: -0.95, upper_arm_r: -1.25, forearm_r: 0.1, upper_arm_l: -0.65, forearm_l: 0.2, thigh_r: -0.9, shin_r: 1.3, thigh_l: -0.2, shin_l: 1.0 } }],
    ]),
    clip('running_away', 'Running Away', 'ভয়ে পালিয়ে দৌড়ানো', 'advanced_action', 20, true,
      runFrames(1.15, 20).map(([f, p]) => [
        f,
        {
          ...p,
          angles: { ...p.angles, head: -0.32 },
          face: { eyeOpenL: 1.3, eyeOpenR: 1.3, browAngle: 0.7, gazeX: -1, mouth: 'shout', sweat: 1 },
        },
      ]),
      28,
      'spline'
    ),
    clip('chasing', 'Chasing', 'তাড়া করা', 'advanced_action', 20, true,
      runFrames(1.15, 20).map(([f, p]) => [
        f,
        {
          ...p,
          angles: {
            ...p.angles,
            spine: (p.angles?.spine ?? 0) + (isSide ? 0.1 : 0.04),
            upper_arm_r: isSide ? -1.15 : baseR - 0.95,
            forearm_r: -0.22,
          },
          face: { browAngle: -0.95, mouth: 'shout', gazeX: 0.8 },
        },
      ]),
      28,
      'spline'
    ),
    clip('death_reaction', 'Death Reaction', 'মৃত্যু / নকআউট প্রতিক্রিয়া', 'advanced_action', 48, false, [
      [0, { ...rest, face: { eyeOpenL: 1.3, eyeOpenR: 1.3, mouth: 'shout' } }],
      [12, { rootOffset: { x: -35, y: 15 }, angles: { root: -0.35, spine: -0.2, head: -0.25, upper_arm_l: baseL + 1.4, upper_arm_r: baseR - 1.3 }, face: { irisHeartOrStar: 'dizzy', mouth: 'O' } }],
      [28, { rootOffset: { x: -165, y: 245 }, angles: { root: -1.35, spine: -0.15, upper_arm_l: baseL + 0.7, upper_arm_r: baseR - 0.6 }, face: { irisHeartOrStar: 'dizzy', mouth: 'wavy' } }],
      [42, { rootOffset: { x: -235, y: 335 }, angles: { root: -1.56, spine: 0.05, head: 0.12, upper_arm_l: baseL + 0.3, upper_arm_r: baseR - 0.3 }, face: { eyeOpenL: 0.04, eyeOpenR: 0.04, mouth: 'open' } }],
      [48, { rootOffset: { x: -235, y: 335 }, angles: { root: -1.56, spine: 0.05, head: 0.12 }, face: { eyeOpenL: 0.04, eyeOpenR: 0.04, mouth: 'open' } }],
    ]),
  ];

  // =====================================================================
  // 11. INTERACTION ANIMATION (10)
  // =====================================================================
  const partnerX = 875;
  const partnerY = 920;

  const interaction: AnimationClip[] = [
    clip('talking_to_character', 'Talking to Another Character', 'অন্য চরিত্রের সাথে কথা বলা', 'interaction', 40, true, [
      [0, { angles: { head: 0.04, upper_arm_r: isSide ? -0.95 : baseR - 0.75, forearm_r: -0.65 }, handGestureR: 'open', face: { gazeX: 0.7, mouth: 'A' }, partner: { kind: 'talk', x: partnerX, y: partnerY, lean: -0.2, armReach: 0.15 } }],
      [10, { angles: { head: -0.02, upper_arm_r: isSide ? -1.05 : baseR - 0.85, forearm_r: -0.45 }, handGestureR: 'open', face: { gazeX: 0.7, mouth: 'O' }, partner: { kind: 'talk', x: partnerX, y: partnerY, lean: -0.1, armReach: 0.25 } }],
      [20, { angles: { head: 0.05, upper_arm_r: isSide ? -0.9 : baseR - 0.7, forearm_r: -0.75 }, handGestureR: 'open', face: { gazeX: 0.7, mouth: 'E' }, partner: { kind: 'talk', x: partnerX, y: partnerY, lean: -0.25, armReach: 0.1 } }],
      [30, { angles: { head: 0, upper_arm_r: isSide ? -1.02 : baseR - 0.82, forearm_r: -0.5 }, handGestureR: 'open', face: { gazeX: 0.7, mouth: 'smile' }, partner: { kind: 'talk', x: partnerX, y: partnerY, lean: -0.15, armReach: 0.2 } }],
      [40, { angles: { head: 0.04, upper_arm_r: isSide ? -0.95 : baseR - 0.75, forearm_r: -0.65 }, handGestureR: 'open', face: { gazeX: 0.7, mouth: 'A' }, partner: { kind: 'talk', x: partnerX, y: partnerY, lean: -0.2, armReach: 0.15 } }],
    ]),
    clip('interact_handshake', 'Handshake', 'করমর্দন / হ্যান্ডশেক', 'interaction', 36, true, [
      [0, { rootOffset: { x: 24, y: 0 }, angles: { spine: 0.08, upper_arm_r: isSide ? -0.92 : baseR - 0.85, forearm_r: -0.35 }, handGestureR: 'grab', face: { gazeX: 0.7, mouth: 'smile' }, partner: { kind: 'handshake', x: 840, y: partnerY, lean: -0.3, armReach: 0.85 } }],
      [12, { rootOffset: { x: 24, y: 4 }, angles: { spine: 0.09, upper_arm_r: isSide ? -0.8 : baseR - 0.75, forearm_r: -0.45 }, handGestureR: 'grab', face: { gazeX: 0.7, mouth: 'grin' }, partner: { kind: 'handshake', x: 840, y: partnerY + 6, lean: -0.3, armReach: 0.85 } }],
      [24, { rootOffset: { x: 24, y: -4 }, angles: { spine: 0.07, upper_arm_r: isSide ? -1.04 : baseR - 0.95, forearm_r: -0.25 }, handGestureR: 'grab', face: { gazeX: 0.7, mouth: 'smile' }, partner: { kind: 'handshake', x: 840, y: partnerY - 6, lean: -0.3, armReach: 0.85 } }],
      [36, { rootOffset: { x: 24, y: 0 }, angles: { spine: 0.08, upper_arm_r: isSide ? -0.92 : baseR - 0.85, forearm_r: -0.35 }, handGestureR: 'grab', face: { gazeX: 0.7, mouth: 'smile' }, partner: { kind: 'handshake', x: 840, y: partnerY, lean: -0.3, armReach: 0.85 } }],
    ]),
    clip('hugging', 'Hugging', 'আলিঙ্গন / হাগ', 'interaction', 44, true, [
      [0, { rootOffset: { x: 0, y: 0 }, angles: { upper_arm_l: baseL + 0.8, upper_arm_r: baseR - 0.8 }, handGestureR: 'open', face: { mouth: 'smile', blush: 0.4 }, partner: { kind: 'hug', x: 855, y: partnerY, lean: -0.35, armReach: 0.5 } }],
      [18, { rootOffset: { x: 48, y: 6 }, angles: { spine: 0.1, head: 0.14, upper_arm_l: baseL + 1.05, forearm_l: 0.85, upper_arm_r: baseR - 1.05, forearm_r: -0.85 }, face: { eyeOpenL: 0.06, eyeOpenR: 0.06, mouth: 'smile', blush: 0.65 }, partner: { kind: 'hug', x: 755, y: partnerY, lean: -0.55, armReach: 1.0 } }],
      [30, { rootOffset: { x: 50, y: 10 }, angles: { spine: 0.12, head: 0.16, upper_arm_l: baseL + 1.1, forearm_l: 0.9, upper_arm_r: baseR - 1.1, forearm_r: -0.9 }, face: { eyeOpenL: 0.06, eyeOpenR: 0.06, mouth: 'grin', blush: 0.7 }, partner: { kind: 'hug', x: 750, y: partnerY, lean: -0.58, armReach: 1.0 } }],
      [44, { rootOffset: { x: 0, y: 0 }, angles: { upper_arm_l: baseL + 0.8, upper_arm_r: baseR - 0.8 }, face: { mouth: 'smile', blush: 0.4 }, partner: { kind: 'hug', x: 855, y: partnerY, lean: -0.35, armReach: 0.5 } }],
    ]),
    clip('pointing_at_character', 'Pointing at Another Character', 'অন্য চরিত্রকে আঙুল দিয়ে দেখানো', 'interaction', 36, true, [
      [0, { ...rest, partner: { kind: 'point_target', x: partnerX, y: partnerY, lean: 0, armReach: 0 } }],
      [14, { angles: { spine: 0.06, head: 0.08, upper_arm_r: isSide ? -1.25 : baseR - 1.2, forearm_r: -0.15 }, handGestureR: 'point', face: { gazeX: 0.9, browAngle: -0.55, mouth: 'open' }, partner: { kind: 'point_target', x: partnerX, y: partnerY, lean: 0.25, armReach: 0.2 } }],
      [26, { angles: { spine: 0.08, head: 0.1, upper_arm_r: isSide ? -1.32 : baseR - 1.28, forearm_r: -0.1 }, handGestureR: 'point', face: { gazeX: 0.95, browAngle: -0.65, mouth: 'shout' }, partner: { kind: 'point_target', x: partnerX, y: partnerY, lean: 0.3, armReach: 0.25 } }],
      [36, { ...rest, partner: { kind: 'point_target', x: partnerX, y: partnerY, lean: 0, armReach: 0 } }],
    ]),
    clip('giving_object', 'Giving an Object', 'অন্যকে কিছু দেওয়া', 'interaction', 40, false, [
      [0, { angles: { upper_arm_r: isSide ? -0.65 : baseR - 0.4, forearm_r: -0.95 }, handGestureR: 'grab', prop: { kind: 'box', x: isSide ? 600 : 620, y: 690, scale: 0.9 }, partner: { kind: 'give', x: partnerX, y: partnerY, lean: -0.1, armReach: 0.4 } }],
      [20, { rootOffset: { x: 26, y: 6 }, angles: { spine: 0.1, upper_arm_r: isSide ? -1.22 : baseR - 1.15, forearm_r: -0.2 }, handGestureR: 'open', prop: { kind: 'box', x: 750, y: 640, scale: 0.9 }, face: { mouth: 'smile', gazeX: 0.8 }, partner: { kind: 'give', x: partnerX, y: partnerY, lean: -0.35, armReach: 0.95 } }],
      [40, { rootOffset: { x: 18, y: 0 }, angles: { spine: 0.04, upper_arm_r: isSide ? -0.85 : baseR - 0.65, forearm_r: -0.4 }, handGestureR: 'open', prop: { kind: 'box', x: 830, y: 675, scale: 0.9 }, partner: { kind: 'give', x: partnerX, y: partnerY, lean: 0.1, armReach: 0.35 } }],
    ]),
    clip('receiving_object', 'Receiving an Object', 'অন্যের কাছ থেকে কিছু নেওয়া', 'interaction', 40, false, [
      [0, { angles: { upper_arm_r: isSide ? -1.05 : baseR - 0.95, forearm_r: -0.3 }, handGestureR: 'open', prop: { kind: 'box', x: 825, y: 645, scale: 0.9 }, face: { gazeX: 0.8 }, partner: { kind: 'receive', x: partnerX, y: partnerY, lean: -0.3, armReach: 0.9 } }],
      [20, { rootOffset: { x: 12, y: 6 }, angles: { spine: 0.06, upper_arm_r: isSide ? -1.12 : baseR - 1.0, forearm_r: -0.45 }, handGestureR: 'grab', prop: { kind: 'box', x: 720, y: 655, scale: 0.9 }, face: { gazeX: 0.7, mouth: 'smile' }, partner: { kind: 'receive', x: partnerX, y: partnerY, lean: -0.2, armReach: 0.7 } }],
      [40, { rootOffset: { x: 0, y: 4 }, angles: { upper_arm_r: isSide ? -0.55 : baseR - 0.35, forearm_r: -1.0 }, handGestureR: 'grab', prop: { kind: 'box', x: isSide ? 625 : 590, y: 695, scale: 0.9 }, face: { mouth: 'grin' }, partner: { kind: 'receive', x: partnerX, y: partnerY, lean: 0, armReach: 0.2 } }],
    ]),
    clip('pushing_character', 'Pushing Another Character', 'অন্য চরিত্রকে ধাক্কা দেওয়া', 'interaction', 36, true, [
      [0, { rootOffset: { x: -12, y: 14 }, angles: { spine: 0.08, upper_arm_r: isSide ? -0.75 : baseR - 0.85, forearm_r: -0.9 }, handGestureR: 'open', partner: { kind: 'push', x: 825, y: partnerY, lean: 0, armReach: 0.3 } }],
      [16, { rootOffset: { x: 38, y: 20 }, angles: { spine: 0.24, upper_arm_r: isSide ? -1.3 : baseR - 1.25, forearm_r: -0.05, thigh_r: -0.35, shin_r: 0.35 }, handGestureR: 'open', face: { browAngle: -0.8, mouth: 'shout' }, partner: { kind: 'push', x: 920, y: partnerY + 12, lean: 0.65, armReach: 0.5 } }],
      [36, { rootOffset: { x: -12, y: 14 }, angles: { spine: 0.08, upper_arm_r: isSide ? -0.75 : baseR - 0.85, forearm_r: -0.9 }, partner: { kind: 'push', x: 825, y: partnerY, lean: 0, armReach: 0.3 } }],
    ]),
    clip('pulling_character', 'Pulling Another Character', 'অন্য চরিত্রকে টেনে আনা', 'interaction', 36, true, [
      [0, { rootOffset: { x: 20, y: 14 }, angles: { spine: 0.14, upper_arm_r: isSide ? -1.25 : baseR - 1.15, forearm_r: -0.1 }, handGestureR: 'grab', partner: { kind: 'pull', x: 880, y: partnerY, lean: 0.2, armReach: 0.8 } }],
      [18, { rootOffset: { x: -32, y: 24 }, angles: { spine: -0.24, upper_arm_r: isSide ? -0.45 : baseR - 0.55, forearm_r: -1.05, thigh_r: -0.32, shin_r: 0.4 }, handGestureR: 'grab', face: { browAngle: -0.65, mouth: 'disgust' }, partner: { kind: 'pull', x: 775, y: partnerY, lean: -0.45, armReach: 0.95 } }],
      [36, { rootOffset: { x: 20, y: 14 }, angles: { spine: 0.14, upper_arm_r: isSide ? -1.25 : baseR - 1.15, forearm_r: -0.1 }, partner: { kind: 'pull', x: 880, y: partnerY, lean: 0.2, armReach: 0.8 } }],
    ]),
    clip('looking_at_object', 'Looking at an Object', 'বস্তুর দিকে তাকিয়ে দেখা', 'interaction', 40, true, [
      [0, { angles: { head: 0.14, spine: 0.06 }, face: { gazeX: 0.85, gazeY: 0.55, browLift: 0.25 }, prop: { kind: 'phone', x: 810, y: 760, scale: 1 } }],
      [20, { angles: { head: 0.22, spine: 0.12, upper_arm_r: isSide ? -0.95 : baseR - 0.75, forearm_r: -0.6 }, handGestureR: 'point', face: { gazeX: 0.9, gazeY: 0.65, browLift: 0.45, mouth: 'O' }, prop: { kind: 'phone', x: 810, y: 750, scale: 1.06 } }],
      [40, { angles: { head: 0.14, spine: 0.06 }, face: { gazeX: 0.85, gazeY: 0.55, browLift: 0.25 }, prop: { kind: 'phone', x: 810, y: 760, scale: 1 } }],
    ]),
    clip('reacting_to_object', 'Reacting to an Object', 'বস্তু দেখে প্রতিক্রিয়া দেখানো', 'interaction', 40, true, [
      [0, { angles: { head: 0.12 }, face: { gazeX: 0.85, gazeY: 0.5 }, prop: { kind: 'box', x: 820, y: 980, scale: 1 } }],
      [14, { rootOffset: { x: -24, y: -14 }, angles: { spine: -0.12, head: -0.06, upper_arm_l: baseL + 0.9, upper_arm_r: baseR - 0.9, forearm_l: -0.7, forearm_r: 0.7 }, face: { eyeOpenL: 1.32, eyeOpenR: 1.32, browLift: 0.9, gazeX: 0.8, gazeY: 0.5, mouth: 'shout', sweat: 0.8 }, prop: { kind: 'box', x: 820, y: 960, scale: 1.1, angle: 0.12 } }],
      [28, { rootOffset: { x: -16, y: 6 }, angles: { spine: -0.06, upper_arm_l: baseL + 0.55, upper_arm_r: baseR - 0.55 }, face: { eyeOpenL: 1.25, eyeOpenR: 1.25, mouth: 'O', gazeX: 0.8, gazeY: 0.5 }, prop: { kind: 'box', x: 820, y: 980, scale: 1 } }],
      [40, { angles: { head: 0.12 }, face: { gazeX: 0.85, gazeY: 0.5 }, prop: { kind: 'box', x: 820, y: 980, scale: 1 } }],
    ]),
  ];

  return [
    ...basicBody,
    ...handArm,
    ...finger,
    ...legFoot,
    ...facial,
    ...eyeBrow,
    ...mouthLip,
    ...headMove,
    ...emotional,
    ...advancedAction,
    ...interaction,
  ];
}
