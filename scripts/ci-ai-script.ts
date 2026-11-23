import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI, Type } from '@google/genai';

const topic = (process.env.TOPIC || process.argv[2] || '').trim();
const language = 'English';
const sceneCount = Math.max(3, Math.min(40, Number(process.env.SCENE_COUNT || 12)));
const aspectRatio = process.env.ASPECT_RATIO === '9:16' ? '9:16' : '16:9';
const characterStyleInput = process.env.CHARACTER_STYLE || 'auto';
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
2. NEVER repeat the same archetype, background, or layout on consecutive scenes.
3. Vary durationSec organically across scenes (mix brisk hooks with slower reflective beats).
4. Shift accentOverride across emotional acts (cool/heavy tones during struggle -> warm amber/ivory during breakthrough).

Global fields:
- musicMood: one of ["melancholic_am", "hopeful_c", "tense_dm", "zen_pentatonic"]
- captionFont: one of ["outfit", "serif", "mono"]
- suggestedCharacterStyle: one of ["comic_hoodie", "hoodie_hero", "trench_detective", "sketch_pencil", "geometric_astronaut", "silhouette"]
- suggestedVisualTheme: one of ["cinema_noir", "warm_paper", "cyber_blueprint", "vintage_sepia"]
- suggestedVoice: one of ["Charon", "Fenrir", "Kore", "Puck", "Zephyr"]

Each scene needs:
- archetype: one of ["phone_glow", "roots_underground", "overthinking_spiral", "lonely_horizon", "comparison_stairs", "minimal_monolith"]
- background: vary across scenes from ["midnight_void", "moonlit_bedroom", "cyber_city_rain", "crimson_sunset", "dawn_sunrise", "deep_ocean_abyss", "starry_cosmos", "rainy_streetlamp", "misty_pine_forest", "minimal_desk_lamp", "aurora_night", "subway_tunnel", "snowfall_winter", "desert_dunes", "storm_lightning", "library_archive", "zen_temple_mist", "rooftop_overlook", "volcanic_embers"]
- layout: one of ["center_stage", "rule_of_thirds_left", "rule_of_thirds_right", "cinematic_closeup", "wide_establishing"]
- transition: one of ["dip_black", "cross_dissolve", "hard_cut", "light_flash"]
- accentOverride: hex accent color for this scene (e.g. "#38BDF8", "#EF4444", "#F97316", "#E7E5E4")
- voiceOverride: "${storyFormatInput === 'socratic_dialogue' ? 'alternate between contrasting voices from [\"Fenrir\", \"Kore\", \"Puck\", \"Charon\", \"Zephyr\"]' : 'usually \"auto\", or pick a contrasting voice from [\"Charon\", \"Fenrir\", \"Kore\", \"Puck\", \"Zephyr\"] on turning-point scenes'}"
- characterStyleOverride: "${rotateStyles ? 'rotate characterStyleOverride across scenes between [\"comic_hoodie\", \"hoodie_hero\", \"sketch_pencil\", \"trench_detective\", \"geometric_astronaut\", \"auto\"]' : 'use \"auto\"'}"
- spritePoseId: "${rotateStyles ? 'when using comic_hoodie, pick matching pose from [\"standing_pockets\", \"crossed_arms\", \"pointing\", \"back_turn\", \"walking\", \"running\", \"crouching\", \"sitting_zen\", \"rock_thinking\", \"leaning_wall\", \"blue_aura\", \"energy_orb\", \"lying_up\", \"hugging_knees\", \"moon_sit\", \"reading_book\", \"laptop_night\", \"thumbs_thinking\", \"open_hand_stop\", \"moon_cliff_stand\", \"fire_aura\", \"blue_sword\", \"ground_slam\", \"meditation_orbit\"]; otherwise \"auto\"' : 'use \"auto\"'}"
- visualThemeOverride: "${rotateStyles ? 'rotate film aesthetic across acts between [\"auto\", \"cinema_noir\", \"warm_paper\", \"cyber_blueprint\", \"vintage_sepia\"]' : 'use \"auto\"'}"
- headline: punchy 6-11 word sentence
- highlightWord: exact 1-2 word substring inside headline
- subtext: concise 6-12 word supporting line
- narration: natural human spoken voiceover (${sceneCount >= 30 ? '22-36' : isLongForm ? '16-28' : '10-18'} words). Use conversational contractions, short breathing clauses, and natural pauses (commas or "...").
- durationSec: organic integer between ${sceneCount >= 30 ? '10 and 15' : isLongForm ? '6 and 12' : '4 and 9'}
- sfxCue: one of ["boom", "whoosh", "tick", "chime", "none"]
- cameraZoom: one of ["in", "out", "static"]
- characterPose: one of ["standing_idle", "walking", "explaining", "thinking", "crossed_arms", "phone_scroll", "sitting_deep", "reaching_up"]
- characterExpression: one of ["determined", "calm", "talking", "thoughtful", "sad", "smiling"]
- characterFacing: one of ["center", "left", "right"]`,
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
          suggestedCharacterStyle: { type: Type.STRING },
          suggestedVisualTheme: { type: Type.STRING },
          suggestedVoice: { type: Type.STRING },
          scenes: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                archetype: { type: Type.STRING },
                background: { type: Type.STRING },
                layout: { type: Type.STRING },
                transition: { type: Type.STRING },
                accentOverride: { type: Type.STRING },
                voiceOverride: { type: Type.STRING },
                characterStyleOverride: { type: Type.STRING },
                spritePoseId: { type: Type.STRING },
                visualThemeOverride: { type: Type.STRING },
                headline: { type: Type.STRING },
                highlightWord: { type: Type.STRING },
                subtext: { type: Type.STRING },
                narration: { type: Type.STRING },
                durationSec: { type: Type.INTEGER },
                sfxCue: { type: Type.STRING },
                cameraZoom: { type: Type.STRING },
                characterPose: { type: Type.STRING },
                characterExpression: { type: Type.STRING },
                characterFacing: { type: Type.STRING },
              },
              required: [
                'archetype',
                'background',
                'layout',
                'transition',
                'accentOverride',
                'voiceOverride',
                'characterStyleOverride',
                'spritePoseId',
                'visualThemeOverride',
                'headline',
                'highlightWord',
                'subtext',
                'narration',
                'durationSec',
                'sfxCue',
                'cameraZoom',
                'characterPose',
                'characterExpression',
                'characterFacing',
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
  const allowedChars = new Set([
    'hoodie_hero',
    'comic_hoodie',
    'trench_detective',
    'sketch_pencil',
    'geometric_astronaut',
    'image_card',
    'silhouette',
  ]);
  const allowedThemes = new Set(['cinema_noir', 'warm_paper', 'cyber_blueprint', 'vintage_sepia']);
  const allowedVoices = new Set(['Charon', 'Fenrir', 'Kore', 'Puck', 'Zephyr']);

  const resolvedChar =
    characterStyleInput === 'auto' && allowedChars.has(String(parsed.suggestedCharacterStyle))
      ? String(parsed.suggestedCharacterStyle)
      : allowedChars.has(characterStyleInput)
      ? characterStyleInput
      : 'hoodie_hero';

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
    characterStyle: resolvedChar,
    characterImageUrl: '/assets/aistudio/file_0000000054e481fab424ac0204e79ddf_4e2ba33e.png',
    captionFont: ['outfit', 'serif', 'mono'].includes(String(parsed.captionFont))
      ? String(parsed.captionFont)
      : 'outfit',
    cinemaBars: resolvedTheme !== 'warm_paper',
    showProgressBar: true,
    watermarkText: process.env.WATERMARK_TEXT || '',
    scenes: Array.isArray(parsed.scenes)
      ? parsed.scenes.map((s: Record<string, unknown>, idx: number) => ({
          id: `ci-scene-${idx}`,
          archetype: String(s.archetype || 'minimal_monolith'),
          background: String(s.background || 'auto'),
          layout: String(s.layout || layoutCycle[idx % layoutCycle.length]),
          transition: String(s.transition || 'dip_black'),
          accentOverride:
            typeof s.accentOverride === 'string' && /^#[0-9A-Fa-f]{6}$/.test(s.accentOverride)
              ? s.accentOverride
              : undefined,
          voiceOverride: allowedVoices.has(String(s.voiceOverride)) ? String(s.voiceOverride) : 'auto',
          characterStyleOverride: rotateStyles
            ? allowedChars.has(String(s.characterStyleOverride))
              ? String(s.characterStyleOverride)
              : ['comic_hoodie', 'hoodie_hero', 'sketch_pencil', 'comic_hoodie'][idx % 4]
            : 'auto',
          spritePoseId: s.spritePoseId ? String(s.spritePoseId) : 'auto',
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
          characterPose: String(s.characterPose || 'standing_idle'),
          characterExpression: String(s.characterExpression || 'determined'),
          characterFacing: String(s.characterFacing || 'center'),
        }))
      : [],
  };

  const outAbs = path.resolve(process.cwd(), outFile);
  fs.mkdirSync(path.dirname(outAbs), { recursive: true });
  fs.writeFileSync(outAbs, JSON.stringify(project, null, 2), 'utf8');
  console.log(`Generated film JSON with ${project.scenes.length} scenes at ${outAbs}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
