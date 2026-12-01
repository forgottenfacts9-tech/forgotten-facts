import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';
import { KIT_PROMPT_FIELDS, kitFromAi, resolveKitCharacter } from './src/engine/kitPrompt.ts';
import { SFX_LIBRARY } from './src/engine/sfxSelector.ts';
import {
  STRICT_LIMITS,
  STRICT_PROMPT_BLOCK,
  STRICT_SYSTEM_INSTRUCTION,
  STRICT_UNIQUENESS_SCHEMA,
  archiveTooSimilar,
  buildStrictRepairPrompt,
  validateStrictFilmJson,
} from './src/engine/geminiStrictPolicy.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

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

function compareApprovedArchiveProject(project: Record<string, unknown>) {
  const archiveDir = path.resolve(process.cwd(), process.env.ORIGINALITY_ARCHIVE_DIR || 'films/archive');
  const collect = (value: Record<string, unknown>) => {
    const scenes = Array.isArray(value.scenes) ? value.scenes as Record<string, unknown>[] : [];
    return [value.title, value.storyPremise, value.centralInsight, value.viewerValue,
      ...scenes.flatMap((scene) => [scene.storyBeat, scene.visualDescription, scene.headline,
        ...(Array.isArray(scene.clips) ? (scene.clips as Record<string, unknown>[]).flatMap((clip) => [clip.action, clip.visualDescription]) : [])])]
      .filter((item) => typeof item === 'string').join(' ').toLowerCase();
  };
  const tokens = (value: string) => new Set(value.replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter((w) => w.length > 3));
  const current = tokens(collect(project));
  const matches = fs.existsSync(archiveDir) ? fs.readdirSync(archiveDir).filter((name) => name.endsWith('.json')).slice(0, 300).map((name) => {
    try {
      const previous = JSON.parse(fs.readFileSync(path.join(archiveDir, name), 'utf8')) as Record<string, unknown>;
      const old = tokens(collect(previous));
      let common = 0; for (const token of current) if (old.has(token)) common++;
      return { file: name, similarity: common / Math.max(1, current.size + old.size - common) };
    } catch { return { file: name, similarity: 0 }; }
  }).sort((a, b) => b.similarity - a.similarity).slice(0, 5) : [];
  const result = { ...project, originalityReport: { checkedAgainst: matches.length, nearestPreviousFilms: matches, note: 'Approximate text overlap only; review the actual stories. This is not a monetization guarantee.' } };
  // Approved archive is read-only. Only creator-reviewed/published JSON is manually committed here.
  return result;
}

const GEMINI_TEXT_MODEL = process.env.GEMINI_TEXT_MODEL || 'gemini-3.8-flash';
const GEMINI_TEXT_FALLBACK_MODELS = (process.env.GEMINI_TEXT_FALLBACK_MODEL || 'gemini-3.6-flash,gemini-3.5-flash-lite').split(',').map((v) => v.trim()).filter(Boolean);
// Keep attempts low for interactive requests so users aren't left waiting too long.
const GEMINI_MAX_ATTEMPTS = Math.max(1, Number(process.env.GEMINI_MAX_ATTEMPTS || 3));

function isRetryableGeminiError(err: unknown): boolean {
  const status = (err as { status?: number })?.status;
  if (status === 429 || status === 500 || status === 502 || status === 503 || status === 504) return true;
  const msg = String((err as Error)?.message || err);
  return /UNAVAILABLE|RESOURCE_EXHAUSTED|DEADLINE_EXCEEDED|high demand|ECONNRESET|ETIMEDOUT|fetch failed|NOT_FOUND|MODEL_NOT_FOUND|model.*not found|404/i.test(msg);
}

async function retryGemini<T>(label: string, fn: () => Promise<T>): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 1; attempt <= GEMINI_MAX_ATTEMPTS; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (!isRetryableGeminiError(err) || attempt === GEMINI_MAX_ATTEMPTS) break;
      const delay = Math.min(15_000, 1500 * 2 ** (attempt - 1)) + Math.floor(Math.random() * 500);
      console.warn(`[gemini:${label}] attempt ${attempt}/${GEMINI_MAX_ATTEMPTS} failed, retrying in ${delay}ms`);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
  throw lastErr;
}

type GenerateParams = Parameters<GoogleGenAI['models']['generateContent']>[0];

// Retries a single model's call on transient errors (503/429/etc.).
function generateWithRetryOnModel(ai: GoogleGenAI, params: GenerateParams) {
  return retryGemini(String(params.model), () => ai.models.generateContent(params));
}

// Text generation: retries the primary model, then optionally falls back to another model.
async function generateWithRetry(ai: GoogleGenAI, params: GenerateParams) {
  const models = [GEMINI_TEXT_MODEL, ...GEMINI_TEXT_FALLBACK_MODELS];
  let lastError: unknown;
  for (let i = 0; i < models.length; i++) {
    try {
      return await generateWithRetryOnModel(ai, { ...params, model: models[i] });
    } catch (err) {
      lastError = err;
      if (i === models.length - 1 || !isRetryableGeminiError(err)) throw err;
      console.warn(`[gemini] model "${models[i]}" unavailable; trying "${models[i + 1]}"`);
    }
  }
  throw lastError;
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.post('/api/generate-film', async (req, res) => {
    try {
      const {
        topic,
        aspectRatio = '16:9',
        sceneCount = 4,
        language = 'English',
        storyFormat = 'story_parable',
        personalAngle = '',
      } = req.body ?? {};

      if (!topic || typeof topic !== 'string' || !topic.trim()) {
        res.status(400).json({ error: 'Please provide a film topic.' });
        return;
      }

      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        res.status(500).json({
          error: 'GEMINI_API_KEY is missing. Please configure it in Settings > Secrets.',
        });
        return;
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const clampedScenes = Math.max(3, Math.min(40, Number(sceneCount) || 4));
      const isLongForm = clampedScenes >= 10;
      const safeAngle = typeof personalAngle === 'string' ? personalAngle.trim() : '';

      const formatInstructions: Record<string, string> = {
        story_parable:
          'STORY FORMAT — Narrative Parable: Tell a concrete character-driven micro-story or allegory with a specific time, place, conflict, and unexpected psychological twist.',
        historical_case:
          'STORY FORMAT — Historical / Real Case Study: Anchor every act in real-world psychology experiments, historical turning points, or documented human behavior — zero abstract self-help fluff.',
        first_person_diary:
          'STORY FORMAT — Silent First-Person Visual Diary: tell the story through visible actions, environments, objects, and cinematic visual metaphors. No spoken words.',
        contrarian_breakdown:
          'STORY FORMAT — Contrarian Essay: Open by dismantling a popular myth or mainstream productivity lie, show the hidden counter-intuitive truth with evidence, and reframe the viewer’s mental model.',
        silent_two_perspectives:
          'STORY FORMAT — Silent Two-Perspective Visual Contrast: show opposing perspectives through separate character actions, framing, lighting, and visual metaphors. No dialogue or speech.',
        socratic_dialogue:
          'LEGACY STORY FORMAT — Silent Two-Perspective Visual Contrast. No speech or dialogue.',
      };

      const selectedFormatRule =
        formatInstructions[String(storyFormat)] || formatInstructions.story_parable;

      const genParams: GenerateParams = {
        model: GEMINI_TEXT_MODEL,
        contents: `Create a minimalist psychological animated ${isLongForm ? 'long-form YouTube film' : 'short film'} script and scene plan about: "${topic.trim()}".
Language for on-screen headline and subtext: ${language}.
Number of scenes: ${clampedScenes}.

SILENT FILM RULE (MANDATORY): This film contains NO speech, NO dialogue, NO narration, NO voiceover, NO TTS, and NO spoken words. Do not generate spoken text. Audio is background music, ambience, and sound effects only. Storytelling must be visual.
Target aspect ratio: ${aspectRatio}.

${selectedFormatRule}

${
  safeAngle
    ? `CREATOR PERSONAL ANGLE / REAL-LIFE INPUT (HIGHEST PRIORITY — WEAVE THIS AUTHENTICALLY INTO THE HOOK AND CORE THESIS):
"${safeAngle}"
Make sure the script genuinely reflects this creator's perspective, real observation, or personal example rather than generic AI thoughts.`
    : ''
}

ORIGINALITY & VIEWER-VALUE RULES (MANDATORY):
1. Create a topic-specific premise and non-obvious central insight; do not make a generic motivational template with topic words swapped.
2. Include an original editorialPerspective and a concrete viewer takeaway. creatorPerspective must contain only the supplied PERSONAL_ANGLE; if none is supplied, return an empty string. Never invent personal experiences.
3. Every scene must advance a meaningful cause-and-effect story or argument. Avoid interchangeable scenes, repeated emotional beats, and stock outcomes.
4. Keep the same main character and coherent art direction. Reuse a location when continuity requires it; do not force scene/background changes just to look different.
5. Use specific objects, choices, consequences, and visual metaphors unique to this topic. End with a consequence or insight earned by this story.
6. Avoid generic AI clichés and fabricated facts. Claims about history/science must be listed in sourceNotes for human verification.
7. Silent storytelling only: action, staging, visual metaphor and concise on-screen text; never dialogue or voiceover.

Global fields:
- musicMood: choose the best musical scale from ["melancholic_am", "hopeful_c", "tense_dm", "zen_pentatonic", "motivational_pulse", "epic_orchestral", "emotional_build", "dark_ambient"]
- captionFont: choose best editorial font ["outfit", "serif", "mono"] matching the mood
- editorialPerspective: original analytical interpretation; not the creator's lived experience or spoken narration.
- creatorPerspective: only the exact PERSONAL_ANGLE supplied; otherwise empty string.
- storyPremise, centralInsight, viewerValue, storyArc (beginning/escalation/turningPoint/consequence/ending), sourceNotes (claim/sourceTitle/sourceUrl)

Each scene needs:
- layout: camera framing from ["center_stage", "rule_of_thirds_left", "rule_of_thirds_right", "cinematic_closeup", "wide_establishing"] (NEVER repeat the same layout consecutively)
- transition: cut style from ["dip_black", "cross_dissolve", "hard_cut", "light_flash"]
- accentOverride: hex accent color matching this scene's emotion (e.g. "#38BDF8", "#EF4444", "#F97316", "#E7E5E4")
- visualThemeOverride: use one consistent cinema_noir visual theme for every scene; do not rotate art style
- headline: punchy 6-11 word sentence
- highlightWord: exact 1-2 word substring inside headline to highlight in the accent color
- subtext: concise 6-12 word supporting line
- durationSec: organic integer between ${clampedScenes >= 30 ? '10 and 15' : isLongForm ? '6 and 12' : '4 and 9'}
- sfxCue: one of ["boom", "whoosh", "tick", "chime", "none"]
- cameraZoom: one of ["in", "out", "static"]
- storyBeat: explain the exact narrative purpose of this scene (1-2 sentences).
- visualDescription: detailed visible composition and what the viewer should see (2-4 sentences).
- locationDetail: specific location details that fit the selected StoryKit set.
- atmosphere: emotional/environmental atmosphere.
- lighting: light direction, quality, and color.
- cameraAngle: e.g. eye_level, low_angle, high_angle, overhead, dutch_angle.
- cameraMove: e.g. slow_push_in, pull_back, pan_left, pan_right, tracking, locked_off.
- continuityNotes: preserve character, prop, screen direction and spatial continuity.
- audioEvents: scene-wide sound events {soundId, atSec, gain, durationSec?, loop?}; use loop:true and durationSec only for continuous non-verbal ambience; soundId MUST be an exact id from this library: ${SFX_LIBRARY.filter((entry) => !['footstep','machine','animal_roar','night_insects','rain_ambience','thunder','water','vehicle_pass','fire','gunshot'].includes(entry.id)).map((entry) => entry.id).join(', ')}. Use [] if none.
- clips: create as many DISTINCT visual shots as the story needs (normally 2-5, more for fast montages; maximum 100 per scene). Each clip is a real cut with its own detailed visual direction and StoryKit selections. Clip durations are relative weights fitted to scene durationSec. Do not add filler.
Each clip must include: durationSec, shotType, visualDescription, action, cameraAngle, cameraMove, lighting, composition, focus, cameraZoom, transition, kitTemplate, kitSet, kitPose, kitFace, kitFx, kitProp, kitCharacter, kitPos, kitFlip, kitScale, kitBand, kitCast, kitDay, kitVillain, kitCaption, kitCaptionPos, sfxCue, audioEvents.
For clip audioEvents use {soundId, atSec, gain, durationSec?, loop?}; soundId MUST be one of these exact library IDs: ${SFX_LIBRARY.filter((entry) => !['footstep','machine','animal_roar','night_insects','rain_ambience','thunder','water','vehicle_pass','fire','gunshot'].includes(entry.id)).map((entry) => entry.id).join(', ')}. Use [] if none.
${KIT_PROMPT_FIELDS}
${STRICT_PROMPT_BLOCK}`,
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
              accentColor: {
                type: Type.STRING,
                description: 'Hex color like #F97316, #38BDF8, #EF4444, or #B45309',
              },
              musicMood: { type: Type.STRING },
              captionFont: { type: Type.STRING },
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
                    audioEvents: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: { soundId: { type: Type.STRING }, atSec: { type: Type.NUMBER }, gain: { type: Type.NUMBER }, durationSec: { type: Type.NUMBER }, loop: { type: Type.BOOLEAN } }, required: ['soundId', 'atSec', 'gain'] } },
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
                          audioEvents: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: { soundId: { type: Type.STRING }, atSec: { type: Type.NUMBER }, gain: { type: Type.NUMBER }, durationSec: { type: Type.NUMBER }, loop: { type: Type.BOOLEAN } }, required: ['soundId', 'atSec', 'gain'] } },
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
                    'storyBeat',
                    'visualDescription',
                    'locationDetail',
                    'atmosphere',
                    'lighting',
                    'cameraAngle',
                    'cameraMove',
                    'continuityNotes',
                    'audioEvents',
                    'clips',
                    'kitTemplate','kitScale','kitBand','kitCast','kitDay','kitVillain','kitCaption','kitCaptionPos','kitSet',
                    'kitPose',
                    'kitFace',
                    'kitFx',
                    'kitProp',
                    'kitCharacter',
                    'kitPos',
                    'kitFlip',
                  ],
                },
              },
            },
            required: ['title', 'storyPremise', 'centralInsight', 'creatorPerspective', 'editorialPerspective', 'viewerValue', 'storyArc', 'sourceNotes', 'uniquenessProof', 'accentColor', 'musicMood', 'captionFont', 'scenes'],
          },
        },
      };

      // ---- STRICT GATE: validate, ask Gemini to repair, then reject. Weak/templated output never passes. ----
      let response = await generateWithRetry(ai, genParams);
      let rawText = (response.text ?? '{}').trim();
      const safeParse = (t: string): unknown => { try { return JSON.parse(t); } catch { return null; } };
      let parsed = (safeParse(rawText) ?? {}) as Record<string, any>;
      const strictInput = { sceneCount: clampedScenes, storyFormat: String(storyFormat) };
      let strictCheck = validateStrictFilmJson(parsed, strictInput);
      for (let attempt = 1; !strictCheck.ok && attempt <= STRICT_LIMITS.maxRepairAttempts; attempt++) {
        console.warn(`[strict] attempt ${attempt}: ${strictCheck.problems.length} problem(s); asking Gemini to repair.`);
        response = await generateWithRetry(ai, {
          ...genParams,
          contents: String(genParams.contents) + buildStrictRepairPrompt(strictCheck.problems, rawText),
        });
        rawText = (response.text ?? '{}').trim();
        parsed = (safeParse(rawText) ?? {}) as Record<string, any>;
        strictCheck = validateStrictFilmJson(parsed, strictInput);
      }
      if (!strictCheck.ok) {
        res.status(422).json({
          error: 'Gemini output was rejected by the strict anti-mass-production / complete-detail check. Try a more specific topic or add your personal angle.',
          problems: strictCheck.problems,
        });
        return;
      }

      const allowedSfx = new Set(['none', 'boom', 'whoosh', 'tick', 'chime']);
      const allowedZoom = new Set(['in', 'out', 'static']);
      const allowedLayouts = new Set([
        'center_stage',
        'rule_of_thirds_left',
        'rule_of_thirds_right',
        'cinematic_closeup',
        'wide_establishing',
      ]);
      const allowedTransitions = new Set([
        'dip_black',
        'cross_dissolve',
        'hard_cut',
        'light_flash',
      ]);
      const allowedMusicMoods = new Set([
        'melancholic_am',
        'hopeful_c',
        'tense_dm',
        'zen_pentatonic',
        'motivational_pulse',
        'epic_orchestral',
        'emotional_build',
        'dark_ambient',
      ]);
      const allowedStoryFormats = new Set([
        'story_parable',
        'historical_case',
        'first_person_diary',
        'contrarian_breakdown',
        'silent_two_perspectives',
        'socratic_dialogue',
      ]);
      const allowedFonts = new Set(['outfit', 'serif', 'mono']);
      const resolvedCharacter = resolveKitCharacter('hero');
      const resolvedVisualTheme = 'cinema_noir';

      const resolvedStoryFormat = allowedStoryFormats.has(String(storyFormat))
        ? String(storyFormat)
        : 'story_parable';


      const scenes = Array.isArray(parsed.scenes)
        ? parsed.scenes.map((s: Record<string, unknown>, idx: number) => ({
            id: `ai-${Date.now()}-${idx}`,
            kit: kitFromAi({ ...s, kitCharacter: resolvedCharacter }, idx, resolvedCharacter, undefined),
            layout: allowedLayouts.has(String(s.layout)) ? String(s.layout) : 'center_stage',
            transition: allowedTransitions.has(String(s.transition))
              ? String(s.transition)
              : 'dip_black',
            accentOverride:
              typeof s.accentOverride === 'string' && /^#[0-9A-Fa-f]{6}$/.test(s.accentOverride)
                ? s.accentOverride
                : undefined,
            visualThemeOverride: 'auto',
            headline: String(s.headline || 'Begin in silence.'),
            highlightWord: String(s.highlightWord || ''),
            subtext: String(s.subtext || ''),
            durationSec: Math.max(4, Math.min(16, Number(s.durationSec) || 6)),
            sfxCue: allowedSfx.has(String(s.sfxCue)) ? String(s.sfxCue) : 'none',
            cameraZoom: allowedZoom.has(String(s.cameraZoom)) ? String(s.cameraZoom) : 'in',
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
              kit: kitFromAi({ ...clip, kitCharacter: resolvedCharacter }, idx * 8 + clipIdx, resolvedCharacter),
              cameraZoom: allowedZoom.has(String(clip.cameraZoom)) ? String(clip.cameraZoom) : 'in',
              layout: allowedLayouts.has(String(clip.layout)) ? String(clip.layout) : /close|tight|macro/i.test(`${clip.shotType || ''} ${clip.composition || ''}`) ? 'cinematic_closeup' : /wide|establishing/i.test(`${clip.shotType || ''} ${clip.composition || ''}`) ? 'wide_establishing' : /left third|left side/i.test(String(clip.composition || '')) ? 'rule_of_thirds_left' : /right third|right side/i.test(String(clip.composition || '')) ? 'rule_of_thirds_right' : undefined,
              accentOverride: typeof clip.accentOverride === 'string' && /^#[0-9A-Fa-f]{6}$/.test(clip.accentOverride) ? clip.accentOverride : undefined,
              visualThemeOverride: undefined,
              transition: allowedTransitions.has(String(clip.transition)) ? String(clip.transition) : (clipIdx ? 'hard_cut' : 'dip_black'),
              shotType: String(clip.shotType || 'medium_shot'),
              visualDescription: String(clip.visualDescription || ''),
              action: String(clip.action || ''),
              cameraAngle: String(clip.cameraAngle || 'eye_level'),
              cameraMove: String(clip.cameraMove || 'locked_off'),
              lighting: String(clip.lighting || s.lighting || ''),
              composition: String(clip.composition || ''),
              focus: String(clip.focus || ''),
              sfxCue: allowedSfx.has(String(clip.sfxCue)) ? String(clip.sfxCue) : 'none',
              audioEvents: Array.isArray(clip.audioEvents) ? (clip.audioEvents as Record<string, unknown>[]).slice(0, 100).map((ev) => ({ soundId: String(ev.soundId || ''), atSec: Math.max(0, Number(ev.atSec) || 0), gain: Math.max(0, Math.min(2, Number(ev.gain) || 1)), durationSec: Number.isFinite(Number(ev.durationSec)) ? Math.max(0.1, Number(ev.durationSec)) : undefined, loop: ev.loop === true })).filter((ev) => !!ev.soundId) : [],
            })) : [],
          }))
        : [];
      const generatedProject = {
        id: `film-${Date.now()}`,
        title: String(parsed.title || topic.trim()),
        aspectRatio: aspectRatio === '9:16' ? '9:16' : '16:9',
        accentColor:
          typeof parsed.accentColor === 'string' && /^#[0-9A-Fa-f]{6}$/.test(parsed.accentColor)
            ? parsed.accentColor
            : '#F97316',
        musicMood: allowedMusicMoods.has(String(parsed.musicMood))
          ? String(parsed.musicMood)
          : 'melancholic_am',
        visualTheme: resolvedVisualTheme,
        storyFormat: resolvedStoryFormat,
        personalAngle: safeAngle || undefined,
        storyPremise: String(parsed.storyPremise || ''),
        centralInsight: String(parsed.centralInsight || ''),
        creatorPerspective: safeAngle,
        editorialPerspective: String(parsed.editorialPerspective || ''),
        style: 'short_film',
        viewerValue: String(parsed.viewerValue || ''),
        storyArc: parsed.storyArc || {},
        sourceNotes: Array.isArray(parsed.sourceNotes) ? parsed.sourceNotes : [],
        uniquenessProof: parsed.uniquenessProof,
        strictValidation: { passed: true, checkedAt: strictCheck.checkedAt },
        fps: 24,
        grainIntensity: 0,
        droneEnabled: true,
        character: resolvedCharacter,
        captionFont: allowedFonts.has(String(parsed.captionFont))
          ? String(parsed.captionFont)
          : resolvedVisualTheme === 'warm_paper'
          ? 'serif'
          : resolvedVisualTheme === 'cyber_blueprint'
          ? 'mono'
          : 'outfit',
        cinemaBars: false,
        showProgressBar: false,
        watermarkText: '',
        scenes,
      };
      const auditedProject = compareApprovedArchiveProject(generatedProject);
      const dup = archiveTooSimilar((auditedProject as any).originalityReport?.nearestPreviousFilms);
      if (dup.tooSimilar && process.env.ALLOW_SIMILAR_FILMS !== '1') {
        res.status(409).json({
          error: `Rejected: too similar to your earlier film "${dup.file}" (${Math.round((dup.similarity ?? 0) * 100)}% text overlap). Choose a clearly different topic/story.`,
        });
        return;
      }
      res.json(auditedProject);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to generate film script.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/youtube-metadata', async (req, res) => {
    try {
      const { title = 'Untitled Film', scenes = [], language = 'English' } = req.body ?? {};
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        res.status(500).json({
          error: 'GEMINI_API_KEY is missing. Please configure it in Settings > Secrets.',
        });
        return;
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const sceneSummaries = Array.isArray(scenes)
        ? scenes
            .slice(0, 40)
            .map(
              (s: Record<string, unknown>, idx: number) =>
                `${idx + 1}. ${String(s.headline || '')} (${Number(s.durationSec) || 6}s)`
            )
            .join('\n')
        : '';

      const response = await generateWithRetry(ai, {
        model: GEMINI_TEXT_MODEL,
        contents: `Generate a high-CTR, policy-safe YouTube SEO packaging kit in ${language} for a minimalist animated psychological film titled "${String(title)}".
Scenes:
${sceneSummaries}

Return:
- titles: 3 intriguing, authentic YouTube video titles (no spam/clickbait)
- description: a 2-paragraph YouTube description summarizing the viewer value & reflection
- pinnedComment: 1 thoughtful question to spark genuine viewer comments
- tags: array of 12-15 relevant YouTube search tags`,
        config: {
          systemInstruction:
            'You are a YouTube growth strategist specializing in animated self-improvement and psychological video essays.',
          responseMimeType: 'application/json',
          maxOutputTokens: 32768,
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              titles: { type: Type.ARRAY, items: { type: Type.STRING } },
              description: { type: Type.STRING },
              pinnedComment: { type: Type.STRING },
              tags: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['titles', 'description', 'pinnedComment', 'tags'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json({
        titles: Array.isArray(parsed.titles) ? parsed.titles.map(String) : [],
        description: String(parsed.description || ''),
        pinnedComment: String(parsed.pinnedComment || ''),
        tags: Array.isArray(parsed.tags) ? parsed.tags.map(String) : [],
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to generate YouTube SEO metadata.';
      res.status(500).json({ error: message });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Server startup failed:', err);
  process.exit(1);
});
