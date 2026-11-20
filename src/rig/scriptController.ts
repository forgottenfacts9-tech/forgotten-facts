import { clamp, lerp } from './kinematics';
import { evaluateAnimationClip, interpolatePoses } from './presets';
import {
  AnimationClip,
  BoneDef,
  CharacterVariant,
  FaceState,
  HandGesture,
  PoseState,
} from './types';

export type SceneTransitionType = 'crossfade' | 'ease' | 'cut';

export interface ScriptTransition {
  type: SceneTransitionType;
  durationSec: number;
}

export interface ScriptCamera {
  x?: number;
  y?: number;
  zoom?: number;
}

export interface ScriptScene {
  id: string;
  title?: string;
  animationId: string;
  durationSec: number;
  loopClip?: boolean;
  speed?: number;
  transition?: ScriptTransition;
  camera?: ScriptCamera;
  facialOverride?: Partial<FaceState>;
  handGestureL?: HandGesture;
  handGestureR?: HandGesture;
}

export interface AnimationScript {
  format: 'rigforge-script';
  version: '1.0.0';
  title: string;
  character: {
    variant: Exclude<CharacterVariant, 'custom'>;
    rigPackagePath: string;
    lockAppearance: boolean;
    preserveOriginalFace?: boolean;
  };
  output: {
    width: number;
    height: number;
    fps: number;
    backgroundColor: string;
    formats: Array<'mp4' | 'webm_alpha' | 'webm_bg' | 'png_sequence'>;
  };
  scenes: ScriptScene[];
}

export interface ResolvedSceneSpan {
  sceneIndex: number;
  scene: ScriptScene;
  clip: AnimationClip;
  startFrame: number;
  endFrame: number; // exclusive frame count end
  frameCount: number;
  transitionFrames: number;
}

export interface ScriptTimeline {
  script: AnimationScript;
  fps: number;
  totalFrames: number;
  totalDurationSec: number;
  spans: ResolvedSceneSpan[];
}

export interface EvaluatedScriptFrame {
  globalFrame: number;
  timeSec: number;
  sceneId: string;
  sceneIndex: number;
  inTransition: boolean;
  pose: PoseState;
  camera: {
    x: number;
    y: number;
    zoom: number;
  };
}

export function createDefaultAnimationScript(
  variant: Exclude<CharacterVariant, 'custom'> = 'apose'
): AnimationScript {
  return {
    format: 'rigforge-script',
    version: '1.0.0',
    title: 'RigForge Multi-Scene Character Choreography',
    character: {
      variant,
      rigPackagePath: `public/rig-data/${variant}/complete-rig-package.json`,
      lockAppearance: true,
      preserveOriginalFace: variant === 'side' || variant === 'back',
    },
    output: {
      width: 720,
      height: 1080,
      fps: 24,
      backgroundColor: '#1E2430',
      formats: ['mp4', 'webm_alpha', 'png_sequence'],
    },
    scenes: [
      {
        id: 'scene_01_idle',
        title: 'Idle Intro',
        animationId: 'idle',
        durationSec: 1.5,
        loopClip: true,
        transition: { type: 'crossfade', durationSec: 0.3 },
        camera: { x: 512, y: 768, zoom: 1.0 },
      },
      {
        id: 'scene_02_wave',
        title: 'Friendly Wave',
        animationId: 'waving',
        durationSec: 1.5,
        loopClip: true,
        transition: { type: 'crossfade', durationSec: 0.3 },
        camera: { x: 512, y: 740, zoom: 1.04 },
      },
      {
        id: 'scene_03_walk',
        title: 'Confident Walk',
        animationId: 'walking',
        durationSec: 1.8,
        loopClip: true,
        transition: { type: 'crossfade', durationSec: 0.35 },
        camera: { x: 512, y: 768, zoom: 1.0 },
      },
      {
        id: 'scene_04_jump',
        title: 'Athletic Jump',
        animationId: 'jumping',
        durationSec: 1.2,
        loopClip: false,
        transition: { type: 'ease', durationSec: 0.25 },
        camera: { x: 512, y: 768, zoom: 0.96 },
      },
      {
        id: 'scene_05_land',
        title: 'Clean Landing',
        animationId: 'landing',
        durationSec: 1.0,
        loopClip: false,
        transition: { type: 'crossfade', durationSec: 0.2 },
        camera: { x: 512, y: 768, zoom: 1.0 },
      },
    ],
  };
}

export function buildScriptTimeline(
  rawScript: Partial<AnimationScript>,
  clips: AnimationClip[]
): ScriptTimeline {
  const defaultScript = createDefaultAnimationScript(
    rawScript.character?.variant ?? 'apose'
  );
  const script: AnimationScript = {
    format: 'rigforge-script',
    version: '1.0.0',
    title: rawScript.title ?? defaultScript.title,
    character: {
      ...defaultScript.character,
      ...(rawScript.character ?? {}),
      // Enforce appearance invariance across all scenes
      lockAppearance: rawScript.character?.lockAppearance ?? true,
    },
    output: {
      ...defaultScript.output,
      ...(rawScript.output ?? {}),
    },
    scenes:
      Array.isArray(rawScript.scenes) && rawScript.scenes.length > 0
        ? rawScript.scenes
        : defaultScript.scenes,
  };

  const fps = Math.max(12, Math.min(60, Math.round(script.output.fps || 24)));
  const clipById = new Map<string, AnimationClip>();
  for (const c of clips) clipById.set(c.id, c);

  const spans: ResolvedSceneSpan[] = [];
  let cursor = 0;

  for (let i = 0; i < script.scenes.length; i++) {
    const scene = script.scenes[i];
    const clip =
      clipById.get(scene.animationId) ??
      clips.find((c) => c.name.toLowerCase() === scene.animationId.toLowerCase()) ??
      clips[0];

    const durationSec = Math.max(0.2, Number(scene.durationSec) || 1.0);
    const frameCount = Math.max(2, Math.round(durationSec * fps));
    const transSec =
      scene.transition?.type === 'cut'
        ? 0
        : Math.max(0, Math.min(durationSec * 0.45, scene.transition?.durationSec ?? 0.25));
    const transitionFrames = Math.round(transSec * fps);

    spans.push({
      sceneIndex: i,
      scene,
      clip,
      startFrame: cursor,
      endFrame: cursor + frameCount,
      frameCount,
      transitionFrames,
    });
    cursor += frameCount;
  }

  return {
    script,
    fps,
    totalFrames: cursor,
    totalDurationSec: Number((cursor / fps).toFixed(4)),
    spans,
  };
}

function evaluateSceneLocalPose(
  span: ResolvedSceneSpan,
  localFrame: number,
  bones: BoneDef[],
  preserveOriginalFace: boolean
): PoseState {
  const { clip, frameCount, scene } = span;
  const speed = scene.speed ?? 1;
  const progress = clamp(localFrame / Math.max(1, frameCount - 1), 0, 1);
  const scaledSec = (localFrame / Math.max(1, clip.fps)) * speed;

  let clipFrame: number;
  if (scene.loopClip ?? clip.loop) {
    clipFrame = (scaledSec * clip.fps) % Math.max(1, clip.totalFrames);
  } else {
    clipFrame = progress * clip.totalFrames;
  }

  const pose = evaluateAnimationClip(clip, clipFrame, bones);

  if (scene.facialOverride && !preserveOriginalFace) {
    pose.face = {
      active: true,
      eyeOpenL: scene.facialOverride.eyeOpenL ?? pose.face?.eyeOpenL ?? 1,
      eyeOpenR: scene.facialOverride.eyeOpenR ?? pose.face?.eyeOpenR ?? 1,
      gazeX: scene.facialOverride.gazeX ?? pose.face?.gazeX ?? 0,
      gazeY: scene.facialOverride.gazeY ?? pose.face?.gazeY ?? 0,
      browAngle: scene.facialOverride.browAngle ?? pose.face?.browAngle ?? -0.1,
      browLift: scene.facialOverride.browLift ?? pose.face?.browLift ?? 0,
      mouth: scene.facialOverride.mouth ?? pose.face?.mouth ?? 'closed',
      blush: scene.facialOverride.blush ?? pose.face?.blush,
      tears: scene.facialOverride.tears ?? pose.face?.tears,
      sweat: scene.facialOverride.sweat ?? pose.face?.sweat,
      irisHeartOrStar:
        scene.facialOverride.irisHeartOrStar ?? pose.face?.irisHeartOrStar,
    };
  }

  if (preserveOriginalFace && pose.face) {
    pose.face = { ...pose.face, active: false };
  }

  if (scene.handGestureL) pose.handGestureL = scene.handGestureL;
  if (scene.handGestureR) pose.handGestureR = scene.handGestureR;

  return pose;
}

export function evaluateScriptAtFrame(
  timeline: ScriptTimeline,
  globalFrame: number,
  bones: BoneDef[]
): EvaluatedScriptFrame {
  const { spans, totalFrames, fps, script } = timeline;
  const clampedFrame = clamp(globalFrame, 0, Math.max(0, totalFrames - 1));
  const preserveOriginalFace = Boolean(
    script.character.preserveOriginalFace ||
      script.character.variant === 'side' ||
      script.character.variant === 'back'
  );

  let span = spans[spans.length - 1];
  for (const s of spans) {
    if (clampedFrame >= s.startFrame && clampedFrame < s.endFrame) {
      span = s;
      break;
    }
  }

  const localFrame = clampedFrame - span.startFrame;
  let pose = evaluateSceneLocalPose(span, localFrame, bones, preserveOriginalFace);
  let camX = span.scene.camera?.x ?? 512;
  let camY = span.scene.camera?.y ?? 768;
  let camZoom = span.scene.camera?.zoom ?? 1.0;
  let inTransition = false;

  // Crossfade transition near the end of the scene into the next scene
  const nextSpan = spans[span.sceneIndex + 1];
  if (
    nextSpan &&
    span.transitionFrames > 0 &&
    localFrame >= span.frameCount - span.transitionFrames
  ) {
    inTransition = true;
    const tRaw =
      (localFrame - (span.frameCount - span.transitionFrames)) /
      Math.max(1, span.transitionFrames);
    const t =
      span.scene.transition?.type === 'ease'
        ? tRaw * tRaw * (3 - 2 * tRaw)
        : clamp(tRaw, 0, 1);

    const nextPose = evaluateSceneLocalPose(
      nextSpan,
      0,
      bones,
      preserveOriginalFace
    );
    pose = interpolatePoses(bones, pose, nextPose, t);
    camX = lerp(camX, nextSpan.scene.camera?.x ?? 512, t);
    camY = lerp(camY, nextSpan.scene.camera?.y ?? 768, t);
    camZoom = lerp(camZoom, nextSpan.scene.camera?.zoom ?? 1.0, t);
  }

  return {
    globalFrame: clampedFrame,
    timeSec: Number((clampedFrame / fps).toFixed(4)),
    sceneId: span.scene.id,
    sceneIndex: span.sceneIndex,
    inTransition,
    pose,
    camera: { x: camX, y: camY, zoom: camZoom },
  };
}
