import {
  createDefaultBones,
  createRestPose,
  DEFAULT_IMAGE_HEIGHT,
  DEFAULT_IMAGE_WIDTH,
  IK_CHAINS,
} from './defaultRig';
import { createPresetClips } from './presets';
import {
  AnimationClip,
  BoneDef,
  CharacterVariant,
  PoseState,
} from './types';

export type BuiltinVariant = Exclude<CharacterVariant, 'custom'>;

export interface MasterViewRigData {
  variant: BuiltinVariant;
  label: string;
  imageSize: { width: number; height: number };
  bones: BoneDef[];
  restPose: PoseState;
  animationsCount: number;
  animations: AnimationClip[];
}

export interface MasterRigProjectData {
  format: 'rigforge-master-project';
  version: '1.0.0';
  exportedAt: string;
  activeVariant: CharacterVariant;
  ikChains: typeof IK_CHAINS;
  currentSession: {
    variant: CharacterVariant;
    bones: BoneDef[];
    pose: PoseState;
    activeClip: AnimationClip;
    presets: AnimationClip[];
  };
  views: Record<BuiltinVariant, MasterViewRigData>;
}

export interface ViewRigProjectData {
  format: 'rigforge-view-project';
  version: '1.0.0';
  exportedAt: string;
  variant: CharacterVariant;
  label: string;
  imageSize: { width: number; height: number };
  ikChains: typeof IK_CHAINS;
  bones: BoneDef[];
  pose: PoseState;
  activeClip: AnimationClip;
  animationsCount: number;
  animations: AnimationClip[];
}

const VIEW_LABELS: Record<CharacterVariant, string> = {
  tpose: 'Front T-Pose',
  apose: 'Front A-Pose',
  side: 'Side View',
  back: 'Back View',
  custom: 'Custom Sprite',
};

function buildViewData(variant: BuiltinVariant): MasterViewRigData {
  const bones = createDefaultBones(
    DEFAULT_IMAGE_WIDTH,
    DEFAULT_IMAGE_HEIGHT,
    variant
  );
  const restPose = createRestPose(bones, variant);
  const animations = createPresetClips(bones, variant);

  return {
    variant,
    label: VIEW_LABELS[variant],
    imageSize: {
      width: DEFAULT_IMAGE_WIDTH,
      height: DEFAULT_IMAGE_HEIGHT,
    },
    bones,
    restPose,
    animationsCount: animations.length,
    animations,
  };
}

export function buildMasterRigProjectData(
  activeVariant: CharacterVariant,
  bones: BoneDef[],
  pose: PoseState,
  activeClip: AnimationClip,
  presets: AnimationClip[]
): MasterRigProjectData {
  return {
    format: 'rigforge-master-project',
    version: '1.0.0',
    exportedAt: new Date().toISOString(),
    activeVariant,
    ikChains: IK_CHAINS,
    currentSession: {
      variant: activeVariant,
      bones,
      pose,
      activeClip,
      presets,
    },
    views: {
      tpose: buildViewData('tpose'),
      apose: buildViewData('apose'),
      side: buildViewData('side'),
      back: buildViewData('back'),
    },
  };
}

export function buildViewRigProjectData(
  variant: CharacterVariant,
  width: number,
  height: number,
  bones: BoneDef[],
  pose: PoseState,
  activeClip: AnimationClip,
  animations: AnimationClip[]
): ViewRigProjectData {
  return {
    format: 'rigforge-view-project',
    version: '1.0.0',
    exportedAt: new Date().toISOString(),
    variant,
    label: VIEW_LABELS[variant],
    imageSize: { width, height },
    ikChains: IK_CHAINS,
    bones,
    pose,
    activeClip,
    animationsCount: animations.length,
    animations,
  };
}
