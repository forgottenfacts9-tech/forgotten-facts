export type BoneId =
  | 'root'
  | 'spine'
  | 'chest'
  | 'neck'
  | 'head'
  | 'upper_arm_l'
  | 'forearm_l'
  | 'hand_l'
  | 'upper_arm_r'
  | 'forearm_r'
  | 'hand_r'
  | 'thigh_l'
  | 'shin_l'
  | 'foot_l'
  | 'thigh_r'
  | 'shin_r'
  | 'foot_r';

export type LayerId = 'leg_l' | 'leg_r' | 'torso' | 'head' | 'arm_l' | 'arm_r';

export type IKChainId = 'arm_l' | 'arm_r' | 'leg_l' | 'leg_r';

export type StudioMode = 'pose' | 'animate' | 'edit_rig';

export type CharacterVariant = 'tpose' | 'apose' | 'side' | 'back' | 'custom';

export type BackdropMode = 'slate' | 'checker' | 'light' | 'dark';

export type AnimationCategoryId =
  | 'basic_body'
  | 'hand_arm'
  | 'finger'
  | 'leg_foot'
  | 'facial'
  | 'eye_brow'
  | 'mouth_lip'
  | 'head_move'
  | 'emotional'
  | 'advanced_action'
  | 'interaction';

export type MouthViseme =
  | 'closed'
  | 'open'
  | 'A'
  | 'E'
  | 'O'
  | 'U'
  | 'M'
  | 'F'
  | 'L'
  | 'smile'
  | 'grin'
  | 'frown'
  | 'wavy'
  | 'shout'
  | 'disgust';

export type HandGesture =
  | 'default'
  | 'open'
  | 'fist'
  | 'point'
  | 'thumb_up'
  | 'peace'
  | 'count_1'
  | 'count_2'
  | 'count_3'
  | 'count_4'
  | 'count_5'
  | 'grab';

export type PropKind = 'none' | 'box' | 'ball' | 'phone';

export interface PropOverlayState {
  kind: PropKind;
  x: number;
  y: number;
  angle?: number;
  scale?: number;
}

export type PartnerPoseKind =
  | 'none'
  | 'talk'
  | 'handshake'
  | 'hug'
  | 'point_target'
  | 'give'
  | 'receive'
  | 'push'
  | 'pull';

export interface PartnerOverlayState {
  kind: PartnerPoseKind;
  x: number;
  y: number;
  lean?: number;
  armReach?: number;
}

export interface FaceState {
  active: boolean;
  eyeOpenL: number; // 0 = closed, 1 = normal, 1.35 = wide
  eyeOpenR: number;
  gazeX: number; // -1..1
  gazeY: number; // -1..1
  browAngle: number; // -1 = angry, 0 = neutral, 1 = sad
  browLift: number; // -1..1
  mouth: MouthViseme;
  tears?: number; // 0..1
  blush?: number; // 0..1
  sweat?: number; // 0..1
  irisHeartOrStar?: 'none' | 'sparkle' | 'dizzy';
}

export interface Vec2 {
  x: number;
  y: number;
}

export interface BoneDef {
  id: BoneId;
  label: string;
  parentId: BoneId | null;
  restHead: Vec2;
  restTail: Vec2;
  color: string;
  minAngle?: number; // radians relative to rest
  maxAngle?: number;
}

export interface IKChainConfig {
  id: IKChainId;
  label: string;
  upperBone: BoneId;
  lowerBone: BoneId;
  endBone: BoneId;
  enabled: boolean;
  flipBend: boolean;
  target: Vec2; // World coordinates in image space (0..1024, 0..1536)
}

export interface LayerZConfig {
  armLInFront: boolean;
  armRInFront: boolean;
}

export interface PoseState {
  rootOffset: Vec2;
  angles: Record<BoneId, number>; // radians offset from rest pose
  scaleX: Record<BoneId, number>; // along bone axis
  scaleY: Record<BoneId, number>; // perpendicular to bone axis
  ikEnabled: Record<IKChainId, boolean>;
  ikTargets: Record<IKChainId, Vec2>;
  ikFlip: Record<IKChainId, boolean>;
  layerZ: LayerZConfig;
  face?: FaceState;
  handGestureL?: HandGesture;
  handGestureR?: HandGesture;
  prop?: PropOverlayState;
  partner?: PartnerOverlayState;
}

export interface Keyframe {
  frame: number;
  pose: PoseState;
}

export interface AnimationClip {
  id: string;
  name: string;
  subtitle?: string;
  category?: AnimationCategoryId;
  fps: number;
  totalFrames: number;
  loop: boolean;
  interpolation?: 'ease' | 'spline';
  keyframes: Keyframe[];
}

/** 2D affine matrix: [a, b, c, d, tx, ty] -> x' = a*x + c*y + tx, y' = b*x + d*y + ty */
export type Mat2D = [number, number, number, number, number, number];

export interface WorldBoneTransform {
  id: BoneId;
  worldHead: Vec2;
  worldTail: Vec2;
  worldAngle: number;
  length: number;
  worldMat: Mat2D;
  bindMat: Mat2D;
  skinMat: Mat2D;
  skinAngle: number;
  skinTx: number;
  skinTy: number;
  skinScaleX: number;
  skinScaleY: number;
}

export interface MeshVertex {
  x: number;
  y: number;
  u: number;
  v: number;
  mask: number; // soft edge alpha mask [0..1]
  b0: number; // bone index 0
  w0: number;
  b1: number; // bone index 1
  w1: number;
}

export interface LayerMesh {
  id: LayerId;
  label: string;
  vertices: MeshVertex[];
  indices: Uint16Array;
  hasInpaintTexture?: boolean;
}

export interface CharacterAssets {
  width: number;
  height: number;
  isDefaultCharacter: boolean;
  variant: CharacterVariant;
  layerCanvases: Record<LayerId, HTMLCanvasElement>;
}
