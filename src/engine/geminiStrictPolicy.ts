/**
 * Strict Gemini guard for StoryKit.
 *
 * Goal: stop mass-produced / templated / repetitive output and force a complete,
 * fully detailed JSON. Used by BOTH server.ts (/api/generate-film) and
 * scripts/ci-ai-script.ts so app and CI behave identically.
 *
 * Three parts:
 *  1. STRICT_PROMPT_BLOCK / STRICT_SYSTEM_INSTRUCTION  - what Gemini is told.
 *  2. STRICT_UNIQUENESS_SCHEMA                          - extra required JSON field.
 *  3. validateStrictFilmJson()                          - hard gate after generation;
 *     failing output is sent back for repair, then rejected. Nothing weak gets through.
 *
 * This is an editorial/production self-check. It cannot predict or guarantee any
 * platform's private review decision.
 */
import { Type } from '@google/genai';

/* ----------------------------- thresholds ----------------------------- */

export const STRICT_LIMITS = {
  // film-level minimum lengths (characters)
  storyPremise: 40,
  centralInsight: 40,
  editorialPerspective: 60,
  viewerValue: 40,
  arcStage: 25,
  // scene-level minimum lengths (characters)
  storyBeat: 60,
  visualDescription: 120,
  locationDetail: 30,
  atmosphere: 20,
  lighting: 15,
  continuityNotes: 30,
  // clip-level minimum lengths (characters)
  clipVisualDescription: 60,
  clipAction: 25,
  clipShort: 4, // composition / focus / lighting / shotType / camera fields
  minClipsPerScene: 2,
  // anti-repetition
  maxSceneBeatOverlap: 0.55, // Jaccard word overlap between any two scenes
  maxClipActionOverlap: 0.7,
  minUniqueActionRatio: 0.9,
  // uniqueness proof
  minTopicSpecificElements: 3,
  minPatternsAvoided: 3,
  minHumanActions: 2,
  // archive similarity (text overlap against your own approved films)
  maxArchiveSimilarity: 0.32,
  // repair attempts after the first generation
  maxRepairAttempts: 2,
} as const;

/* ------------------------------ prompt text ------------------------------ */

export const STRICT_SYSTEM_INSTRUCTION = [
  'You are an auteur minimalist SILENT animated film director.',
  'Create original visual storytelling through character action, cinematic staging, camera, lighting, environments, background music, ambience, and sound effects only.',
  'Never create speech, dialogue, narration, voiceover, or spoken words.',
  'STRICT ANTI-MASS-PRODUCTION MODE: every output must be a one-of-a-kind, human-reviewable film plan for exactly the given topic.',
  'Refuse to produce template-style, interchangeable, filler, recycled or auto-spun content. Quality and specificity beat volume.',
  'Return ONE complete JSON object that satisfies the schema. Never truncate, never abbreviate, never use placeholders such as "TBD", "etc.", "same as above", "N/A" or "...". Every required field must be fully written out.',
].join(' ');

export const STRICT_PROMPT_BLOCK = `
==================== STRICT ANTI-MASS-PRODUCTION RULES (MANDATORY) ====================
This film must be a unique, specific, human-reviewable work. It must NOT read as mass-produced, templated, repetitive or auto-generated at scale.

FORBIDDEN (output is rejected and regenerated if any of these appear):
1. A generic motivational template with the topic words swapped in. Test: if the story still works after replacing the topic with any other topic, it is forbidden.
2. Stock arcs: wake up -> struggle -> train -> succeed; lonely hero -> montage -> triumph; "hard work pays off" endings.
3. Cliché lines and ideas: "never give up", "believe in yourself", "success is a journey", "everything happens for a reason", "the only limit is you", "be the best version of yourself", "you've got this".
4. Interchangeable scenes: two scenes with the same storyBeat, same emotional beat, same outcome or near-identical visualDescription. Every scene must change the situation (new cause -> new effect).
5. Repeated clip actions. No two clips in the film may describe the same action.
6. Repeated headlines or subtexts, or headlines that only rephrase the previous scene.
7. Padding: clips or scenes added only to lengthen the film. Each clip must show a new visible action, object, consequence or camera purpose.
8. Fabricated facts, invented statistics, invented quotes, invented studies, invented personal experiences. Anything factual goes into sourceNotes with a real https URL; if you are not sure it is real, do not state it.
9. Any speech, dialogue, narration, voiceover or TTS (this film is silent).
10. Copying characters, plots, scenes, slogans, music or sound from existing films, shows, games, creators or brands.

REQUIRED (every item must be satisfied):
A. Topic-specific premise: a concrete situation (who, where, what is at stake) that could only belong to THIS topic.
B. Non-obvious centralInsight and an original editorialPerspective. creatorPerspective stays exactly the supplied personal angle, or an empty string. Never invent the creator's life.
C. At least ${STRICT_LIMITS.minTopicSpecificElements} topic-specific objects / places / actions that recur meaningfully and drive cause and effect.
D. A real storyArc with beginning, escalation, turningPoint, consequence, ending, each written as a full sentence of its own.
E. A concrete viewerValue: what a viewer will understand, notice or question after watching.
F. Layout must differ from the previous scene. Camera and composition change only when the story motivates it.
G. Keep the same locked main character and art direction. Do not rotate styles for superficial variety.
H. Provide the uniquenessProof object (see schema) honestly. couldBeReusedForAnyTopic MUST be false; if you cannot truthfully set it to false, rewrite the story until you can.

COMPLETE-DETAIL REQUIREMENTS (no field may be empty, vague, or one-word):
- Film level: title, storyPremise (>= ${STRICT_LIMITS.storyPremise} chars), centralInsight (>= ${STRICT_LIMITS.centralInsight}), editorialPerspective (>= ${STRICT_LIMITS.editorialPerspective}), viewerValue (>= ${STRICT_LIMITS.viewerValue}), storyArc (each stage >= ${STRICT_LIMITS.arcStage}), sourceNotes, accentColor, musicMood, captionFont, uniquenessProof, scenes.
- Every scene: storyBeat (>= ${STRICT_LIMITS.storyBeat} chars), visualDescription (>= ${STRICT_LIMITS.visualDescription}), locationDetail (>= ${STRICT_LIMITS.locationDetail}), atmosphere (>= ${STRICT_LIMITS.atmosphere}), lighting (>= ${STRICT_LIMITS.lighting}), cameraAngle, cameraMove, continuityNotes (>= ${STRICT_LIMITS.continuityNotes}), headline, highlightWord, subtext, durationSec, transition, layout, cameraZoom, sfxCue, audioEvents, and ALL StoryKit kit* fields.
- Every scene has at least ${STRICT_LIMITS.minClipsPerScene} clips. Every clip: durationSec, shotType, visualDescription (>= ${STRICT_LIMITS.clipVisualDescription}), action (>= ${STRICT_LIMITS.clipAction}), cameraAngle, cameraMove, lighting, composition, focus, cameraZoom, transition, sfxCue, audioEvents, and ALL StoryKit kit* fields.
- Number of scenes must equal exactly the requested scene count.
- audioEvents soundId values must be exact IDs from the provided library. Unknown IDs are dropped.
- Output valid JSON only: no markdown fences, no commentary, no trailing text.
=======================================================================================`;

/* ------------------------------- schema -------------------------------- */

/** Extra required top-level field added to the Gemini responseSchema. */
export const STRICT_UNIQUENESS_SCHEMA = {
  type: Type.OBJECT,
  description:
    'Honest self-audit proving this film is not templated or mass-produced. Be specific to this topic.',
  properties: {
    uniqueHook: { type: Type.STRING, description: 'The single most distinctive idea of this film, in one or two sentences.' },
    whyNotGenericTemplate: { type: Type.STRING, description: 'Explain concretely why this cannot be reused for another topic by swapping nouns.' },
    topicSpecificElements: { type: Type.ARRAY, items: { type: Type.STRING }, description: 'At least 3 objects/places/actions that belong only to this topic.' },
    patternsAvoided: { type: Type.ARRAY, items: { type: Type.STRING }, description: 'At least 3 stock patterns or cliches deliberately avoided.' },
    couldBeReusedForAnyTopic: { type: Type.BOOLEAN, description: 'Must be false.' },
    humanEditorialActionsRequired: { type: Type.ARRAY, items: { type: Type.STRING }, description: 'At least 2 things the human creator must verify, add or change before publishing.' },
  },
  required: [
    'uniqueHook',
    'whyNotGenericTemplate',
    'topicSpecificElements',
    'patternsAvoided',
    'couldBeReusedForAnyTopic',
    'humanEditorialActionsRequired',
  ],
} as const;

/* ------------------------------ validator ------------------------------ */

export interface StrictValidationInput {
  sceneCount: number;
  storyFormat?: string;
}
export interface StrictValidationResult {
  ok: boolean;
  problems: string[];
  checkedAt: string;
}

const CLICHES = [
  'never give up',
  'believe in yourself',
  'success is a journey',
  'everything happens for a reason',
  'the only limit is you',
  'best version of yourself',
  "you've got this",
  'you got this',
  'hard work pays off',
  'dream big',
  'sky is the limit',
  'journey of a thousand miles',
  'rise and grind',
  'no pain no gain',
];
const PLACEHOLDERS = /^(tbd|tba|n\/a|na|none|etc\.?|\.{2,}|same as above|see above|lorem ipsum|placeholder|todo)$/i;
const SPEECH_IN_TEXT = /\b(narrator|voice-?over|voice over|text-to-speech|tts|dialogue says|he says|she says|they say|says:|whispers:|shouts:)\b/i;
const VOICE_KEY = /(voice|narrat|dialog|spoken|tts|speech)/i;

const txt = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const norm = (v: unknown) =>
  String(v ?? '').toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
const wordSet = (v: unknown) => new Set(norm(v).split(' ').filter((w) => w.length > 3));
const overlap = (a: unknown, b: unknown) => {
  const x = wordSet(a);
  const y = wordSet(b);
  if (!x.size || !y.size) return 0;
  let c = 0;
  for (const w of x) if (y.has(w)) c++;
  return c / (x.size + y.size - c);
};
const isPlaceholder = (v: string) => PLACEHOLDERS.test(v.trim());

function hasVoiceKey(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false;
  if (Array.isArray(value)) return value.some(hasVoiceKey);
  return Object.entries(value as Record<string, unknown>).some(
    ([k, child]) => VOICE_KEY.test(k) || hasVoiceKey(child)
  );
}

const SCENE_KIT_FIELDS = [
  'kitTemplate', 'kitSet', 'kitPose', 'kitFace', 'kitFx', 'kitProp', 'kitCharacter',
  'kitPos', 'kitFlip', 'kitScale', 'kitBand', 'kitCast', 'kitDay', 'kitVillain',
  'kitCaption', 'kitCaptionPos',
] as const;

/** Hard gate. Returns every problem found so a repair prompt can fix them all at once. */
export function validateStrictFilmJson(
  parsed: unknown,
  input: StrictValidationInput
): StrictValidationResult {
  const problems: string[] = [];
  const L = STRICT_LIMITS;
  const add = (msg: string) => { if (problems.length < 60) problems.push(msg); };

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, problems: ['Response is not a JSON object.'], checkedAt: new Date().toISOString() };
  }
  const p = parsed as Record<string, unknown>;

  const needText = (label: string, v: unknown, min: number) => {
    const s = txt(v);
    if (!s) add(`${label} is missing or empty.`);
    else if (isPlaceholder(s)) add(`${label} is a placeholder ("${s}").`);
    else if (s.length < min) add(`${label} is too short (${s.length} < ${min} chars). Write it in full detail.`);
  };

  /* ---- film level ---- */
  needText('title', p.title, 3);
  needText('storyPremise', p.storyPremise, L.storyPremise);
  needText('centralInsight', p.centralInsight, L.centralInsight);
  needText('editorialPerspective', p.editorialPerspective, L.editorialPerspective);
  needText('viewerValue', p.viewerValue, L.viewerValue);
  const arc = (p.storyArc && typeof p.storyArc === 'object' ? p.storyArc : {}) as Record<string, unknown>;
  for (const k of ['beginning', 'escalation', 'turningPoint', 'consequence', 'ending']) {
    needText(`storyArc.${k}`, arc[k], L.arcStage);
  }
  const arcParts = ['beginning', 'escalation', 'turningPoint', 'consequence', 'ending'].map((k) => txt(arc[k]));
  if (new Set(arcParts.map(norm)).size < arcParts.length) add('storyArc stages must all be different from each other.');
  if (!/^#[0-9A-Fa-f]{6}$/.test(txt(p.accentColor))) add('accentColor must be a 6-digit hex color like #F97316.');
  if (!['melancholic_am', 'hopeful_c', 'tense_dm', 'zen_pentatonic', 'motivational_pulse', 'epic_orchestral', 'emotional_build', 'dark_ambient', 'nostalgic_gm', 'lofi_chill_f', 'heroic_d', 'suspense_cm', 'tender_eb', 'sorrow_fsm', 'triumphant_bb', 'mystery_wt', 'quiet_resolve_a', 'dawn_hope_a', 'market_buzz_c', 'night_loneliness_em', 'bittersweet_g', 'tick_clock_gm', 'cold_dread_bm', 'hospital_hush_dm', 'piano_ambient_c', 'urgent_run_em', 'golden_hour_d', 'final_credits_f'].includes(txt(p.musicMood))) add('musicMood must be one of the 28 supported mood values.');
  if (!['outfit', 'serif', 'mono'].includes(txt(p.captionFont))) add('captionFont must be one of outfit, serif, mono.');

  /* ---- sources for factual formats ---- */
  const sources = Array.isArray(p.sourceNotes) ? (p.sourceNotes as Record<string, unknown>[]) : [];
  if (!Array.isArray(p.sourceNotes)) add('sourceNotes must be an array (use [] only for purely fictional stories).');
  for (const [i, s] of sources.entries()) {
    if (!txt(s?.claim) || !txt(s?.sourceTitle) || !/^https:\/\//i.test(txt(s?.sourceUrl))) {
      add(`sourceNotes[${i}] needs claim, sourceTitle and an https sourceUrl.`);
    }
  }
  if (input.storyFormat === 'historical_case' && sources.length < 1) {
    add('historical_case format requires at least one verifiable sourceNote with an https URL. Do not state facts you cannot source.');
  }

  /* ---- uniqueness proof ---- */
  const proof = (p.uniquenessProof && typeof p.uniquenessProof === 'object' ? p.uniquenessProof : null) as Record<string, unknown> | null;
  if (!proof) {
    add('uniquenessProof object is missing.');
  } else {
    needText('uniquenessProof.uniqueHook', proof.uniqueHook, 30);
    needText('uniquenessProof.whyNotGenericTemplate', proof.whyNotGenericTemplate, 50);
    const list = (k: string, min: number) => {
      const arr = Array.isArray(proof[k]) ? (proof[k] as unknown[]).map(txt).filter(Boolean) : [];
      if (arr.length < min) add(`uniquenessProof.${k} needs at least ${min} specific entries.`);
      if (arr.some(isPlaceholder)) add(`uniquenessProof.${k} contains placeholders.`);
    };
    list('topicSpecificElements', L.minTopicSpecificElements);
    list('patternsAvoided', L.minPatternsAvoided);
    list('humanEditorialActionsRequired', L.minHumanActions);
    if (proof.couldBeReusedForAnyTopic !== false) add('uniquenessProof.couldBeReusedForAnyTopic must be false. Rewrite the story so it is truly topic-specific.');
  }

  /* ---- scenes ---- */
  const scenes = Array.isArray(p.scenes) ? (p.scenes as Record<string, unknown>[]) : [];
  if (scenes.length !== input.sceneCount) add(`Expected exactly ${input.sceneCount} scenes but got ${scenes.length}.`);

  const beats: string[] = [];
  const headlines: string[] = [];
  const clipActions: string[] = [];
  let prevLayout = '';

  for (const [i, s] of scenes.entries()) {
    const at = `scenes[${i}]`;
    needText(`${at}.storyBeat`, s.storyBeat, L.storyBeat);
    needText(`${at}.visualDescription`, s.visualDescription, L.visualDescription);
    needText(`${at}.locationDetail`, s.locationDetail, L.locationDetail);
    needText(`${at}.atmosphere`, s.atmosphere, L.atmosphere);
    needText(`${at}.lighting`, s.lighting, L.lighting);
    needText(`${at}.continuityNotes`, s.continuityNotes, L.continuityNotes);
    needText(`${at}.cameraAngle`, s.cameraAngle, 3);
    needText(`${at}.cameraMove`, s.cameraMove, 3);
    needText(`${at}.headline`, s.headline, 8);
    needText(`${at}.subtext`, s.subtext, 8);
    if (!txt(s.highlightWord)) add(`${at}.highlightWord is missing.`);
    else if (!txt(s.headline).toLowerCase().includes(txt(s.highlightWord).toLowerCase())) add(`${at}.highlightWord must be an exact substring of its headline.`);
    if (!(Number(s.durationSec) > 0)) add(`${at}.durationSec must be a positive number.`);
    if (!Array.isArray(s.audioEvents)) add(`${at}.audioEvents must be an array (use [] if none).`);
    for (const f of SCENE_KIT_FIELDS) if (s[f] === undefined || s[f] === null) add(`${at}.${f} is missing.`);

    const layout = txt(s.layout);
    if (layout && layout === prevLayout) add(`${at}.layout repeats the previous scene's layout ("${layout}").`);
    prevLayout = layout;

    beats.push(txt(s.storyBeat) || txt(s.visualDescription));
    headlines.push(norm(s.headline));

    const allText = [s.storyBeat, s.visualDescription, s.headline, s.subtext, s.kitCaption, s.kitVillain].map(txt).join(' | ').toLowerCase();
    for (const c of CLICHES) if (allText.includes(c)) add(`${at} contains the cliche "${c}". Replace it with something specific to this topic.`);
    if (SPEECH_IN_TEXT.test(allText)) add(`${at} refers to speech/narration/voiceover. This film is silent.`);

    const clips = Array.isArray(s.clips) ? (s.clips as Record<string, unknown>[]) : [];
    if (clips.length < L.minClipsPerScene) add(`${at} needs at least ${L.minClipsPerScene} distinct clips (got ${clips.length}).`);
    for (const [j, c] of clips.entries()) {
      const cat = `${at}.clips[${j}]`;
      needText(`${cat}.visualDescription`, c.visualDescription, L.clipVisualDescription);
      needText(`${cat}.action`, c.action, L.clipAction);
      for (const f of ['shotType', 'cameraAngle', 'cameraMove', 'lighting', 'composition', 'focus'] as const) needText(`${cat}.${f}`, c[f], L.clipShort);
      if (!(Number(c.durationSec) > 0)) add(`${cat}.durationSec must be a positive number.`);
      if (!Array.isArray(c.audioEvents)) add(`${cat}.audioEvents must be an array.`);
      for (const f of SCENE_KIT_FIELDS) if (c[f] === undefined || c[f] === null) add(`${cat}.${f} is missing.`);
      if (txt(c.action)) clipActions.push(txt(c.action));
      const ct = `${txt(c.visualDescription)} ${txt(c.action)}`.toLowerCase();
      for (const k of CLICHES) if (ct.includes(k)) add(`${cat} contains the cliche "${k}".`);
      if (SPEECH_IN_TEXT.test(ct)) add(`${cat} refers to speech/narration/voiceover. This film is silent.`);
    }
  }

  /* ---- anti-repetition across the whole film ---- */
  for (let a = 0; a < beats.length; a++) {
    for (let b = a + 1; b < beats.length; b++) {
      if (overlap(beats[a], beats[b]) >= L.maxSceneBeatOverlap) add(`scenes[${a}] and scenes[${b}] are too similar (same story beat). Every scene must change the situation.`);
    }
  }
  const nonEmptyHeadlines = headlines.filter(Boolean);
  if (new Set(nonEmptyHeadlines).size < nonEmptyHeadlines.length) add('Scene headlines must all be unique.');
  if (clipActions.length) {
    const unique = new Set(clipActions.map(norm)).size / clipActions.length;
    if (unique < L.minUniqueActionRatio) add(`Clip actions repeat too much (${Math.round(unique * 100)}% unique, need >= ${Math.round(L.minUniqueActionRatio * 100)}%).`);
    let near = 0;
    for (let a = 0; a < clipActions.length; a++) for (let b = a + 1; b < clipActions.length; b++) if (overlap(clipActions[a], clipActions[b]) >= L.maxClipActionOverlap) near++;
    if (near > Math.max(1, Math.floor(clipActions.length * 0.05))) add(`${near} clip-action pairs are near-duplicates. Every clip must show a new action.`);
  }

  if (hasVoiceKey(p)) add('JSON contains a voice/narration/dialogue/TTS/speech field. Remove it.');

  return { ok: problems.length === 0, problems, checkedAt: new Date().toISOString() };
}

/** Appended to the original prompt when validation fails, so Gemini repairs every issue. */
export function buildStrictRepairPrompt(problems: string[], previousJson: string): string {
  const list = problems.slice(0, 40).map((x, i) => `${i + 1}. ${x}`).join('\n');
  const clipped = previousJson.length > 60000 ? previousJson.slice(0, 60000) + '\n...[truncated]' : previousJson;
  return `

==================== STRICT REPAIR REQUIRED ====================
Your previous JSON FAILED the strict anti-mass-production and complete-detail validation.
Fix EVERY problem below. Rewrite weak or generic scenes from scratch (do not just lengthen them with filler). Return the FULL corrected JSON object again, not a patch.

PROBLEMS:
${list}

PREVIOUS (FAILED) JSON FOR REFERENCE:
${clipped}
================================================================`;
}

/** True when the nearest archived film overlaps too much (possible self-duplication). */
export function archiveTooSimilar(
  matches: { file: string; similarity: number }[] | undefined
): { tooSimilar: boolean; file?: string; similarity?: number } {
  const top = matches?.[0];
  if (top && top.similarity >= STRICT_LIMITS.maxArchiveSimilarity) {
    return { tooSimilar: true, file: top.file, similarity: top.similarity };
  }
  return { tooSimilar: false };
}
