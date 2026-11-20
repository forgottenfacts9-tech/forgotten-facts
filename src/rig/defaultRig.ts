import { BoneDef, BoneId, CharacterVariant, IKChainId, PoseState, Vec2 } from './types';

export const TPOSE_CHARACTER_IMAGE = '/assets/aistudio/1795059530419_d3ed9f2a.png';
export const APOSE_CHARACTER_IMAGE = '/assets/aistudio/1795059530451_9c0085b2.png';
export const SHEET4_CHARACTER_IMAGE =
  '/assets/aistudio/file_00000000a2e88207969dde997d827356_fd4a3744.png';
export const DEFAULT_CHARACTER_IMAGE = TPOSE_CHARACTER_IMAGE;
export const DEFAULT_IMAGE_WIDTH = 1024;
export const DEFAULT_IMAGE_HEIGHT = 1536;

export const BONE_ORDER: BoneId[] = [
  'root',
  'spine',
  'chest',
  'neck',
  'head',
  'upper_arm_l',
  'forearm_l',
  'hand_l',
  'upper_arm_r',
  'forearm_r',
  'hand_r',
  'thigh_l',
  'shin_l',
  'foot_l',
  'thigh_r',
  'shin_r',
  'foot_r',
];

export const BONE_INDEX_MAP: Record<BoneId, number> = BONE_ORDER.reduce(
  (acc, id, idx) => {
    acc[id] = idx;
    return acc;
  },
  {} as Record<BoneId, number>
);

export function createTPoseBones(
  width = DEFAULT_IMAGE_WIDTH,
  height = DEFAULT_IMAGE_HEIGHT
): BoneDef[] {
  const sx = width / DEFAULT_IMAGE_WIDTH;
  const sy = height / DEFAULT_IMAGE_HEIGHT;
  const p = (x: number, y: number): Vec2 => ({ x: x * sx, y: y * sy });

  return [
    {
      id: 'root',
      label: 'Pelvis / Root',
      parentId: null,
      restHead: p(512, 775),
      restTail: p(512, 725),
      color: '#F59E0B',
    },
    {
      id: 'spine',
      label: 'Lower Spine',
      parentId: 'root',
      restHead: p(512, 725),
      restTail: p(512, 570),
      color: '#38BDF8',
    },
    {
      id: 'chest',
      label: 'Chest',
      parentId: 'spine',
      restHead: p(512, 570),
      restTail: p(512, 405),
      color: '#38BDF8',
    },
    {
      id: 'neck',
      label: 'Neck',
      parentId: 'chest',
      restHead: p(512, 388),
      restTail: p(512, 340),
      color: '#60A5FA',
    },
    {
      id: 'head',
      label: 'Head',
      parentId: 'neck',
      restHead: p(512, 340),
      restTail: p(512, 92),
      color: '#93C5FD',
    },
    // Viewer-left horizontal T-pose arm
    {
      id: 'upper_arm_l',
      label: 'Left Upper Arm',
      parentId: 'chest',
      restHead: p(386, 446),
      restTail: p(262, 446),
      color: '#34D399',
    },
    {
      id: 'forearm_l',
      label: 'Left Forearm',
      parentId: 'upper_arm_l',
      restHead: p(262, 446),
      restTail: p(134, 446),
      color: '#34D399',
    },
    {
      id: 'hand_l',
      label: 'Left Hand',
      parentId: 'forearm_l',
      restHead: p(134, 446),
      restTail: p(22, 448),
      color: '#6EE7B7',
    },
    // Viewer-right horizontal T-pose arm
    {
      id: 'upper_arm_r',
      label: 'Right Upper Arm',
      parentId: 'chest',
      restHead: p(638, 446),
      restTail: p(762, 446),
      color: '#A78BFA',
    },
    {
      id: 'forearm_r',
      label: 'Right Forearm',
      parentId: 'upper_arm_r',
      restHead: p(762, 446),
      restTail: p(890, 446),
      color: '#A78BFA',
    },
    {
      id: 'hand_r',
      label: 'Right Hand',
      parentId: 'forearm_r',
      restHead: p(890, 446),
      restTail: p(1002, 448),
      color: '#C4B5FD',
    },
    // Viewer-left leg
    {
      id: 'thigh_l',
      label: 'Left Thigh',
      parentId: 'root',
      restHead: p(440, 785),
      restTail: p(378, 1110),
      color: '#FB923C',
    },
    {
      id: 'shin_l',
      label: 'Left Shin',
      parentId: 'thigh_l',
      restHead: p(378, 1110),
      restTail: p(328, 1345),
      color: '#FB923C',
    },
    {
      id: 'foot_l',
      label: 'Left Foot',
      parentId: 'shin_l',
      restHead: p(328, 1345),
      restTail: p(205, 1425),
      color: '#FDBA74',
    },
    // Viewer-right leg
    {
      id: 'thigh_r',
      label: 'Right Thigh',
      parentId: 'root',
      restHead: p(584, 785),
      restTail: p(646, 1110),
      color: '#F472B6',
    },
    {
      id: 'shin_r',
      label: 'Right Shin',
      parentId: 'thigh_r',
      restHead: p(646, 1110),
      restTail: p(696, 1345),
      color: '#F472B6',
    },
    {
      id: 'foot_r',
      label: 'Right Foot',
      parentId: 'shin_r',
      restHead: p(696, 1345),
      restTail: p(819, 1425),
      color: '#F9A8D4',
    },
  ];
}

export function createAPoseBones(
  width = DEFAULT_IMAGE_WIDTH,
  height = DEFAULT_IMAGE_HEIGHT
): BoneDef[] {
  const sx = width / DEFAULT_IMAGE_WIDTH;
  const sy = height / DEFAULT_IMAGE_HEIGHT;
  const p = (x: number, y: number): Vec2 => ({ x: x * sx, y: y * sy });

  return [
    {
      id: 'root',
      label: 'Pelvis / Root',
      parentId: null,
      restHead: p(512, 770),
      restTail: p(512, 720),
      color: '#F59E0B',
    },
    {
      id: 'spine',
      label: 'Lower Spine',
      parentId: 'root',
      restHead: p(512, 720),
      restTail: p(512, 560),
      color: '#38BDF8',
    },
    {
      id: 'chest',
      label: 'Chest',
      parentId: 'spine',
      restHead: p(512, 560),
      restTail: p(512, 355),
      color: '#38BDF8',
    },
    {
      id: 'neck',
      label: 'Neck',
      parentId: 'chest',
      restHead: p(512, 342),
      restTail: p(512, 294),
      color: '#60A5FA',
    },
    {
      id: 'head',
      label: 'Head',
      parentId: 'neck',
      restHead: p(512, 294),
      restTail: p(512, 34),
      color: '#93C5FD',
    },
    {
      id: 'upper_arm_l',
      label: 'Left Upper Arm',
      parentId: 'chest',
      restHead: p(348, 438),
      restTail: p(302, 578),
      color: '#34D399',
    },
    {
      id: 'forearm_l',
      label: 'Left Forearm',
      parentId: 'upper_arm_l',
      restHead: p(302, 578),
      restTail: p(224, 735),
      color: '#34D399',
    },
    {
      id: 'hand_l',
      label: 'Left Hand',
      parentId: 'forearm_l',
      restHead: p(224, 735),
      restTail: p(196, 865),
      color: '#6EE7B7',
    },
    {
      id: 'upper_arm_r',
      label: 'Right Upper Arm',
      parentId: 'chest',
      restHead: p(676, 438),
      restTail: p(722, 578),
      color: '#A78BFA',
    },
    {
      id: 'forearm_r',
      label: 'Right Forearm',
      parentId: 'upper_arm_r',
      restHead: p(722, 578),
      restTail: p(800, 735),
      color: '#A78BFA',
    },
    {
      id: 'hand_r',
      label: 'Right Hand',
      parentId: 'forearm_r',
      restHead: p(800, 735),
      restTail: p(828, 865),
      color: '#C4B5FD',
    },
    {
      id: 'thigh_l',
      label: 'Left Thigh',
      parentId: 'root',
      restHead: p(434, 795),
      restTail: p(378, 1085),
      color: '#FB923C',
    },
    {
      id: 'shin_l',
      label: 'Left Shin',
      parentId: 'thigh_l',
      restHead: p(378, 1085),
      restTail: p(323, 1385),
      color: '#FB923C',
    },
    {
      id: 'foot_l',
      label: 'Left Foot',
      parentId: 'shin_l',
      restHead: p(323, 1385),
      restTail: p(188, 1475),
      color: '#FDBA74',
    },
    {
      id: 'thigh_r',
      label: 'Right Thigh',
      parentId: 'root',
      restHead: p(590, 795),
      restTail: p(646, 1085),
      color: '#F472B6',
    },
    {
      id: 'shin_r',
      label: 'Right Shin',
      parentId: 'thigh_r',
      restHead: p(646, 1085),
      restTail: p(701, 1385),
      color: '#F472B6',
    },
    {
      id: 'foot_r',
      label: 'Right Foot',
      parentId: 'shin_r',
      restHead: p(701, 1385),
      restTail: p(836, 1475),
      color: '#F9A8D4',
    },
  ];
}

export function createBackBones(
  width = DEFAULT_IMAGE_WIDTH,
  height = DEFAULT_IMAGE_HEIGHT
): BoneDef[] {
  const sx = width / DEFAULT_IMAGE_WIDTH;
  const sy = height / DEFAULT_IMAGE_HEIGHT;
  const p = (x: number, y: number): Vec2 => ({ x: x * sx, y: y * sy });

  return [
    {
      id: 'root',
      label: 'Pelvis / Root',
      parentId: null,
      restHead: p(512, 790),
      restTail: p(512, 735),
      color: '#F59E0B',
    },
    {
      id: 'spine',
      label: 'Lower Spine',
      parentId: 'root',
      restHead: p(512, 735),
      restTail: p(512, 575),
      color: '#38BDF8',
    },
    {
      id: 'chest',
      label: 'Chest',
      parentId: 'spine',
      restHead: p(512, 575),
      restTail: p(512, 415),
      color: '#38BDF8',
    },
    {
      id: 'neck',
      label: 'Neck',
      parentId: 'chest',
      restHead: p(512, 368),
      restTail: p(512, 316),
      color: '#60A5FA',
    },
    {
      id: 'head',
      label: 'Head',
      parentId: 'neck',
      restHead: p(512, 316),
      restTail: p(512, 72),
      color: '#93C5FD',
    },
    {
      id: 'upper_arm_l',
      label: 'Left Upper Arm',
      parentId: 'chest',
      restHead: p(358, 438),
      restTail: p(326, 588),
      color: '#34D399',
    },
    {
      id: 'forearm_l',
      label: 'Left Forearm',
      parentId: 'upper_arm_l',
      restHead: p(326, 588),
      restTail: p(354, 704),
      color: '#34D399',
    },
    {
      id: 'hand_l',
      label: 'Left Hand',
      parentId: 'forearm_l',
      restHead: p(354, 704),
      restTail: p(382, 742),
      color: '#6EE7B7',
    },
    {
      id: 'upper_arm_r',
      label: 'Right Upper Arm',
      parentId: 'chest',
      restHead: p(658, 438),
      restTail: p(690, 588),
      color: '#A78BFA',
    },
    {
      id: 'forearm_r',
      label: 'Right Forearm',
      parentId: 'upper_arm_r',
      restHead: p(690, 588),
      restTail: p(660, 704),
      color: '#A78BFA',
    },
    {
      id: 'hand_r',
      label: 'Right Hand',
      parentId: 'forearm_r',
      restHead: p(660, 704),
      restTail: p(636, 742),
      color: '#C4B5FD',
    },
    {
      id: 'thigh_l',
      label: 'Left Thigh',
      parentId: 'root',
      restHead: p(444, 808),
      restTail: p(406, 1110),
      color: '#FB923C',
    },
    {
      id: 'shin_l',
      label: 'Left Shin',
      parentId: 'thigh_l',
      restHead: p(406, 1110),
      restTail: p(376, 1380),
      color: '#FB923C',
    },
    {
      id: 'foot_l',
      label: 'Left Foot',
      parentId: 'shin_l',
      restHead: p(376, 1380),
      restTail: p(296, 1456),
      color: '#FDBA74',
    },
    {
      id: 'thigh_r',
      label: 'Right Thigh',
      parentId: 'root',
      restHead: p(584, 808),
      restTail: p(622, 1110),
      color: '#F472B6',
    },
    {
      id: 'shin_r',
      label: 'Right Shin',
      parentId: 'thigh_r',
      restHead: p(622, 1110),
      restTail: p(652, 1380),
      color: '#F472B6',
    },
    {
      id: 'foot_r',
      label: 'Right Foot',
      parentId: 'shin_r',
      restHead: p(652, 1380),
      restTail: p(736, 1456),
      color: '#F9A8D4',
    },
  ];
}

export function createSideBones(
  width = DEFAULT_IMAGE_WIDTH,
  height = DEFAULT_IMAGE_HEIGHT
): BoneDef[] {
  const sx = width / DEFAULT_IMAGE_WIDTH;
  const sy = height / DEFAULT_IMAGE_HEIGHT;
  const p = (x: number, y: number): Vec2 => ({ x: x * sx, y: y * sy });

  return [
    {
      id: 'root',
      label: 'Pelvis / Root',
      parentId: null,
      restHead: p(528, 795),
      restTail: p(528, 740),
      color: '#F59E0B',
    },
    {
      id: 'spine',
      label: 'Lower Spine',
      parentId: 'root',
      restHead: p(528, 740),
      restTail: p(528, 575),
      color: '#38BDF8',
    },
    {
      id: 'chest',
      label: 'Chest',
      parentId: 'spine',
      restHead: p(528, 575),
      restTail: p(542, 412),
      color: '#38BDF8',
    },
    {
      id: 'neck',
      label: 'Neck',
      parentId: 'chest',
      restHead: p(548, 395),
      restTail: p(560, 338),
      color: '#60A5FA',
    },
    {
      id: 'head',
      label: 'Head',
      parentId: 'neck',
      restHead: p(560, 338),
      restTail: p(546, 86),
      color: '#93C5FD',
    },
    // Far-side arm (paired behind torso for true 2D profile stride)
    {
      id: 'upper_arm_l',
      label: 'Far Upper Arm',
      parentId: 'chest',
      restHead: p(476, 468),
      restTail: p(432, 608),
      color: '#34D399',
    },
    {
      id: 'forearm_l',
      label: 'Far Forearm',
      parentId: 'upper_arm_l',
      restHead: p(432, 608),
      restTail: p(522, 720),
      color: '#34D399',
    },
    {
      id: 'hand_l',
      label: 'Far Hand',
      parentId: 'forearm_l',
      restHead: p(522, 720),
      restTail: p(562, 756),
      color: '#6EE7B7',
    },
    // Near-side arm (in front of torso)
    {
      id: 'upper_arm_r',
      label: 'Near Upper Arm',
      parentId: 'chest',
      restHead: p(476, 468),
      restTail: p(432, 608),
      color: '#A78BFA',
    },
    {
      id: 'forearm_r',
      label: 'Near Forearm',
      parentId: 'upper_arm_r',
      restHead: p(432, 608),
      restTail: p(522, 720),
      color: '#A78BFA',
    },
    {
      id: 'hand_r',
      label: 'Near Hand',
      parentId: 'forearm_r',
      restHead: p(522, 720),
      restTail: p(562, 756),
      color: '#C4B5FD',
    },
    // Far-side leg (behind near leg)
    {
      id: 'thigh_l',
      label: 'Far Thigh',
      parentId: 'root',
      restHead: p(535, 808),
      restTail: p(505, 1125),
      color: '#FB923C',
    },
    {
      id: 'shin_l',
      label: 'Far Shin',
      parentId: 'thigh_l',
      restHead: p(505, 1125),
      restTail: p(485, 1380),
      color: '#FB923C',
    },
    {
      id: 'foot_l',
      label: 'Far Foot',
      parentId: 'shin_l',
      restHead: p(485, 1380),
      restTail: p(632, 1448),
      color: '#FDBA74',
    },
    // Near-side leg
    {
      id: 'thigh_r',
      label: 'Near Thigh',
      parentId: 'root',
      restHead: p(535, 808),
      restTail: p(505, 1125),
      color: '#F472B6',
    },
    {
      id: 'shin_r',
      label: 'Near Shin',
      parentId: 'thigh_r',
      restHead: p(505, 1125),
      restTail: p(485, 1380),
      color: '#F472B6',
    },
    {
      id: 'foot_r',
      label: 'Near Foot',
      parentId: 'shin_r',
      restHead: p(485, 1380),
      restTail: p(632, 1448),
      color: '#F9A8D4',
    },
  ];
}

export const BONE_ROTATION_LIMITS: Record<
  BoneId,
  { minAngle: number; maxAngle: number }
> = {
  root: { minAngle: -Math.PI, maxAngle: Math.PI },
  spine: { minAngle: -0.65, maxAngle: 0.65 },
  chest: { minAngle: -0.55, maxAngle: 0.55 },
  neck: { minAngle: -0.45, maxAngle: 0.45 },
  head: { minAngle: -0.75, maxAngle: 0.75 },
  upper_arm_l: { minAngle: -2.85, maxAngle: 2.85 },
  forearm_l: { minAngle: -2.55, maxAngle: 2.55 },
  hand_l: { minAngle: -1.45, maxAngle: 1.45 },
  upper_arm_r: { minAngle: -2.85, maxAngle: 2.85 },
  forearm_r: { minAngle: -2.55, maxAngle: 2.55 },
  hand_r: { minAngle: -1.45, maxAngle: 1.45 },
  thigh_l: { minAngle: -2.15, maxAngle: 2.15 },
  shin_l: { minAngle: -2.35, maxAngle: 2.35 },
  foot_l: { minAngle: -1.15, maxAngle: 1.15 },
  thigh_r: { minAngle: -2.15, maxAngle: 2.15 },
  shin_r: { minAngle: -2.35, maxAngle: 2.35 },
  foot_r: { minAngle: -1.15, maxAngle: 1.15 },
};

export function createDefaultBones(
  width = DEFAULT_IMAGE_WIDTH,
  height = DEFAULT_IMAGE_HEIGHT,
  variant: CharacterVariant = 'tpose'
): BoneDef[] {
  const raw =
    variant === 'apose'
      ? createAPoseBones(width, height)
      : variant === 'back'
      ? createBackBones(width, height)
      : variant === 'side'
      ? createSideBones(width, height)
      : createTPoseBones(width, height);

  return raw.map((b) => ({
    ...b,
    minAngle: b.minAngle ?? BONE_ROTATION_LIMITS[b.id].minAngle,
    maxAngle: b.maxAngle ?? BONE_ROTATION_LIMITS[b.id].maxAngle,
  }));
}

export const IK_CHAINS: Record<
  IKChainId,
  {
    id: IKChainId;
    label: string;
    upperBone: BoneId;
    lowerBone: BoneId;
    endBone: BoneId;
    defaultFlip: boolean;
  }
> = {
  arm_l: {
    id: 'arm_l',
    label: 'Left Arm IK',
    upperBone: 'upper_arm_l',
    lowerBone: 'forearm_l',
    endBone: 'hand_l',
    defaultFlip: true,
  },
  arm_r: {
    id: 'arm_r',
    label: 'Right Arm IK',
    upperBone: 'upper_arm_r',
    lowerBone: 'forearm_r',
    endBone: 'hand_r',
    defaultFlip: false,
  },
  leg_l: {
    id: 'leg_l',
    label: 'Left Leg IK',
    upperBone: 'thigh_l',
    lowerBone: 'shin_l',
    endBone: 'foot_l',
    defaultFlip: false,
  },
  leg_r: {
    id: 'leg_r',
    label: 'Right Leg IK',
    upperBone: 'thigh_r',
    lowerBone: 'shin_r',
    endBone: 'foot_r',
    defaultFlip: true,
  },
};

export function createRestPose(
  bones: BoneDef[],
  variant: CharacterVariant = 'tpose'
): PoseState {
  const byId = Object.fromEntries(bones.map((b) => [b.id, b])) as Record<BoneId, BoneDef>;
  const angles = {} as Record<BoneId, number>;
  const scaleX = {} as Record<BoneId, number>;
  const scaleY = {} as Record<BoneId, number>;
  for (const b of bones) {
    angles[b.id] = 0;
    scaleX[b.id] = 1;
    scaleY[b.id] = 1;
  }

  const isSide = variant === 'side';

  return {
    rootOffset: { x: 0, y: 0 },
    angles,
    scaleX,
    scaleY,
    ikEnabled: {
      arm_l: true,
      arm_r: true,
      leg_l: true,
      leg_r: true,
    },
    ikTargets: {
      arm_l: { ...byId.forearm_l.restTail },
      arm_r: { ...byId.forearm_r.restTail },
      leg_l: { ...byId.shin_l.restTail },
      leg_r: { ...byId.shin_r.restTail },
    },
    ikFlip: isSide
      ? {
          arm_l: false,
          arm_r: false,
          leg_l: true,
          leg_r: true,
        }
      : {
          arm_l: IK_CHAINS.arm_l.defaultFlip,
          arm_r: IK_CHAINS.arm_r.defaultFlip,
          leg_l: IK_CHAINS.leg_l.defaultFlip,
          leg_r: IK_CHAINS.leg_r.defaultFlip,
        },
    layerZ: isSide
      ? {
          armLInFront: false,
          armRInFront: true,
        }
      : {
          armLInFront: true,
          armRInFront: true,
        },
  };
}

export function clonePose(pose: PoseState): PoseState {
  return {
    rootOffset: { ...pose.rootOffset },
    angles: { ...pose.angles },
    scaleX: { ...pose.scaleX },
    scaleY: { ...pose.scaleY },
    ikEnabled: { ...pose.ikEnabled },
    ikTargets: {
      arm_l: { ...pose.ikTargets.arm_l },
      arm_r: { ...pose.ikTargets.arm_r },
      leg_l: { ...pose.ikTargets.leg_l },
      leg_r: { ...pose.ikTargets.leg_r },
    },
    ikFlip: { ...pose.ikFlip },
    layerZ: { ...pose.layerZ },
    face: pose.face ? { ...pose.face } : undefined,
    handGestureL: pose.handGestureL,
    handGestureR: pose.handGestureR,
    prop: pose.prop ? { ...pose.prop } : undefined,
    partner: pose.partner ? { ...pose.partner } : undefined,
  };
}
