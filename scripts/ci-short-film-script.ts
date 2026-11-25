/**
 * Gemini -> short_film JSON (silent animated short, DISCIPLINE-style).
 *
 * The model only picks storyKit pieces and writes tiny on-screen lines; renderKit() animates them.
 * Output: films/ai-short-film.json (style "short_film"; music + SFX are added later by ci-audio.ts).
 *
 * Env: TOPIC (or argv[2]), GEMINI_API_KEY, SCENE_COUNT (6-16, default 10), ASPECT_RATIO (16:9|9:16),
 *      CHARACTER (hero|girl|...), MUSIC_MOOD (auto|melancholic_am|hopeful_c|tense_dm|zen_pentatonic),
 *      STORY_SHAPE (auto|inner_struggle|dark_humor|symbolic|one_day; auto = random), PERSONAL_ANGLE (optional true detail),
 *      OUT_JSON, GEMINI_SCRIPT_MODEL, GEMINI_SCRIPT_FALLBACK_MODEL, GEMINI_MAX_ATTEMPTS
 */
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI, Type } from '@google/genai';
import { kitFromAi, resolveKitCharacter } from '../src/engine/kitPrompt.ts';
import { KIT_CHARACTERS, KIT_FACES, KIT_FX, KIT_POSES, KIT_PROPS, KIT_SETS } from '../src/engine/storyKit.ts';

const topic = (process.env.TOPIC || process.argv[2] || '').trim();
const sceneCount = Math.max(6, Math.min(16, Number(process.env.SCENE_COUNT || 10)));
const aspectRatio = process.env.ASPECT_RATIO === '9:16' ? '9:16' : '16:9';
const characterInput = process.env.CHARACTER || 'hero';
const musicInput = process.env.MUSIC_MOOD || 'auto';
const outFile = process.env.OUT_JSON || 'films/ai-short-film.json';
const shapeInput = (process.env.STORY_SHAPE || 'auto').trim();
const personalAngle = (process.env.PERSONAL_ANGLE || '').replace(/[\r\n]+/g, ' ').replace(/[<>&]/g, '').trim().slice(0, 500);
const primaryModel = process.env.GEMINI_SCRIPT_MODEL || 'gemini-4-hydrogen';
const fallbackModels = (process.env.GEMINI_SCRIPT_FALLBACK_MODEL || '').split(',').map((s) => s.trim()).filter(Boolean);
const maxAttempts = Math.max(1, Number(process.env.GEMINI_MAX_ATTEMPTS || 6));

const MOODS = ['melancholic_am', 'hopeful_c', 'tense_dm', 'zen_pentatonic'];
const SFX = ['boom', 'whoosh', 'tick', 'chime', 'none'];
const q = (list: readonly string[]) => '[' + list.map((x) => `"${x}"`).join(', ') + ']';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function isRetryable(err: unknown): boolean {
  const status = (err as { status?: number })?.status;
  if (status === 429 || status === 500 || status === 502 || status === 503 || status === 504) return true;
  return /UNAVAILABLE|RESOURCE_EXHAUSTED|DEADLINE_EXCEEDED|high demand|ECONNRESET|ETIMEDOUT|fetch failed/i.test(
    String((err as Error)?.message || err)
  );
}

async function withRetry<T>(label: string, fn: () => Promise<T>): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (!isRetryable(err) || attempt === maxAttempts) break;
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

type Counter = 'day' | 'time' | 'none';
interface Shape {
  label: string;
  counter: Counter;
  band: 'arc' | 'never';
  maxVillain: number;
  captionRatio: number; // max captions = scenes * ratio
  moods: string;
  brief: string;
}

/** Four different story templates, so films from this pipeline do not share one skeleton. */
const SHAPES: Record<string, Shape> = {
  inner_struggle: {
    label: 'Inner struggle',
    counter: 'day',
    band: 'arc',
    maxVillain: 4,
    captionRatio: 0.4,
    moods: 'melancholic_am or hopeful_c',
    brief: `STORY SHAPE: INNER STRUGGLE (a person against their own inner voice).
1. Opening (first 2-3 scenes): the character is stuck in the problem. No headband. Low-energy poses (sleep, sit_phone, slump, hug_knees). Add an inner-voice line (villain), 1-4 words, lowercase and cruel or lazy (e.g. "later.", "not today.", "you can't.").
2. Turning point (1 scene): a quiet decision. A short caption truth, e.g. "Nobody claps at the start.|Do it anyway." Set band=true from here on.
3. Middle (3-6 scenes): effort grows with time. The counter rises: day = "DAY <n>" (e.g. DAY 1, DAY 9, DAY 31, DAY 100), strictly increasing. Active poses (punch, lift, climb, run, push, crouch, stretch), spotlight fx.
4. Ending (last 1-2 scenes): an earned payoff in a wide, warm scene (golden_hour, godrays, sparkles) with a final caption of 5-12 words.
Mood arc: dark/cold fx early (blue_tint, vignette, night, rain), spotlight during effort, warm fx at the end.`,
  },
  dark_humor: {
    label: 'Dark humor',
    counter: 'none',
    band: 'never',
    maxVillain: 0,
    captionRatio: 0.35,
    moods: 'zen_pentatonic or tense_dm (calm music against absurd action is funnier)',
    brief: `STORY SHAPE: DARK HUMOR (deadpan comedy).
The character treats a small everyday problem with total dead-serious calm, and every attempt to solve it gets more absurd. The comedy comes from the straight face (faces: calm, bored, surprised, smirk, tired) and from physical reactions (poses: facepalm, shrug, crossed_arms, fall, stagger, scratch_head, think, sigh, lean_wall, slump).
1. Setup (1-2 scenes): the ordinary problem, shown plainly.
2. Escalation (4-6 scenes): each scene is one more ridiculous attempt; the sight gag is the pose + prop + set (props: coffee, phone, laptop, umbrella, key). Make each attempt visibly different from the last.
3. Punchline (last 1-2 scenes): an ironic twist or a deadpan non-resolution. NO inspirational payoff, NO sunrise, NO motivational ending.
Captions: dry, understated, max 8 words, never explain the joke. No inner-voice (villain) lines. No day counter: leave day = "". band must be false in every scene.
fx: keep it plain (vignette, fade_in, push_in); one sudden strobe/flash/shockwave at the absurd peak is allowed.`,
  },
  symbolic: {
    label: 'Symbolic metaphor',
    counter: 'none',
    band: 'never',
    maxVillain: 0,
    captionRatio: 0.2,
    moods: 'melancholic_am or hopeful_c',
    brief: `STORY SHAPE: SYMBOLIC METAPHOR (one abstract idea turned into a visual journey).
Pick ONE abstract idea inside the topic (for example burnout, procrastination, grief, ambition, fear of starting) and express it purely through symbols, not realistic daily life. No jobs, no office details: use stairs, bridge, lighthouse, corridor, clock_room, cave, mountain, void_spot, elevator, space, underwater, desert, with props like lantern, key, flag, umbrella and fx like fog, rain, snow, stars, aurora, shadow, aura.
1. Opening (1-2 scenes): a lone small figure in a vast, empty place (arms_wide, look_up, stand). One caption that states the idea in a single plain sentence.
2. Journey (4-7 scenes): the character moves through the metaphor: carrying, pushing, dragging (drag, push, trudge, crawl, climb, stagger), meeting an obstacle (guard, cower, kneel), then a small change in the same symbol (a light appears, a door opens, the fog thins).
3. Ending (1-2 scenes): quiet resolution or open question, ideally returning to the opening place, changed (one tiny difference in fx or pose).
Captions: at most 2 in the whole film (opening and ending). No inner-voice lines. No day counter: day = "". band must be false.`,
  },
  one_day: {
    label: 'One day',
    counter: 'time',
    band: 'arc',
    maxVillain: 2,
    captionRatio: 0.3,
    moods: 'hopeful_c or zen_pentatonic',
    brief: `STORY SHAPE: ONE DAY (a single ordinary day with small decisions).
The whole film happens within ONE day. The corner label is a clock time instead of a day count: day = "HH:MM" in 24-hour format (e.g. "06:10", "08:45", "13:00", "23:30"), strictly increasing through the film, one label per scene.
1. Morning (2 scenes): wake up, first small decision (bedroom, kitchen, bathroom, window light).
2. Daytime (3-5 scenes): the places of a normal day (bus_stop, street, office, desk, cafe, park, library, train), where one small choice quietly matters (to start, to skip, to call, to stay). Show exactly one moment of temptation or doubt (an inner-voice villain line, max 2 in the film).
3. Evening (1-2 scenes): the consequence of that one choice, small and human, not dramatic. Set band=true only from the key decision onward.
4. Night (last scene): back in the bedroom or a balcony; a calm closing caption of 4-10 words.
Tone: quiet, observational, specific. Warm_tint/golden_hour in the late afternoon, night/stars at the end.`,
  },
};
const SHAPE_KEYS = Object.keys(SHAPES);
const shapeKey = SHAPE_KEYS.includes(shapeInput) ? shapeInput : SHAPE_KEYS[Math.floor(Math.random() * SHAPE_KEYS.length)];
const shape = SHAPES[shapeKey];

/** When the model repeats a set, swap in another set that still fits the pose (instead of a random one). */
const POSE_SETS: Record<string, string[]> = {
  sleep: ['bedroom', 'attic'],
  lie: ['bedroom', 'hospital', 'field'],
  nod_off: ['desk', 'bus_stop', 'sofa'],
  sit_phone: ['sofa', 'bedroom', 'bus_stop', 'subway'],
  hug_knees: ['void_spot', 'bedroom', 'corridor', 'cave'],
  punch: ['gym', 'boxing_ring', 'dojo'],
  lift: ['gym', 'garage', 'warehouse'],
  climb: ['stairs', 'hill', 'mountain'],
  run: ['street', 'park', 'highway', 'field'],
  look_up: ['hill', 'mountain', 'rooftop', 'balcony'],
  victory: ['hill', 'mountain', 'finish_line', 'podium', 'rooftop'],
  stand: ['mirror_room', 'corridor', 'void_spot', 'street'],
};

/** Keep on-screen text short and safe for the SVG kit. */
const clean = (v: unknown, max: number): string =>
  String(v ?? '')
    .replace(/[\r\n]+/g, ' ')
    .replace(/[<>&]/g, '')
    .trim()
    .slice(0, max);

async function main() {
  const ai = new GoogleGenAI({ apiKey, httpOptions: { apiVersion: 'v1beta' } });
  const character = resolveKitCharacter(characterInput);

  const buildRequest = (model: string) => ({
    model,
    contents: `Write a SILENT animated short film (no narration, no voiceover) about: "${topic}".
It is a dark, minimalist, hand-drawn style film with ONE main character. The story is told only through what the character DOES in each scene plus a few tiny on-screen words. Think: wordless character animation, not a lecture, not an explainer.

Number of scenes: ${sceneCount}. Aspect ratio: ${aspectRatio}. Language of on-screen text: English.

${shape.brief}
${personalAngle ? `\nPERSONAL ANGLE from the creator (this must shape the film): "${personalAngle}"\nUse its concrete specifics (objects, places, habits, feelings) in your scene, prop and caption choices. Do not generalize it into a generic story.\n` : ''}
RULES:
- Show, don't tell. Most scenes have NO caption (empty string). Use at most ${Math.max(2, Math.round(sceneCount * shape.captionRatio))} captions in the whole film.
- villain (inner voice): ${shape.maxVillain > 0 ? `1-4 words, lowercase, at most ${shape.maxVillain} scenes, otherwise ""` : 'always ""'}.
- day (corner label): ${shape.counter === 'day' ? '"DAY <number>", strictly increasing, on scenes where time passes; "" otherwise' : shape.counter === 'time' ? '"HH:MM" 24-hour clock time, strictly increasing, one per scene' : 'always ""'}.
- caption: max 12 words. Use "|" once to split a normal first part from a bold second part, or leave out the "|". Otherwise "".
- No generic AI phrases ("unlock your potential", "in today's world"). Concrete, specific, human.
- Never use the same kitSet in two consecutive scenes. Choose a pose that fits the set (sleep->bedroom, sit_phone->sofa, punch/lift->gym or boxing_ring, climb->stairs/hill/mountain, stand->mirror_room, victory/look_up->hill/mountain/rooftop).
- band (red headband): ${shape.band === 'arc' ? 'false until the decision scene, then true for every later scene' : 'false in every scene'}.
- durationSec: integer 4-8 (brisk in the middle, a little longer for the ending).

Global fields:
- title: a short film title (1-4 words)
- musicMood: one of ${q(MOODS)} (suggested for this story: ${shape.moods})

Per-scene kit fields:
- kitSet: one of ${q(KIT_SETS)}
- kitPose: one of ${q(KIT_POSES)}
- kitFace: one of ${q(KIT_FACES)}
- kitFx: 0-3 of ${q(KIT_FX)}
- kitProp: one of ${q(KIT_PROPS)} ("none" = empty hands)
- kitPos: one of ["left", "center", "right"]
- kitFlip: true to face left, false to face right
- band: boolean (red headband = committed)
- sfxCue: one of ${q(SFX)} (use sparingly: "boom" for a decisive moment, "tick" for time passing, "chime" for the ending)
- cameraZoom: one of ["in", "out", "static"]
Characters available (the main figure is fixed to "${character}"): ${q(KIT_CHARACTERS)}.`,
    config: {
      systemInstruction:
        'You are a minimalist animation director. You write wordless, visual short films with almost no text. Every scene is one clear action.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          musicMood: { type: Type.STRING },
          scenes: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                kitSet: { type: Type.STRING },
                kitPose: { type: Type.STRING },
                kitFace: { type: Type.STRING },
                kitFx: { type: Type.ARRAY, items: { type: Type.STRING } },
                kitProp: { type: Type.STRING },
                kitPos: { type: Type.STRING },
                kitFlip: { type: Type.BOOLEAN },
                band: { type: Type.BOOLEAN },
                day: { type: Type.STRING },
                villain: { type: Type.STRING },
                caption: { type: Type.STRING },
                durationSec: { type: Type.INTEGER },
                sfxCue: { type: Type.STRING },
                cameraZoom: { type: Type.STRING },
              },
              required: [
                'kitSet', 'kitPose', 'kitFace', 'kitFx', 'kitProp', 'kitPos', 'kitFlip',
                'band', 'day', 'villain', 'caption', 'durationSec', 'sfxCue', 'cameraZoom',
              ],
            },
          },
        },
        required: ['title', 'musicMood', 'scenes'],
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
  const raw: Record<string, unknown>[] = Array.isArray(parsed.scenes) ? parsed.scenes : [];
  if (raw.length < 3) throw new Error(`Gemini returned only ${raw.length} scenes; try again.`);

  const mood = musicInput !== 'auto' && MOODS.includes(musicInput)
    ? musicInput
    : MOODS.includes(String(parsed.musicMood)) ? String(parsed.musicMood) : 'melancholic_am';

  let prevKit: ReturnType<typeof kitFromAi> | undefined;
  let lastLabel = 0;
  let sawBand = false;
  let villainCount = 0;
  const picked = raw.slice(0, sceneCount);
  const scenes = picked.map((s, idx) => {
    const input: Record<string, unknown> = { ...s, kitCharacter: character };
    if (prevKit && input.kitSet === prevKit.set) {
      const alt = (POSE_SETS[String(s.kitPose)] || []).find((x) => x !== prevKit!.set && (KIT_SETS as readonly string[]).includes(x));
      if (alt) input.kitSet = alt;
    }
    const kit = kitFromAi(input, idx, character, prevKit);
    kit.pos = kit.pos || 'center';
    if (shape.band === 'arc' && (s.band === true || sawBand)) {
      kit.band = true;
      sawBand = true;
    } else {
      delete (kit as { band?: boolean }).band;
    }

    // corner label (validated per story shape)
    const labelRaw = String(s.day ?? '').trim();
    if (shape.counter === 'day') {
      const m = labelRaw.includes(':') ? null : /(\d{1,4})/.exec(labelRaw);
      if (m && Number(m[1]) > lastLabel) {
        lastLabel = Number(m[1]);
        kit.day = `DAY ${lastLabel}`;
      }
    } else if (shape.counter === 'time') {
      const m = /(\d{1,2})\s*[:.]\s*(\d{2})/.exec(labelRaw);
      if (m) {
        const mins = Number(m[1]) * 60 + Number(m[2]);
        if (Number(m[1]) <= 23 && Number(m[2]) <= 59 && mins > lastLabel) {
          lastLabel = mins;
          kit.day = `${String(Number(m[1])).padStart(2, '0')}:${m[2]}`;
        }
      }
    }

    const villain = clean(s.villain, 28);
    if (villain && villainCount < shape.maxVillain) {
      kit.villain = villain;
      villainCount++;
    }
    const caption = clean(s.caption, 110);
    if (caption) {
      kit.caption = caption;
      kit.captionPos = idx > 0 && idx < picked.length - 1 && kit.set === 'stairs' ? 'top' : 'bottom';
    }
    prevKit = kit;
    return {
      id: `sf-${idx + 1}`,
      kit,
      layout: 'center_stage',
      transition: idx === 0 || idx === picked.length - 1 ? 'dip_black' : 'hard_cut',
      headline: '',
      highlightWord: '',
      subtext: '',
      narration: '',
      durationSec: Math.max(4, Math.min(9, Number(s.durationSec) || 6)),
      sfxCue: SFX.includes(String(s.sfxCue)) ? String(s.sfxCue) : 'none',
      cameraZoom: ['in', 'out', 'static'].includes(String(s.cameraZoom)) ? String(s.cameraZoom) : 'in',
    };
  });

  const maxCaptions = Math.max(2, Math.round(picked.length * shape.captionRatio));
  const capIdx = scenes.map((sc, i) => (sc.kit.caption ? i : -1)).filter((i) => i >= 0);
  if (capIdx.length > maxCaptions) {
    const keep = new Set([...capIdx.slice(0, maxCaptions - 1), capIdx[capIdx.length - 1]]);
    capIdx.forEach((i) => {
      if (!keep.has(i)) delete (scenes[i].kit as { caption?: string }).caption;
    });
  }

  const project = {
    id: `ci-short-${Date.now()}`,
    title: clean(parsed.title, 60) || topic,
    aspectRatio,
    style: 'short_film',
    accentColor: '#ff3b3b',
    musicMood: mood,
    fps: 24,
    grainIntensity: 0,
    droneEnabled: true,
    cinemaBars: false,
    showProgressBar: false,
    character,
    scenes,
  };

  const outAbs = path.resolve(process.cwd(), outFile);
  fs.mkdirSync(path.dirname(outAbs), { recursive: true });
  fs.writeFileSync(outAbs, JSON.stringify(project, null, 2), 'utf8');
  const total = scenes.reduce((a, s) => a + s.durationSec, 0);
  console.log(`Story shape: ${shapeKey} (${shape.label})${personalAngle ? ' + personal angle' : ''}`);
  if (process.env.GITHUB_STEP_SUMMARY) {
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `**${project.title}**: story shape \`${shapeKey}\` (${shape.label}), ${scenes.length} scenes, ${total}s, music \`${mood}\`\n`);
  }
  console.log(`Generated short film "${project.title}": ${scenes.length} scenes, ${total}s, music ${mood} -> ${outAbs}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
