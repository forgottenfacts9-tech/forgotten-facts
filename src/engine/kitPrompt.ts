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
  type KitCharacter,
  type KitFace,
  type KitFx,
  type KitProp,
  type KitSceneInput,
} from './storyKit';

const q = (list: readonly string[]) => '[' + list.map((x) => `"${x}"`).join(', ') + ']';

/** Prompt text describing the per-scene kit fields the model must fill in. */
export const KIT_PROMPT_FIELDS = `- kitSet: the place the scene happens, one of ${q(KIT_SETS)}. Vary it; never use the same set on consecutive scenes.
- kitPose: what the main character is doing, one of ${q(KIT_POSES)}. Match it to the narration.
- kitFace: the character's face, one of ${q(KIT_FACES)}.
- kitFx: 0-3 mood effects for this scene, each one of ${q(KIT_FX)} (e.g. rain+night for sadness, golden_hour+sparkles for a breakthrough). Use [] for none.
- kitProp: held object, one of ${q(KIT_PROPS)} ("none" = empty hands).
- kitCharacter: who the main figure is, one of ${q(KIT_CHARACTERS)}. Keep the same main character unless the story needs someone else.
- kitPos: where the character stands, one of ["left", "center", "right"].
- kitFlip: true to face left, false to face right.`;

/** Flat per-scene fields the AI returns (kept flat so the Gemini response schema stays simple). */
export const KIT_SCENE_FIELD_NAMES = [
  'kitSet',
  'kitPose',
  'kitFace',
  'kitFx',
  'kitProp',
  'kitCharacter',
  'kitPos',
  'kitFlip',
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
  let set = pick(KIT_SETS, s.kitSet) ?? KIT_SETS[(idx * 7) % KIT_SETS.length];
  if (prev && prev.set === set) set = KIT_SETS[(KIT_SETS.indexOf(set) + 5) % KIT_SETS.length];
  const fx = (Array.isArray(s.kitFx) ? s.kitFx : [])
    .map((f) => pick(KIT_FX, f))
    .filter((f): f is KitFx => !!f)
    .slice(0, 4);
  const kit: KitSceneInput = {
    set,
    pose: pick(KIT_POSES, s.kitPose) ?? 'stand',
    character: pick(KIT_CHARACTERS, s.kitCharacter) ?? defaultCharacter,
    fx,
  };
  const face = pick(KIT_FACES, s.kitFace) as KitFace | undefined;
  if (face) kit.face = face;
  const prop = pick(KIT_PROPS, s.kitProp) as KitProp | undefined;
  if (prop) kit.prop = prop;
  const pos = pick(['left', 'center', 'right'] as const, s.kitPos);
  if (pos) kit.pos = pos;
  if (typeof s.kitFlip === 'boolean') kit.flip = s.kitFlip;
  return kit;
}
