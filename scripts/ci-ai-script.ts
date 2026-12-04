import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI, Type } from '@google/genai';
import { KIT_PROMPT_FIELDS, kitFromAi, resolveKitCharacter } from '../src/engine/kitPrompt.ts';
import { STORYBOARD_PROMPT_BLOCK, validateStoryboard } from '../src/engine/storyboardPolicy.ts';
import { SFX_LIBRARY } from '../src/engine/sfxSelector.ts';
import {
  STRICT_LIMITS,
  STRICT_PROMPT_BLOCK,
  STRICT_SYSTEM_INSTRUCTION,
  STRICT_UNIQUENESS_SCHEMA,
  archiveTooSimilar,
  buildStrictRepairPrompt,
  validateStrictFilmJson,
} from '../src/engine/geminiStrictPolicy.ts';

const topic = (process.env.TOPIC || process.argv[2] || '').trim();
const language = process.env.LANGUAGE || 'English';
const maxDurationSec = Math.max(0, Number(process.env.MAX_DURATION_SEC || 0));
const maxSceneCount = maxDurationSec > 0 ? Math.max(3, Math.min(12, Math.floor(maxDurationSec / 4))) : 40;
const sceneCount = Math.max(3, Math.min(maxSceneCount, Number(process.env.SCENE_COUNT || 12)));
const aspectRatio = process.env.ASPECT_RATIO === '9:16' ? '9:16' : '16:9';
const storyFormatInput = process.env.STORY_FORMAT || 'story_parable';
const personalAngle = (process.env.PERSONAL_ANGLE || '').trim();
const outFile = process.env.OUT_JSON || 'films/ai-generated.json';
const primaryModel = process.env.GEMINI_SCRIPT_MODEL || 'gemini-3.8-flash';
const fallbackModels = (process.env.GEMINI_SCRIPT_FALLBACK_MODEL || 'gemini-3.6-flash,gemini-3.5-flash-lite').split(',').map((s) => s.trim()).filter(Boolean);
const maxAttempts = Math.max(1, Number(process.env.GEMINI_MAX_ATTEMPTS || 6));

function collectGeminiAudioEvents(scene: Record<string, unknown>, sceneDuration: number) {
  const items = Array.isArray(scene.audioEvents) ? (scene.audioEvents as Record<string, unknown>[]).slice(0, 100) : [];
  return items.map((ev) => ({
    soundId: String(ev.soundId || ''),
    atSec: Math.max(0, Math.min(sceneDuration, Number(ev.atSec) || 0)),
    gain: Math.max(0, Math.min(2, Number(ev.gain) || 1)),
    durationSec: Number.isFinite(Number(ev.durationSec)) ? Math.max(0.1, Number(ev.durationSec)) : undefined,
    loop: ev.loop === true,
  })).filter((ev) => !!ev.soundId && SFX_LIBRARY.some((entry) => entry.id === ev.soundId));
}

function tokenSimilarity(a: string, b: string): number {
  const tokenize = (value: string) => new Set(value.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter((w) => w.length > 3));
  const aa = tokenize(a); const bb = tokenize(b);
  if (!aa.size || !bb.size) return 0;
  let common = 0; for (const token of aa) if (bb.has(token)) common++;
  return common / (aa.size + bb.size - common);
}

function collectStoryText(value: Record<string, unknown>): string {
  const scenes = Array.isArray(value.scenes) ? value.scenes as Record<string, unknown>[] : [];
  return [value.title, value.storyPremise, value.centralInsight, value.editorialPerspective, value.viewerValue, JSON.stringify(value.storyArc || {}),
    ...scenes.flatMap((scene) => [scene.storyBeat, scene.visualDescription, scene.headline,
      ...(Array.isArray(scene.clips) ? (scene.clips as Record<string, unknown>[]).flatMap((clip) => [clip.action, clip.visualDescription]) : [])])]
    .filter((part) => typeof part === 'string').join(' ');
}

function comparePublishedArchive(current: Record<string, unknown>, archiveDir: string) {
  if (!fs.existsSync(archiveDir)) return [] as { file: string; similarity: number }[];
  const currentText = collectStoryText(current);
  return fs.readdirSync(archiveDir).filter((name) => name.toLowerCase().endsWith('.json')).slice(0, 300)
    .map((name) => {
      try {
        const previous = JSON.parse(fs.readFileSync(path.join(archiveDir, name), 'utf8')) as Record<string, unknown>;
        return { file: name, similarity: tokenSimilarity(currentText, collectStoryText(previous)) };
      } catch { return { file: name, similarity: 0 }; }
    }).filter((item) => item.similarity > 0).sort((a, b) => b.similarity - a.similarity).slice(0, 5);
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function isRetryable(err: unknown): boolean {
  const status = (err as { status?: number })?.status;
  if (status === 429 || status === 500 || status === 502 || status === 503 || status === 504) return true;
  const msg = String((err as Error)?.message || err);
  return /UNAVAILABLE|RESOURCE_EXHAUSTED|DEADLINE_EXCEEDED|high demand|ECONNRESET|ETIMEDOUT|fetch failed|NOT_FOUND|MODEL_NOT_FOUND|model.*not found|404/i.test(msg);
}

async function withRetry<T>(label: string, fn: () => Promise<T>): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (!isRetryable(err) || attempt === maxAttempts) break;
      // Exponential backoff with jitter: ~2s, 4s, 8s, 16s, 32s (capped at 60s)
      const delay = Math.min(60_000, 2000 * 2 ** (attempt - 1)) + Math.floor(Math.random() * 1000);
      console.warn(`[${label}] attempt ${attempt}/${maxAttempts} failed (retryable). Retrying in ${Math.round(delay / 1000)}s...`);
      await sleep(delay);
    }
  }
  throw lastErr;
}

if (!topic) {
  console.error('Missing TOPIC environment variable or CLI argument.');
  process.exit(1);
}

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  console.error('GEMINI_API_KEY secret is required.');
  process.exit(1);
}

async function main() {
  const ai = new GoogleGenAI({ apiKey, httpOptions: { apiVersion: 'v1beta' } });
  const isLongForm = sceneCount >= 10;

  const formatInstructions: Record<string, string> = {
    story_parable:
      'STORY FORMAT — Narrative Parable: Tell a concrete character-driven micro-story or allegory with a specific time, place, conflict, and unexpected psychological twist.',
    historical_case:
      'STORY FORMAT — Historical / Real Case Study: Anchor every act in real-world psychology experiments, historical turning points, or documented human behavior — zero abstract self-help fluff.',
    first_person_diary:
      'STORY FORMAT — Silent First-Person Visual Diary: tell the story through visible actions, environments, objects, and cinematic visual metaphors. No spoken words.',
    contrarian_breakdown:
      'STORY FORMAT — Contrarian Essay: Open by dismantling a popular myth or mainstream productivity lie, show the hidden counter-intuitive truth, and reframe the viewer’s mental model.',
    silent_two_perspectives:
      'STORY FORMAT — Silent Two-Perspective Visual Contrast: show opposing perspectives through separate character actions, framing, lighting, and visual metaphors. No speech or dialogue.',
    socratic_dialogue:
      'LEGACY STORY FORMAT — Silent Two-Perspective Visual Contrast. No speech or dialogue.',
  };

  const buildRequest = (model: string, extraPrompt = '') => ({
    model,
    contents: `Create a minimalist psychological animated ${isLongForm ? 'long-form YouTube film' : 'short film'} script and scene plan about: "${topic}".
Language for on-screen headline and subtext: ${language}.
Number of scenes: ${sceneCount}.

SILENT FILM RULE (MANDATORY): This film contains NO speech, NO dialogue, NO narration, NO voiceover, NO TTS, and NO spoken words. Do not generate narration or dialogue text. Audio is background music, ambience, and sound effects only. Storytelling must be visual.
Target aspect ratio: ${aspectRatio}.

${formatInstructions[storyFormatInput] || formatInstructions.story_parable}

${
  personalAngle
    ? `CREATOR PERSONAL ANGLE / REAL-LIFE INPUT (MANDATORY — WEAVE INTO HOOK & TURNING POINT):
"${personalAngle}"`
    : ''
}

ORIGINALITY & VIEWER-VALUE RULES (MANDATORY):
1. Build this film around a specific, non-generic premise and a clear central insight. Do not produce a motivational template with only the topic nouns replaced.
2. Provide a distinct editorial interpretation for this topic. If the creator supplied PERSONAL_ANGLE, use it faithfully. If not, provide an original analytical perspective without pretending it is the creator's lived experience or inventing personal anecdotes.
3. Define concrete viewer value: what a viewer can understand, question, notice, or reconsider after watching.
4. Design a beginning, escalation, meaningful turning point, consequence, and earned ending. Do not reuse a stock sequence such as wake up -> fail -> train -> succeed unless it is genuinely essential to this specific topic.
5. Each scene must advance the argument or character journey. No filler scenes, repeated emotional beats, interchangeable visual descriptions, or repeated outcomes.
6. Use specific objects, environments, cause-and-effect actions, and visual metaphors unique to this topic. Keep the same recurring character and stable art/animation identity; do NOT rotate characters merely to create superficial variety.
7. Each scene moves to a new place and pose because time passes or the story turns (see VISUAL STORYBOARD RULES). Keep camera and composition calm; do not repeat the same location.
8. Use a distinct ending that follows from this film's central insight, not a generic inspirational quote.
9. Avoid generic AI clichés and fabricated facts. For historical/scientific claims, distinguish documented facts from interpretation and include sourceNotes for claims that need verification.
10. Silent film only: meaning must be conveyed through action, staging, visual metaphor, and concise on-screen text; never spoken dialogue or narration.

Global fields:
- musicMood: one of ["melancholic_am", "hopeful_c", "tense_dm", "zen_pentatonic", "motivational_pulse", "epic_orchestral", "emotional_build", "dark_ambient"]
- captionFont: one of ["outfit", "serif", "mono"]
- suggestedVisualTheme: one of ["cinema_noir", "warm_paper", "cyber_blueprint", "vintage_sepia"]

Film-level editorial fields:
- storyPremise: one specific sentence describing this film's unique situation or argument.
- centralInsight: the non-obvious core insight this film develops.
- editorialPerspective: an original analytical interpretation generated for this film; never claim it is the creator's lived experience.
- creatorPerspective: only use the exact PERSONAL_ANGLE supplied by the creator; otherwise return an empty string.
- viewerValue: a concrete takeaway or question the viewer leaves with.
- storyArc: concise beginning, escalation, turningPoint, consequence, ending description.
- sourceNotes: array of factual claims that should be verified, with sourceTitle/sourceUrl/claim; use [] for fictional or purely conceptual stories.

Each scene needs:
- layout: one of ["center_stage", "rule_of_thirds_left", "rule_of_thirds_right", "cinematic_closeup", "wide_establishing"]
- transition: one of ["dip_black", "cross_dissolve", "hard_cut", "light_flash"]
- accentOverride: hex accent color for this scene (e.g. "#38BDF8", "#EF4444", "#F97316", "#E7E5E4")
- visualThemeOverride: use one consistent film theme for every scene; never rotate art style for superficial variety
- headline: punchy 6-11 word sentence
- highlightWord: exact 1-2 word substring inside headline
- subtext: concise 6-12 word supporting line
- durationSec: organic integer between ${sceneCount >= 30 ? '10 and 15' : isLongForm ? '6 and 12' : '4 and 9'}
- sfxCue: one of ["boom", "whoosh", "tick", "chime", "none"]
- cameraZoom: choose purposefully from ["in", "out", "static"] (use "in" for emotional tension/realization, "out" for release/establishing, "static" for quiet stillness).
- storyBeat, visualDescription, locationDetail, atmosphere, lighting, cameraAngle, cameraMove, continuityNotes: fully detail the scene direction. Use expressive cameraAngle (eye_level, low_angle, high_angle) and cameraMove (slow_push_in, pull_back, pan_left, pan_right, tracking, locked_off) motivated by the emotion.
- DAY LABELS: use kitDay values to show real chronological progression. Advance the day whenever the story jumps to a new day/time period; do not repeat the same day for unrelated events. Use meaningful jumps (e.g. DAY 1, DAY 3, DAY 8, DAY 21) when the story supports them. Clips in the same continuous moment may share a day label.
- clips: create as many DISTINCT visual shots as the story needs (normally 2-5; may be more for fast montages). Never pad with filler. Each clip is a separate cut with its own shotType, visualDescription, action, cameraAngle, cameraMove, lighting, composition, focus, durationSec, cameraZoom, transition, sfxCue, audioEvents, and complete StoryKit selections. All clip durations are relative weights fitted to the parent scene timeline. Clip durations must add up approximately to scene durationSec. Do not return an empty clips array.
- audioEvents: array of {soundId, atSec, gain, durationSec?, loop?}; use loop:true and durationSec for continuous ambience only; discrete effects must use loop:false; soundId MUST be an exact id from this library: ${SFX_LIBRARY.filter((entry) => !['footstep','machine','animal_roar','night_insects','rain_ambience','thunder','water','vehicle_pass','fire','gunshot'].includes(entry.id)).map((entry) => entry.id).join(', ')}. Use [] if none.
${KIT_PROMPT_FIELDS}
${STRICT_PROMPT_BLOCK}${STORYBOARD_PROMPT_BLOCK}${extraPrompt}`,
    config: {
      systemInstruction: STRICT_SYSTEM_INSTRUCTION,
      temperature: 0.9,
      responseMimeType: 'application/json',
      maxOutputTokens: 32768,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          storyPremise: { type: Type.STRING },
          centralInsight: { type: Type.STRING },
          creatorPerspective: { type: Type.STRING },
          editorialPerspective: { type: Type.STRING },
          viewerValue: { type: Type.STRING },
          storyArc: { type: Type.OBJECT, properties: { beginning: { type: Type.STRING }, escalation: { type: Type.STRING }, turningPoint: { type: Type.STRING }, consequence: { type: Type.STRING }, ending: { type: Type.STRING } }, required: ['beginning','escalation','turningPoint','consequence','ending'] },
          sourceNotes: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: { claim: { type: Type.STRING }, sourceTitle: { type: Type.STRING }, sourceUrl: { type: Type.STRING } }, required: ['claim','sourceTitle','sourceUrl'] } },
          uniquenessProof: STRICT_UNIQUENESS_SCHEMA,
          accentColor: { type: Type.STRING },
          musicMood: { type: Type.STRING },
          captionFont: { type: Type.STRING },
          suggestedVisualTheme: { type: Type.STRING },
          scenes: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                layout: { type: Type.STRING },
                transition: { type: Type.STRING },
                accentOverride: { type: Type.STRING },
                visualThemeOverride: { type: Type.STRING },
                headline: { type: Type.STRING },
                highlightWord: { type: Type.STRING },
                subtext: { type: Type.STRING },
                durationSec: { type: Type.INTEGER },
                sfxCue: { type: Type.STRING },
                cameraZoom: { type: Type.STRING },
                storyBeat: { type: Type.STRING },
                visualDescription: { type: Type.STRING },
                locationDetail: { type: Type.STRING },
                atmosphere: { type: Type.STRING },
                lighting: { type: Type.STRING },
                cameraAngle: { type: Type.STRING },
                cameraMove: { type: Type.STRING },
                continuityNotes: { type: Type.STRING },
                audioEvents: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: { soundId: { type: Type.STRING }, atSec: { type: Type.NUMBER }, gain: { type: Type.NUMBER }, durationSec: { type: Type.NUMBER }, loop: { type: Type.BOOLEAN } }, required: ['soundId','atSec','gain'] } },
                kitTemplate: { type: Type.STRING },
                    kitScale: { type: Type.NUMBER },
                    kitBand: { type: Type.BOOLEAN },
                    kitCast: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: { character: { type: Type.STRING }, pose: { type: Type.STRING }, face: { type: Type.STRING }, band: { type: Type.BOOLEAN }, prop: { type: Type.STRING }, pos: { type: Type.STRING }, flip: { type: Type.BOOLEAN }, scale: { type: Type.NUMBER } }, required: ['character','pose','face','band','prop','pos','flip','scale'] } },
                    kitDay: { type: Type.STRING },
                    kitVillain: { type: Type.STRING },
                    kitCaption: { type: Type.STRING },
                    kitCaptionPos: { type: Type.STRING },
                    kitSet: { type: Type.STRING },
                kitPose: { type: Type.STRING },
                kitFace: { type: Type.STRING },
                kitFx: { type: Type.ARRAY, items: { type: Type.STRING } },
                kitProp: { type: Type.STRING },
                kitCharacter: { type: Type.STRING },
                kitPos: { type: Type.STRING },
                kitFlip: { type: Type.BOOLEAN },
                clips: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      durationSec: { type: Type.NUMBER },
                      layout: { type: Type.STRING },
                      accentOverride: { type: Type.STRING },
                      visualThemeOverride: { type: Type.STRING },
                      shotType: { type: Type.STRING },
                      visualDescription: { type: Type.STRING },
                      action: { type: Type.STRING },
                      cameraAngle: { type: Type.STRING },
                      cameraMove: { type: Type.STRING },
                      lighting: { type: Type.STRING },
                      composition: { type: Type.STRING },
                      focus: { type: Type.STRING },
                      cameraZoom: { type: Type.STRING },
                      transition: { type: Type.STRING },
                      sfxCue: { type: Type.STRING },
                      audioEvents: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: { soundId: { type: Type.STRING }, atSec: { type: Type.NUMBER }, gain: { type: Type.NUMBER }, durationSec: { type: Type.NUMBER }, loop: { type: Type.BOOLEAN } }, required: ['soundId','atSec','gain'] } },
                      kitTemplate: { type: Type.STRING },
                    kitScale: { type: Type.NUMBER },
                    kitBand: { type: Type.BOOLEAN },
                    kitCast: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: { character: { type: Type.STRING }, pose: { type: Type.STRING }, face: { type: Type.STRING }, band: { type: Type.BOOLEAN }, prop: { type: Type.STRING }, pos: { type: Type.STRING }, flip: { type: Type.BOOLEAN }, scale: { type: Type.NUMBER } }, required: ['character','pose','face','band','prop','pos','flip','scale'] } },
                    kitDay: { type: Type.STRING },
                    kitVillain: { type: Type.STRING },
                    kitCaption: { type: Type.STRING },
                    kitCaptionPos: { type: Type.STRING },
                    kitSet: { type: Type.STRING },
                      kitPose: { type: Type.STRING },
                      kitFace: { type: Type.STRING },
                      kitFx: { type: Type.ARRAY, items: { type: Type.STRING } },
                      kitProp: { type: Type.STRING },
                      kitCharacter: { type: Type.STRING },
                      kitPos: { type: Type.STRING },
                      kitFlip: { type: Type.BOOLEAN },
                    },
                    required: ['durationSec','shotType','visualDescription','action','cameraAngle','cameraMove','lighting','composition','focus','cameraZoom','transition','sfxCue','audioEvents','kitTemplate','kitScale','kitBand','kitCast','kitDay','kitVillain','kitCaption','kitCaptionPos','kitSet','kitPose','kitFace','kitFx','kitProp','kitCharacter','kitPos','kitFlip'],
                  },
                },
              },
              required: [
                'layout',
                'transition',
                'accentOverride',
                'visualThemeOverride',
                'headline',
                'highlightWord',
                'subtext',
                'durationSec',
                'sfxCue',
                'cameraZoom',
                'storyBeat', 'visualDescription', 'locationDetail', 'atmosphere', 'lighting', 'cameraAngle', 'cameraMove', 'continuityNotes', 'audioEvents',
                'kitTemplate','kitScale','kitBand','kitCast','kitDay','kitVillain','kitCaption','kitCaptionPos','kitSet',
                'kitPose',
                'kitFace',
                'kitFx',
                'kitProp',
                'kitCharacter',
                'kitPos',
                'kitFlip',
                'clips',
              ],
            },
          },
        },
        required: ['title', 'storyPremise', 'centralInsight', 'creatorPerspective', 'editorialPerspective', 'viewerValue', 'storyArc', 'sourceNotes', 'uniquenessProof', 'accentColor', 'musicMood', 'captionFont', 'scenes'],
      },
    },
  });

  const modelChain = [primaryModel, ...fallbackModels];
  const generateOnce = async (extraPrompt = '') => {
    for (let i = 0; i < modelChain.length; i++) {
      const m = modelChain[i];
      try {
        return await withRetry(m, () => ai.models.generateContent(buildRequest(m, extraPrompt)));
      } catch (err) {
        if (i === modelChain.length - 1 || !isRetryable(err)) throw err;
        console.warn(`Model "${m}" unavailable; falling back to "${modelChain[i + 1]}".`);
      }
    }
    throw new Error('No model returned a response');
  };
  const safeParse = (t: string): Record<string, any> => { try { return JSON.parse(t) ?? {}; } catch { return {}; } };

  // ---- STRICT GATE: validate -> repair -> reject. Templated / mass-produced / thin JSON never ships. ----
  const strictInput = { sceneCount, storyFormat: storyFormatInput };
  let rawText = ((await generateOnce()).text ?? '{}').trim();
  let parsed = safeParse(rawText);
  const fullCheck = (p: Record<string, any>) => {
    const base = validateStrictFilmJson(p, strictInput);
    const board = validateStoryboard(p, { sceneCount });
    return { ...base, ok: base.ok && board.length === 0, problems: [...base.problems, ...board] };
  };
  let strictCheck = fullCheck(parsed);
  for (let attempt = 1; !strictCheck.ok && attempt <= STRICT_LIMITS.maxRepairAttempts; attempt++) {
    console.warn(`[strict] attempt ${attempt}: ${strictCheck.problems.length} problem(s) found; asking Gemini to repair.`);
    rawText = ((await generateOnce(buildStrictRepairPrompt(strictCheck.problems, rawText))).text ?? '{}').trim();
    parsed = safeParse(rawText);
    strictCheck = fullCheck(parsed);
  }
  if (!strictCheck.ok) {
    console.error('STRICT CHECK FAILED. Gemini output rejected (not templated-safe / not fully detailed):');
    for (const problem of strictCheck.problems) console.error(' - ' + problem);
    console.error('Use a more specific topic or add PERSONAL_ANGLE, then run again.');
    process.exit(2);
  }
  console.log('Strict anti-mass-production + complete-detail check: PASSED');
  const resolvedChar = resolveKitCharacter('hero');
  const resolvedTheme = 'cinema_noir';
  const allowedTransitions = new Set(['dip_black','cross_dissolve','hard_cut','light_flash']);
  const allowedStoryFormats = new Set(['story_parable','historical_case','first_person_diary','contrarian_breakdown','silent_two_perspectives','socratic_dialogue']);


  const generatedScenes = Array.isArray(parsed.scenes)
    ? parsed.scenes.map((s: Record<string, unknown>, idx: number) => ({
        id: `ci-scene-${idx}`,
        kit: kitFromAi({ ...s, kitCharacter: resolvedChar }, idx, resolvedChar),
        layout: ['center_stage','rule_of_thirds_left','rule_of_thirds_right','cinematic_closeup','wide_establishing'].includes(String(s.layout)) ? String(s.layout) : 'center_stage',
        transition: allowedTransitions.has(String(s.transition)) ? String(s.transition) : 'dip_black',
        accentOverride: typeof s.accentOverride === 'string' && /^#[0-9A-Fa-f]{6}$/.test(s.accentOverride) ? s.accentOverride : undefined,
        visualThemeOverride: 'auto',
        headline: String(s.headline || 'Begin in silence.'),
        highlightWord: String(s.highlightWord || ''),
        subtext: String(s.subtext || ''),
        durationSec: Math.max(4, Math.min(16, Number(s.durationSec) || 6)),
        sfxCue: ['none','boom','whoosh','tick','chime'].includes(String(s.sfxCue)) ? String(s.sfxCue) : 'none',
        cameraZoom: (['in', 'out', 'static'].includes(String(s.cameraZoom)) ? String(s.cameraZoom) : 'static') as 'in' | 'out' | 'static',
        storyBeat: String(s.storyBeat || ''),
        visualDescription: String(s.visualDescription || ''),
        locationDetail: String(s.locationDetail || ''),
        atmosphere: String(s.atmosphere || ''),
        lighting: String(s.lighting || ''),
        cameraAngle: String(s.cameraAngle || 'eye_level'),
        cameraMove: String(s.cameraMove || 'slow_push_in'),
        continuityNotes: String(s.continuityNotes || ''),
        audioEvents: collectGeminiAudioEvents(s, Math.max(4, Math.min(16, Number(s.durationSec) || 6))),
        clips: Array.isArray(s.clips) ? (s.clips as Record<string, unknown>[]).slice(0, 100).map((clip, clipIdx) => ({
          durationSec: Math.max(0.5, Number(clip.durationSec) || 1),
          cameraZoom: (['in', 'out', 'static'].includes(String(clip.cameraZoom)) ? String(clip.cameraZoom) : 'static') as 'in' | 'out' | 'static',
          layout: ['center_stage','rule_of_thirds_left','rule_of_thirds_right','cinematic_closeup','wide_establishing'].includes(String(clip.layout)) ? String(clip.layout) as any : /close|tight|macro/i.test(`${clip.shotType || ''} ${clip.composition || ''}`) ? 'cinematic_closeup' : /wide|establishing/i.test(`${clip.shotType || ''} ${clip.composition || ''}`) ? 'wide_establishing' : /left third|left side/i.test(String(clip.composition || '')) ? 'rule_of_thirds_left' : /right third|right side/i.test(String(clip.composition || '')) ? 'rule_of_thirds_right' : undefined,
          accentOverride: typeof clip.accentOverride === 'string' && /^#[0-9A-Fa-f]{6}$/.test(clip.accentOverride) ? clip.accentOverride : undefined,
          visualThemeOverride: undefined,
          transition: allowedTransitions.has(String(clip.transition)) ? String(clip.transition) as any : (clipIdx ? 'cross_dissolve' : 'cross_dissolve'),
          transitionOverlapSec: Math.max(0.45, Number(clip.transitionOverlapSec) || 0),
          shotType: String(clip.shotType || 'medium_shot'),
          visualDescription: String(clip.visualDescription || ''),
          action: String(clip.action || ''),
          cameraAngle: String(clip.cameraAngle || s.cameraAngle || 'eye_level'),
          cameraMove: String(clip.cameraMove || s.cameraMove || 'locked_off'),
          lighting: String(clip.lighting || s.lighting || ''),
          composition: String(clip.composition || ''),
          focus: String(clip.focus || ''),
          sfxCue: ['none','boom','whoosh','tick','chime'].includes(String(clip.sfxCue)) ? String(clip.sfxCue) as any : 'none',
          audioEvents: Array.isArray(clip.audioEvents) ? (clip.audioEvents as Record<string, unknown>[]).slice(0, 100).map((ev) => ({ soundId: String(ev.soundId || ''), atSec: Math.max(0, Number(ev.atSec) || 0), gain: Math.max(0, Math.min(2, Number(ev.gain) || 1)), durationSec: Number.isFinite(Number(ev.durationSec)) ? Math.max(0.1, Number(ev.durationSec)) : undefined, loop: ev.loop === true })).filter((ev) => !!ev.soundId) : [],
          kit: kitFromAi({ ...clip, kitCharacter: resolvedChar }, idx * 8 + clipIdx, resolvedChar),
        })) : [],
      }))
    : [];

  if (maxDurationSec > 0 && generatedScenes.length > 0) {
    const minimumTotal = generatedScenes.length * 4;
    if (minimumTotal > maxDurationSec) throw new Error(`Cannot fit ${generatedScenes.length} scenes into ${maxDurationSec}s; request fewer scenes.`);
    const extras = generatedScenes.map((scene) => Math.max(0, scene.durationSec - 4));
    const extraTotal = extras.reduce((sum, value) => sum + value, 0);
    const availableExtra = maxDurationSec - minimumTotal;
    generatedScenes.forEach((scene, index) => { scene.durationSec = 4 + (extraTotal ? availableExtra * extras[index] / extraTotal : availableExtra / generatedScenes.length); });
  }

  const project = {
    id: `ci-${Date.now()}`,
    title: String(parsed.title || topic),
    storyPremise: String(parsed.storyPremise || ''),
    centralInsight: String(parsed.centralInsight || ''),
    creatorPerspective: personalAngle,
    editorialPerspective: String(parsed.editorialPerspective || parsed.creatorPerspective || ''),
    style: 'short_film' as const,
    viewerValue: String(parsed.viewerValue || ''),
    aspectRatio,
    accentColor:
      typeof parsed.accentColor === 'string' && /^#[0-9A-Fa-f]{6}$/.test(parsed.accentColor)
        ? parsed.accentColor
        : '#F97316',
    musicMood: ['melancholic_am','hopeful_c','tense_dm','zen_pentatonic','motivational_pulse','epic_orchestral','emotional_build','dark_ambient'].includes(process.env.MUSIC_MOOD || '') && process.env.MUSIC_MOOD !== 'auto' ? process.env.MUSIC_MOOD : String(parsed.musicMood || 'melancholic_am'),
    visualTheme: resolvedTheme,
    storyFormat: allowedStoryFormats.has(storyFormatInput) ? storyFormatInput : 'story_parable',
    personalAngle: personalAngle || undefined,
    fps: 24,
    grainIntensity: 0,
    droneEnabled: true,
    character: resolvedChar,
    captionFont: ['outfit', 'serif', 'mono'].includes(String(parsed.captionFont))
      ? String(parsed.captionFont)
      : 'outfit',
    cinemaBars: false,
    showProgressBar: false,
    watermarkText: process.env.WATERMARK_TEXT || '',
    scenes: generatedScenes,
  };

  const outAbs = path.resolve(process.cwd(), outFile);
  const archiveDir = path.resolve(process.cwd(), process.env.ORIGINALITY_ARCHIVE_DIR || 'films/archive');
  const filmJson = { ...project, storyArc: parsed.storyArc || {}, sourceNotes: Array.isArray(parsed.sourceNotes) ? parsed.sourceNotes : [], uniquenessProof: parsed.uniquenessProof, strictValidation: { passed: true, checkedAt: strictCheck.checkedAt } };
  const previousMatches = comparePublishedArchive(filmJson, archiveDir);
  const originalityReport = {
    checkedAgainst: previousMatches.length,
    nearestPreviousFilms: previousMatches,
    note: 'Similarity is a lightweight text-overlap warning, not a plagiarism detector or YouTube policy decision. Archive only your own previously published/approved project JSON files here.',
  };
  const finalJson = { ...filmJson, originalityReport };
  const dup = archiveTooSimilar(previousMatches);
  if (dup.tooSimilar && process.env.ALLOW_SIMILAR_FILMS !== '1') {
    console.error(`REJECTED: too similar to earlier film "${dup.file}" (${Math.round((dup.similarity ?? 0) * 100)}% text overlap). Choose a clearly different story, or set ALLOW_SIMILAR_FILMS=1 only after manual review.`);
    process.exit(3);
  }
  fs.mkdirSync(path.dirname(outAbs), { recursive: true });
  fs.writeFileSync(outAbs, JSON.stringify(finalJson, null, 2), 'utf8');
  // The archive is read-only here. Only creator-approved/published projects should be
  // committed into films/archive; generated drafts must not contaminate future comparisons.
  console.log(`Generated silent-film JSON with ${project.scenes.length} scenes at ${outAbs}`);
  console.log(`Total visual clips: ${project.scenes.reduce((n, scene) => n + (scene.clips?.length || 0), 0)}`);
  console.log(`Editorial premise: ${project.storyPremise}`);
  console.log(`Viewer value: ${project.viewerValue}`);
  if (previousMatches[0]?.similarity >= 0.32) console.warn(`ORIGINALITY WARNING: closest archived film ${previousMatches[0].file} has ${Math.round(previousMatches[0].similarity * 100)}% text overlap. Review and rewrite if the story substance is too similar.`);
  else console.log(`Archive comparison: ${previousMatches.length} previous film(s) checked; no high text overlap detected.`);
  console.log('Reminder: similarity scan is approximate; verify all sourceNotes and make final editorial decisions before publishing.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
