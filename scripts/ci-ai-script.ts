import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI, Type } from '@google/genai';
import { KIT_PROMPT_FIELDS, kitFromAi, resolveKitCharacter } from '../src/engine/kitPrompt.ts';
import { KIT_CHARACTERS } from '../src/engine/storyKit.ts';

const topic = (process.env.TOPIC || process.argv[2] || '').trim();
const language = 'English';
const sceneCount = Math.max(3, Math.min(40, Number(process.env.SCENE_COUNT || 12)));
const aspectRatio = process.env.ASPECT_RATIO === '9:16' ? '9:16' : '16:9';
const characterInput = process.env.CHARACTER || process.env.CHARACTER_STYLE || 'auto';
const visualThemeInput = process.env.VISUAL_THEME || 'auto';
const storyFormatInput = process.env.STORY_FORMAT || 'story_parable';
const voicePersonaInput = process.env.VOICE_PERSONA || 'auto';
const rotateStyles = process.env.ROTATE_STYLES !== 'false';
const personalAngle = (process.env.PERSONAL_ANGLE || '').trim();
const outFile = process.env.OUT_JSON || 'films/ai-generated.json';
const primaryModel = process.env.GEMINI_SCRIPT_MODEL || 'gemini-4-hydrogen';
const fallbackModels = (process.env.GEMINI_SCRIPT_FALLBACK_MODEL || '').split(',').map((s) => s.trim()).filter(Boolean);
const maxAttempts = Math.max(1, Number(process.env.GEMINI_MAX_ATTEMPTS || 6));

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function isRetryable(err: unknown): boolean {
  const status = (err as { status?: number })?.status;
  if (status === 429 || status === 500 || status === 502 || status === 503 || status === 504) return true;
  const msg = String((err as Error)?.message || err);
  return /UNAVAILABLE|RESOURCE_EXHAUSTED|DEADLINE_EXCEEDED|high demand|ECONNRESET|ETIMEDOUT|fetch failed/i.test(msg);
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
      'STORY FORMAT — Confessional 1st-Person Diary: Write as an unfiltered intimate late-night journal entry ("I used to...", "At 2:15 AM I noticed...") that feels deeply human and autobiographical.',
    contrarian_breakdown:
      'STORY FORMAT — Contrarian Essay: Open by dismantling a popular myth or mainstream productivity lie, show the hidden counter-intuitive truth, and reframe the viewer’s mental model.',
    socratic_dialogue:
      'STORY FORMAT — Inner Socratic Dialogue (Two Voices): Alternate between two distinct voices/perspectives — the Reactive Inner Critic ("Fenrir"/"Puck") and Calm Wise Observer ("Kore"/"Charon") scene by scene.',
  };

  const buildRequest = (model: string) => ({
    model,
    contents: `Create a minimalist psychological animated ${isLongForm ? 'long-form YouTube film' : 'short film'} script and scene plan about: "${topic}".
Language for headline, subtext, and narration: ${language}.
Number of scenes: ${sceneCount}.
Target aspect ratio: ${aspectRatio}.

${formatInstructions[storyFormatInput] || formatInstructions.story_parable}

${
  personalAngle
    ? `CREATOR PERSONAL ANGLE / REAL-LIFE INPUT (MANDATORY — WEAVE INTO HOOK & TURNING POINT):
"${personalAngle}"`
    : ''
}

ANTI-MASS-PRODUCTION & HUMAN ORIGINALITY RULES:
1. Avoid generic AI clichés ("In today's fast-paced world", "Unlock your potential", "Delve into"). Use specific, grounded human sensory moments.
2. NEVER repeat the same kitSet or layout on consecutive scenes.
3. Vary durationSec organically across scenes (mix brisk hooks with slower reflective beats).
4. Shift accentOverride across emotional acts (cool/heavy tones during struggle -> warm amber/ivory during breakthrough).

Global fields:
- musicMood: one of ["melancholic_am", "hopeful_c", "tense_dm", "zen_pentatonic"]
- captionFont: one of ["outfit", "serif", "mono"]
- suggestedCharacter: one of ${JSON.stringify(KIT_CHARACTERS)}
- suggestedVisualTheme: one of ["cinema_noir", "warm_paper", "cyber_blueprint", "vintage_sepia"]
- suggestedVoice: one of ["Charon", "Fenrir", "Kore", "Puck", "Zephyr"]

Each scene needs:
- layout: one of ["center_stage", "rule_of_thirds_left", "rule_of_thirds_right", "cinematic_closeup", "wide_establishing"]
- transition: one of ["dip_black", "cross_dissolve", "hard_cut", "light_flash"]
- accentOverride: hex accent color for this scene (e.g. "#38BDF8", "#EF4444", "#F97316", "#E7E5E4")
- voiceOverride: "${storyFormatInput === 'socratic_dialogue' ? 'alternate between contrasting voices from [\"Fenrir\", \"Kore\", \"Puck\", \"Charon\", \"Zephyr\"]' : 'usually \"auto\", or pick a contrasting voice from [\"Charon\", \"Fenrir\", \"Kore\", \"Puck\", \"Zephyr\"] on turning-point scenes'}"
- visualThemeOverride: "${rotateStyles ? 'rotate film aesthetic across acts between [\"auto\", \"cinema_noir\", \"warm_paper\", \"cyber_blueprint\", \"vintage_sepia\"]' : 'use \"auto\"'}"
- headline: punchy 6-11 word sentence
- highlightWord: exact 1-2 word substring inside headline
- subtext: concise 6-12 word supporting line
- narration: natural human spoken voiceover (${sceneCount >= 30 ? '22-36' : isLongForm ? '16-28' : '10-18'} words). Use conversational contractions, short breathing clauses, and natural pauses (commas or "...").
- durationSec: organic integer between ${sceneCount >= 30 ? '10 and 15' : isLongForm ? '6 and 12' : '4 and 9'}
- sfxCue: one of ["boom", "whoosh", "tick", "chime", "none"]
- cameraZoom: one of ["in", "out", "static"]
${KIT_PROMPT_FIELDS}`,
    config: {
      systemInstruction:
        'You are an auteur minimalist animated film director crafting deeply human, non-repetitive YouTube video essays with varied visual themes, storytelling structures, and multi-voice pacing.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          accentColor: { type: Type.STRING },
          musicMood: { type: Type.STRING },
          captionFont: { type: Type.STRING },
          suggestedCharacter: { type: Type.STRING },
          suggestedVisualTheme: { type: Type.STRING },
          suggestedVoice: { type: Type.STRING },
          scenes: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                layout: { type: Type.STRING },
                transition: { type: Type.STRING },
                accentOverride: { type: Type.STRING },
                voiceOverride: { type: Type.STRING },
                visualThemeOverride: { type: Type.STRING },
                headline: { type: Type.STRING },
                highlightWord: { type: Type.STRING },
                subtext: { type: Type.STRING },
                narration: { type: Type.STRING },
                durationSec: { type: Type.INTEGER },
                sfxCue: { type: Type.STRING },
                cameraZoom: { type: Type.STRING },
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
                'voiceOverride',
                'visualThemeOverride',
                'headline',
                'highlightWord',
                'subtext',
                'narration',
                'durationSec',
                'sfxCue',
                'cameraZoom',
                'kitSet',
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
        required: ['title', 'accentColor', 'musicMood', 'captionFont', 'scenes'],
      },
    },
  });

  let response;
  const modelChain = [primaryModel, ...fallbackModels];
  for (let i = 0; i < modelChain.length; i++) {
    const m = modelChain[i];
    try {
      response = await withRetry(m, () => ai.models.generateContent(buildRequest(m)));
      break;
    } catch (err) {
      if (i === modelChain.length - 1 || !isRetryable(err)) throw err;
      console.warn(`Model "${m}" unavailable; falling back to "${modelChain[i + 1]}".`);
    }
  }
  if (!response) throw new Error('No model returned a response');

  const parsed = JSON.parse((response.text ?? '{}').trim());
  const allowedThemes = new Set(['cinema_noir', 'warm_paper', 'cyber_blueprint', 'vintage_sepia']);
  const allowedVoices = new Set(['Charon', 'Fenrir', 'Kore', 'Puck', 'Zephyr']);

  const resolvedChar = resolveKitCharacter(characterInput === 'auto' ? parsed.suggestedCharacter : characterInput);

  const resolvedTheme =
    visualThemeInput === 'auto' && allowedThemes.has(String(parsed.suggestedVisualTheme))
      ? String(parsed.suggestedVisualTheme)
      : allowedThemes.has(visualThemeInput)
      ? visualThemeInput
      : 'cinema_noir';

  const resolvedVoice =
    voicePersonaInput === 'auto' && allowedVoices.has(String(parsed.suggestedVoice))
      ? String(parsed.suggestedVoice)
      : allowedVoices.has(voicePersonaInput)
      ? voicePersonaInput
      : 'Charon';

  const layoutCycle = [
    'wide_establishing',
    'rule_of_thirds_left',
    'cinematic_closeup',
    'rule_of_thirds_right',
    'center_stage',
  ];
  const project = {
    id: `ci-${Date.now()}`,
    title: String(parsed.title || topic),
    aspectRatio,
    accentColor:
      typeof parsed.accentColor === 'string' && /^#[0-9A-Fa-f]{6}$/.test(parsed.accentColor)
        ? parsed.accentColor
        : '#F97316',
    musicMood: String(parsed.musicMood || 'melancholic_am'),
    visualTheme: resolvedTheme,
    storyFormat: storyFormatInput,
    personalAngle: personalAngle || undefined,
    aiVoiceName: resolvedVoice,
    aiVoiceStyle:
      storyFormatInput === 'first_person_diary'
        ? 'intimate_whisper'
        : storyFormatInput === 'historical_case'
        ? 'warm_documentary'
        : 'natural_human',
    fps: 24,
    grainIntensity: resolvedTheme === 'warm_paper' ? 0.25 : 0.45,
    droneEnabled: true,
    character: resolvedChar,
    captionFont: ['outfit', 'serif', 'mono'].includes(String(parsed.captionFont))
      ? String(parsed.captionFont)
      : 'outfit',
    cinemaBars: resolvedTheme !== 'warm_paper',
    showProgressBar: true,
    watermarkText: process.env.WATERMARK_TEXT || '',
    scenes: Array.isArray(parsed.scenes)
      ? parsed.scenes.map((s: Record<string, unknown>, idx: number) => ({
          id: `ci-scene-${idx}`,
          kit: kitFromAi(s, idx, resolvedChar),
          layout: String(s.layout || layoutCycle[idx % layoutCycle.length]),
          transition: String(s.transition || 'dip_black'),
          accentOverride:
            typeof s.accentOverride === 'string' && /^#[0-9A-Fa-f]{6}$/.test(s.accentOverride)
              ? s.accentOverride
              : undefined,
          voiceOverride: allowedVoices.has(String(s.voiceOverride)) ? String(s.voiceOverride) : 'auto',
          visualThemeOverride: rotateStyles
            ? allowedThemes.has(String(s.visualThemeOverride))
              ? String(s.visualThemeOverride)
              : ['auto', 'warm_paper', 'cyber_blueprint', 'vintage_sepia'][idx % 4]
            : 'auto',
          headline: String(s.headline || 'Begin in silence.'),
          highlightWord: String(s.highlightWord || ''),
          subtext: String(s.subtext || ''),
          narration: String(s.narration || s.headline || ''),
          durationSec: Math.max(4, Math.min(16, Number(s.durationSec) || 6)),
          sfxCue: String(s.sfxCue || 'whoosh'),
          cameraZoom: String(s.cameraZoom || 'in'),
        }))
      : [],
  };

  // never the same set twice in a row
  for (let i = 1; i < project.scenes.length; i++) {
    project.scenes[i].kit = kitFromAi(
      (parsed.scenes as Record<string, unknown>[])[i],
      i,
      resolvedChar,
      project.scenes[i - 1].kit
    );
  }

  const outAbs = path.resolve(process.cwd(), outFile);
  fs.mkdirSync(path.dirname(outAbs), { recursive: true });
  fs.writeFileSync(outAbs, JSON.stringify(project, null, 2), 'utf8');
  console.log(`Generated film JSON with ${project.scenes.length} scenes at ${outAbs}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
