import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';
import { Client, handle_file } from '@gradio/client';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const GEMINI_TEXT_MODEL = process.env.GEMINI_TEXT_MODEL || 'gemini-4-hydrogen';
const GEMINI_TEXT_FALLBACK_MODEL = (process.env.GEMINI_TEXT_FALLBACK_MODEL || '').trim();
// Keep attempts low for interactive requests so users aren't left waiting too long.
const GEMINI_MAX_ATTEMPTS = Math.max(1, Number(process.env.GEMINI_MAX_ATTEMPTS || 3));

function isRetryableGeminiError(err: unknown): boolean {
  const status = (err as { status?: number })?.status;
  if (status === 429 || status === 500 || status === 502 || status === 503 || status === 504) return true;
  const msg = String((err as Error)?.message || err);
  return /UNAVAILABLE|RESOURCE_EXHAUSTED|DEADLINE_EXCEEDED|high demand|ECONNRESET|ETIMEDOUT|fetch failed/i.test(msg);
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
  try {
    return await generateWithRetryOnModel(ai, { ...params, model: GEMINI_TEXT_MODEL });
  } catch (err) {
    if (!GEMINI_TEXT_FALLBACK_MODEL || !isRetryableGeminiError(err)) throw err;
    console.warn(`[gemini] "${GEMINI_TEXT_MODEL}" unavailable, falling back to "${GEMINI_TEXT_FALLBACK_MODEL}"`);
    return await generateWithRetryOnModel(ai, { ...params, model: GEMINI_TEXT_FALLBACK_MODEL });
  }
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
        characterStyle = 'comic_hoodie',
        visualTheme = 'cinema_noir',
        storyFormat = 'story_parable',
        personalAngle = '',
        aiVoiceName = 'Charon',
        rotateStyles = true,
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
          'STORY FORMAT — Confessional 1st-Person Diary: Write as an unfiltered intimate late-night journal entry ("I used to...", "At 2:15 AM I noticed...") that feels deeply human and autobiographical.',
        contrarian_breakdown:
          'STORY FORMAT — Contrarian Essay: Open by dismantling a popular myth or mainstream productivity lie, show the hidden counter-intuitive truth with evidence, and reframe the viewer’s mental model.',
        socratic_dialogue:
          'STORY FORMAT — Inner Socratic Dialogue (Two Voices): Alternate between two distinct voices/perspectives — the Anxious/Reactive Inner Critic (assign voiceOverride "Fenrir" or "Puck") and the Calm Wise Observer (assign voiceOverride "Kore" or "Charon") debating each other scene by scene!',
      };

      const selectedFormatRule =
        formatInstructions[String(storyFormat)] || formatInstructions.story_parable;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Create a minimalist psychological animated ${isLongForm ? 'long-form YouTube film' : 'short film'} script and scene plan about: "${topic.trim()}".
Language for headline, subtext, and narration: ${language}.
Number of scenes: ${clampedScenes}.
Target aspect ratio: ${aspectRatio}.

${selectedFormatRule}

${
  safeAngle
    ? `CREATOR PERSONAL ANGLE / REAL-LIFE INPUT (HIGHEST PRIORITY — WEAVE THIS AUTHENTICALLY INTO THE HOOK AND CORE THESIS):
"${safeAngle}"
Make sure the script genuinely reflects this creator's voice, real observation, or personal example rather than generic AI thoughts.`
    : ''
}

ANTI-MASS-PRODUCTION & HUMAN ORIGINALITY RULES (MANDATORY):
1. NEVER write generic AI clichés (ban phrases like "In today's fast-paced world", "Unlock your potential", "Here is the harsh truth", "At the end of the day", "Delve into"). Write grounded, specific, lived-in human moments with concrete sensory details.
2. NEVER give consecutive scenes the same archetype, background, OR layout. Every cut must feel visually composed like a real director edited it.
3. Vary durationSec organically across scenes to create human pacing (mix crisp 5s hooks with deeper 8-12s reflections — NEVER make every scene the same uniform duration).
4. Evolve the emotional color arc using accentOverride across acts (e.g., cool #38BDF8 or urgent #EF4444 during tension -> warm #F97316, #B45309, or #E7E5E4 during clarity/resolution).

Global fields:
- musicMood: choose the best musical scale from ["melancholic_am", "hopeful_c", "tense_dm", "zen_pentatonic"]
- captionFont: choose best editorial font ["outfit", "serif", "mono"] matching the mood
- suggestedCharacterStyle: choose best lead character style from ["comic_hoodie", "hoodie_hero", "trench_detective", "sketch_pencil", "geometric_astronaut", "silhouette"]
- suggestedVisualTheme: choose best base visual aesthetic from ["cinema_noir", "warm_paper", "cyber_blueprint", "vintage_sepia"]
- suggestedVoice: choose best narrator voice from ["Charon", "Fenrir", "Kore", "Puck", "Zephyr"]

Each scene needs:
- archetype: choose the best visual metaphor from ["phone_glow", "roots_underground", "overthinking_spiral", "lonely_horizon", "comparison_stairs", "minimal_monolith"]
- background: choose the most fitting atmospheric world from ["midnight_void", "moonlit_bedroom", "cyber_city_rain", "crimson_sunset", "dawn_sunrise", "deep_ocean_abyss", "starry_cosmos", "rainy_streetlamp", "misty_pine_forest", "minimal_desk_lamp", "aurora_night", "subway_tunnel", "snowfall_winter", "desert_dunes", "storm_lightning", "library_archive", "zen_temple_mist", "rooftop_overlook", "volcanic_embers"] (vary backgrounds across scenes!)
- layout: camera framing from ["center_stage", "rule_of_thirds_left", "rule_of_thirds_right", "cinematic_closeup", "wide_establishing"] (NEVER repeat the same layout consecutively)
- transition: cut style from ["dip_black", "cross_dissolve", "hard_cut", "light_flash"]
- accentOverride: hex accent color matching this scene's emotion (e.g. "#38BDF8", "#EF4444", "#F97316", "#E7E5E4")
- voiceOverride: "${storyFormat === 'socratic_dialogue' ? 'alternate between contrasting voices from [\"Fenrir\", \"Kore\", \"Puck\", \"Charon\", \"Zephyr\"] across dialogue turns' : 'usually \"auto\", or pick a contrasting voice from [\"Charon\", \"Fenrir\", \"Kore\", \"Puck\", \"Zephyr\"] for dramatic quote/turning-point scenes'}"
- characterStyleOverride: "${rotateStyles ? 'MIXED-MEDIA ROTATION ENABLED: purposefully vary characterStyleOverride across scenes between [\"comic_hoodie\", \"hoodie_hero\", \"sketch_pencil\", \"trench_detective\", \"geometric_astronaut\", \"auto\"] so consecutive acts shift visual texture and never look like one repeated rig' : 'use \"auto\"'}"
- spritePoseId: "${rotateStyles ? 'when using comic_hoodie, pick the best matching pose from [\"standing_pockets\", \"crossed_arms\", \"pointing\", \"back_turn\", \"walking\", \"running\", \"crouching\", \"sitting_zen\", \"rock_thinking\", \"leaning_wall\", \"blue_aura\", \"energy_orb\", \"lying_up\", \"hugging_knees\", \"moon_sit\", \"reading_book\", \"laptop_night\", \"thumbs_thinking\", \"open_hand_stop\", \"moon_cliff_stand\", \"fire_aura\", \"blue_sword\", \"ground_slam\", \"meditation_orbit\"]; otherwise \"auto\"' : 'use \"auto\"'}"
- visualThemeOverride: "${rotateStyles ? 'rotate film aesthetic across acts between [\"auto\", \"cinema_noir\", \"warm_paper\", \"cyber_blueprint\", \"vintage_sepia\"] (e.g. \"warm_paper\" for journal memory beats, \"cyber_blueprint\" for breakdown beats, \"vintage_sepia\" for flashback/historical beats, \"cinema_noir\" for night hooks)' : 'use \"auto\"'}"
- headline: punchy 6-11 word sentence
- highlightWord: exact 1-2 word substring inside headline to highlight in the accent color
- subtext: concise 6-12 word supporting line
- narration: natural, human-sounding spoken voiceover (${clampedScenes >= 30 ? '22-36' : isLongForm ? '16-28' : '10-18'} words). Write like a real person speaking into a quiet microphone: use contractions (don't, you're, it's), short breathing clauses, and natural pauses (commas or "..."). If Bengali, write natural everyday spoken Bengali (চলিত ভাষা), never stiff bookish prose.
- durationSec: organic integer between ${clampedScenes >= 30 ? '10 and 15' : isLongForm ? '6 and 12' : '4 and 9'}
- sfxCue: one of ["boom", "whoosh", "tick", "chime", "none"]
- cameraZoom: one of ["in", "out", "static"]
- characterPose: choose the most human, expressive rig action from ["standing_idle", "walking", "explaining", "thinking", "crossed_arms", "phone_scroll", "sitting_deep", "reaching_up"]
- characterExpression: choose the matching facial expression from ["determined", "calm", "talking", "thoughtful", "sad", "smiling"]
- characterFacing: one of ["center", "left", "right"]`,
        config: {
          systemInstruction:
            'You are an auteur minimalist animated film director crafting deeply human, non-repetitive, policy-safe YouTube video essays with varied visual themes, storytelling structures, and multi-voice pacing.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              accentColor: {
                type: Type.STRING,
                description: 'Hex color like #F97316, #38BDF8, #EF4444, or #B45309',
              },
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

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText);

      const allowedArchetypes = new Set([
        'phone_glow',
        'roots_underground',
        'overthinking_spiral',
        'lonely_horizon',
        'comparison_stairs',
        'minimal_monolith',
      ]);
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
      ]);
      const allowedCharacters = new Set([
        'hoodie_hero',
        'comic_hoodie',
        'trench_detective',
        'sketch_pencil',
        'geometric_astronaut',
        'image_card',
        'silhouette',
      ]);
      const allowedVisualThemes = new Set([
        'cinema_noir',
        'warm_paper',
        'cyber_blueprint',
        'vintage_sepia',
      ]);
      const allowedStoryFormats = new Set([
        'story_parable',
        'historical_case',
        'first_person_diary',
        'contrarian_breakdown',
        'socratic_dialogue',
      ]);
      const allowedVoices = new Set(['Charon', 'Fenrir', 'Kore', 'Puck', 'Zephyr']);
      const allowedFonts = new Set(['outfit', 'serif', 'mono']);
      const allowedPoses = new Set([
        'standing_idle',
        'walking',
        'explaining',
        'thinking',
        'crossed_arms',
        'phone_scroll',
        'sitting_deep',
        'reaching_up',
      ]);
      const allowedExpressions = new Set([
        'determined',
        'calm',
        'talking',
        'thoughtful',
        'sad',
        'smiling',
      ]);
      const allowedFacing = new Set(['center', 'left', 'right']);
      const allowedBackgrounds = new Set([
        'midnight_void',
        'moonlit_bedroom',
        'cyber_city_rain',
        'crimson_sunset',
        'dawn_sunrise',
        'deep_ocean_abyss',
        'starry_cosmos',
        'rainy_streetlamp',
        'misty_pine_forest',
        'minimal_desk_lamp',
        'aurora_night',
        'subway_tunnel',
        'snowfall_winter',
        'desert_dunes',
        'storm_lightning',
        'library_archive',
        'zen_temple_mist',
        'rooftop_overlook',
        'volcanic_embers',
      ]);

      const layoutFallbackCycle = [
        'wide_establishing',
        'rule_of_thirds_left',
        'cinematic_closeup',
        'rule_of_thirds_right',
        'center_stage',
      ];

      const resolvedCharacterStyle =
        characterStyle === 'auto' && allowedCharacters.has(String(parsed.suggestedCharacterStyle))
          ? String(parsed.suggestedCharacterStyle)
          : allowedCharacters.has(String(characterStyle))
          ? String(characterStyle)
          : 'hoodie_hero';

      const resolvedVisualTheme =
        visualTheme === 'auto' && allowedVisualThemes.has(String(parsed.suggestedVisualTheme))
          ? String(parsed.suggestedVisualTheme)
          : allowedVisualThemes.has(String(visualTheme))
          ? String(visualTheme)
          : 'cinema_noir';

      const resolvedAiVoice =
        aiVoiceName === 'auto' && allowedVoices.has(String(parsed.suggestedVoice))
          ? String(parsed.suggestedVoice)
          : allowedVoices.has(String(aiVoiceName))
          ? String(aiVoiceName)
          : 'Charon';

      const resolvedStoryFormat = allowedStoryFormats.has(String(storyFormat))
        ? String(storyFormat)
        : 'story_parable';

      const allowedSpritePoses = new Set([
        'standing_pockets',
        'crossed_arms',
        'pointing',
        'back_turn',
        'walking',
        'running',
        'crouching',
        'sitting_zen',
        'rock_thinking',
        'leaning_wall',
        'blue_aura',
        'energy_orb',
        'lying_up',
        'hugging_knees',
        'moon_sit',
        'reading_book',
        'laptop_night',
        'thumbs_thinking',
        'open_hand_stop',
        'moon_cliff_stand',
        'fire_aura',
        'blue_sword',
        'ground_slam',
        'meditation_orbit',
      ]);

      const charRotationFallback = [
        'comic_hoodie',
        'hoodie_hero',
        'sketch_pencil',
        'comic_hoodie',
        'trench_detective',
      ];
      const themeRotationFallback = [
        'auto',
        'warm_paper',
        'cyber_blueprint',
        'vintage_sepia',
      ];

      const scenes = Array.isArray(parsed.scenes)
        ? parsed.scenes.map((s: Record<string, unknown>, idx: number) => ({
            id: `ai-${Date.now()}-${idx}`,
            archetype: allowedArchetypes.has(String(s.archetype))
              ? String(s.archetype)
              : 'minimal_monolith',
            background: allowedBackgrounds.has(String(s.background))
              ? String(s.background)
              : 'auto',
            layout: allowedLayouts.has(String(s.layout))
              ? String(s.layout)
              : layoutFallbackCycle[idx % layoutFallbackCycle.length],
            transition: allowedTransitions.has(String(s.transition))
              ? String(s.transition)
              : 'dip_black',
            accentOverride:
              typeof s.accentOverride === 'string' && /^#[0-9A-Fa-f]{6}$/.test(s.accentOverride)
                ? s.accentOverride
                : undefined,
            voiceOverride: allowedVoices.has(String(s.voiceOverride))
              ? String(s.voiceOverride)
              : 'auto',
            characterStyleOverride: rotateStyles
              ? allowedCharacters.has(String(s.characterStyleOverride))
                ? String(s.characterStyleOverride)
                : charRotationFallback[idx % charRotationFallback.length]
              : 'auto',
            spritePoseId: allowedSpritePoses.has(String(s.spritePoseId))
              ? String(s.spritePoseId)
              : 'auto',
            visualThemeOverride: rotateStyles
              ? allowedVisualThemes.has(String(s.visualThemeOverride))
                ? String(s.visualThemeOverride)
                : themeRotationFallback[idx % themeRotationFallback.length]
              : 'auto',
            headline: String(s.headline || 'Begin in silence.'),
            highlightWord: String(s.highlightWord || ''),
            subtext: String(s.subtext || ''),
            narration: String(s.narration || s.headline || ''),
            durationSec: Math.max(4, Math.min(16, Number(s.durationSec) || 6)),
            sfxCue: allowedSfx.has(String(s.sfxCue)) ? String(s.sfxCue) : 'whoosh',
            cameraZoom: allowedZoom.has(String(s.cameraZoom)) ? String(s.cameraZoom) : 'in',
            characterPose: allowedPoses.has(String(s.characterPose))
              ? String(s.characterPose)
              : 'standing_idle',
            characterExpression: allowedExpressions.has(String(s.characterExpression))
              ? String(s.characterExpression)
              : 'determined',
            characterFacing: allowedFacing.has(String(s.characterFacing))
              ? String(s.characterFacing)
              : 'center',
          }))
        : [];

      res.json({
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
        aiVoiceName: resolvedAiVoice,
        aiVoiceStyle:
          resolvedStoryFormat === 'first_person_diary'
            ? 'intimate_whisper'
            : resolvedStoryFormat === 'historical_case'
            ? 'warm_documentary'
            : 'natural_human',
        fps: 24,
        grainIntensity: resolvedVisualTheme === 'warm_paper' ? 0.25 : 0.45,
        droneEnabled: true,
        characterStyle: resolvedCharacterStyle,
        characterImageUrl: '/assets/aistudio/file_0000000054e481fab424ac0204e79ddf_4e2ba33e.png',
        captionFont: allowedFonts.has(String(parsed.captionFont))
          ? String(parsed.captionFont)
          : resolvedVisualTheme === 'warm_paper'
          ? 'serif'
          : resolvedVisualTheme === 'cyber_blueprint'
          ? 'mono'
          : 'outfit',
        cinemaBars: resolvedVisualTheme !== 'warm_paper',
        showProgressBar: true,
        watermarkText: '',
        scenes,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to generate film script.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/generate-voiceover', async (req, res) => {
    try {
      const {
        texts,
        scenes,
        voiceName = 'Charon',
        voiceStyle = 'natural_human',
      } = req.body ?? {};

      const sceneInputs: {
        text: string;
        expression?: string;
        archetype?: string;
        voiceName?: string;
      }[] =
        Array.isArray(scenes) && scenes.length > 0
          ? scenes.map((item: Record<string, unknown>) => ({
              text: String(item?.text ?? '').trim(),
              expression: item?.expression ? String(item.expression) : undefined,
              archetype: item?.archetype ? String(item.archetype) : undefined,
              voiceName: item?.voiceName ? String(item.voiceName) : undefined,
            }))
          : Array.isArray(texts)
          ? texts.map((t: unknown) => ({ text: String(t ?? '').trim() }))
          : [];

      if (sceneInputs.length === 0) {
        res.status(400).json({ error: 'Please provide an array of narration texts.' });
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

      const allowedVoices = new Set(['Charon', 'Fenrir', 'Kore', 'Puck', 'Zephyr']);
      const safeVoice = allowedVoices.has(String(voiceName)) ? String(voiceName) : 'Charon';

      const baseStyleMap: Record<string, string> = {
        natural_human:
          'Natural, human close-mic narrator speaking authentically with soft breaths between sentences, subtle pitch inflection, and zero robotic stiffness',
        intimate_whisper:
          'Quiet 2 AM close-microphone voiceover, soft breathy warmth, intimate and personal as if speaking calmly to one close friend',
        warm_documentary:
          'Grounded human video-essayist, warm chest resonance, thoughtful phrasing, natural emphasis on key emotional words',
        conversational:
          'Candid, relaxed everyday human speaker, unscripted conversational cadence, gentle natural pauses and organic flow',
      };

      const emotionMap: Record<string, string> = {
        sad: 'gentle vulnerability, slightly weary and quiet emotional weight',
        thoughtful: 'reflective, unhurried, thinking out loud with natural micro-pauses',
        talking: 'earnest, relatable, conversational warmth',
        determined: 'grounded quiet conviction, steady calm resolve',
        smiling: 'soft hopeful warmth, subtle uplift at the end of phrases',
        calm: 'peaceful stillness, unforced relaxed breathing rhythm',
      };

      const baseStyle = baseStyleMap[String(voiceStyle)] || baseStyleMap.natural_human;

      const shapeNaturalSpeechText = (raw: string, useFlagshipTags: boolean): string => {
        let cleaned = raw.replace(/\s+/g, ' ').replace(/\s*—\s*/g, '... ').trim();
        if (!useFlagshipTags || /<(breath|gasp|laugh)>/.test(cleaned)) {
          return cleaned;
        }
        // Insert at most one subtle natural breath between two sentences for flagship TTS
        const sentences = cleaned.split(/(?<=[.!?।])\s+/);
        if (sentences.length >= 2) {
          cleaned = `${sentences[0]} <breath> ${sentences.slice(1).join(' ')}`;
        }
        return cleaned;
      };

      const clips = await Promise.all(
        sceneInputs.slice(0, 40).map(async (item) => {
          const text = item.text;
          if (!text) return null;

          const sceneVoice =
            item.voiceName && allowedVoices.has(item.voiceName) ? item.voiceName : safeVoice;
          const isBengali = /[\u0980-\u09FF]/.test(text);
          const emotionCue = item.expression && emotionMap[item.expression]
            ? `, conveying ${emotionMap[item.expression]}`
            : '';
          const langCue = isBengali
            ? ', natural fluent native Bengali pronunciation and conversational rhythm'
            : '';
          const dynamicStyle = `${baseStyle}${emotionCue}${langCue}`;

          const synthesizeWithModel = async (modelName: string, useTags: boolean) => {
            const ttsRes = await ai.models.generateContent({
              model: modelName,
              contents: [
                {
                  role: 'user',
                  parts: [
                    {
                      text: shapeNaturalSpeechText(text, useTags),
                      speechMetadata: {
                        style: dynamicStyle,
                      },
                    },
                  ],
                },
              ],
              config: {
                responseModalities: ['AUDIO'],
                speechConfig: {
                  voiceConfig: {
                    prebuiltVoiceConfig: { voiceName: sceneVoice },
                  },
                },
              },
            });
            return ttsRes.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data ?? null;
          };

          try {
            return await synthesizeWithModel('gemini-3.8-flash-tts', true);
          } catch {
            // Fallback to general TTS model without breath tags if needed
            return await synthesizeWithModel('gemini-3.8-flash-lite-tts', false);
          }
        })
      );

      res.json({ clips });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to synthesize voiceover.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/transcribe-audio', async (req, res) => {
    try {
      const { audioBase64, mimeType = 'audio/wav' } = req.body ?? {};
      if (!audioBase64 || typeof audioBase64 !== 'string') {
        res.status(400).json({ error: 'Please provide audio data to transcribe.' });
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

      const response = await ai.models.generateContent({
        model: 'gemini-3.5-transcribe',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: String(mimeType || 'audio/wav'),
                data: audioBase64,
              },
            },
            {
              text: 'Transcribe the exact spoken words in this reference voice clip verbatim in the original spoken language (e.g. Bengali or English). Return only the transcript text with no labels or explanations.',
            },
          ],
        },
      });

      res.json({ transcript: (response.text ?? '').trim() });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to transcribe reference audio.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/f5-tts-clone', async (req, res) => {
    let gradioClient: Client | null = null;
    try {
      const {
        refAudioBase64,
        refAudioMime = 'audio/wav',
        refText = '',
        scenes = [],
        speed = 1.0,
        removeSilence = false,
        crossFadeDuration = 0.15,
      } = req.body ?? {};

      if (!refAudioBase64 || typeof refAudioBase64 !== 'string') {
        res.status(400).json({
          error: 'Please upload or record a 5–15 second reference voice sample first.',
        });
        return;
      }

      const sceneTexts: string[] = Array.isArray(scenes)
        ? scenes.map((s: Record<string, unknown>) => String(s?.text ?? '').trim())
        : [];

      if (sceneTexts.length === 0 || sceneTexts.every((t) => !t)) {
        res.status(400).json({ error: 'Please provide narration text for at least one scene.' });
        return;
      }

      const f5Endpoint = 'SWivid/F5-TTS';
      gradioClient = await Client.connect(f5Endpoint);
      const apiInfo = await gradioClient.view_api();
      const namedEndpoints = apiInfo?.named_endpoints ?? {};
      const endpointNames = Object.keys(namedEndpoints);

      const selectedEndpoint =
        endpointNames.find((name) => name === '/basic_tts' || name === 'basic_tts') ||
        endpointNames.find((name) => name.includes('basic_tts')) ||
        endpointNames.find((name) => name === '/infer' || name.includes('infer')) ||
        endpointNames.find((name) => {
          const params = namedEndpoints[name]?.parameters ?? [];
          const paramNames = params.map((p) => (p.parameter_name || p.label || '').toLowerCase());
          return (
            paramNames.some((n) => n.includes('ref_audio')) &&
            paramNames.some((n) => n.includes('gen_text'))
          );
        });

      if (!selectedEndpoint) {
        res.status(502).json({
          error: `Connected to "${f5Endpoint}", but could not find an F5-TTS /basic_tts endpoint.`,
        });
        return;
      }

      const endpointSchema = namedEndpoints[selectedEndpoint];
      const audioBuffer = Buffer.from(refAudioBase64, 'base64');
      const refBlob = new Blob([audioBuffer], { type: String(refAudioMime || 'audio/wav') });
      const clampedSpeed = Math.max(0.6, Math.min(1.5, Number(speed) || 1.0));
      const clampedCrossFade = Math.max(0, Math.min(0.5, Number(crossFadeDuration) || 0.15));
      const cleanRefText = String(refText || '').trim();

      const buildPayloadForScene = (genText: string): Record<string, unknown> => {
        const payload: Record<string, unknown> = {};
        for (const param of endpointSchema.parameters) {
          const key = param.parameter_name;
          const lower = `${key} ${param.label || ''}`.toLowerCase();
          if (lower.includes('ref_audio') || lower.includes('prompt_audio')) {
            payload[key] = handle_file(refBlob);
          } else if (lower.includes('ref_text') || lower.includes('prompt_text')) {
            payload[key] = cleanRefText;
          } else if (
            lower.includes('gen_text') ||
            lower.includes('target_text') ||
            lower.includes('text_to_generate')
          ) {
            payload[key] = genText;
          } else if (lower.includes('remove_silence')) {
            payload[key] = Boolean(removeSilence);
          } else if (lower.includes('cross_fade')) {
            payload[key] = clampedCrossFade;
          } else if (lower.includes('speed')) {
            payload[key] = clampedSpeed;
          } else if (lower.includes('randomize_seed')) {
            payload[key] = false;
          } else if (lower.includes('seed')) {
            payload[key] = 42;
          } else if (param.parameter_has_default) {
            payload[key] = param.parameter_default;
          }
        }
        return payload;
      };

      const fetchOutputAudioBase64 = async (outputItem: unknown): Promise<string | null> => {
        if (!outputItem) return null;
        if (typeof outputItem === 'string') {
          if (outputItem.startsWith('data:audio')) {
            return outputItem.split(',')[1] || null;
          }
          const resp = await gradioClient!.fetch(outputItem);
          if (!resp.ok) return null;
          const ab = await resp.arrayBuffer();
          return Buffer.from(ab).toString('base64');
        }
        if (typeof outputItem === 'object') {
          const fileObj = outputItem as { url?: string; path?: string };
          const targetUrl = fileObj.url || fileObj.path;
          if (!targetUrl) return null;
          let resolvedUrl = targetUrl;
          if (!resolvedUrl.startsWith('http')) {
            const root = gradioClient?.config?.root || '';
            const prefix = gradioClient?.api_prefix || '';
            resolvedUrl = `${root}${prefix}/file=${resolvedUrl.replace(/^\/+/, '')}`;
          }
          const resp = await gradioClient!.fetch(resolvedUrl);
          if (!resp.ok) return null;
          const ab = await resp.arrayBuffer();
          return Buffer.from(ab).toString('base64');
        }
        return null;
      };

      const clips: (string | null)[] = [];
      let inferredRefText = cleanRefText;

      for (const sceneText of sceneTexts.slice(0, 40)) {
        if (!sceneText) {
          clips.push(null);
          continue;
        }
        const payload = buildPayloadForScene(sceneText);
        const result = await gradioClient.predict(selectedEndpoint, payload);
        const outputArray = Array.isArray(result?.data) ? result.data : [result?.data];
        const base64Wav = await fetchOutputAudioBase64(outputArray[0]);
        clips.push(base64Wav);
        if (!inferredRefText && typeof outputArray[2] === 'string' && outputArray[2].trim()) {
          inferredRefText = outputArray[2].trim();
        }
      }

      res.json({
        clips,
        endpoint: f5Endpoint,
        inferredRefText: inferredRefText || undefined,
      });
    } catch (err) {
      const rawMessage = err instanceof Error ? err.message : String(err);
      const isQuotaOrSleep =
        /quota|gpu|zerogpu|sleeping|queue|429|503|rate|exceeded/i.test(rawMessage);
      const friendlyMessage = isQuotaOrSleep
        ? `Public F5-TTS server is busy or quota-limited (${rawMessage}). Trigger the Kaggle F5-TTS GitHub Workflow and import cloned_voice_pack.json via "Import Kaggle Pack (.json)".`
        : `F5-TTS Voice Clone failed: ${rawMessage}`;
      res.status(502).json({ error: friendlyMessage });
    } finally {
      try {
        gradioClient?.close();
      } catch {
        // ignore close errors
      }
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

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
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
