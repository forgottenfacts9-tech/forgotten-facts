/**
 * Glue between the AI script writer (Gemini) and storyKit.ts.
 * The model only ever picks kit piece names; renderKit() does all the animation.
 */
import {
  KIT_CHARACTERS,
  KIT_FACES,
  KIT_FX,
  KIT_POSES,
  KIT_PROPS,
  KIT_SETS,
  KIT_TEMPLATES,
  type KitCharacter,
  type KitFace,
  type KitFx,
  type KitProp,
  type KitSceneInput,
} from './storyKit';

const q = (list: readonly string[]) => '[' + list.map((x) => `"${x}"`).join(', ') + ']';

/** Prompt text describing the per-scene kit fields the model must fill in. */
export const KIT_PROMPT_FIELDS = `- kitTemplate: optional visual composition preset, one of ${q(KIT_TEMPLATES.map((t) => t.id))}; use it when a scene matches a preset.
- kitSet: the place the scene happens, one of ${q(KIT_SETS)}. Pick a NEW place for every scene (never the same as the previous scene); the place must express the story beat.
- kitPose: what the main character is doing, one of ${q(KIT_POSES)}. Match it to the silent visual story beat and visible action.
- kitFace: the character's face, one of ${q(KIT_FACES)}.
- kitFx: 0-3 mood effects for this scene, each one of ${q(KIT_FX)} (e.g. rain+night for sadness, golden_hour+sparkles for a breakthrough). Use [] for none.
- kitProp: held object, one of ${q(KIT_PROPS)} ("none" = empty hands).
- kitCharacter: who the main figure is, one of ${q(KIT_CHARACTERS)}. Use the same locked main character in every scene; additional cast only when the story genuinely needs them.
- kitPos: where the character stands, one of ["left", "center", "right"].
- kitFlip: true to face left, false to face right.
- kitScale: character scale from 0.55 to 1.45.
- kitBand: true when a red headband is story-relevant.
- kitCast: 0-3 additional characters; each has character, pose, face, band, prop, pos, flip, scale. Use [] when alone.
- kitDay: optional short day/time label (e.g. "DAY 07"); use empty string if unused.
- kitVillain: optional short silent on-screen thought caption (never spoken dialogue); use empty string if unused.
- kitCaption: optional short in-scene caption; use "|" to emphasize the second part; use empty string if unused.
- kitCaptionPos: "top" or "bottom".`;

/** Flat per-scene fields the AI returns (kept flat so the Gemini response schema stays simple). */
export const KIT_SCENE_FIELD_NAMES = [
  'kitTemplate',
  'kitSet',
  'kitPose',
  'kitFace',
  'kitFx',
  'kitProp',
  'kitCharacter',
  'kitPos',
  'kitFlip',
  'kitScale',
  'kitBand',
  'kitCast',
  'kitDay',
  'kitVillain',
  'kitCaption',
  'kitCaptionPos',
] as const;

const pick = <T extends string>(list: readonly T[], v: unknown): T | undefined =>
  typeof v === 'string' && (list as readonly string[]).includes(v) ? (v as T) : undefined;

export function resolveKitCharacter(input: unknown, fallback: KitCharacter = 'hero'): KitCharacter {
  return pick(KIT_CHARACTERS, input) ?? fallback;
}

/** Turn the AI's flat kit* fields into a validated KitSceneInput. */
export function kitFromAi(
  s: Record<string, unknown>,
  idx: number,
  defaultCharacter: KitCharacter,
  prev?: KitSceneInput
): KitSceneInput {
  const template = KIT_TEMPLATES.find((item) => item.id === s.kitTemplate);
  let set = pick(KIT_SETS, s.kitSet) ?? template?.set ?? KIT_SETS[(idx * 7) % KIT_SETS.length];
  // Preserve location continuity when the story stays in the same place. Do not force a background change for variety alone.
  const rawFx = Array.isArray(s.kitFx) ? s.kitFx : template?.fx ?? [];
  const fx = rawFx
    .map((f) => pick(KIT_FX, f))
    .filter((f): f is KitFx => !!f)
    .slice(0, 4);
  const kit: KitSceneInput = {
    set,
    pose: pick(KIT_POSES, s.kitPose) ?? template?.pose ?? 'stand',
    character: pick(KIT_CHARACTERS, s.kitCharacter) ?? defaultCharacter,
    fx,
  };
  const face = pick(KIT_FACES, s.kitFace) ?? template?.face;
  if (face) kit.face = face;
  const prop = pick(KIT_PROPS, s.kitProp) ?? template?.prop;
  if (prop) kit.prop = prop;
  const pos = pick(['left', 'center', 'right'] as const, s.kitPos) ?? template?.pos;
  if (pos) kit.pos = pos;
  if (typeof s.kitFlip === 'boolean') kit.flip = s.kitFlip;
  if (typeof s.kitScale === 'number' && Number.isFinite(s.kitScale)) kit.scale = Math.max(0.55, Math.min(1.45, s.kitScale));
  if (typeof s.kitBand === 'boolean') kit.band = s.kitBand;
  if (typeof s.kitDay === 'string' && s.kitDay.trim()) kit.day = s.kitDay.trim().slice(0, 32);
  if (typeof s.kitVillain === 'string' && s.kitVillain.trim()) kit.villain = s.kitVillain.trim().slice(0, 100);
  if (typeof s.kitCaption === 'string' && s.kitCaption.trim()) kit.caption = s.kitCaption.trim().slice(0, 120);
  if (s.kitCaptionPos === 'top' || s.kitCaptionPos === 'bottom') kit.captionPos = s.kitCaptionPos;
  if (Array.isArray(s.kitCast)) {
    kit.cast = s.kitCast.slice(0, 3).map((member) => {
      const m = (member && typeof member === 'object' ? member : {}) as Record<string, unknown>;
      const castCharacter = pick(KIT_CHARACTERS, m.character) ?? 'rival';
      const castMember: NonNullable<KitSceneInput['cast']>[number] = { character: castCharacter };
      const castPose = pick(KIT_POSES, m.pose); if (castPose) castMember.pose = castPose;
      const castFace = pick(KIT_FACES, m.face); if (castFace) castMember.face = castFace;
      const castProp = pick(KIT_PROPS, m.prop); if (castProp) castMember.prop = castProp;
      if (typeof m.band === 'boolean') castMember.band = m.band;
      if (typeof m.flip === 'boolean') castMember.flip = m.flip;
      if (typeof m.scale === 'number' && Number.isFinite(m.scale)) castMember.scale = Math.max(0.45, Math.min(1.4, m.scale));
      if (m.pos === 'left' || m.pos === 'center' || m.pos === 'right' || typeof m.pos === 'number') castMember.pos = m.pos as 'left' | 'center' | 'right' | number;
      return castMember;
    });
  }
  return kit;
}
