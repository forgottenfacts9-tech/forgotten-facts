/**
 * storyKit.ts (v7 — Day One Films Cinematic Edition) — reusable hand-drawn scene kit.
 * Framework-free: renderKit(scene, t, dur) returns an <svg> string for time t (seconds).
 * Characters are skeleton-driven (angles), so a new pose is ~3 lines of data.
 * Variety = set x pose x face x prop x fx x position, usable by any story.
 * Current: 92 sets, 100 poses, 20 faces, 8 characters, 61 fx, 17 props, 44 templates.
 *
 * History: v3 +30 sets/+35 poses/+35 fx; v4 multi-character cast; v5 night/dusk sets;
 *          v6 psychological sets/props/fx + cinematic text; v7 Day One pack (roots_soil,
 *          gaming_room, winter_track, ... + 10 animation poses); Cinematic 2D lighting & camera shots.
 *          renderKit(..., aspect) — '9:16' renders a 304x540 vertical window that follows the character.
 */
export const KIT_SETS = [
  'bedroom', 'sofa', 'stairs', 'street', 'desk', 'hill', 'gym', 'library', 'rooftop', 'forest',
  'beach', 'mirror_room', 'kitchen', 'office', 'void_spot', 'corridor', 'cafe', 'snow', 'clock_room',
  // v3 (+30)
  'skyline', 'subway', 'train', 'bus_stop', 'classroom', 'hospital', 'park', 'bridge', 'desert', 'mountain', 'cave', 'space', 'underwater', 'temple', 'stage', 'boxing_ring', 'bathroom', 'garage', 'attic', 'market', 'highway', 'field', 'castle', 'lab', 'server_room', 'graveyard', 'lighthouse', 'finish_line', 'balcony', 'podium',
  // v4 (+12)
  'airport', 'elevator', 'alley', 'dojo', 'campfire', 'farm', 'arcade', 'waterfall', 'playground', 'warehouse', 'courtroom', 'festival',
  // v5 (+18)
  'harbor', 'observatory', 'treehouse', 'rainy_window', 'noodle_stall', 'platform', 'greenhouse', 'canyon', 'bamboo', 'rice_terrace', 'ruins', 'pier', 'snow_cabin', 'bookshop', 'volcano', 'savanna', 'moon_surface', 'rooftop_garden',
  // v6 Day One (+6)
  'crowd_void', 'abyss_edge', 'thought_spiral', 'dopamine_glow', 'comparison_stairs', 'draft_floor',
  // v7 Day One Complete Pack (+7)
  'roots_soil', 'gaming_room', 'winter_track', 'hallway_whisper', 'mirror_fight', 'self_worth_void', 'hourglass_chamber',
] as const;
export const KIT_POSES = [
  'stand', 'walk', 'run', 'climb', 'trudge', 'punch', 'sit', 'sit_phone', 'hug_knees', 'look_up',
  'sleep', 'wake_slap', 'nod_off', 'meditate', 'kneel', 'jump', 'fall', 'lie', 'reading', 'typing',
  'lift', 'cry', 'facepalm', 'point', 'wave', 'think', 'crossed_arms', 'victory', 'push', 'shrug',
  'crouch', 'dance', 'stretch',
  // v3 (+35)
  'salute', 'sneak', 'jog', 'skip', 'limp', 'crawl', 'handstand', 'cartwheel', 'flip', 'bow', 'clap', 'cheer', 'hands_on_hips', 'phone_call', 'drink', 'yawn', 'scratch_head', 'cower', 'shiver', 'lean_wall', 'kick', 'throw', 'swim', 'levitate', 'balance', 'stagger', 'pray', 'pant', 'guard', 'slump', 'sit_think', 'writing', 'hands_up', 'laugh', 'stomp',
  // v4 (+16)
  'shout', 'thumbs_up', 'arms_wide', 'squat', 'lunge', 'sprint', 'peek', 'lean_back', 'wave_both', 'hands_together', 'point_up', 'drag', 'ready_run', 'tiptoe', 'sigh', 'spin',
  // v6 Day One (+6)
  'burden_walk', 'reach_out', 'break_free', 'drop_knees', 'stand_firm', 'mask_hold',
  // v7 Day One Animations (+10)
  'snooze_hit', 'heavy_bag_trudge', 'fall_and_rise', 'head_shake_no', 'shadow_clash', 'scroll_hypnosis', 'tear_paper', 'step_into_light', 'mirror_stare', 'climb_exhausted',
] as const;
export const KIT_FACES = [
  'calm', 'tired', 'angry', 'sad', 'smile', 'determined', 'sleep', 'surprised', 'scared', 'cry',
  'smirk', 'worried', 'focused', 'sleepy', 'dizzy',
  // v4 (+4)
  'blush', 'excited', 'bored', 'love',
  // v6 Day One (+1)
  'hollow',
] as const;
export const KIT_CHARACTERS = [
  'hero', // original chalk figure
  'girl', 'kid', 'elder', 'rival', 'robot', 'cat', 'coach',
] as const;
export const KIT_FX = [
  'villain', 'speed', 'red_tint', 'blue_tint', 'warm_tint', 'shake', 'flash', 'rain', 'snow', 'stars',
  'fog', 'vignette', 'spotlight', 'lightning', 'push_in', 'glitch', 'grain', 'dust', 'heartbeat', 'letterbox',
  // v3 (+35)
  'embers', 'fireflies', 'confetti', 'petals', 'leaves', 'sparkles', 'smoke', 'meteor', 'aurora', 'godrays', 'lens_flare', 'wind_lines', 'sepia', 'bw', 'green_tint', 'purple_tint', 'golden_hour', 'night', 'zoom_out', 'pan_left', 'pan_right', 'dutch', 'zoom_pulse', 'blur_in', 'chroma', 'vhs', 'scanlines', 'fade_in', 'fade_out', 'iris', 'shockwave', 'speedlines', 'aura', 'shadow', 'strobe',
  // v6 Day One (+6)
  'rim_glow', 'inner_shadow', 'thought_web', 'red_pulse', 'cracks', 'crimson_dust',
] as const;
export const KIT_PROPS = [
  'none', 'phone', 'book', 'laptop', 'dumbbell', 'coffee', 'trophy', 'lantern', 'umbrella', 'flag', 'pencil', 'key',
  // v6 Day One (+5)
  'mask', 'hourglass', 'chain', 'mirror_shard', 'sketchpad',
] as const;

export type KitSet = (typeof KIT_SETS)[number];
export type KitPose = (typeof KIT_POSES)[number];
export type KitFace = (typeof KIT_FACES)[number];
export type KitFx = (typeof KIT_FX)[number];
export type KitProp = (typeof KIT_PROPS)[number];
export type KitCharacter = (typeof KIT_CHARACTERS)[number];

/** Reusable visual/story compositions. Applying a template sets a coherent starting look;
 * users and AI can still override any individual field afterwards. */
export interface KitTemplate {
  id: string;
  label: string;
  description: string;
  set: KitSet;
  pose: KitPose;
  face: KitFace;
  fx: KitFx[];
  prop?: KitProp;
  pos?: 'left' | 'center' | 'right';
  cameraZoom?: 'in' | 'out' | 'static';
}

export const KIT_TEMPLATES: readonly KitTemplate[] = [
  { id: 'cinematic_opening', label: 'Cinematic Opening', description: 'Establish the world and introduce the subject.', set: 'skyline', pose: 'stand', face: 'determined', fx: ['golden_hour', 'letterbox'], pos: 'center', cameraZoom: 'out' },
  { id: 'wide_establishing', label: 'Wide Establishing Shot', description: 'A broad location shot before the action.', set: 'mountain', pose: 'look_up', face: 'calm', fx: ['godrays', 'dust'], pos: 'center', cameraZoom: 'out' },
  { id: 'dramatic_closeup', label: 'Dramatic Close-up', description: 'Emotional reaction with a focused camera.', set: 'void_spot', pose: 'think', face: 'focused', fx: ['vignette', 'spotlight'], pos: 'center', cameraZoom: 'in' },
  { id: 'documentary_interview', label: 'Documentary Interview', description: 'Calm presenter framing for explanation.', set: 'office', pose: 'point', face: 'calm', fx: ['grain'], prop: 'none', pos: 'left', cameraZoom: 'static' },
  { id: 'historical_reenactment', label: 'Historical Reenactment', description: 'Old-world atmosphere and period mood.', set: 'castle', pose: 'stand', face: 'determined', fx: ['sepia', 'dust'], prop: 'lantern', cameraZoom: 'static' },
  { id: 'mystery_reveal', label: 'Mystery Reveal', description: 'A hidden clue emerges from darkness.', set: 'corridor', pose: 'peek', face: 'surprised', fx: ['night', 'fog', 'spotlight'], prop: 'key', cameraZoom: 'in' },
  { id: 'investigation', label: 'Investigation', description: 'Searching for evidence or connecting clues.', set: 'library', pose: 'reading', face: 'focused', fx: ['vignette'], prop: 'book', cameraZoom: 'in' },
  { id: 'success_moment', label: 'Success Moment', description: 'A breakthrough or achievement.', set: 'podium', pose: 'victory', face: 'excited', fx: ['confetti', 'golden_hour', 'sparkles'], prop: 'trophy', cameraZoom: 'in' },
  { id: 'failure_low_point', label: 'Failure / Low Point', description: 'A quiet setback or disappointment.', set: 'bedroom', pose: 'slump', face: 'sad', fx: ['rain', 'blue_tint', 'vignette'], cameraZoom: 'static' },
  { id: 'training_montage', label: 'Training Montage', description: 'Effort, repetition and physical progress.', set: 'gym', pose: 'lift', face: 'determined', fx: ['speedlines', 'dust'], prop: 'dumbbell', cameraZoom: 'in' },
  { id: 'running_action', label: 'Running Action', description: 'Fast movement through a location.', set: 'street', pose: 'sprint', face: 'determined', fx: ['speed', 'speedlines', 'shake'], cameraZoom: 'out' },
  { id: 'fight_scene', label: 'Fight Scene', description: 'Combat-ready pose and impact energy.', set: 'boxing_ring', pose: 'punch', face: 'angry', fx: ['shake', 'flash', 'speedlines'], cameraZoom: 'in' },
  { id: 'suspense_night', label: 'Suspense at Night', description: 'Dark scene with uneasy atmosphere.', set: 'alley', pose: 'sneak', face: 'scared', fx: ['night', 'fog', 'vignette'], cameraZoom: 'in' },
  { id: 'storm_scene', label: 'Storm Scene', description: 'Rain, wind and lightning drama.', set: 'rooftop', pose: 'cower', face: 'worried', fx: ['rain', 'lightning', 'wind_lines'], cameraZoom: 'static' },
  { id: 'nature_exploration', label: 'Nature Exploration', description: 'Discovering a forest or wild landscape.', set: 'forest', pose: 'look_up', face: 'surprised', fx: ['fireflies', 'godrays', 'leaves'], cameraZoom: 'out' },
  { id: 'animal_encounter', label: 'Animal Encounter', description: 'A character notices an animal.', set: 'farm', pose: 'crouch', face: 'surprised', fx: ['dust'], cameraZoom: 'in' },
  { id: 'ocean_discovery', label: 'Ocean Discovery', description: 'Underwater discovery or exploration.', set: 'underwater', pose: 'swim', face: 'excited', fx: ['sparkles', 'blue_tint'], cameraZoom: 'out' },
  { id: 'space_science', label: 'Space / Science', description: 'Scientific or cosmic explanation.', set: 'space', pose: 'point_up', face: 'focused', fx: ['stars', 'aurora', 'glitch'], cameraZoom: 'out' },
  { id: 'technology_lab', label: 'Technology Lab', description: 'A technical demonstration or discovery.', set: 'lab', pose: 'typing', face: 'focused', fx: ['blue_tint', 'scanlines'], prop: 'laptop', cameraZoom: 'in' },
  { id: 'city_life', label: 'City Life', description: 'Everyday urban environment.', set: 'street', pose: 'walk', face: 'calm', fx: ['grain'], cameraZoom: 'static' },
  { id: 'travel_journey', label: 'Travel Journey', description: 'A character setting out on a journey.', set: 'train', pose: 'wave', face: 'excited', fx: ['golden_hour'], prop: 'flag', cameraZoom: 'out' },
  { id: 'conversation', label: 'Conversation', description: 'Two characters facing each other.', set: 'cafe', pose: 'sit', face: 'calm', fx: [], prop: 'coffee', pos: 'left', cameraZoom: 'static' },
  { id: 'argument', label: 'Argument', description: 'A tense disagreement between characters.', set: 'courtroom', pose: 'shout', face: 'angry', fx: ['shake', 'red_tint'], pos: 'right', cameraZoom: 'in' },
  { id: 'reflection', label: 'Quiet Reflection', description: 'A thoughtful pause or internal monologue.', set: 'rooftop', pose: 'sit_think', face: 'worried', fx: ['night', 'stars'], cameraZoom: 'in' },
  { id: 'emotional_cry', label: 'Emotional Moment', description: 'A vulnerable emotional reaction.', set: 'bedroom', pose: 'cry', face: 'cry', fx: ['rain', 'blue_tint', 'vignette'], cameraZoom: 'in' },
  { id: 'celebration', label: 'Celebration', description: 'A joyful group celebration.', set: 'festival', pose: 'dance', face: 'excited', fx: ['confetti', 'sparkles'], cameraZoom: 'out' },
  { id: 'flashback', label: 'Flashback', description: 'A memory or past event.', set: 'clock_room', pose: 'look_up', face: 'sleepy', fx: ['sepia', 'grain', 'blur_in'], cameraZoom: 'static' },
  { id: 'dream_sequence', label: 'Dream Sequence', description: 'Surreal or dreamlike visual beat.', set: 'void_spot', pose: 'levitate', face: 'surprised', fx: ['stars', 'purple_tint', 'sparkles'], cameraZoom: 'in' },
  { id: 'danger_escape', label: 'Danger / Escape', description: 'Urgent escape from a threat.', set: 'cave', pose: 'run', face: 'scared', fx: ['shake', 'speed', 'dust'], cameraZoom: 'out' },
  { id: 'heroic_reveal', label: 'Heroic Reveal', description: 'A confident character reveal.', set: 'stage', pose: 'arms_wide', face: 'determined', fx: ['spotlight', 'lens_flare', 'embers'], cameraZoom: 'in' },
  { id: 'final_lesson', label: 'Final Lesson', description: 'A clear concluding message or takeaway.', set: 'hill', pose: 'point', face: 'smile', fx: ['golden_hour', 'godrays'], cameraZoom: 'in' },
  { id: 'ending_silhouette', label: 'Ending Silhouette', description: 'A calm cinematic closing shot.', set: 'beach', pose: 'stand', face: 'calm', fx: ['golden_hour', 'letterbox', 'vignette'], cameraZoom: 'out' },
  { id: 'overthinking_spiral', label: 'Overthinking Spiral', description: 'Caught inside a spinning loop of red thoughts.', set: 'thought_spiral', pose: 'hug_knees', face: 'hollow', fx: ['thought_web', 'red_pulse', 'vignette'], pos: 'center', cameraZoom: 'in' },
  { id: 'loneliness_crowd', label: 'Alone in a Crowd', description: 'Surrounded by shadows yet completely unseen.', set: 'crowd_void', pose: 'mask_hold', face: 'sad', fx: ['rim_glow', 'spotlight', 'vignette'], prop: 'mask', pos: 'center', cameraZoom: 'static' },
  { id: 'comparison_trap', label: 'Comparison Trap', description: 'Watching others on pedestals from the dark floor.', set: 'comparison_stairs', pose: 'burden_walk', face: 'tired', fx: ['inner_shadow', 'vignette'], pos: 'center', cameraZoom: 'static' },
  { id: 'dopamine_prison', label: 'Dopamine / Phone Trap', description: 'Consumed by the cold blue glow late at night.', set: 'dopamine_glow', pose: 'sit_phone', face: 'hollow', fx: ['blue_tint', 'scanlines', 'vignette'], prop: 'chain', pos: 'left', cameraZoom: 'in' },
  { id: 'perfectionism_drafts', label: 'Perfectionism Paralysis', description: 'Surrounded by discarded pages in the dark.', set: 'draft_floor', pose: 'drop_knees', face: 'worried', fx: ['cracks', 'rim_glow', 'vignette'], prop: 'sketchpad', pos: 'center', cameraZoom: 'in' },
  { id: 'self_respect_stand', label: 'Self-Respect Breakthrough', description: 'Breaking free and standing firm against inner doubt.', set: 'abyss_edge', pose: 'break_free', face: 'determined', fx: ['inner_shadow', 'cracks', 'crimson_dust', 'rim_glow'], pos: 'center', cameraZoom: 'out' },
  { id: 'roots_underground', label: 'Roots Underground', description: 'Slow unseen growth beneath the surface.', set: 'roots_soil', pose: 'stand_firm', face: 'determined', fx: ['dust', 'vignette'], pos: 'center', cameraZoom: 'out' },
  { id: 'heavy_later_bag', label: 'Stop Saying Later', description: 'Carrying the heavy weight of procrastination.', set: 'street', pose: 'heavy_bag_trudge', face: 'tired', fx: ['night', 'rain', 'vignette'], pos: 'left', cameraZoom: 'in' },
  { id: 'winter_arc_grind', label: 'Winter Arc', description: 'Falling and rising alone in the freezing cold.', set: 'winter_track', pose: 'fall_and_rise', face: 'determined', fx: ['snow', 'wind_lines', 'vignette'], pos: 'center', cameraZoom: 'in' },
  { id: 'gaming_dopamine', label: 'Gaming / Brain Fried', description: 'Trapped in glowing neon screen hours.', set: 'gaming_room', pose: 'scroll_hypnosis', face: 'hollow', fx: ['scanlines', 'blue_tint', 'vignette'], pos: 'left', cameraZoom: 'in' },
  { id: 'final_shadow_fight', label: 'Final Fight', description: 'Confronting the inner red-eyed shadow.', set: 'mirror_fight', pose: 'shadow_clash', face: 'angry', fx: ['villain', 'cracks', 'shake', 'red_pulse'], pos: 'left', cameraZoom: 'in' },
  { id: 'time_running_out', label: 'Hourglass Time', description: 'Facing the relentless sand of lost time.', set: 'hourglass_chamber', pose: 'look_up', face: 'worried', fx: ['spotlight', 'vignette'], pos: 'left', cameraZoom: 'in' },
] as const;

export function getKitTemplate(id: string): KitTemplate | undefined {
  return KIT_TEMPLATES.find((template) => template.id === id);
}

/** An additional character standing in the same scene (see KitSceneInput.cast). */
export interface KitCastMember {
  character: KitCharacter;
  pose?: KitPose; // default 'stand'
  face?: KitFace;
  band?: boolean;
  prop?: KitProp; // omit = pose default
  pos?: 'left' | 'center' | 'right' | number; // number = x in 0..960
  flip?: boolean;
  scale?: number;
}

/** Unit shown for the corner day label. 'auto' = DAY up to 14, WEEK up to 90, then MONTH. */
export type KitDayUnit = 'day' | 'week' | 'month' | 'auto';
/** 16:9 = full widescreen frame (960x540). 9:16 = vertical Shorts window (304x540) that follows the character. */
export type KitAspect = '16:9' | '9:16';
export const KIT_VERTICAL_W = 304;
/** "DAY 47" -> "WEEK 7" / "MONTH 2" (rounded up). Labels that are not "DAY n" are returned unchanged. */
export function formatKitDay(day: string | undefined, unit: KitDayUnit = 'auto'): string {
  if (!day) return '';
  const m = /^\s*day\s*[:#-]?\s*(\d+)\s*$/i.exec(day);
  if (!m) return day;
  const n = parseInt(m[1], 10);
  const u: KitDayUnit = unit === 'auto' ? (n <= 14 ? 'day' : n <= 90 ? 'week' : 'month') : unit;
  if (u === 'week') return `WEEK ${Math.max(1, Math.ceil(n / 7))}`;
  if (u === 'month') return `MONTH ${Math.max(1, Math.ceil(n / 30))}`;
  return `DAY ${n}`;
}

export type KitShot = 'wide' | 'medium' | 'closeup' | 'dramatic';

export interface KitSceneInput {
  set: KitSet;
  shot?: KitShot;
  blurBg?: boolean;
  pose: KitPose;
  character?: KitCharacter; // main figure, default 'hero'
  cast?: KitCastMember[]; // extra characters drawn in the same scene
  face?: KitFace;
  band?: boolean; // red headband = committed look
  noChar?: boolean; // title / outro card: no character on screen
  title?: string; // big title with red underline (outro card); caption lines are shown beneath it
  fx?: KitFx[];
  prop?: KitProp; // omit = pose default, 'none' = no prop
  pos?: 'left' | 'center' | 'right';
  flip?: boolean; // face left
  scale?: number; // character size, 1 = normal
  day?: string; // "DAY 47" (shown as WEEK 7 / MONTH 2 per dayUnit)
  dayUnit?: KitDayUnit; // default 'auto'
  villain?: string; // optional silent on-screen thought caption
  caption?: string; // short; "|" bolds the second part
  captionPos?: 'top' | 'bottom';
}

type Pt = [number, number];
const E = '#e9e5d6', FAR = '#bdb8a6', R = '#ff3b3b', K = '#17171b';
const CF = "'Comic Sans MS','Chalkboard SE','Comic Neue',cursive";
const SF = "system-ui,-apple-system,'Segoe UI',sans-serif";
const CF2 = "'Fredoka','Baloo 2','Nunito','Arial Rounded MT Bold','Trebuchet MS',system-ui,sans-serif";
const S = Math.sin, C = Math.cos, A = Math.abs;
const cl = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const rnd = (i: number, k = 1) => { const x = S(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
const f1 = (n: number) => n.toFixed(1);
const L = (a: number, b: number, c: number, d: number, w = 14, col = E) =>
  `<line x1="${f1(a)}" y1="${f1(b)}" x2="${f1(c)}" y2="${f1(d)}" stroke="${col}" stroke-width="${w}" stroke-linecap="round"/>`;
const rect = (x: number, y: number, w: number, h: number, fill: string, stroke = 'none', sw = 2, rx = 0) =>
  `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" rx="${rx}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
const circ = (x: number, y: number, r: number, fill: string, op = 1) =>
  `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}" fill="${fill}" opacity="${op}"/>`;
const dot = (x: number, y: number, r = 3) => `<circle cx="${f1(x)}" cy="${f1(y)}" r="${r}" fill="${K}"/>`;
const arc = (d: string, col = K, w = 3) => `<path d="${d}" stroke="${col}" stroke-width="${w}" fill="none" stroke-linecap="round"/>`;
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// ---- v3 helpers
const ro = (x: number, y: number, w: number, h: number, fill: string, op: number, rx = 0) =>
  `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" rx="${rx}" fill="${fill}" opacity="${op.toFixed(2)}"/>`;
const ell = (cx: number, cy: number, rx: number, ry: number, fill: string, op = 1) =>
  `<ellipse cx="${f1(cx)}" cy="${f1(cy)}" rx="${f1(rx)}" ry="${f1(ry)}" fill="${fill}" opacity="${op.toFixed(2)}"/>`;
const poly = (pts: Pt[], fill: string, op = 1, stroke = 'none', sw = 2) =>
  `<polygon points="${pts.map((p) => f1(p[0]) + ',' + f1(p[1])).join(' ')}" fill="${fill}" opacity="${op.toFixed(2)}" stroke="${stroke}" stroke-width="${sw}"/>`;
const txt = (x: number, y: number, s: string, size: number, fill: string, anchor = 'middle', font = SF) =>
  `<text x="${f1(x)}" y="${f1(y)}" fill="${fill}" font-size="${size}" text-anchor="${anchor}" font-family="${font}">${esc(s)}</text>`;
const mod = (a: number, n: number) => ((a % n) + n) % n;
const sitLegs = (seat: boolean): [[number, number], [number, number]] => (seat ? [[88, 4], [90, 6]] : [[86, 88], [82, 84]]);

const DEFS = `<defs>
<filter id="kredglow" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="0" stdDeviation="7" flood-color="#ff2b2b" flood-opacity="0.72"/></filter>
<filter id="ktextshadow" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="3" stdDeviation="5" flood-color="#000000" flood-opacity="0.9"/></filter>
<linearGradient id="kchar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#14161e"/><stop offset=".6" stop-color="#0a0b10"/><stop offset="1" stop-color="#040406"/></linearGradient>
<radialGradient id="krim"><stop offset="0" stop-color="#e9e5d6" stop-opacity=".28"/><stop offset=".55" stop-color="#8fb4ff" stop-opacity=".09"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
<filter id="kg" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="9"/></filter>
<filter id="kf" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="22"/></filter>
<radialGradient id="kb"><stop offset="0" stop-color="#6fa0ff" stop-opacity=".55"/><stop offset="1" stop-color="#6fa0ff" stop-opacity="0"/></radialGradient>
<radialGradient id="kw"><stop offset="0" stop-color="#ffb85c" stop-opacity=".5"/><stop offset="1" stop-color="#ffb85c" stop-opacity="0"/></radialGradient>
<radialGradient id="kr"><stop offset=".55" stop-color="#ff2020" stop-opacity="0"/><stop offset="1" stop-color="#ff2020" stop-opacity=".6"/></radialGradient>
<radialGradient id="kv" cx="50%" cy="50%" r="75%"><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".78"/></radialGradient>
<linearGradient id="ks" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b1b3d"/><stop offset=".6" stop-color="#c2562f"/><stop offset="1" stop-color="#f2a65a"/></linearGradient>
<linearGradient id="kd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#06222b"/><stop offset=".55" stop-color="#23366b"/><stop offset="1" stop-color="#8a5a74"/></linearGradient>
<linearGradient id="ksp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".25"/><stop offset="1" stop-color="#fff" stop-opacity=".03"/></linearGradient>
<linearGradient id="kau" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b46fff" stop-opacity="0"/><stop offset=".5" stop-color="#6bffb0" stop-opacity=".45"/><stop offset="1" stop-color="#6bffb0" stop-opacity=".9"/></linearGradient>
<pattern id="ksl" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="1.5" fill="#000" opacity=".25"/></pattern>
<filter id="kbw"><feColorMatrix type="saturate" values="0"/></filter>
<filter id="ksep" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values=".393 .769 .189 0 0 .349 .686 .168 0 0 .272 .534 .131 0 0 0 0 0 1 0"/></filter>
<filter id="kca" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feColorMatrix in="SourceGraphic" type="matrix" values="1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0" result="r"/><feOffset in="r" dx="-4" result="ro"/><feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 1 0" result="gb"/><feOffset in="gb" dx="4" result="go"/><feBlend in="ro" in2="go" mode="screen"/></filter>
<filter id="kout" x="-10%" y="-10%" width="120%" height="120%"><feMorphology in="SourceAlpha" operator="dilate" radius="2.4" result="d"/><feFlood flood-color="#0a0a10"/><feComposite in2="d" operator="in" result="o"/><feMerge><feMergeNode in="o"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
<radialGradient id="kheadshade" cx="32%" cy="28%" r="85%"><stop offset="0" stop-color="#ffffff" stop-opacity=".10"/><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#8d8670" stop-opacity=".16"/></radialGradient>
<filter id="kbgblur" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="2.8"/></filter>
<radialGradient id="kheadlight" cx="35%" cy="30%" r="70%"><stop offset="0%" stop-color="#ffffff" stop-opacity="0.22"/><stop offset="55%" stop-color="#000000" stop-opacity="0"/><stop offset="100%" stop-color="#000000" stop-opacity="0.38"/></radialGradient>
</defs>`;

// ---------------------------------------------------------------- faces
// ---------------------------------------------------------------- characters (v4)
interface CharDef {
  body: string; far: string; skin: string; // torso+near limbs, far limbs, head fill
  thick: number; // limb/torso width multiplier
  scale: number; // overall height multiplier
  lean?: number; // posture offset (degrees)
  box?: boolean; // square robot head
  back?: (x: number, y: number, t: number) => string; // behind the head circle
  front?: (x: number, y: number, t: number) => string; // over the head, under the face
  torso?: (hip: Pt, sh: Pt, t: number) => string; // clothing drawn over the torso
}
const HAIR = '#3a2a22';
const CHARS: Record<KitCharacter, CharDef> = {
  hero: { body: E, far: FAR, skin: E, thick: 1.28, scale: 1 },
  girl: {
    body: '#f1d3dc', far: '#c9a9b4', skin: E, thick: 0.92, scale: 0.96,
    back: (x, y, t) => `<path d="M${x - 24} ${y - 14} Q${x - 52} ${y + 8 + S(t * 4) * 3} ${x - 40} ${y + 44 + S(t * 4) * 5} Q${x - 30} ${y + 20} ${x - 20} ${y + 6}Z" fill="${HAIR}"/><circle cx="${x - 30}" cy="${y - 4}" r="8" fill="#ff6fa5"/>`,
    front: (x, y) => `<path d="M${x - 28} ${y - 2} Q${x - 30} ${y - 32} ${x} ${y - 32} Q${x + 30} ${y - 32} ${x + 28} ${y - 4} Q${x + 14} ${y - 22} ${x - 6} ${y - 18} Q${x - 18} ${y - 14} ${x - 28} ${y - 2}Z" fill="${HAIR}"/>`,
    torso: (hip, sh) => poly([[sh[0] - 14, sh[1] + 14], [sh[0] + 14, sh[1] + 14], [hip[0] + 28, hip[1] + 20], [hip[0] - 28, hip[1] + 20]], '#ff6fa5', 0.95),
  },
  kid: {
    body: '#d9ecff', far: '#a9bccf', skin: E, thick: 1.1, scale: 0.72,
    front: (x, y) => `<path d="M${x - 24} ${y - 14} Q${x - 22} ${y - 34} ${x} ${y - 30} Q${x + 22} ${y - 34} ${x + 24} ${y - 14} Q${x} ${y - 24} ${x - 24} ${y - 14}Z" fill="#c8782a"/><path d="M${x - 2} ${y - 30} q4 -12 12 -10" stroke="#c8782a" stroke-width="4" fill="none" stroke-linecap="round"/>`,
    torso: (hip, sh) => L((hip[0] + sh[0]) / 2 - 12, (hip[1] + sh[1]) / 2, (hip[0] + sh[0]) / 2 + 12, (hip[1] + sh[1]) / 2, 5, '#3b8bff'),
  },
  elder: {
    body: '#cfc8b0', far: '#a29c88', skin: '#e4dcc8', thick: 1, scale: 0.94, lean: 7,
    front: (x, y) => `<path d="M${x - 27} ${y - 6} Q${x - 28} ${y - 22} ${x - 14} ${y - 26} M${x + 27} ${y - 6} Q${x + 28} ${y - 22} ${x + 14} ${y - 26}" stroke="#f4f4f4" stroke-width="7" fill="none" stroke-linecap="round"/>` +
      `<circle cx="${x - 10}" cy="${y}" r="9" fill="none" stroke="#2a2a30" stroke-width="2.5"/><circle cx="${x + 10}" cy="${y}" r="9" fill="none" stroke="#2a2a30" stroke-width="2.5"/>` + L(x - 1, y, x + 1, y, 2.5, '#2a2a30') +
      `<path d="M${x - 16} ${y + 16} Q${x} ${y + 44} ${x + 16} ${y + 16} Q${x} ${y + 24} ${x - 16} ${y + 16}Z" fill="#f4f4f4"/>`,
    torso: (hip, sh) => L(sh[0], sh[1] + 6, hip[0], hip[1] - 4, 9, '#6b5a3b'),
  },
  rival: {
    body: '#4a4a58', far: '#33333f', skin: E, thick: 1.12, scale: 1.06,
    front: (x, y) => `<path d="M${x - 28} ${y - 8} L${x - 30} ${y - 34} L${x - 16} ${y - 22} L${x - 10} ${y - 42} L${x} ${y - 26} L${x + 10} ${y - 42} L${x + 16} ${y - 22} L${x + 30} ${y - 34} L${x + 28} ${y - 8} Q${x} ${y - 22} ${x - 28} ${y - 8}Z" fill="#111116"/>`,
    torso: (hip, sh) => L(sh[0] - 8, sh[1] + 4, hip[0] - 6, hip[1] - 4, 5, R) + L(sh[0] + 8, sh[1] + 4, hip[0] + 6, hip[1] - 4, 5, R),
  },
  robot: {
    body: '#9fb0c4', far: '#6f7f92', skin: '#b9c7d8', thick: 1.15, scale: 1.02, box: true,
    back: (x, y, t) => L(x, y - 28, x, y - 44, 3, '#6f7f92') + circ(x, y - 47, 5, '#ff4a4a', 0.5 + 0.5 * A(S(t * 5))),
    front: (x, y) => rect(x - 24, y - 12, 48, 30, '#0e1420', 'none', 0, 6),
    torso: (hip, sh, t) => rect((hip[0] + sh[0]) / 2 - 9, (hip[1] + sh[1]) / 2 - 8, 18, 16, '#0e1420', '#5fe3ff', 2, 3) + circ((hip[0] + sh[0]) / 2, (hip[1] + sh[1]) / 2, 4, '#5fe3ff', 0.5 + 0.5 * A(S(t * 3))),
  },
  cat: {
    body: '#f0b46a', far: '#c68a44', skin: '#f0b46a', thick: 0.95, scale: 0.9,
    back: (x, y) =>
      poly([[x - 26, y - 14], [x - 22, y - 44], [x - 6, y - 26]], '#f0b46a') + poly([[x + 26, y - 14], [x + 22, y - 44], [x + 6, y - 26]], '#f0b46a') +
      poly([[x - 22, y - 20], [x - 20, y - 36], [x - 11, y - 26]], '#ff9fb0') + poly([[x + 22, y - 20], [x + 20, y - 36], [x + 11, y - 26]], '#ff9fb0'),
    front: (x, y) => L(x - 28, y + 6, x - 44, y + 2, 2, K) + L(x - 28, y + 12, x - 44, y + 14, 2, K) + L(x + 28, y + 6, x + 44, y + 2, 2, K) + L(x + 28, y + 12, x + 44, y + 14, 2, K) + `<path d="M${x - 4} ${y + 6} L${x + 4} ${y + 6} L${x} ${y + 11}Z" fill="#ff7b9c"/>` + L(x - 10, y - 24, x - 8, y - 14, 3, '#c68a44') + L(x + 10, y - 24, x + 8, y - 14, 3, '#c68a44'),
    torso: (hip, sh) => L(sh[0], (sh[1] + hip[1]) / 2 + 2, hip[0], hip[1] - 2, 8, '#fff3dc'),
  },
  coach: {
    body: '#3b6cff', far: '#2a4cb8', skin: E, thick: 1.18, scale: 1.04,
    front: (x, y) => `<path d="M${x - 28} ${y - 8} Q${x - 28} ${y - 34} ${x} ${y - 34} Q${x + 28} ${y - 34} ${x + 28} ${y - 8}Z" fill="#e63b3b"/>` + rect(x + 2, y - 12, 36, 7, '#e63b3b', 'none', 0, 3) + circ(x, y - 34, 4, '#fff'),
    torso: (hip, sh) => `<line x1="${f1(hip[0] - 15)}" y1="${f1(hip[1] - 8)}" x2="${f1(sh[0] - 15)}" y2="${f1(sh[1] + 6)}" stroke="#fff" stroke-width="4"/>` + circ(sh[0] + 6, sh[1] + 28, 7, '#ffd23f') + L(sh[0] + 6, sh[1] + 28, sh[0] + 22, sh[1] + 40, 2, '#ffd23f'),
  },
};

function head(x: number, y: number, face: KitFace, rot: number, band: boolean, t: number, ch: CharDef = CHARS.hero): string {
  const brow = (a: number, b: number, c: number, d: number) => L(x + a, y + b, x + c, y + d, 3.5, K);
  let f = '';
  switch (face) {
    case 'hollow': f = ell(x - 10, y - 1, 4.2, 5.2, K, 0.9) + ell(x + 10, y - 1, 4.2, 5.2, K, 0.9) + arc(`M${x - 15} ${y + 6} Q${x - 10} ${y + 9} ${x - 5} ${y + 6}`, '#777', 1.8) + arc(`M${x + 5} ${y + 6} Q${x + 10} ${y + 9} ${x + 15} ${y + 6}`, '#777', 1.8) + L(x - 6, y + 14, x + 6, y + 14, 2.8, K); break;
    case 'blush': f = dot(x - 10, y - 1) + dot(x + 10, y - 1) + ell(x - 16, y + 8, 6, 3.5, '#ff6f8f', 0.8) + ell(x + 16, y + 8, 6, 3.5, '#ff6f8f', 0.8) + arc(`M${x - 6} ${y + 12} Q${x} ${y + 17} ${x + 6} ${y + 12}`); break;
    case 'excited': f = `<circle cx="${x - 10}" cy="${y - 2}" r="6" fill="#fff" stroke="${K}" stroke-width="2"/><circle cx="${x + 10}" cy="${y - 2}" r="6" fill="#fff" stroke="${K}" stroke-width="2"/>` + dot(x - 10, y - 2, 3) + dot(x + 10, y - 2, 3) + `<path d="M${x - 11} ${y + 8} Q${x} ${y + 26} ${x + 11} ${y + 8}Z" fill="${K}"/>` + brow(-18, -13, -5, -15) + brow(18, -13, 5, -15); break;
    case 'bored': f = L(x - 15, y - 1, x - 5, y - 1, 3, K) + L(x + 5, y - 1, x + 15, y - 1, 3, K) + dot(x - 10, y + 2, 2) + dot(x + 10, y + 2, 2) + L(x - 6, y + 14, x + 6, y + 14, 3, K); break;
    case 'love': f = `<path d="M${x - 10} ${y + 3} q-9 -8 -2 -12 q2 -1 2 2 q0 -3 2 -2 q7 4 -2 12Z" fill="#ff3b6b"/><path d="M${x + 10} ${y + 3} q-9 -8 -2 -12 q2 -1 2 2 q0 -3 2 -2 q7 4 -2 12Z" fill="#ff3b6b"/>` + arc(`M${x - 8} ${y + 11} Q${x} ${y + 20} ${x + 8} ${y + 11}`); break;
    case 'sleep': f = L(x - 15, y - 2, x - 5, y, 3, K) + L(x + 5, y, x + 15, y - 2, 3, K) + L(x - 6, y + 13, x + 6, y + 13, 3, K); break;
    case 'angry': f = dot(x - 10, y - 1) + dot(x + 10, y - 1) + brow(-19, -14, -4, -7) + brow(19, -14, 4, -7) + arc(`M${x - 9} ${y + 15} Q${x} ${y + 7} ${x + 9} ${y + 15}`); break;
    case 'determined': f = dot(x - 10, y - 1) + dot(x + 10, y - 1) + brow(-19, -14, -4, -7) + brow(19, -14, 4, -7) + L(x - 7, y + 13, x + 7, y + 13, 3, K); break;
    case 'sad': f = dot(x - 10, y + 1) + dot(x + 10, y + 1) + brow(-17, -9, -5, -13) + brow(17, -9, 5, -13) + arc(`M${x - 8} ${y + 16} Q${x} ${y + 9} ${x + 8} ${y + 16}`); break;
    case 'cry': f = dot(x - 10, y + 1) + dot(x + 10, y + 1) + brow(-17, -9, -5, -13) + brow(17, -9, 5, -13) + arc(`M${x - 8} ${y + 17} Q${x} ${y + 9} ${x + 8} ${y + 17}`) +
      L(x - 11, y + 6, x - 11, y + 22 + ((t * 40) % 10), 3, '#7fb2ff') + L(x + 11, y + 6, x + 11, y + 22 + ((t * 40 + 5) % 10), 3, '#7fb2ff'); break;
    case 'smile': f = dot(x - 10, y - 2) + dot(x + 10, y - 2) + arc(`M${x - 9} ${y + 9} Q${x} ${y + 19} ${x + 9} ${y + 9}`); break;
    case 'smirk': f = dot(x - 10, y - 1) + dot(x + 10, y - 1) + brow(-17, -10, -5, -9) + brow(5, -12, 17, -8) + arc(`M${x - 6} ${y + 13} Q${x + 4} ${y + 14} ${x + 11} ${y + 8}`); break;
    case 'tired': f = dot(x - 10, y) + dot(x + 10, y) + L(x - 17, y - 5, x - 4, y - 5, 3, K) + L(x + 4, y - 5, x + 17, y - 5, 3, K) + L(x - 7, y + 14, x + 7, y + 14, 3, K); break;
    case 'sleepy': f = L(x - 16, y - 2, x - 4, y - 2, 3, K) + L(x + 4, y - 2, x + 16, y - 2, 3, K) + dot(x - 10, y + 1, 2) + dot(x + 10, y + 1, 2) + `<ellipse cx="${x}" cy="${y + 14}" rx="4" ry="3" fill="${K}"/>`; break;
    case 'surprised': f = `<circle cx="${x - 10}" cy="${y - 2}" r="5" fill="#fff" stroke="${K}" stroke-width="2"/><circle cx="${x + 10}" cy="${y - 2}" r="5" fill="#fff" stroke="${K}" stroke-width="2"/>` + dot(x - 10, y - 2, 2) + dot(x + 10, y - 2, 2) + arc(`M${x - 17} ${y - 13} Q${x - 10} ${y - 18} ${x - 4} ${y - 13}`) + arc(`M${x + 4} ${y - 13} Q${x + 10} ${y - 18} ${x + 17} ${y - 13}`) + `<ellipse cx="${x}" cy="${y + 14}" rx="5" ry="6" fill="${K}"/>`; break;
    case 'scared': f = `<circle cx="${x - 10}" cy="${y - 2}" r="5" fill="#fff" stroke="${K}" stroke-width="2"/><circle cx="${x + 10}" cy="${y - 2}" r="5" fill="#fff" stroke="${K}" stroke-width="2"/>` + dot(x - 10, y - 2, 1.8) + dot(x + 10, y - 2, 1.8) + brow(-18, -10, -5, -15) + brow(18, -10, 5, -15) + arc(`M${x - 9} ${y + 14} Q${x - 4} ${y + 9} ${x} ${y + 14} Q${x + 4} ${y + 19} ${x + 9} ${y + 14}`) + circ(x + 24, y - 14 + ((t * 30) % 8), 3, '#7fb2ff'); break;
    case 'worried': f = dot(x - 10, y) + dot(x + 10, y) + brow(-17, -8, -5, -13) + brow(17, -8, 5, -13) + arc(`M${x - 6} ${y + 14} Q${x} ${y + 11} ${x + 6} ${y + 14}`); break;
    case 'focused': f = dot(x - 10, y, 2.5) + dot(x + 10, y, 2.5) + brow(-17, -8, -4, -8) + brow(17, -8, 4, -8) + L(x - 5, y + 13, x + 5, y + 13, 3, K); break;
    case 'dizzy': f = L(x - 14, y - 6, x - 6, y + 2, 3, K) + L(x - 14, y + 2, x - 6, y - 6, 3, K) + L(x + 6, y - 6, x + 14, y + 2, 3, K) + L(x + 6, y + 2, x + 14, y - 6, 3, K) + arc(`M${x - 8} ${y + 14} Q${x - 3} ${y + 10} ${x} ${y + 14} Q${x + 3} ${y + 18} ${x + 8} ${y + 14}`); break;
    default: f = dot(x - 10, y) + dot(x + 10, y) + L(x - 7, y + 14, x + 7, y + 14, 3, K); // calm
  }
  // Channel look: big white eyes, heavy dark eye-bags and a sweat drop on strained faces.
  const SCLERA: KitFace[] = ['angry', 'determined', 'sad', 'cry', 'worried', 'calm', 'tired', 'smirk', 'focused', 'smile'] as KitFace[];
  const BAGS: KitFace[] = ['angry', 'sad', 'cry', 'worried', 'tired', 'hollow', 'sleepy'] as KitFace[];
  const SWEAT: KitFace[] = ['angry', 'worried', 'tired', 'determined'] as KitFace[];
  if (!ch.box) {
    if (SCLERA.includes(face)) f = `<ellipse cx="${f1(x - 10)}" cy="${f1(y - 0.5)}" rx="8.6" ry="9.6" fill="#fff" stroke="${K}" stroke-width="1.8"/><ellipse cx="${f1(x + 10)}" cy="${f1(y - 0.5)}" rx="8.6" ry="9.6" fill="#fff" stroke="${K}" stroke-width="1.8"/>` + f;
    if (BAGS.includes(face)) f = `<path d="M${f1(x - 18)} ${f1(y + 8)} Q${f1(x - 10)} ${f1(y + 15)} ${f1(x - 2)} ${f1(y + 8)}" stroke="#6b4f7a" stroke-width="3.6" fill="none" stroke-linecap="round" opacity=".85"/><path d="M${f1(x + 2)} ${f1(y + 8)} Q${f1(x + 10)} ${f1(y + 15)} ${f1(x + 18)} ${f1(y + 8)}" stroke="#6b4f7a" stroke-width="3.6" fill="none" stroke-linecap="round" opacity=".85"/>` + f;
    if (SWEAT.includes(face)) f += `<path d="M${f1(x + 22)} ${f1(y - 20 + (t * 6) % 4)} q-4 7 0 10 q4 -3 0 -10Z" fill="#9fd4ff" stroke="#5aa0d6" stroke-width="1"/>`;
  }
  // red headband = the "committed" look (Day One Films: appears in the second half of the story)
  const hb = band
    ? `<path d="M${x - 28} ${y - 12} Q${x} ${y - 24} ${x + 28} ${y - 12}" stroke="${R}" stroke-width="8" fill="none"/>` + L(x - 26, y - 14, x - 50, y - 6 + S(t * 14) * 7, 5, R)
    : '';
  const shape = ch.box
    ? `<rect x="${f1(x - 28)}" y="${f1(y - 26)}" width="56" height="54" rx="10" fill="${ch.skin}" stroke="${K}" stroke-width="2"/>`
    : `<circle cx="${f1(x)}" cy="${f1(y)}" r="28" fill="${ch.skin}" stroke="${K}" stroke-width="2"/>`;
  // robot faces are drawn on a dark visor, so facial marks switch to light colour
  const headShade = ch.box
    ? `<rect x="${f1(x - 28)}" y="${f1(y - 26)}" width="56" height="54" rx="10" fill="url(#kheadlight)"/>`
    : `<circle cx="${f1(x)}" cy="${f1(y)}" r="28" fill="url(#kheadlight)"/>`;
  const blinkPhase = mod(t + x * 0.013, 3.8);
  const blinking = false; // character stays still like main2: no idle blink
  const blinkCol = ch.box ? '#0e1420' : ch.skin;
  const blinkLineCol = ch.box ? '#5fe3ff' : K;
  const blinkSvg = blinking
    ? rect(x - 17, y - 8, 14, 15, blinkCol) + rect(x + 3, y - 8, 14, 15, blinkCol) + L(x - 15, y, x - 5, y, 2.8, blinkLineCol) + L(x + 5, y, x + 15, y, 2.8, blinkLineCol)
    : '';
  const face2 = (ch.box ? f.split(K).join('#5fe3ff') : f) + blinkSvg;
  const bigHead = ch.box ? '' : `<circle cx="${f1(x)}" cy="${f1(y)}" r="28" fill="url(#kheadshade)"/>`;
  const HS = ch.box ? 1 : 1.34; // big round cartoon head
  return `<g transform="translate(${f1(x)} ${f1(y - (HS - 1) * 12)}) scale(${HS}) translate(${f1(-x)} ${f1(-y)}) rotate(${f1(rot)} ${f1(x)} ${f1(y)})">${ch.back ? ch.back(x, y, t) : ''}${shape}${headShade}${bigHead}${ch.front ? ch.front(x, y, t) : ''}${face2}${hb}</g>`;
}

// ---------------------------------------------------------------- skeleton + poses
const rad = (a: number) => (a * Math.PI) / 180;
const vv = (a: number, l: number): Pt => [S(rad(a)) * l, C(rad(a)) * l]; // angle from straight-down, + = forward
const add = (p: Pt, q: Pt): Pt => [p[0] + q[0], p[1] + q[1]];
const TH = 26, SHN = 26, TO = 46, NK = 30, UA = 26, FA = 26;

interface Rig {
  lean: number;
  legs: [[number, number], [number, number]]; // [far, near] -> [thigh, shin] angles
  arms: [[number, number], [number, number]]; // [far, near] -> [upper, fore] angles
  head: number;
  mode: 'stand' | 'sit' | 'air';
  rot?: number;
  lift?: number;
}
interface PoseDef { rig: (t: number, seat: boolean) => Rig; face?: KitFace; move?: boolean; prop?: KitProp; }

const gait = (ph: number, amp: number, bend: number, arm: number, lean: number, fore: number, hd = 0): Rig => {
  const leg = (p: number): [number, number] => { const th = amp * S(p); return [th, th - bend * Math.max(0, C(p))]; };
  const a0 = arm * S(ph), a1 = -arm * S(ph);
  return { lean, legs: [leg(ph + Math.PI), leg(ph)], arms: [[a0, a0 + fore], [a1, a1 + fore]], head: hd, mode: 'stand' };
};
const relax = (t: number): [[number, number], [number, number]] => [[-8 + S(t * 1.6) * 2, -3], [8, 3]];
const stand = (t: number, over: Partial<Rig> = {}): Rig => ({ lean: S(t * 1.4) * 0.8, legs: [[-4, -2], [4, 2]], arms: relax(t), head: S(t * 1.4) * 0.6, mode: 'stand', ...over });

const POSES: Record<KitPose, PoseDef> = {
  stand: { rig: (t) => stand(t) },
  walk: { rig: (t) => gait(t * 9, 30, 22, 24, 2, 18), move: true },
  run: { rig: (t) => gait(t * 13, 44, 55, 40, 14, 75), move: true, face: 'determined' },
  climb: { rig: (t) => gait(t * 7, 32, 38, 16, 6, 16), move: true, face: 'determined' },
  trudge: { rig: (t) => gait(t * 5, 16, 10, 10, 18, 8, 22), move: true, face: 'tired' },
  punch: {
    face: 'determined',
    rig: (t) => { const e = A(S(t * 8)); return { lean: 8, legs: [[-26, -18], [32, -4]], arms: [[30, 150], [40 + 50 * e, 160 - 70 * e]], head: 0, mode: 'stand' }; },
  },
  sit: { rig: (t, seat) => ({ lean: 0, legs: seat ? [[88, 4], [90, 6]] : [[86, 88], [82, 84]], arms: [[22, 70], [26, 80]], head: 0, mode: 'sit' }) },
  sit_phone: { prop: 'phone', face: 'tired', rig: (t, seat) => ({ lean: 4, legs: seat ? [[88, 4], [90, 6]] : [[86, 88], [82, 84]], arms: [[22, 70], [58, 168]], head: 9, mode: 'sit' }) },
  hug_knees: { face: 'sad', rig: (t) => ({ lean: 20, legs: [[120, 22], [126, 28]], arms: [[70, 165], [62, 155]], head: 14 + S(t * 2), mode: 'stand' }) },
  look_up: { face: 'calm', rig: (t) => stand(t, { arms: [[-8, -3], [128, 152]], head: -18 }) },
  sleep: { face: 'sleep', rig: (t) => stand(t) },
  wake_slap: { rig: (t) => stand(t) },
  nod_off: { face: 'sleep', rig: (t, seat) => ({ lean: 6, legs: seat ? [[88, 4], [90, 6]] : [[86, 88], [82, 84]], arms: [[22, 70], [26, 80]], head: 32 + S(t * 1.8) * 6, mode: 'sit' }) },
  meditate: { face: 'calm', rig: (t) => ({ lean: S(t * 1.2) * 1.5, legs: [[-72, 118], [72, -118]], arms: [[-18, -22], [18, 22]], head: 0, mode: 'stand' }) },
  kneel: { face: 'sad', rig: () => ({ lean: 6, legs: [[0, -90], [78, 2]], arms: [[-6, -4], [38, 60]], head: 16, mode: 'stand' }) },
  jump: { face: 'surprised', rig: (t) => ({ lean: 0, legs: [[-26, -52], [30, -40]], arms: [[-128, -158], [128, 158]], head: -6, mode: 'air', lift: A(S(t * 3)) * 60 }) },
  fall: { face: 'scared', rig: (t) => ({ lean: 0, legs: [[-30 + S(t * 12) * 8, -10], [34 - S(t * 12) * 8, 10]], arms: [[-120 + S(t * 14) * 25, -150], [125 - S(t * 14) * 25, 150]], head: 10, mode: 'stand', rot: Math.min(100, t * 60) }) },
  lie: { face: 'tired', rig: (t) => stand(t, { arms: [[-16, -10], [16, 10]], rot: -90 }) },
  reading: { prop: 'book', face: 'focused', rig: (t) => stand(t, { arms: [[35, 150], [45, 156]], head: 14 }) },
  typing: { prop: 'laptop', face: 'focused', rig: (t, seat) => ({ lean: 6, legs: seat ? [[88, 4], [90, 6]] : [[86, 88], [82, 84]], arms: [[72 + S(t * 14) * 4, 98], [78 + S(t * 15) * 4, 96]], head: 12, mode: 'sit' }) },
  lift: { prop: 'dumbbell', face: 'determined', rig: (t) => { const e = A(S(t * 3)); return stand(t, { legs: [[-12, -4], [12, 4]], arms: [[8, 8 + 130 * e], [12, 12 + 130 * e]] }); } },
  cry: { face: 'cry', rig: (t) => stand(t, { lean: 6, arms: [[95, 205], [100, 200]], head: 15 + S(t * 9) * 2 }) },
  facepalm: { face: 'tired', rig: (t) => stand(t, { lean: 4, arms: [[-8, -3], [95, 205]], head: 12 }) },
  point: { face: 'determined', rig: (t) => stand(t, { arms: [[-8, -3], [90, 92]] }) },
  wave: { face: 'smile', rig: (t) => stand(t, { arms: [[-8, -3], [135 + S(t * 8) * 8, 168 + S(t * 8 + 1) * 24]] }) },
  think: { face: 'focused', rig: (t) => stand(t, { arms: [[50, 100], [32, 196]], head: 8 }) },
  crossed_arms: { face: 'determined', rig: (t) => stand(t, { arms: [[32, -100], [38, 105]] }) },
  victory: { prop: 'trophy', face: 'smile', rig: (t) => ({ lean: -4, legs: [[-18, -6], [20, 6]], arms: [[-135, -162], [135, 162]], head: -8, mode: 'air', lift: A(S(t * 4)) * 14 }) },
  push: { face: 'angry', rig: (t) => ({ lean: 22, legs: [[-30, -14], [24, 20]], arms: [[96 + S(t * 6) * 3, 96], [100, 100]], head: 4, mode: 'stand' }) },
  shrug: { face: 'worried', rig: (t) => stand(t, { arms: [[-50, -112], [50, 112]], head: 12 + S(t * 3) * 2 }) },
  crouch: { face: 'determined', rig: () => ({ lean: 42, legs: [[76, -6], [-14, -72]], arms: [[28, 8], [34, 14]], head: -20, mode: 'stand' }) },
  dance: { face: 'smile', rig: (t) => { const p = t * 7; return { lean: S(p * .5) * 6, legs: [[22 * S(p), 22 * S(p) - 14], [-22 * S(p), -22 * S(p) - 14]], arms: [[-140 + 30 * S(p * 1.2), -165], [140 - 30 * S(p * 1.2), 165]], head: S(p) * 8, mode: 'air', lift: A(S(p)) * 12 }; } },
  stretch: { face: 'tired', rig: (t) => stand(t, { lean: -8, arms: [[-140, -166], [140, 166]], head: -14, legs: [[-6, -2], [6, 2]] }) },
  // ---- v3 poses (+35)
  salute: { face: 'determined', rig: (t) => stand(t, { arms: [[-8, -3], [118, 232 + S(t * 2)]] }) },
  sneak: { face: 'worried', move: true, rig: (t) => gait(t * 4, 18, 44, 8, 22, 40, 12) },
  jog: { face: 'calm', move: true, rig: (t) => gait(t * 10, 34, 42, 30, 8, 62) },
  skip: { face: 'smile', move: true, rig: (t) => ({ ...gait(t * 8, 30, 34, 34, 3, 50), mode: 'air', lift: A(S(t * 8)) * 16 }) },
  limp: { face: 'tired', move: true, rig: (t) => { const g = gait(t * 4, 22, 20, 8, 14, 10, 14); return { ...g, legs: [[8 + 6 * S(t * 4), 4], g.legs[1]] }; } },
  crawl: { face: 'determined', move: true, rig: (t) => { const p = t * 6; return { lean: 78, legs: [[-8 + 10 * S(p), -84], [-8 - 10 * S(p), -84]], arms: [[8 + 22 * S(p), 4], [8 - 22 * S(p), 4]], head: -50, mode: 'stand' }; } },
  handstand: { face: 'determined', rig: (t) => ({ lean: 0, legs: [[-8 + S(t * 3) * 6, -4], [8 - S(t * 3) * 6, 4]], arms: [[170, 176], [-170, -176]], head: 0, mode: 'stand', rot: 180 + S(t * 2.5) * 5 }) },
  cartwheel: { face: 'smile', move: true, rig: (t) => ({ lean: 0, legs: [[-40, -40], [40, 40]], arms: [[-150, -150], [150, 150]], head: 0, mode: 'air', rot: (t * 300) % 360, lift: 26 }) },
  flip: { face: 'surprised', rig: (t) => ({ lean: 0, legs: [[120, 24], [124, 28]], arms: [[80, 150], [84, 152]], head: 0, mode: 'air', rot: -((t * 420) % 360), lift: 40 + A(S(t * 3)) * 40 }) },
  bow: { face: 'calm', rig: (t) => { const b = 0.5 - 0.5 * C(t * 1.6); return stand(t, { lean: 8 + 52 * b, head: 6 * b, arms: [[-4, -2], [4, 2]] }); } },
  clap: { face: 'smile', rig: (t) => { const c = 0.5 + 0.5 * S(t * 16); return stand(t, { arms: [[40, 80 + 30 * c], [48, 110 - 30 * c]] }); } },
  cheer: { face: 'smile', rig: (t) => ({ lean: -3, legs: [[-14, -4], [16, 4]], arms: [[-140 + 14 * S(t * 9), -170], [140 - 14 * S(t * 9 + 1), 170]], head: -8, mode: 'air', lift: A(S(t * 5)) * 34 }) },
  hands_on_hips: { face: 'smirk', rig: (t) => stand(t, { lean: -2, arms: [[-36, 38], [36, -38]] }) },
  phone_call: { prop: 'phone', face: 'worried', rig: (t) => stand(t, { arms: [[-8, -3], [100, 218]], head: 6 }) },
  drink: { prop: 'coffee', face: 'calm', rig: (t) => { const s = 0.5 - 0.5 * C(t * 1.5); return stand(t, { arms: [[-8, -3], [70 + 30 * s, 120 + 90 * s]], head: -4 * s }); } },
  yawn: { face: 'sleepy', rig: (t) => stand(t, { lean: -4, arms: [[-8, -3], [120, 214]], head: -10 + S(t * 2) * 3 }) },
  scratch_head: { face: 'worried', rig: (t) => stand(t, { arms: [[-8, -3], [135, 222 + S(t * 12) * 10]], head: 10 }) },
  cower: { face: 'scared', rig: (t) => ({ lean: 32 + S(t * 30) * 1.5, legs: [[46, -12], [54, -6]], arms: [[100, 212], [108, 220]], head: 18, mode: 'stand' }) },
  shiver: { face: 'worried', rig: (t) => stand(t, { lean: 8 + S(t * 45) * 1.5, arms: [[40, 205], [46, 200]], head: 10 + S(t * 40) * 1.2 }) },
  lean_wall: { face: 'smirk', rig: (t) => stand(t, { lean: -10, legs: [[-14, -6], [8, 4]], arms: [[-24, -12], [-30, -16]] }) },
  kick: { face: 'angry', rig: (t) => { const e = A(S(t * 5)); return { lean: -8 * e, legs: [[-6, -2], [20 + 68 * e, 12 + 80 * e]], arms: [[-50, -80], [56, 96]], head: 0, mode: 'stand' }; } },
  throw: { face: 'determined', rig: (t) => { const p = A(S(t * 3.2)); return stand(t, { lean: 4 * p, legs: [[-18, -8], [20, 10]], arms: [[40, 120], [168 - 118 * p, 190 - 100 * p]] }); } },
  swim: { face: 'focused', move: true, rig: (t) => { const p = (t * 260) % 360, q = (p + 180) % 360; return { lean: 72, legs: [[-80 + 10 * S(t * 14), -84], [-80 - 10 * S(t * 14), -84]], arms: [[p, p], [q, q]], head: -60, mode: 'air', lift: 14 }; } },
  levitate: { face: 'calm', rig: (t) => ({ lean: 0, legs: [[-72, 118], [72, -118]], arms: [[-18, -22], [18, 22]], head: 0, mode: 'air', lift: 44 + S(t * 2) * 8 }) },
  balance: { face: 'scared', rig: (t) => ({ lean: S(t * 3) * 7, legs: [[-4, -2], [70 + S(t * 3) * 8, 10]], arms: [[-95 - S(t * 3) * 14, -95], [95 - S(t * 3) * 14, 95]], head: 0, mode: 'stand' }) },
  stagger: { face: 'surprised', rig: (t) => ({ lean: -14 + S(t * 3) * 3, legs: [[-30, -8], [20, 10]], arms: [[-110, -140], [100, 130]], head: -10, mode: 'stand' }) },
  pray: { face: 'calm', rig: (t) => ({ lean: 8, legs: [[0, -90], [78, 2]], arms: [[44, 150], [50, 152]], head: 18 + S(t * 1.4) * 2, mode: 'stand' }) },
  pant: { face: 'tired', rig: (t) => ({ lean: 46 + S(t * 9) * 3, legs: [[30, -6], [34, -4]], arms: [[-8, -6], [-4, -2]], head: 28, mode: 'stand' }) },
  guard: { face: 'determined', rig: (t) => ({ lean: 8 + S(t * 4) * 3, legs: [[-26, -18], [32, -4]], arms: [[40, 160], [46, 166]], head: 0, mode: 'stand' }) },
  slump: { face: 'sad', rig: (t, seat) => ({ lean: 16, legs: sitLegs(seat), arms: [[10, 10], [14, 12]], head: 26 + S(t * 1.5) * 2, mode: 'sit' }) },
  sit_think: { face: 'focused', rig: (t, seat) => ({ lean: 6, legs: sitLegs(seat), arms: [[40, 100], [32, 196]], head: 8, mode: 'sit' }) },
  writing: { prop: 'pencil', face: 'focused', rig: (t, seat) => ({ lean: 10, legs: sitLegs(seat), arms: [[50, 100], [62 + S(t * 10) * 3, 120 + S(t * 12) * 5]], head: 20, mode: 'sit' }) },
  hands_up: { face: 'scared', rig: (t) => stand(t, { lean: -2, arms: [[-150 + S(t * 20) * 2, -176], [150 - S(t * 20) * 2, 176]], head: -4 }) },
  laugh: { face: 'smile', rig: (t) => stand(t, { lean: -6 + S(t * 14) * 2.5, arms: [[40, 110], [44, 100]], head: -14 + S(t * 14) * 4 }) },
  stomp: { face: 'angry', rig: (t) => { const a = A(S(t * 4)); return stand(t, { lean: 4, legs: [[-4, -2], [10 + 34 * a, 4]], arms: [[20, 100], [24, 110]] }); } },
  // ---- v4 poses (+16)
  shout: { face: 'surprised', rig: (t) => stand(t, { lean: -4 - 2 * A(S(t * 6)), arms: [[96, 214], [102, 220]], head: -10 }) },
  thumbs_up: { face: 'smile', rig: (t) => stand(t, { arms: [[-8, -3], [72 + S(t * 3) * 3, 104]] }) },
  arms_wide: { face: 'smile', rig: (t) => stand(t, { lean: -3, arms: [[-96, -98], [96, 98]], head: -6 + S(t * 2) * 2 }) },
  squat: { face: 'focused', rig: (t) => ({ lean: 14, legs: [[84, -6], [92, -2]], arms: [[44, 70], [50, 76]], head: 6 + S(t * 2) * 2, mode: 'stand' }) },
  lunge: { face: 'determined', rig: (t) => ({ lean: 8 + S(t * 2) * 2, legs: [[-42, -86], [60, 4]], arms: [[30, 70], [36, 76]], head: 0, mode: 'stand' }) },
  sprint: { face: 'determined', move: true, rig: (t) => gait(t * 16, 52, 74, 52, 24, 88, -6) },
  peek: { face: 'worried', rig: (t) => stand(t, { lean: 16 + S(t * 2) * 2, legs: [[-10, -4], [14, 6]], arms: [[-8, -3], [96, 168]], head: 8 }) },
  lean_back: { face: 'smirk', rig: (t, seat) => ({ lean: -12, legs: sitLegs(seat), arms: [[-62, -152], [-66, -148]], head: -4 + S(t * 1.4) * 2, mode: 'sit' }) },
  wave_both: { face: 'smile', rig: (t) => stand(t, { arms: [[-135 - S(t * 8) * 8, -168 - S(t * 8 + 1) * 24], [135 + S(t * 8 + 2) * 8, 168 + S(t * 8 + 3) * 24]] }) },
  hands_together: { face: 'blush', rig: (t) => stand(t, { lean: 4, arms: [[40, 120], [48, 122]], head: 10 + S(t * 2) * 2 }) },
  point_up: { face: 'determined', rig: (t) => stand(t, { lean: -2, arms: [[-8, -3], [150, 172 + S(t * 3) * 3]], head: -12 }) },
  drag: { face: 'tired', move: true, rig: (t) => gait(t * 4, 14, 8, 6, 30, -10, 26) },
  ready_run: { face: 'focused', rig: (t) => ({ lean: 52 + S(t * 3) * 1.5, legs: [[72, -8], [-34, -74]], arms: [[8, 10], [14, 16]], head: -32, mode: 'stand' }) },
  tiptoe: { face: 'worried', move: true, rig: (t) => gait(t * 3, 12, 20, 6, 4, 10, 4) },
  sigh: { face: 'tired', rig: (t) => { const b = 0.5 - 0.5 * C(t * 1.3); return stand(t, { lean: 2 + 8 * b, head: 6 + 14 * b, arms: [[-6 + 4 * b, -2], [6 - 4 * b, 2]] }); } },
  spin: { face: 'excited', rig: (t) => ({ lean: 0, legs: [[-14, -22], [16, -18]], arms: [[-96, -98], [96, 98]], head: 0, mode: 'air', rot: (t * 380) % 360, lift: 14 }) },
  burden_walk: { face: 'tired', move: true, rig: (t) => gait(t * 4.5, 18, 12, 8, 28, 14, 24) },
  reach_out: { face: 'worried', rig: (t) => stand(t, { lean: 14, legs: [[-14, -4], [18, 6]], arms: [[18, 22], [104 + S(t * 2.2) * 4, 112]], head: -8 }) },
  break_free: { face: 'determined', rig: (t) => { const o = 0.5 + 0.5 * S(t * 3.2); return stand(t, { lean: -8, legs: [[-20, -6], [20, 6]], arms: [[-95 - 35 * o, -110 - 30 * o], [95 + 35 * o, 110 + 30 * o]], head: -16 }); } },
  drop_knees: { face: 'cry', rig: (t) => ({ lean: -6, legs: [[0, -90], [6, -90]], arms: [[-24, -12], [24, 12]], head: -22 + S(t * 2) * 3, mode: 'stand' }) },
  stand_firm: { face: 'determined', rig: (t) => stand(t, { lean: -2, legs: [[-14, -3], [14, 3]], arms: [[-18, -6], [18, 6]], head: -4 }) },
  mask_hold: { prop: 'mask', face: 'sad', rig: (t) => stand(t, { lean: 3, arms: [[-10, -4], [64, 152 + S(t * 2) * 3]], head: 6 }) },
  snooze_hit: { face: 'sleepy', rig: (t) => { const hit = Math.pow(A(S(t * 3.5)), 6); return { lean: 14, legs: [[78, 86], [82, 88]], arms: [[12, 16], [62 + 48 * hit, 118 + 38 * hit]], head: 22 - 6 * hit, mode: 'sit' }; } },
  heavy_bag_trudge: { face: 'tired', move: true, rig: (t) => gait(t * 3.8, 16, 12, 6, 32, 12, 26) },
  fall_and_rise: {
    face: 'determined',
    rig: (t) => {
      if (t < 1.6) { const p = cl(t / 1.6, 0, 1); return { lean: 10 + 36 * p, legs: [[84 * p, -84 * p], [86 * p, -86 * p]], arms: [[20 * p, 40 * p], [24 * p, 50 * p]], head: 10 + 22 * p, mode: 'stand' }; }
      if (t < 2.6) return { lean: 46, legs: [[84, -84], [86, -86]], arms: [[20, 40], [24, 50]], head: 32 + S(t * 6) * 2, mode: 'stand' };
      const r = cl((t - 2.6) / 1.8, 0, 1); return { lean: 46 * (1 - r) - 4 * r, legs: [[84 * (1 - r) - 12 * r, -84 * (1 - r) - 3 * r], [86 * (1 - r) + 12 * r, -86 * (1 - r) + 3 * r]], arms: [[20 * (1 - r) - 14 * r, 40 * (1 - r) - 4 * r], [24 * (1 - r) + 14 * r, 50 * (1 - r) + 4 * r]], head: 32 * (1 - r) - 8 * r, mode: 'stand' };
    },
  },
  head_shake_no: { face: 'determined', rig: (t) => stand(t, { lean: -2, legs: [[-12, -3], [12, 3]], arms: [[-24, -40], [24, 40]], head: S(t * 5) * 6 }) },
  shadow_clash: { face: 'angry', rig: (t) => { const p = t * 9; return { lean: 14, legs: [[-28, -16], [34, -8]], arms: [[38 + 52 * Math.max(0, S(p)), 150 - 50 * Math.max(0, S(p))], [38 + 52 * Math.max(0, -S(p)), 150 - 50 * Math.max(0, -S(p))]], head: -4, mode: 'stand' }; } },
  scroll_hypnosis: { prop: 'phone', face: 'tired', rig: (t, seat) => ({ lean: 12 + S(t * 2) * 2, legs: sitLegs(seat), arms: [[20, 68], [62, 174 + S(t * 4) * 3]], head: 20 + S(t * 1.5) * 4, mode: 'sit' }) },
  tear_paper: { face: 'angry', rig: (t) => { const rip = A(S(t * 4.5)); return stand(t, { lean: 8, arms: [[48 - 26 * rip, 130 - 30 * rip], [52 + 26 * rip, 135 + 30 * rip]], head: 14 }); } },
  step_into_light: { face: 'determined', move: true, rig: (t) => { const u = cl(t / 3.5, 0, 1); return gait(t * 7.5, 28, 22, 22, 14 - 16 * u, 18, 16 - 22 * u); } },
  mirror_stare: { face: 'tired', rig: (t) => stand(t, { lean: 4 + S(t * 1.4) * 1.5, arms: [[-10, -4], [78 + S(t * 1.6) * 4, 118]], head: 4 }) },
  climb_exhausted: { face: 'tired', move: true, rig: (t) => gait(t * 4.2, 28, 34, 12, 20, 22, 18 + S(t * 4.2) * 4) },
};

function solve(r: Rig) {
  const lr = rad(r.lean), ha = rad(r.lean + r.head), rr = rad(r.rot || 0);
  const rot = (p: Pt): Pt => [p[0] * C(rr) - p[1] * S(rr), p[0] * S(rr) + p[1] * C(rr)];
  const hip: Pt = [0, 0];
  const sh: Pt = [S(lr) * TO, -C(lr) * TO];
  const hd: Pt = [sh[0] + S(ha) * NK, sh[1] - C(ha) * NK];
  const kn = r.legs.map((l) => add(hip, vv(l[0], TH)));
  const ft = r.legs.map((l, i) => add(kn[i], vv(l[1], SHN)));
  const el = r.arms.map((a) => add(sh, vv(a[0], UA)));
  const hn = r.arms.map((a, i) => add(el[i], vv(a[1], FA)));
  return { hip: rot(hip), sh: rot(sh), hd: rot(hd), kn: kn.map(rot), ft: ft.map(rot), el: el.map(rot), hn: hn.map(rot), ang: r.lean + r.head + (r.rot || 0) };
}

function propSvg(p: KitProp, hx: number, hy: number, hx2: number, hy2: number, hd: Pt, t: number): string {
  switch (p) {
    case 'phone': return circ(hx, hy - 30, 110, 'url(#kb)', 0.6 + 0.2 * S(t * 6))+ `<rect x="${f1(hx - 10)}" y="${f1(hy - 30)}" width="20" height="34" rx="4" fill="#8db4ff" transform="rotate(-15 ${f1(hx)} ${f1(hy - 13)})"/>`;
    case 'book': { const mx = (hx + hx2) / 2 + 6, my = (hy + hy2) / 2; return `<path d="M${f1(mx - 24)} ${f1(my - 10)} L${f1(mx)} ${f1(my - 6)} L${f1(mx + 24)} ${f1(my - 10)} L${f1(mx + 24)} ${f1(my + 12)} L${f1(mx)} ${f1(my + 16)} L${f1(mx - 24)} ${f1(my + 12)} Z" fill="#c8b27a" stroke="#5a4a2a" stroke-width="2"/>` + L(mx, my - 6, mx, my + 16, 2, '#5a4a2a'); }
    case 'laptop': return rect(hx - 14, hy + 8, 64, 7, '#2a2a34', '#555', 2, 2) + `<path d="M${f1(hx + 18)} ${f1(hy + 8)} L${f1(hx + 12)} ${f1(hy - 30)} L${f1(hx + 54)} ${f1(hy - 30)} L${f1(hx + 50)} ${f1(hy + 8)}Z" fill="#12182a" stroke="#6a7a9a" stroke-width="2"/>` + circ(hx + 32, hy - 10, 70, 'url(#kb)', 0.4);
    case 'dumbbell': return L(hx - 20, hy, hx + 20, hy, 5, '#9a9a9a') + rect(hx - 26, hy - 11, 9, 22, '#3a3a44') + rect(hx + 17, hy - 11, 9, 22, '#3a3a44');
    case 'coffee': { let s = rect(hx - 8, hy - 8, 17, 19, '#f1efe6', '#555', 2, 3); for (let i = 0; i < 2; i++) s += arc(`M${f1(hx - 3 + i * 8)} ${f1(hy - 12)} q-4 -8 0 -14 q4 -6 0 -12`, '#cfcfcf', 2).replace('<path', `<path opacity="${(0.7 - ((t * 20 + i * 8) % 20) / 40).toFixed(2)}"`); return s; }
    case 'trophy': return `<path d="M${f1(hx - 12)} ${f1(hy - 36)} h24 v12 q0 14 -12 16 q-12 -2 -12 -16Z" fill="#ffd23f" stroke="#a37d00" stroke-width="2"/>` + L(hx, hy - 8, hx, hy, 4, '#a37d00') + rect(hx - 9, hy, 18, 5, '#a37d00');
    case 'lantern': return L(hx, hy - 4, hx, hy - 14, 2, '#888') + rect(hx - 8, hy - 4, 16, 22, '#2a2118', '#7a5b2a', 2, 3) + circ(hx, hy + 7, 8, '#ffd9a0') + circ(hx, hy + 7, 120, 'url(#kw)', 0.8 + 0.15 * S(t * 7));
    case 'umbrella': return L(hx, hy, hd[0], hd[1] - 70, 4, '#777') + `<path d="M${f1(hd[0] - 90)} ${f1(hd[1] - 70)} Q${f1(hd[0])} ${f1(hd[1] - 150)} ${f1(hd[0] + 90)} ${f1(hd[1] - 70)} Q${f1(hd[0] + 45)} ${f1(hd[1] - 82)} ${f1(hd[0])} ${f1(hd[1] - 70)} Q${f1(hd[0] - 45)} ${f1(hd[1] - 82)} ${f1(hd[0] - 90)} ${f1(hd[1] - 70)}Z" fill="#8f2d3a" stroke="#4a141c" stroke-width="2"/>`;
    case 'flag': return L(hx, hy + 20, hx, hy - 90, 4, '#aaa') + `<path d="M${f1(hx)} ${f1(hy - 90)} L${f1(hx + 50 + S(t * 5) * 4)} ${f1(hy - 74)} L${f1(hx)} ${f1(hy - 56)}Z" fill="${R}"/>`;
    case 'pencil': return L(hx - 6, hy + 6, hx + 14, hy - 14, 5, '#ffd23f') + L(hx - 8, hy + 8, hx - 3, hy + 3, 5, '#333');
    case 'key': return `<circle cx="${f1(hx)}" cy="${f1(hy - 8)}" r="7" fill="none" stroke="#ffd23f" stroke-width="3"/>` + L(hx, hy - 1, hx, hy + 18, 3, '#ffd23f') + L(hx, hy + 14, hx + 6, hy + 14, 3, '#ffd23f');
    case 'mask': { const mx = hx + 14, my = hy - 10; return `<g transform="rotate(14 ${f1(mx)} ${f1(my)})"><ellipse cx="${f1(mx)}" cy="${f1(my)}" rx="15" ry="20" fill="#f7f5ee" stroke="#444" stroke-width="2"/>` + dot(mx - 5, my - 3, 2) + dot(mx + 5, my - 3, 2) + arc(`M${f1(mx - 6)} ${f1(my + 6)} Q${f1(mx)} ${f1(my + 12)} ${f1(mx + 6)} ${f1(my + 6)}`, K, 2.2) + `</g>`; }
    case 'hourglass': { const gx = hx + 8, gy2 = hy - 14, drop = mod(t * 22, 16); return rect(gx - 12, gy2 - 18, 24, 4, '#b89448') + rect(gx - 12, gy2 + 16, 24, 4, '#b89448') + `<path d="M${f1(gx - 10)} ${f1(gy2 - 14)} L${f1(gx + 10)} ${f1(gy2 - 14)} L${f1(gx + 2)} ${f1(gy2)} L${f1(gx + 10)} ${f1(gy2 + 16)} L${f1(gx - 10)} ${f1(gy2 + 16)} L${f1(gx - 2)} ${f1(gy2)}Z" fill="#182236" stroke="#9fc0e6" stroke-width="1.8"/>` + poly([[gx - 6, gy2 - 10], [gx + 6, gy2 - 10], [gx, gy2 - 2]], '#f2c36b', 0.9) + poly([[gx - 8, gy2 + 16], [gx + 8, gy2 + 16], [gx, gy2 + 7]], '#f2c36b', 0.9) + circ(gx, gy2 + drop * 0.6, 1.5, '#f2c36b', 0.9); }
    case 'chain': { let s = ''; for (let i = 0; i < 6; i++) s += `<ellipse cx="${f1(hx + S(t * 2 + i) * 2)}" cy="${f1(hy + i * 11)}" rx="5" ry="7" fill="none" stroke="${i === 0 ? R : '#7e8392'}" stroke-width="3"/>`; return s; }
    case 'mirror_shard': { const mx = hx + 6, my = hy - 14; return poly([[mx - 10, my + 12], [mx - 4, my - 18], [mx + 12, my - 8], [mx + 4, my + 16]], '#9fc8ff', 0.85, '#e8f2ff', 2) + L(mx - 4, my - 8, mx + 6, my - 10, 2, '#fff'); }
    case 'sketchpad': { const px = hx - 4, py = hy - 10; return rect(px - 18, py - 14, 36, 28, '#e8e4d8', '#444', 2, 2) + L(px - 10, py - 6, px + 10, py + 6, 2.5, R) + L(px + 10, py - 6, px - 10, py + 6, 2.5, R); }
    default: return '';
  }
}

interface SetDef {
  bg: (c: { t: number; dur: number; pose: KitPose }) => string;
  ground: (x: number) => number;
  x0: number; x1: number;
  seat?: { x: number; y: number };
  vx: number; vy: number; spread: boolean;
}

const LRim = (a: number, b: number, c: number, d: number, w: number, col: string, rim = '#ffffff', rimOp = 0.28) =>
  `<line x1="${f1(a - 2.2)}" y1="${f1(b - 1.2)}" x2="${f1(c - 2.2)}" y2="${f1(d - 1.2)}" stroke="${rim}" stroke-width="${w}" stroke-linecap="round" opacity="${rimOp}"/>` +
  L(a, b, c, d, w, col);

function figure(sc: KitSceneInput, pose: KitPose, t: number, x: number, gy: number, set: SetDef, face: KitFace, band: boolean, ch: CharDef = CHARS.hero): string {
  const def = POSES[pose];
  const rig = def.rig(t, !!set.seat);
  if (ch.lean) rig.lean += ch.lean;
  const k = ch.thick;
  const P = solve(rig);
  const lowest = Math.max(P.kn[0][1] + 7, P.kn[1][1] + 7, P.ft[0][1] + 7, P.ft[1][1] + 7, P.hip[1] + 15, P.hn[0][1] + 6, P.hn[1][1] + 6, P.hd[1] + 28);
  let ox = x - P.hip[0], oy = gy - lowest;
  if (rig.mode === 'sit' && set.seat) { ox = set.seat.x - P.hip[0]; oy = set.seat.y - 15 - P.hip[1]; }
  oy -= rig.lift || 0;
  const q = (p: Pt): Pt => [p[0] + ox, p[1] + oy];
  const hip = q(P.hip), sh = q(P.sh), hd = q(P.hd), kn = P.kn.map(q), ft = P.ft.map(q), el = P.el.map(q), hn = P.hn.map(q);
  let s = '';
  if (pose === 'heavy_bag_trudge') {
    const bx = sh[0] - 26, by = sh[1] - 4;
    s += rect(bx - 16, by, 34, 46, '#1a1518', R, 2.5, 10) + L(bx - 6, by + 10, bx + 10, by + 34, 3, R) + L(bx + 10, by + 10, bx - 6, by + 34, 3, R);
  }
  s += L(hip[0], hip[1], kn[0][0], kn[0][1], 15 * k, ch.far) + L(kn[0][0], kn[0][1], ft[0][0], ft[0][1], 15 * k, ch.far);
  s += L(sh[0], sh[1], el[0][0], el[0][1], 12 * k, ch.far) + L(el[0][0], el[0][1], hn[0][0], hn[0][1], 12 * k, ch.far);
  const hasRedRim = !!(sc.fx && (sc.fx.includes('rim_glow') || sc.fx.includes('red_pulse') || sc.fx.includes('red_tint') || sc.fx.includes('villain')));
  const rimCol = hasRedRim ? R : '#ffffff';
  const rimOp = hasRedRim ? 0.48 : 0.25;
  s += LRim(hip[0], hip[1], sh[0], sh[1], 30 * k, ch.body, rimCol, rimOp);
  s += LRim(hip[0], hip[1], kn[1][0], kn[1][1], 15 * k, ch.body, rimCol, rimOp) + LRim(kn[1][0], kn[1][1], ft[1][0], ft[1][1], 15 * k, ch.body, rimCol, rimOp);
  if (ch.torso) s += ch.torso(hip, sh, t);
  s += head(hd[0], hd[1], face, P.ang, band, t, ch);
  s += LRim(sh[0], sh[1], el[1][0], el[1][1], 12 * k, ch.body, rimCol, rimOp) + LRim(el[1][0], el[1][1], hn[1][0], hn[1][1], 12 * k, ch.body, rimCol, rimOp);
  const prop = sc.prop === undefined ? def.prop || 'none' : sc.prop;
  if (prop !== 'none') s += propSvg(prop, hn[1][0], hn[1][1], hn[0][0], hn[0][1], hd, t);
  const sx = (sc.scale && sc.scale !== 1 ? sc.scale : 1) * ch.scale;
  const fl = sc.flip ? -1 : 1;
  if (sx !== 1 || fl === -1) s = `<g transform="translate(${f1(x)} ${f1(gy)}) scale(${f1(sx * fl)} ${f1(sx)}) translate(${f1(-x)} ${f1(-gy)})">${s}</g>`;
  return s;
}

function sleeper(t: number, dur: number, wake: boolean, face: KitFace, band: boolean, ch: CharDef = CHARS.hero): string {
  const tw = dur * 0.45;
  const p = wake ? cl((t - tw) / 0.7, 0, 1) : 0;
  const q = wake ? cl((t - tw - 0.8) / 0.4, 0, 1) : 0;
  const hx = 275 + 35 * p, hy = 338 - 52 * p;
  let s = '';
  if (p > 0) s += L(hx, hy + 26, 370, 352, 36, ch.body);
  s += rect(330, 332 + S(t * 2) * 2, 380, 40, '#2b3150', '#4a5073', 2, 18);
  s += head(hx, hy, p < 0.5 ? 'sleep' : face === 'sleep' ? 'angry' : face, -8 * (1 - p), band, t, ch);
  if (p > 0) { const sx = hx - 8, sy = hy + 36; s += L(sx, sy, sx + (205 - sx) * q + (1 - q) * 18, sy + (312 - sy) * q + (1 - q) * 20, 13, ch.body); }
  if (p === 0) for (let i = 0; i < 3; i++) { const k = (t * 28 + i * 30) % 90; s += `<text x="${300 + i * 24}" y="${f1(300 - k)}" fill="#cfd6ff" opacity="${(0.7 - k / 130).toFixed(2)}" font-size="${16 + i * 4}" font-family="${CF}">z</text>`; }
  return s;
}

// ---------------------------------------------------------------- sets
const flat = () => 430;
const stairY = (x: number) => (x < 230 ? 430 : x < 260 ? 430 - (32 * (x - 230)) / 30 : 398 - (x - 260) * 0.533);
const hillQ = (x: number) => { const s = cl((x - 220) / 520, 0, 1); return 540 - 840 * s * (1 - s); };
const floor = L(0, 430, 960, 430, 3, '#2a2a33');
const win = (x: number, y: number, w: number, h: number) =>
  rect(x, y, w, h, '#0c2230', '#7a5a3a', 4, 10) + L(x + w / 2, y, x + w / 2, y + h, 3, '#7a5a3a') +
  poly([[x - 6, y - 4], [x + w * 0.26, y - 4], [x + w * 0.12, y + h + 6], [x - 6, y + h + 6]], '#5a2a3a', 0.85) +
  poly([[x + w + 6, y - 4], [x + w * 0.74, y - 4], [x + w * 0.88, y + h + 6], [x + w + 6, y + h + 6]], '#5a2a3a', 0.85) + L(x - 10, y - 6, x + w + 10, y - 6, 4, '#7a5a3a');
const moon = (x: number, y: number, r = 16) =>
  circ(x, y, r * 2.6, '#fff1c9', 0.10) + circ(x, y, r, '#fff1c9') + circ(x + r * 0.42, y - r * 0.18, r * 0.86, '#1a2a52', 0.92) +
  circ(x - r * 0.35, y + r * 0.3, r * 0.14, '#e6d3a0', 0.8);
// 4-point twinkle star (replaces plain dots in night skies)
const star = (x: number, y: number, r: number, op: number) =>
  `<path d="M${f1(x)} ${f1(y - r)} L${f1(x + r * 0.28)} ${f1(y - r * 0.28)} L${f1(x + r)} ${f1(y)} L${f1(x + r * 0.28)} ${f1(y + r * 0.28)} L${f1(x)} ${f1(y + r)} L${f1(x - r * 0.28)} ${f1(y + r * 0.28)} L${f1(x - r)} ${f1(y)} L${f1(x - r * 0.28)} ${f1(y - r * 0.28)}Z" fill="#fff6d8" opacity="${op.toFixed(2)}"/>`;
const pine = (x: number, base: number, h: number, col: string) => `<polygon points="${x},${base - h} ${x - h * 0.28},${base} ${x + h * 0.28},${base}" fill="${col}"/>`;

const SETS: Record<KitSet, SetDef> = {
  bedroom: {
    ground: flat, x0: 480, x1: 480, vx: 800, vy: 430, spread: false,
    bg: ({ t, dur, pose }) => {
      const wake = pose === 'wake_slap', tw = dur * 0.45;
      const hit = wake && t > tw + 1.2, ring = wake && t > tw && !hit, blink = ring && Math.floor(t * 8) % 2 === 1;
      const shake = ring ? S(t * 50) * 2.5 : 0;
      return `<polygon points="740,200 850,200 640,420 420,420" fill="#9fb2ff" opacity=".05"/>` + win(740, 70, 110, 130) + moon(820, 105) + floor +
        rect(225, 290, 14, 140, '#23232c', '#4a4a5a') + rect(239, 348, 470, 26, '#1c1f33', '#4a4a5a', 2, 8) + L(250, 374, 250, 430, 8, '#23232c') + L(690, 374, 690, 430, 8, '#23232c') + rect(250, 332, 84, 22, '#2b2f47', 'none', 2, 11) +
        rect(110, 330, 95, 100, '#15151b', '#4a4a5a', 3, 6) +
        `<g transform="translate(${f1(shake)} 0)">${rect(122, hit ? 316 : 296, 72, hit ? 14 : 34, '#101014', '#6a6a78', 3, 7)}<text x="158" y="${hit ? 327 : 320}" fill="${R}" font-family="monospace" font-size="22" text-anchor="middle" opacity="${blink ? 0.25 : 1}">4:30</text></g>`;
    },
  },
  sofa: {
    ground: flat, x0: 480, x1: 480, seat: { x: 480, y: 360 }, vx: 770, vy: 430, spread: false,
    bg: () => floor + rect(300, 240, 360, 150, '#1a1a26', '#3a3a50', 3, 26) + rect(268, 300, 64, 122, '#1d1d2a', '#3a3a50', 3, 24) + rect(628, 300, 64, 122, '#1d1d2a', '#3a3a50', 3, 24) + rect(300, 350, 360, 66, '#20202e', '#3a3a50', 3, 14),
  },
  stairs: {
    ground: (x) => stairY(x) - 14, x0: 120, x1: 660, vx: 800, vy: 174, spread: true,
    bg: () => {
      let s = rect(0, 430, 260, 110, '#17171c');
      for (let i = 0; i < 8; i++) s += rect(260 + i * 60, 430 - (i + 1) * 32, 700 - i * 60, 110 + (i + 1) * 32, '#17171c', '#34343c');
      return s;
    },
  },
  street: {
    ground: flat, x0: 80, x1: 820, vx: 880, vy: 430, spread: true,
    bg: ({ t }) => {
      let s = '';
      [150, 210, 120, 260, 180, 230, 140, 200, 170].forEach((h, i) => { s += rect(i * 110 - 10, 430 - h, 96, h, '#101018', '#1d1d28'); });
      for (let i = 0; i < 4; i++) { const lx = 120 + i * 240; s += circ(lx, 300, 60, 'url(#kw)', 0.8 + 0.2 * S(t * 3 + i)) + L(lx, 430, lx, 305, 6, '#2c2c36') + circ(lx, 302, 8, '#ffd9a0'); }
      s += rect(0, 430, 960, 110, '#0e0e14') + floor;
      for (let i = 0; i < 8; i++) { const o = (((i * 140 - t * 120) % 1120) + 1120) % 1120 - 80; s += L(o, 492, o + 50, 492, 4, '#3a3a46'); }
      return s;
    },
  },
  desk: {
    ground: flat, x0: 470, x1: 470, seat: { x: 470, y: 378 }, vx: 160, vy: 430, spread: false,
    bg: ({ t }) => floor + circ(720, 270, 170, 'url(#kw)', 0.8 + 0.1 * S(t * 2)) + rect(560, 360, 340, 14, '#2a2a34', '#4a4a5a', 2, 4) + L(590, 374, 590, 430, 10, '#23232c') + L(870, 374, 870, 430, 10, '#23232c') +
      rect(780, 326, 80, 34, '#3a2f45') + rect(786, 300, 70, 26, '#2f3a45') + L(640, 360, 670, 300, 6, '#666') + L(670, 300, 720, 280, 6, '#666') + `<path d="M702 276 L744 270 L736 296 Z" fill="#ffd9a0"/>` + rect(438, 395, 64, 12, '#23232c', 'none', 2, 4) + L(470, 407, 470, 430, 8, '#23232c'),
  },
  hill: {
    ground: hillQ, x0: 480, x1: 480, vx: 150, vy: 430, spread: true,
    bg: ({ t }) => `<rect width="960" height="540" fill="url(#ks)"/>` + circ(480, 330 - cl(t / 4, 0, 1) * 40, 74, '#ffd9a0', 0.92) + `<path d="M0 430 L160 360 L300 410 L420 340 L560 420 L720 350 L960 420 L960 540 L0 540Z" fill="#2a1a26"/><path d="M220 540 Q480 120 740 540Z" fill="#150f18"/>`,
  },
  gym: {
    ground: flat, x0: 480, x1: 480, vx: 150, vy: 430, spread: false,
    bg: ({ t, pose }) => {
      const sw = (pose === 'punch' ? 9 : 3) * S(t * (pose === 'punch' ? 8 : 2.5));
      let s = rect(0, 0, 960, 430, '#0d0d12') + win(90, 60, 150, 90) + floor;
      for (let i = 0; i < 5; i++) s += rect(60 + i * 32, 380, 20, 50, '#2a2a34', '#555', 2, 3) + rect(54 + i * 32, 388 - i * 4, 32, 7, '#444');
      s += L(700, 0, 700, 140, 4, '#777') + `<g transform="rotate(${f1(sw)} 700 140)">` + rect(668, 140, 64, 200, '#a82020', '#5a0f0f', 3, 26) + L(668, 190, 732, 190, 3, '#5a0f0f') + L(668, 290, 732, 290, 3, '#5a0f0f') + `</g>`;
      return s;
    },
  },
  library: {
    ground: flat, x0: 480, x1: 480, vx: 880, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = floor;
      for (const bx of [40, 700]) {
        s += rect(bx, 80, 220, 350, '#14100e', '#3a2f26', 3);
        for (let r = 0; r < 4; r++) { let x = bx + 8; for (let i = 0; i < 12; i++) { const w = 10 + rnd(r * 20 + i + bx) * 10, h = 54 + rnd(i * 7 + r + bx, 2) * 18; s += rect(x, 80 + r * 86 + 78 - h, w, h, ['#6b3b3b', '#3b5a6b', '#5a6b3b', '#6b5a3b', '#4a3b6b'][Math.floor(rnd(i + r * 12 + bx, 3) * 5)]); x += w + 2; if (x > bx + 205) break; } s += rect(bx, 80 + r * 86 + 80, 220, 5, '#3a2f26'); }
      }
      s += circ(480, 200, 170, 'url(#kw)', 0.45 + 0.08 * S(t * 2)) + L(480, 0, 480, 110, 3, '#555') + `<path d="M450 110 L510 110 L520 140 L440 140Z" fill="#2a2418" stroke="#7a6a3a" stroke-width="2"/>` + circ(480, 140, 9, '#ffd9a0');
      return s;
    },
  },
  rooftop: {
    ground: flat, x0: 480, x1: 480, vx: 150, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = `<rect width="960" height="430" fill="url(#kd)"/>`;
      for (let i = 0; i < 38; i++) s += star(rnd(i) * 960, rnd(i, 2) * 230, 2.5 + rnd(i, 3) * 3.5, 0.3 + 0.6 * A(S(t * 1.6 + i)));
      s += moon(800, 90, 28);
      for (let i = 0; i < 9; i++) { const h = 120 + rnd(i, 11) * 90, x = i * 118 - 30; s += rect(x, 420 - h, 100, h + 20, '#16264a'); }
      for (let i = 0; i < 11; i++) {
        const h = 50 + rnd(i, 5) * 120, x = i * 90 - 20, w = 74 + rnd(i, 6) * 20;
        s += rect(x, 420 - h, w, h + 20, '#0a1620');
        if (i % 3 === 0) s += rect(x + 6, 420 - h - 14, w - 12, 14, '#0a1620');
        if (i % 4 === 1) s += L(x + w / 2, 420 - h, x + w / 2, 420 - h - 34, 3, '#0a1620') + circ(x + w / 2, 420 - h - 36, 3, R, A(S(t * 3 + i)));
        if (i % 4 === 2) s += rect(x + 12, 420 - h - 26, 26, 22, '#0a1620') + poly([[x + 8, 420 - h - 26], [x + 25, 420 - h - 38], [x + 42, 420 - h - 26]], '#0a1620');
        for (let w2 = 0; w2 < 8; w2++) if (rnd(i * 9 + w2, 7) > 0.5) s += rect(x + 8 + (w2 % 4) * 16, 430 - h + Math.floor(w2 / 4) * 24 - 12, 9, 12, rnd(i * 9 + w2, 8) > 0.6 ? '#8fe3d6' : '#ffc27a');
      }
      s += rect(0, 430, 960, 110, '#16161d') + L(0, 430, 960, 430, 5, '#34343e') + rect(740, 300, 100, 130, '#101018', '#2a2a36', 2) + L(900, 430, 900, 290, 3, '#444') + circ(900, 288, 4, R, A(S(t * 3)));
      return s;
    },
  },
  forest: {
    ground: flat, x0: 120, x1: 800, vx: 840, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = `<rect width="960" height="540" fill="#0a1a20"/>` + moon(800, 110, 30) + circ(800, 110, 100, 'url(#kb)', 0.25);
      for (let i = 0; i < 12; i++) { const bx = i * 86 + 20, bh = 150 + rnd(i) * 70; s += L(bx, 410, bx, 410 - bh, 8, '#10272c') + circ(bx, 410 - bh, 44 + rnd(i, 3) * 20, '#12302f') + circ(bx + 24, 410 - bh + 26, 32, '#0f2a2a'); }
      for (let i = 0; i < 6; i++) s += pine(i * 190 + 60, 440, 240 + rnd(i, 4) * 60, '#071418');
      s += ell(480, 420, 520, 26, '#9fe0d0', 0.06) + rect(0, 430, 960, 110, '#08171a') + floor;
      for (let i = 0; i < 16; i++) s += circ(rnd(i) * 960 + S(t + i) * 20, 250 + rnd(i, 2) * 180 + S(t * 1.3 + i) * 12, 2.4, '#d6ff7a', 0.4 + 0.5 * A(S(t * 2 + i)));
      return s;
    },
  },
  beach: {
    ground: flat, x0: 120, x1: 800, vx: 860, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = `<rect width="960" height="300" fill="url(#kd)"/>` + circ(480, 300, 90, '#ffd9a0', 0.9) + rect(0, 300, 960, 130, '#123040');
      for (let i = 0; i < 9; i++) { const y = 310 + i * 13; s += `<path d="M0 ${y} Q120 ${f1(y - 6 + S(t * 1.5 + i) * 4)} 240 ${y} T480 ${y} T720 ${y} T960 ${y}" stroke="#2f7a86" stroke-width="2" fill="none" opacity="${(0.8 - i * 0.07).toFixed(2)}"/>`; }
      s += rect(0, 430, 960, 110, '#2e2820') + floor;
      return s;
    },
  },
  mirror_room: {
    ground: flat, x0: 360, x1: 360, vx: 880, vy: 430, spread: false,
    bg: ({ t }) => floor + `<ellipse cx="700" cy="270" rx="100" ry="158" fill="#0a0a12" stroke="#6a6a80" stroke-width="6"/><clipPath id="kmc"><ellipse cx="700" cy="270" rx="97" ry="155"/></clipPath><g clip-path="url(#kmc)" transform="translate(700 420) scale(.78) translate(-700 -420)"><g opacity="${(0.7 + 0.3 * S(t * 4)).toFixed(2)}">${vill(700, 430, 1, false)}</g></g>` +
      L(700, 112, 690, 190, 2, '#ffffff99') + L(690, 190, 740, 250, 2, '#ffffff99') + L(690, 190, 650, 260, 2, '#ffffff99') + L(740, 250, 760, 340, 2, '#ffffff99') + L(650, 260, 640, 330, 2, '#ffffff99'),
  },
  kitchen: {
    ground: flat, x0: 440, x1: 440, vx: 120, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = floor + win(300, 90, 140, 120) + moon(405, 125, 12);
      for (let i = 0; i < 4; i++) s += rect(540 + i * 90, 100, 82, 110, '#16161d', '#3a3a46', 2, 3);
      s += rect(540, 340, 360, 90, '#1b1b24', '#3a3a46', 3) + rect(540, 330, 360, 12, '#2a2a34', '#4a4a5a', 2) + rect(660, 292, 34, 38, '#2a2a34', '#666', 2, 6) + L(660, 304, 640, 296, 4, '#666');
      for (let i = 0; i < 3; i++) s += arc(`M${677 + i * 6} 288 q-6 -10 0 -18 q6 -8 0 -16`, '#cfcfcf', 2).replace('<path', `<path opacity="${(0.6 - ((t * 25 + i * 9) % 30) / 60).toFixed(2)}"`);
      return s;
    },
  },
  office: {
    ground: flat, x0: 470, x1: 470, seat: { x: 470, y: 378 }, vx: 150, vy: 430, spread: false,
    bg: ({ t }) => `<rect width="960" height="430" fill="#0c0f16"/>` + win(90, 70, 200, 150) + circ(780, 110, 40, '#12182a', 1) + `<circle cx="780" cy="110" r="38" fill="none" stroke="#6a7a9a" stroke-width="3"/>` + L(780, 110, 780, 84, 3, '#ccd') + L(780, 110, 798, 120, 3, '#ccd') + floor +
      circ(690, 290, 190, 'url(#kb)', 0.5 + 0.08 * S(t * 5)) + rect(560, 360, 340, 14, '#2a2a34', '#4a4a5a', 2, 4) + L(590, 374, 590, 430, 10, '#23232c') + L(870, 374, 870, 430, 10, '#23232c') + rect(640, 280, 120, 78, '#10141f', '#6a7a9a', 3, 4) + L(700, 358, 700, 345, 8, '#555') + rect(790, 346, 56, 14, '#d8d4c4') + rect(438, 395, 64, 12, '#23232c', 'none', 2, 4) + L(470, 407, 470, 430, 8, '#23232c'),
  },
  void_spot: {
    ground: flat, x0: 480, x1: 480, vx: 800, vy: 430, spread: false,
    bg: () => `<rect width="960" height="540" fill="#030304"/><polygon points="440,0 520,0 660,430 300,430" fill="url(#ksp)"/><ellipse cx="480" cy="432" rx="180" ry="20" fill="#fff" opacity=".1"/>`,
  },
  corridor: {
    ground: flat, x0: 480, x1: 480, vx: 880, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = `<rect width="960" height="540" fill="#08080b"/>` + `<polygon points="0,0 380,170 380,330 0,540" fill="#101016"/><polygon points="960,0 580,170 580,330 960,540" fill="#101016"/><polygon points="0,540 380,330 580,330 960,540" fill="#0c0c11"/><polygon points="0,0 380,170 580,170 960,0" fill="#0b0b10"/>`;
      for (let i = 1; i < 6; i++) { const y = 330 + (i * i) * 8; s += L(380 - i * 40, y, 580 + i * 40, y, 2, '#1c1c26'); }
      s += rect(430, 190, 100, 140, '#f0e2b8', 'none', 0, 3).replace('fill="#f0e2b8"', `fill="#f0e2b8" opacity="${(0.75 + 0.2 * S(t * 3)).toFixed(2)}"`) + circ(480, 260, 190, 'url(#kw)', 0.55);
      return s;
    },
  },
  cafe: {
    ground: flat, x0: 420, x1: 420, seat: { x: 400, y: 380 }, vx: 880, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = `<rect width="960" height="430" fill="#100d0b"/>` + win(540, 80, 300, 190) + floor;
      for (let i = 0; i < 24; i++) { const x = 548 + rnd(i) * 284, y = 86 + (((t * 260 + rnd(i, 2) * 190) % 180)); s += L(x, y, x - 2, y + 10, 2, '#7fb2ff'); }
      s += L(300, 0, 300, 90, 3, '#555') + `<path d="M270 90 L330 90 L346 120 L254 120Z" fill="#2a2418" stroke="#7a6a3a" stroke-width="2"/>` + circ(300, 125, 120, 'url(#kw)', 0.7) +
        rect(470, 372, 230, 12, '#3a2c22', '#6a5040', 2, 4) + L(585, 384, 585, 430, 10, '#2a1f18') + rect(540, 354, 20, 18, '#f1efe6', '#555', 2, 3);
      for (let i = 0; i < 2; i++) s += arc(`M${545 + i * 8} 350 q-4 -8 0 -14 q4 -6 0 -12`, '#cfcfcf', 2).replace('<path', `<path opacity="${(0.6 - ((t * 20 + i * 9) % 24) / 50).toFixed(2)}"`);
      return s;
    },
  },
  snow: {
    ground: flat, x0: 120, x1: 800, vx: 860, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = `<rect width="960" height="430" fill="#0d2530"/>` + moon(220, 100, 26);
      s += `<path d="M0 400 Q200 340 400 390 T800 380 T960 400 L960 540 L0 540Z" fill="#1e2740"/>`;
      for (const tx of [120, 330, 640, 860]) { s += L(tx, 430, tx, 300, 6, '#0b0f1c'); s += L(tx, 340, tx - 40, 300, 4, '#0b0f1c') + L(tx, 330, tx + 36, 292, 4, '#0b0f1c') + L(tx, 370, tx + 30, 340, 4, '#0b0f1c'); }
      s += rect(0, 430, 960, 110, '#2a3550') + floor;
      for (let i = 0; i < 70; i++) s += circ(((rnd(i) * 960 + S(t + i) * 24) % 960 + 960) % 960, (rnd(i, 2) * 540 + t * (30 + rnd(i, 3) * 40)) % 540, 1.5 + rnd(i, 4) * 1.8, '#fff', 0.75);
      return s;
    },
  },
  clock_room: {
    ground: flat, x0: 480, x1: 480, vx: 860, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = `<rect width="960" height="430" fill="#0b0b10"/>` + `<circle cx="480" cy="220" r="170" fill="#101018" stroke="#55555f" stroke-width="6"/>`;
      for (let i = 0; i < 12; i++) { const a = rad(i * 30); s += L(480 + S(a) * 150, 220 - C(a) * 150, 480 + S(a) * 164, 220 - C(a) * 164, 5, '#77778a'); }
      const m = rad(t * 90), h = rad(t * 7.5);
      s += L(480, 220, 480 + S(m) * 130, 220 - C(m) * 130, 5, '#cfcfe0') + L(480, 220, 480 + S(h) * 90, 220 - C(h) * 90, 8, '#cfcfe0') + circ(480, 220, 9, R) + floor;
      return s;
    },
  },
  // ---- v3 sets (+30)
  skyline: {
    ground: flat, x0: 120, x1: 800, vx: 820, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = `<rect width="960" height="430" fill="url(#kd)"/>` + moon(820, 90, 24);
      for (let ly = 0; ly < 2; ly++) for (let i = 0; i < 12; i++) {
        const h = (ly ? 90 : 150) + rnd(i, ly + 9) * (ly ? 60 : 130), x = i * 84 - 20 + ly * 40;
        s += rect(x, 430 - h, 70, h, ly ? '#1d3040' : '#0a1822') + (i % 3 === 0 ? poly([[x, 430 - h], [x + 35, 430 - h - 22], [x + 70, 430 - h]], ly ? '#1d3040' : '#0a1822') : '');
        for (let w = 0; w < 8; w++) if (rnd(i * 8 + w, ly + 3) > 0.45) s += ro(x + 8 + (w % 4) * 15, 430 - h + 10 + Math.floor(w / 4) * 18, 7, 9, (i + w) % 3 ? '#ffc27a' : '#8fe3d6', 0.4 + 0.5 * A(S(t * 1.5 + i + w)));
      }
      return s + rect(0, 430, 960, 110, '#0d0d14') + floor;
    },
  },
  subway: {
    ground: flat, x0: 120, x1: 800, vx: 840, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = rect(0, 0, 960, 430, '#0b0d12');
      for (let i = 0; i < 17; i++) s += L(i * 60, 0, i * 60, 170, 2, '#151821');
      s += rect(0, 170, 960, 130, '#222833');
      for (let i = 0; i < 5; i++) s += ro(30 + i * 190, 190, 130, 70, '#e8dba5', 0.65 + 0.2 * S(t * 9 + i), 4) + L(30 + i * 190 + 65, 170, 30 + i * 190 + 65, 300, 3, '#0b0d12');
      s += rect(0, 300, 960, 130, '#15171d') + rect(110, 0, 26, 430, '#1c1f28') + rect(740, 0, 26, 430, '#1c1f28') + circ(480, 20, 200, 'url(#kw)', 0.35 + 0.05 * S(t * 7));
      return s + rect(0, 430, 960, 110, '#0e0f14') + floor + L(0, 456, 960, 456, 8, '#d9b31a');
    },
  },
  train: {
    ground: flat, x0: 470, x1: 470, seat: { x: 470, y: 372 }, vx: 860, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = rect(0, 0, 960, 430, '#101218') + floor;
      for (let k = 0; k < 3; k++) {
        const x = 90 + k * 270;
        s += rect(x, 80, 200, 140, '#05070c', '#46485c', 4, 6);
        for (let j = 0; j < 4; j++) { const px = x + mod(j * 70 - t * 300, 200); s += L(px, 82, px, 218, 6, '#1a2030') + circ(px - 14, 150 + (j % 2) * 30, 3, '#ffd9a0', 0.8); }
      }
      s += L(0, 40, 960, 40, 6, '#8a8f9a');
      for (let i = 0; i < 6; i++) s += L(100 + i * 150, 40, 100 + i * 150 + S(t * 2 + i) * 5, 84, 3, '#777') + `<circle cx="${f1(100 + i * 150 + S(t * 2 + i) * 5)}" cy="90" r="8" fill="none" stroke="#999" stroke-width="3"/>`;
      return s + rect(300, 290, 340, 66, '#222836', '#3a4050', 2, 8) + rect(300, 362, 340, 22, '#2a3140', '#3a4050', 2, 6) + rect(0, 384, 960, 46, '#0d0f14');
    },
  },
  bus_stop: {
    ground: flat, x0: 120, x1: 800, seat: { x: 470, y: 372 }, vx: 870, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = rect(0, 0, 960, 430, '#0b0d14');
      for (let i = 0; i < 8; i++) { const h = 110 + rnd(i, 2) * 120; s += rect(i * 130 - 10, 430 - h, 110, h, '#10121c'); }
      const cx = mod(t * 220, 1300) - 170;
      s += ro(cx, 350, 120, 50, '#1a1c26', 1, 8) + circ(cx + 124, 372, 30, 'url(#kw)', 0.9) + circ(cx + 118, 372, 5, '#ffd9a0');
      s += rect(300, 150, 340, 10, '#2a2a34') + L(310, 160, 310, 430, 8, '#2a2a34') + L(630, 160, 630, 430, 8, '#2a2a34') + rect(660, 170, 86, 200, '#10182a', '#46485c', 3) + circ(703, 270, 130, 'url(#kb)', 0.45 + 0.1 * S(t * 4));
      s += rect(380, 362, 200, 12, '#3a2f26', '#6a5040', 2, 3) + L(400, 374, 400, 430, 8, '#2a1f18') + L(560, 374, 560, 430, 8, '#2a1f18');
      s += L(120, 430, 120, 200, 6, '#2c2c36') + circ(120, 196, 9, '#ffd9a0') + circ(120, 200, 100, 'url(#kw)', 0.8);
      return s + rect(0, 430, 960, 110, '#0e0e14') + floor;
    },
  },
  classroom: {
    ground: flat, x0: 420, x1: 420, seat: { x: 420, y: 378 }, vx: 860, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = rect(0, 0, 960, 430, '#12201f') + rect(60, 60, 460, 170, '#0f2a22', '#6b5a3a', 6, 4) + L(70, 238, 510, 238, 6, '#6b5a3a');
      s += arc('M100 130 q40 -30 80 0 t80 0 t80 0', '#cfe8dc', 3) + arc('M100 175 h200 M100 200 h140', '#cfe8dc', 3);
      s += win(700, 70, 170, 140) + moon(790, 110, 14) + circ(620, 50, 28, '#12182a') + `<circle cx="620" cy="50" r="28" fill="none" stroke="#6a7a9a" stroke-width="3"/>` + L(620, 50, 620 + S(t * 0.5) * 18, 50 - C(t * 0.5) * 18, 3, '#ccd') + L(620, 50, 632, 56, 3, '#ccd') + floor;
      for (let i = 0; i < 3; i++) s += rect(60 + i * 90, 370, 70, 8, '#241c16') + L(70 + i * 90, 378, 70 + i * 90, 430, 5, '#1c1612') + L(120 + i * 90, 378, 120 + i * 90, 430, 5, '#1c1612');
      s += rect(470, 352, 240, 12, '#3a2f26', '#6a5040', 2, 3) + L(490, 364, 490, 430, 8, '#2a1f18') + L(690, 364, 690, 430, 8, '#2a1f18') + rect(388, 395, 64, 12, '#23232c', 'none', 2, 4) + L(420, 407, 420, 430, 8, '#23232c') + L(386, 330, 386, 400, 6, '#23232c');
      return s;
    },
  },
  hospital: {
    ground: flat, x0: 300, x1: 300, vx: 860, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = rect(0, 0, 960, 430, '#101a1c') + rect(0, 300, 960, 130, '#142428') + win(90, 70, 150, 130) + moon(190, 105, 12) + floor;
      s += rect(560, 330, 320, 30, '#c9d4d6', '#6a7a7e', 2, 8) + rect(560, 300, 24, 70, '#6a7a7e') + rect(860, 320, 14, 110, '#6a7a7e') + L(580, 360, 580, 430, 6, '#6a7a7e') + L(860, 360, 860, 430, 6, '#6a7a7e');
      s += L(520, 430, 520, 190, 4, '#9aa') + rect(500, 160, 40, 36, '#8fd0ff', '#6a7a7e', 2, 8) + L(520, 196, 540, 300, 2, '#9aa');
      s += rect(680, 110, 150, 100, '#050a0c', '#6a7a7e', 4, 4);
      let d = 'M690 170';
      for (let x = 0; x <= 130; x += 5) { const k = mod(x + t * 80, 100); d += ` L${690 + x} ${f1(170 - (k > 40 && k < 45 ? 34 : k > 45 && k < 50 ? -18 : 0))}`; }
      return s + arc(d, '#7dff9a', 3) + circ(755, 160, 130, 'url(#kb)', 0.15);
    },
  },
  park: {
    ground: flat, x0: 120, x1: 800, seat: { x: 470, y: 372 }, vx: 860, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = rect(0, 0, 960, 430, '#10262e') + moon(180, 90, 24);
      for (let i = 0; i < 7; i++) { const x = i * 150 - 20; s += L(x, 430, x, 250, 12, '#0b0d12') + circ(x, 230, 64 + rnd(i) * 22, '#0e1a18') + circ(x + 30, 260, 44, '#0c1614'); }
      s += rect(0, 430, 960, 110, '#0c120f') + floor + L(850, 430, 850, 230, 6, '#2c2c36') + circ(850, 226, 9, '#ffd9a0') + circ(850, 230, 110, 'url(#kw)', 0.75 + 0.1 * S(t * 3));
      return s + rect(370, 352, 220, 12, '#3a2f26', '#6a5040', 2, 3) + rect(370, 316, 220, 10, '#3a2f26', '#6a5040', 2, 3) + L(386, 364, 386, 430, 8, '#2a1f18') + L(574, 364, 574, 430, 8, '#2a1f18');
    },
  },
  bridge: {
    ground: flat, x0: 120, x1: 800, vx: 860, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = `<rect width="960" height="430" fill="url(#kd)"/>` + moon(170, 100, 26);
      for (let i = 0; i < 26; i++) s += star(rnd(i) * 960, rnd(i, 2) * 200, 2.5 + rnd(i, 3) * 3, 0.3 + 0.6 * A(S(t * 1.6 + i)));
      s += L(160, 430, 160, 80, 14, '#0b0b14') + L(800, 430, 800, 80, 14, '#0b0b14') + `<path d="M0 300 Q160 80 160 80 Q480 330 800 80 Q960 200 960 260" fill="none" stroke="#1a1a28" stroke-width="5"/>`;
      for (let i = 0; i < 12; i++) { const x = 200 + i * 50, y = 80 + 250 * (1 - Math.pow((x - 480) / 320, 2)) * 0.62 + 20; s += L(x, y, x, 430, 2, '#1a1a28'); }
      s += L(0, 380, 960, 380, 5, '#2a2a36');
      for (let i = 0; i < 24; i++) s += L(i * 42, 380, i * 42, 430, 3, '#2a2a36');
      s += rect(0, 430, 960, 110, '#080c1a') + floor;
      for (let i = 0; i < 6; i++) s += `<path d="M0 ${460 + i * 15} q60 ${f1(S(t * 1.5 + i) * 4 - 4)} 120 0 t120 0 t120 0 t120 0 t120 0 t120 0 t120 0 t120 0" stroke="#1d2a4e" stroke-width="2" fill="none"/>`;
      return s;
    },
  },
  desert: {
    ground: flat, x0: 120, x1: 800, vx: 860, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = `<rect width="960" height="430" fill="url(#ks)"/>` + circ(300, 330, 90, '#ffd9a0', 0.92);
      s += `<path d="M0 400 Q200 320 420 390 T960 360 L960 540 L0 540Z" fill="#3a2418"/><path d="M0 430 Q300 360 560 420 T960 410 L960 540 L0 540Z" fill="#2a1a12"/>`;
      for (const cx of [620, 760, 880]) s += L(cx, 420, cx, 340, 10, '#0f2018') + L(cx, 380, cx - 22, 380, 7, '#0f2018') + L(cx - 22, 380, cx - 22, 350, 7, '#0f2018') + L(cx, 370, cx + 22, 370, 7, '#0f2018') + L(cx + 22, 370, cx + 22, 340, 7, '#0f2018');
      for (let i = 0; i < 5; i++) s += arc(`M${100 + i * 180} ${380 - i * 4} q40 ${f1(-8 + S(t * 3 + i) * 3)} 80 0`, '#ffd9a0', 2).replace('<path', '<path opacity=".25"');
      return s + rect(0, 430, 960, 110, '#2a1a12') + floor;
    },
  },
  mountain: {
    ground: flat, x0: 120, x1: 800, vx: 860, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = `<rect width="960" height="430" fill="url(#kd)"/>` + moon(140, 80, 22);
      s += poly([[0, 430], [180, 170], [330, 430]], '#1a1c2e') + poly([[180, 170], [150, 215], [180, 205], [205, 222]], '#e6ecff', 0.9);
      s += poly([[220, 430], [480, 90], [740, 430]], '#10111e') + poly([[480, 90], [430, 160], [465, 148], [490, 170], [520, 150], [535, 160]], '#e6ecff', 0.92);
      s += poly([[600, 430], [800, 200], [960, 430]], '#1a1c2e') + poly([[800, 200], [770, 240], [800, 232], [830, 248]], '#e6ecff', 0.9);
      for (let i = 0; i < 4; i++) s += ell(mod(i * 300 + t * 14, 1200) - 120, 150 + i * 40, 120, 18, '#fff', 0.07);
      return s + rect(0, 430, 960, 110, '#1a1d24') + floor;
    },
  },
  cave: {
    ground: flat, x0: 120, x1: 800, vx: 860, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = rect(0, 0, 960, 540, '#07070b');
      for (let i = 0; i < 12; i++) { const x = i * 84 + rnd(i) * 30, h = 50 + rnd(i, 2) * 110; s += poly([[x - 22, 0], [x + 22, 0], [x, h]], '#12121a'); }
      for (let i = 0; i < 8; i++) { const x = 40 + i * 120 + rnd(i, 3) * 40, h = 40 + rnd(i, 4) * 80; s += poly([[x - 26, 430], [x + 26, 430], [x, 430 - h]], '#0e0e15'); }
      const cr: Array<[number, number, string]> = [[160, 400, '#6fa0ff'], [760, 410, '#b46fff'], [880, 395, '#6fa0ff']];
      for (const [cx, cy, col] of cr) s += circ(cx, cy, 90, col, 0.14 + 0.08 * S(t * 2 + cx)) + poly([[cx - 10, cy + 30], [cx, cy - 20], [cx + 10, cy + 30]], col, 0.9) + poly([[cx + 8, cy + 30], [cx + 18, cy], [cx + 26, cy + 30]], col, 0.7);
      const dy = mod(t * 220, 430);
      return s + circ(560, dy, 3, '#9fb8ff', 0.8) + rect(0, 430, 960, 110, '#0a0a10') + floor;
    },
  },
  space: {
    ground: flat, x0: 120, x1: 800, vx: 860, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = rect(0, 0, 960, 540, '#03030a') + ell(300, 160, 260, 90, '#5a2a8a', 0.18).replace('<ellipse', '<ellipse filter="url(#kf)"') + ell(700, 260, 220, 80, '#2a4a9a', 0.16).replace('<ellipse', '<ellipse filter="url(#kf)"');
      for (let i = 0; i < 90; i++) s += circ(rnd(i) * 960, rnd(i, 2) * 430, 0.8 + rnd(i, 3) * 1.4, '#fff', 0.3 + 0.6 * A(S(t * 1.5 + i)));
      s += circ(720, 150, 80, '#8a4a2a') + circ(700, 130, 70, '#a8603a', 0.5) + `<ellipse cx="720" cy="150" rx="130" ry="22" fill="none" stroke="#d9b27a" stroke-width="4" opacity=".8" transform="rotate(-18 720 150)"/>`;
      s += circ(140, 100, 36, '#3a6aa8') + circ(128, 92, 30, '#2a8a5a', 0.5);
      for (let i = 0; i < 3; i++) { const ax = 220 + i * 260 + S(t * 0.6 + i) * 20, ay = 250 + i * 40 + C(t * 0.8 + i) * 14; s += `<polygon points="${f1(ax - 20)},${f1(ay)} ${f1(ax - 8)},${f1(ay - 16)} ${f1(ax + 14)},${f1(ay - 10)} ${f1(ax + 20)},${f1(ay + 8)} ${f1(ax)},${f1(ay + 16)}" fill="#2a2a38" stroke="#4a4a5a" stroke-width="2"/>`; }
      return s + rect(0, 430, 960, 110, '#14142a') + L(0, 430, 960, 430, 4, '#6a6aff') + ell(480, 432, 420, 14, '#6a6aff', 0.12);
    },
  },
  underwater: {
    ground: flat, x0: 120, x1: 800, vx: 860, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = rect(0, 0, 960, 430, '#0a2a44') + ro(0, 0, 960, 200, '#2a8ab8', 0.25);
      for (let i = 0; i < 5; i++) s += poly([[100 + i * 190, 0], [150 + i * 190, 0], [230 + i * 190 + S(t * 0.7 + i) * 30, 430], [120 + i * 190 + S(t * 0.7 + i) * 30, 430]], '#bfefff', 0.06);
      for (let i = 0; i < 11; i++) { const x = 40 + i * 90; s += `<path d="M${x} 430 Q${f1(x + S(t * 1.5 + i) * 22)} 380 ${f1(x + S(t * 1.5 + i + 1) * 12)} ${330 - rnd(i) * 40}" stroke="#1f7a5a" stroke-width="7" fill="none" stroke-linecap="round"/>`; }
      for (let i = 0; i < 3; i++) { const fx = mod(t * (60 + i * 25) + i * 340, 1100) - 70, fy = 120 + i * 70 + S(t * 2 + i) * 8; s += ell(fx, fy, 18, 8, '#ffb14a', 0.8) + poly([[fx - 14, fy], [fx - 30, fy - 8], [fx - 30, fy + 8]], '#ffb14a', 0.8); }
      for (let i = 0; i < 20; i++) s += `<circle cx="${f1(rnd(i) * 960 + S(t + i) * 8)}" cy="${f1(540 - mod(t * (30 + rnd(i, 2) * 40) + rnd(i, 3) * 540, 540))}" r="${f1(2 + rnd(i, 4) * 4)}" fill="none" stroke="#cfefff" stroke-width="1.5" opacity=".6"/>`;
      return s + rect(0, 430, 960, 110, '#1a2a30') + floor;
    },
  },
  temple: {
    ground: flat, x0: 120, x1: 800, vx: 860, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = rect(0, 0, 960, 430, '#0f1a22') + moon(150, 90, 24);
      s += rect(200, 170, 22, 260, R) + rect(738, 170, 22, 260, R) + rect(170, 140, 620, 24, R) + rect(190, 190, 580, 14, '#a82020');
      for (let i = 0; i < 6; i++) { const lx = 130 + i * 140; s += L(lx, 0, lx, 60, 2, '#555') + circ(lx, 78, 20, '#ffb85c', 0.85 + 0.1 * S(t * 3 + i)) + circ(lx, 78, 80, 'url(#kw)', 0.35); }
      s += rect(0, 430, 960, 110, '#14100e') + floor;
      for (let i = 0; i < 4; i++) { const cx = 330 + i * 100; s += rect(cx - 5, 400, 10, 30, '#e8dcc0') + `<ellipse cx="${cx}" cy="${f1(392 + S(t * 9 + i) * 1.5)}" rx="4" ry="9" fill="#ffb85c"/>` + circ(cx, 392, 40, 'url(#kw)', 0.5); }
      return s;
    },
  },
  stage: {
    ground: flat, x0: 120, x1: 800, vx: 860, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = rect(0, 0, 960, 430, '#0a060a') + rect(0, 0, 130, 430, '#5a0f1a') + rect(830, 0, 130, 430, '#5a0f1a');
      for (let i = 0; i < 6; i++) s += L(i * 24 + 10, 0, i * 24 + 10, 430, 3, '#3a0a10') + L(830 + i * 24 + 10, 0, 830 + i * 24 + 10, 430, 3, '#3a0a10');
      s += rect(0, 0, 960, 40, '#3a0a10');
      for (let i = 0; i < 3; i++) { const a = 480 + (i - 1) * 190; s += poly([[a - 20, 40], [a + 20, 40], [a + 140 + S(t * 0.9 + i) * 60, 430], [a - 140 + S(t * 0.9 + i) * 60, 430]], '#fff', 0.07) + circ(a, 44, 10, '#ffd9a0'); }
      s += rect(0, 430, 960, 110, '#2a1a12') + floor;
      for (let i = 0; i < 16; i++) s += circ(i * 62 + 20 + rnd(i) * 14, 505 + rnd(i, 2) * 12, 22, '#050305') + rect(i * 62 + 4, 520, 36, 30, '#050305');
      return s;
    },
  },
  boxing_ring: {
    ground: flat, x0: 480, x1: 480, vx: 860, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = rect(0, 0, 960, 430, '#08080c');
      for (let r = 0; r < 4; r++) for (let i = 0; i < 24; i++) s += circ(i * 42 + 20 + (r % 2) * 20, 60 + r * 26, 9, '#14141c');
      for (let i = 0; i < 6; i++) if (Math.floor(t * 6 + i * 3) % 7 === 0) s += circ(rnd(i, Math.floor(t * 6 + i * 3)) * 960, 60 + rnd(i, 4) * 100, 5, '#fff', 0.9);
      s += poly([[480 - 60, 0], [480 + 60, 0], [480 + 220, 430], [480 - 220, 430]], '#fff', 0.05);
      s += rect(50, 230, 18, 200, '#2a2a34') + rect(892, 230, 18, 200, '#2a2a34');
      const rc = [R, '#e8e8e8', '#3b6cff'];
      for (let i = 0; i < 3; i++) s += L(59, 260 + i * 50, 901, 260 + i * 50, 6, rc[i]);
      return s + rect(0, 430, 960, 110, '#1c2a44') + floor;
    },
  },
  bathroom: {
    ground: flat, x0: 330, x1: 330, vx: 860, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = rect(0, 0, 960, 430, '#0f1518');
      for (let i = 0; i < 17; i++) s += L(i * 60, 0, i * 60, 430, 2, '#162126');
      for (let j = 0; j < 8; j++) s += L(0, j * 60, 960, j * 60, 2, '#162126');
      s += rect(560, 90, 170, 230, '#0a1014', '#8a9aa0', 6, 14) + poly([[580, 110], [620, 110], [570, 300], [570, 250]], '#fff', 0.07);
      s += rect(560, 360, 170, 16, '#c9d4d6', '#6a7a7e', 2, 6) + rect(610, 376, 70, 54, '#aab4b6', '#6a7a7e', 2) + L(645, 330, 645, 360, 6, '#9aa') + L(645, 332, 665, 332, 6, '#9aa');
      const dd = mod(t * 140, 40);
      s += circ(665, 338 + dd, 3, '#9fd0ff', 0.8 * (1 - dd / 40));
      s += rect(60, 60, 130, 370, '#9fc0d0', 'none', 0, 6).replace('fill="#9fc0d0"', 'fill="#9fc0d0" opacity=".16"') + L(60, 62, 190, 62, 5, '#8a9aa0');
      for (let i = 0; i < 5; i++) s += `<circle cx="${70 + i * 28}" cy="68" r="6" fill="none" stroke="#8a9aa0" stroke-width="3"/>`;
      return s + floor;
    },
  },
  garage: {
    ground: flat, x0: 120, x1: 800, vx: 860, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = rect(0, 0, 960, 430, '#0c0d10') + rect(360, 70, 340, 300, '#15161c', '#34363f', 3);
      for (let i = 0; i < 12; i++) s += L(360, 70 + i * 25, 700, 70 + i * 25, 2, '#2a2c35');
      s += `<path d="M60 430 L60 380 Q80 340 140 336 L190 310 Q230 296 280 310 L330 336 Q380 340 380 380 L380 430Z" fill="#1c1e28" stroke="#34363f" stroke-width="3"/>` + circ(140, 430, 28, '#0a0a0e', 1) + circ(300, 430, 28, '#0a0a0e', 1) + circ(140, 430, 12, '#3a3c46') + circ(300, 430, 12, '#3a3c46');
      s += rect(740, 110, 190, 200, '#12131a', '#34363f', 3);
      for (let i = 0; i < 5; i++) s += L(760 + i * 34, 130, 760 + i * 34, 130 + 40 + (i % 2) * 24, 4, '#6a6c76') + circ(760 + i * 34, 130, 5, '#6a6c76');
      s += rect(740, 340, 190, 12, '#3a2f26') + L(760, 352, 760, 430, 8, '#2a1f18') + L(910, 352, 910, 430, 8, '#2a1f18');
      s += L(540, 0, 540, 40, 2, '#777') + circ(540, 46, 9, '#ffd9a0') + circ(540, 60, 170, 'url(#kw)', 0.55 + 0.1 * S(t * 6));
      return s + floor;
    },
  },
  attic: {
    ground: flat, x0: 120, x1: 800, vx: 860, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = rect(0, 0, 960, 430, '#0e0a08') + poly([[0, 0], [960, 0], [960, 120], [480, 40], [0, 120]], '#1a120e');
      for (let i = 0; i < 9; i++) s += L(i * 120, 40 + Math.abs(i * 120 - 480) * 0.165, i * 120, 430, 8, '#1f1610');
      s += L(0, 120, 480, 40, 10, '#2a1d14') + L(960, 120, 480, 40, 10, '#2a1d14');
      s += circ(480, 150, 54, '#0a0e18', 1) + `<circle cx="480" cy="150" r="54" fill="none" stroke="#6a5a3a" stroke-width="6"/>` + L(426, 150, 534, 150, 4, '#6a5a3a') + L(480, 96, 480, 204, 4, '#6a5a3a');
      s += poly([[440, 190], [520, 190], [640, 430], [340, 430]], '#cfd6ff', 0.07);
      s += rect(120, 350, 90, 80, '#2a1d14', '#4a3a2a', 2) + rect(140, 310, 70, 40, '#241a12', '#4a3a2a', 2) + rect(740, 330, 120, 100, '#1f1610', '#4a3a2a', 3, 6) + L(740, 360, 860, 360, 3, '#4a3a2a');
      s += arc('M0 130 Q60 150 90 190 M0 130 Q30 160 40 230', '#fff', 1.5).replace('<path', '<path opacity=".3"');
      for (let i = 0; i < 24; i++) s += circ(rnd(i) * 960 + S(t * 0.6 + i) * 10, mod(rnd(i, 2) * 430 + t * 6, 430), 1.2, '#ffe9c0', 0.4);
      return s + floor;
    },
  },
  market: {
    ground: flat, x0: 120, x1: 800, vx: 860, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = rect(0, 0, 960, 430, '#0c0a10');
      for (let i = 0; i < 4; i++) { const x = 20 + i * 240; s += rect(x, 250, 200, 180, '#15121a', '#2a2630', 2); for (let k = 0; k < 8; k++) s += rect(x + k * 25, 220, 25, 36, k % 2 ? '#e8dcc0' : R, 'none', 0).replace('<rect', '<rect opacity=".75"'); s += rect(x + 20, 350, 160, 14, '#3a2f26'); }
      s += L(0, 120, 960, 150, 2, '#555');
      for (let i = 0; i < 12; i++) { const lx = 40 + i * 80, ly = 120 + 30 * (lx / 960) + 10, sw = S(t * 2 + i) * 4; s += L(lx, ly, lx + sw, ly + 24, 2, '#555') + circ(lx + sw, ly + 32, 12, '#ff8a3b', 0.9) + circ(lx + sw, ly + 32, 60, 'url(#kw)', 0.5); }
      for (let i = 0; i < 14; i++) s += circ(i * 70 + 20, 400 + rnd(i) * 12, 14, '#07060a') + rect(i * 70 + 8, 410, 24, 22, '#07060a');
      return s + rect(0, 430, 960, 110, '#14110f') + floor;
    },
  },
  highway: {
    ground: flat, x0: 120, x1: 800, vx: 860, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = `<rect width="960" height="430" fill="url(#kd)"/>`;
      for (let i = 0; i < 12; i++) s += circ(rnd(i) * 960, 220 + rnd(i, 2) * 90, 2, '#ffd9a0', 0.6);
      s += rect(0, 330, 960, 14, '#34343e');
      for (let i = 0; i < 3; i++) { const cx = mod(t * (260 + i * 80) + i * 400, 1300) - 170, d = i % 2 ? -1 : 1; s += ro(cx, 300, 80, 28, '#10121a', 1, 8) + circ(cx + (d > 0 ? 82 : -2), 314, 22, 'url(#kw)', 0.85) + circ(cx + (d > 0 ? 78 : 2), 314, 4, '#fff'); }
      s += rect(120, 70, 300, 100, '#0f3a2a', '#cfd', 4, 4) + L(160, 170, 160, 430, 8, '#34343e') + L(380, 170, 380, 430, 8, '#34343e') + txt(270, 135, 'EXIT 47', 36, '#e8f0e8');
      for (let i = 0; i < 5; i++) s += L(i * 220 + 40, 430, i * 220 + 40, 270, 5, '#2c2c36') + circ(i * 220 + 40, 266, 7, '#ffd9a0') + circ(i * 220 + 40, 270, 70, 'url(#kw)', 0.5);
      s += rect(0, 430, 960, 110, '#101016') + floor;
      for (let i = 0; i < 8; i++) { const o = mod(i * 140 - t * 220, 1120) - 80; s += L(o, 492, o + 60, 492, 5, '#d9b31a'); }
      return s;
    },
  },
  field: {
    ground: flat, x0: 120, x1: 800, vx: 860, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = `<rect width="960" height="430" fill="url(#ks)"/>` + circ(200, 340, 70, '#ffd9a0', 0.92) + `<path d="M0 400 Q240 350 480 390 T960 380 L960 540 L0 540Z" fill="#2a1a12"/>`;
      s += poly([[690, 430], [710, 260], [770, 260], [790, 430]], '#150f12') + poly([[680, 260], [740, 220], [800, 260]], '#0e0a0c');
      const wa = t * 1.5;
      for (let i = 0; i < 4; i++) { const a = wa + i * Math.PI / 2; s += L(740, 290, 740 + S(a) * 90, 290 - C(a) * 90, 7, '#1a1214'); }
      s += circ(740, 290, 7, '#0e0a0c') + rect(0, 430, 960, 110, '#1a1208') + floor;
      for (let i = 0; i < 90; i++) { const x = i * 11 + rnd(i) * 6, h = 26 + rnd(i, 2) * 22; s += L(x, 440, x + S(t * 2 + i * 0.4) * 6, 440 - h, 2, '#8a6a24'); }
      return s;
    },
  },
  castle: {
    ground: flat, x0: 120, x1: 800, vx: 860, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = rect(0, 0, 960, 430, '#12101c');
      for (let i = 0; i < 4; i++) { const x = 60 + i * 240; s += rect(x, 60, 80, 370, '#15141c', '#2a2934', 2) + `<path d="M${x + 80} 430 L${x + 80} 200 Q${x + 160} 120 ${x + 240} 200 L${x + 240} 430" fill="#0a090f" stroke="#2a2934" stroke-width="3"/>`; const fl = S(t * 12 + i) * 2; s += L(x + 40, 190, x + 40, 214, 4, '#555') + `<ellipse cx="${x + 40}" cy="${f1(182 + fl)}" rx="6" ry="13" fill="#ffb85c"/>` + circ(x + 40, 182, 80, 'url(#kw)', 0.5 + 0.1 * S(t * 11 + i)); }
      s += poly([[460, 0], [500, 0], [500, 120], [480, 100], [460, 120]], R, 0.8);
      s += poly([[300, 430], [660, 430], [740, 540], [220, 540]], '#5a0f1a', 0.9);
      return s + floor;
    },
  },
  lab: {
    ground: flat, x0: 120, x1: 800, vx: 860, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = rect(0, 0, 960, 430, '#0a1316') + rect(0, 360, 960, 70, '#12222a', '#2a4a58', 2);
      const col = ['#7dff9a', '#6fa0ff', '#ff7be5', '#ffd23f'];
      for (let i = 0; i < 6; i++) { const x = 90 + i * 140; s += `<path d="M${x - 14} 360 L${x - 14} 330 L${x - 26} 296 L${x + 26} 296 L${x + 14} 330 L${x + 14} 360Z" fill="${col[i % 4]}" opacity=".55" stroke="#9ac" stroke-width="2"/>` + circ(x + S(t * 2 + i) * 4, 340 - mod(t * 30 + i * 9, 36), 3, '#fff', 0.7) + circ(x, 330, 60, col[i % 4], 0.08); }
      s += rect(620, 70, 280, 150, '#050a0c', '#4a6a78', 4, 4);
      let d = 'M630 150';
      for (let x = 0; x <= 260; x += 6) d += ` L${630 + x} ${f1(150 + S((x + t * 120) * 0.08) * 28 * S(x * 0.03))}`;
      s += arc(d, '#7dff9a', 3) + L(120, 0, 120, 120, 6, '#2a4a58') + L(120, 120, 220, 170, 5, '#2a4a58');
      if (Math.floor(t * 9) % 6 === 0) s += L(220, 170, 232, 184, 3, '#fff') + L(232, 184, 224, 190, 3, '#9fd0ff');
      return s + rect(0, 430, 960, 110, '#0c161a') + floor;
    },
  },
  server_room: {
    ground: flat, x0: 480, x1: 480, vx: 860, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = rect(0, 0, 960, 430, '#05080c');
      for (const side of [0, 1]) for (let i = 0; i < 3; i++) {
        const x = side ? 640 + i * 110 : 20 + i * 110;
        s += rect(x, 60, 100, 370, '#0c1118', '#26323f', 3);
        for (let r = 0; r < 12; r++) { s += rect(x + 8, 72 + r * 29, 84, 22, '#10171f', '#1c2530', 1); for (let k = 0; k < 4; k++) s += circ(x + 18 + k * 12, 83 + r * 29, 2.4, rnd(i * 50 + r * 4 + k + side * 9, Math.floor(t * 3 + r)) > 0.5 ? '#7dff9a' : '#ff6a3b', 0.9); }
      }
      s += poly([[420, 0], [540, 0], [600, 430], [360, 430]], '#6fa0ff', 0.05);
      return s + rect(0, 430, 960, 110, '#0a1016') + floor + L(0, 440, 960, 440, 3, '#3b6cff');
    },
  },
  graveyard: {
    ground: flat, x0: 120, x1: 800, vx: 860, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = rect(0, 0, 960, 430, '#0c1a1c') + moon(240, 110, 44) + circ(240, 110, 120, 'url(#kw)', 0.22);
      s += L(110, 430, 110, 250, 10, '#06070b') + L(110, 300, 60, 250, 6, '#06070b') + L(110, 280, 160, 220, 5, '#06070b') + L(110, 330, 160, 300, 5, '#06070b');
      for (let i = 0; i < 8; i++) { const x = 220 + i * 90, h = 50 + rnd(i) * 30; s += `<path d="M${x - 24} 430 L${x - 24} ${430 - h} Q${x} ${430 - h - 30} ${x + 24} ${430 - h} L${x + 24} 430Z" fill="#14161e" stroke="#262a36" stroke-width="2"/>` + L(x, 430 - h - 6, x, 430 - h + 18, 3, '#262a36') + L(x - 8, 430 - h + 4, x + 8, 430 - h + 4, 3, '#262a36'); }
      for (let i = 0; i < 3; i++) { const bx = mod(t * (70 + i * 20) + i * 300, 1100) - 70, by = 120 + i * 50 + S(t * 6 + i) * 10, wf = S(t * 14 + i) * 8; s += `<path d="M${f1(bx - 16)} ${f1(by - wf)} Q${f1(bx - 6)} ${f1(by + 4)} ${f1(bx)} ${f1(by)} Q${f1(bx + 6)} ${f1(by + 4)} ${f1(bx + 16)} ${f1(by - wf)} Q${f1(bx + 6)} ${f1(by - 4)} ${f1(bx)} ${f1(by + 6)} Q${f1(bx - 6)} ${f1(by - 4)} ${f1(bx - 16)} ${f1(by - wf)}Z" fill="#050508"/>`; }
      return s + rect(0, 430, 960, 110, '#080b0c') + floor + L(0, 400, 960, 400, 3, '#1a1c24');
    },
  },
  lighthouse: {
    ground: flat, x0: 120, x1: 560, vx: 400, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = `<rect width="960" height="430" fill="url(#kd)"/>`;
      for (let i = 0; i < 30; i++) s += star(rnd(i) * 960, rnd(i, 2) * 220, 2.5 + rnd(i, 3) * 3, 0.3 + 0.6 * A(S(t * 1.6 + i)));
      const sw = S(t * 0.8);
      s += poly([[790, 100], [790 - 820, 100 - 90 * sw - 80], [790 - 820, 100 - 90 * sw + 120]], '#fff3c0', 0.12 * (0.4 + 0.6 * A(sw)));
      s += rect(0, 340, 960, 90, '#0a1226');
      for (let i = 0; i < 6; i++) s += `<path d="M0 ${350 + i * 14} q60 ${f1(S(t * 1.6 + i) * 4 - 4)} 120 0 t120 0 t120 0 t120 0 t120 0 t120 0 t120 0 t120 0" stroke="#1d2a4e" stroke-width="2" fill="none"/>`;
      s += poly([[760, 430], [780, 130], [820, 130], [840, 430]], '#d8d4c4') + poly([[768, 300], [832, 300], [838, 350], [762, 350]], R) + poly([[772, 200], [828, 200], [824, 240], [776, 240]], R) + rect(770, 100, 60, 30, '#2a2a34') + circ(800, 115, 12, '#fff3c0') + circ(800, 115, 90, 'url(#kw)', 0.7) + poly([[765, 100], [800, 70], [835, 100]], '#2a2a34');
      return s + rect(0, 430, 960, 110, '#14161c') + floor;
    },
  },
  finish_line: {
    ground: flat, x0: 120, x1: 640, vx: 880, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = `<rect width="960" height="430" fill="url(#ks)"/>` + poly([[0, 430], [0, 200], [960, 200], [960, 430]], '#120e14');
      for (let r = 0; r < 5; r++) for (let i = 0; i < 40; i++) s += circ(i * 25 + (r % 2) * 12, 240 + r * 30 + rnd(i, r) * 6, 8, '#07050a');
      s += rect(720, 180, 10, 250, '#aaa') + rect(850, 180, 10, 250, '#aaa') + rect(700, 130, 180, 40, '#e8e8e8', '#333', 3, 4) + txt(790, 160, 'FINISH', 26, '#17171b');
      s += L(725, 300, 855, 300 + S(t * 3) * 3, 3, '#fff');
      s += rect(0, 430, 960, 110, '#2a1a1a') + floor;
      for (let r = 0; r < 4; r++) for (let i = 0; i < 2; i++) s += rect(760 + i * 12, 430 + r * 14, 12, 14, (r + i) % 2 ? '#fff' : '#111', 'none', 0);
      for (let i = 1; i < 3; i++) s += L(0, 430 + i * 40, 960, 430 + i * 40, 2, '#ffffff55');
      return s;
    },
  },
  balcony: {
    ground: flat, x0: 120, x1: 800, vx: 860, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = `<rect width="960" height="430" fill="url(#ks)"/>` + circ(480, 330 - cl(t / 4, 0, 1) * 40, 64, '#ffd9a0', 0.92);
      for (let i = 0; i < 14; i++) { const h = 60 + rnd(i, 6) * 130; s += rect(i * 70 - 10, 400 - h, 62, h + 40, '#1d1224', 'none', 0, 0); }
      s += rect(0, 430, 960, 110, '#16121a') + floor + L(0, 330, 960, 330, 6, '#2a2430') + L(0, 346, 960, 346, 3, '#2a2430');
      for (let i = 0; i < 24; i++) s += L(i * 42 + 10, 330, i * 42 + 10, 430, 4, '#2a2430');
      s += `<path d="M0 60 Q480 ${f1(120 + S(t) * 6)} 960 60" stroke="#444" stroke-width="2" fill="none"/>`;
      for (let i = 0; i < 12; i++) { const px = 40 + i * 80, py = 62 + 46 * Math.sin((px / 960) * Math.PI) ; s += circ(px, py, 7, '#ffd9a0', 0.55 + 0.4 * A(S(t * 2 + i))); }
      s += rect(840, 380, 40, 50, '#2a1a12') + circ(860, 370, 26, '#1a3a24');
      return s;
    },
  },
  podium: {
    ground: (x) => (x >= 400 && x <= 560 ? 340 : 430), x0: 480, x1: 480, vx: 860, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = rect(0, 0, 960, 430, '#0a0810');
      for (let i = 0; i < 4; i++) { const a = 160 + i * 214; s += poly([[a - 16, 0], [a + 16, 0], [480 + (a - 480) * 0.3 + 90, 430], [480 + (a - 480) * 0.3 - 90, 430]], '#fff', 0.05 + 0.04 * S(t * 2 + i)); }
      s += rect(0, 430, 960, 110, '#14101a') + floor;
      s += rect(240, 380, 160, 50, '#2a2a38', '#4a4a5a', 3) + txt(320, 418, '2', 32, '#8a8a9a') + rect(400, 340, 160, 90, '#3a3a4c', '#6a6a7a', 3) + txt(480, 400, '1', 44, '#ffd23f') + rect(560, 395, 150, 35, '#24242f', '#4a4a5a', 3) + txt(635, 424, '3', 26, '#8a8a9a');
      for (let i = 0; i < 40; i++) s += circ(rnd(i) * 960, rnd(i, 2) * 300, 1.2, '#ffd23f', 0.2 + 0.5 * A(S(t * 3 + i)));
      return s;
    },
  },
  // ---- v4 sets (+12)
  airport: {
    ground: flat, x0: 100, x1: 800, vx: 880, vy: 430, spread: true,
    bg: ({ t }) => {
      let s = rect(0, 0, 960, 430, '#0c1120') + rect(120, 60, 520, 200, '#0a1a30', '#3a4a6a', 4, 6);
      s += `<g transform="translate(${f1(150 + mod(t * 40, 400))} 150)">` + poly([[0, 0], [90, -6], [100, 4], [0, 10]], '#dfe6f2') + poly([[30, 4], [62, 4], [40, 34]], '#b9c4d8') + `</g>`;
      s += rect(690, 70, 220, 90, '#06080e', '#46485c', 3, 4);
      ['PARIS  09:40', 'TOKYO  10:15', 'DELHI  11:05'].forEach((d, i) => { s += txt(704, 96 + i * 26, d, 16, i === 1 && Math.floor(t * 2) % 2 ? '#552' : '#ffd23f', 'start', 'monospace'); });
      for (let i = 0; i < 4; i++) s += rect(60 + i * 90, 372, 70, 16, '#2a2a38', '#4a4a5a', 2, 4) + rect(66 + i * 90, 352, 58, 20, '#23232f', '#4a4a5a', 2, 4) + L(80 + i * 90, 388, 80 + i * 90, 430, 5, '#23232c');
      s += rect(760, 380, 60, 50, '#3a2f45', '#5a4a6a', 2, 6) + L(790, 380, 790, 350, 4, '#888') + rect(0, 430, 960, 110, '#10131c') + floor;
      for (let i = 0; i < 8; i++) s += L(i * 140 + 30, 430, i * 140 - 40, 540, 2, '#1c2030');
      return s;
    },
  },
  elevator: {
    ground: flat, x0: 480, x1: 480, vx: 150, vy: 430, spread: false,
    bg: ({ t }) => {
      const fl = 1 + Math.floor(t * 1.2) % 9;
      let s = rect(0, 0, 960, 430, '#14141a') + rect(300, 70, 360, 360, '#2a2a34', '#555a6a', 4) + L(480, 70, 480, 430, 4, '#555a6a');
      s += rect(386, 22, 188, 34, '#06080e', '#555a6a', 3, 4) + txt(480, 50, String(fl), 26, R, 'middle', 'monospace') + `<path d="M416 46 l8 -12 l8 12Z" fill="${R}"/>`;
      s += rect(700, 190, 36, 80, '#1c1c24', '#555a6a', 3, 5) + circ(718, 214, 6, Math.floor(t * 2) % 2 ? '#ffd23f' : '#6a5a22') + circ(718, 244, 6, '#666');
      s += ro(300, 70, 360, 360, '#fff', 0.03) + rect(0, 430, 960, 110, '#0e0e14') + floor;
      return s;
    },
  },
  alley: {
    ground: flat, x0: 120, x1: 800, vx: 880, vy: 430, spread: true,
    bg: ({ t }) => {
      let s = rect(0, 0, 960, 430, '#0d0c12');
      for (let r = 0; r < 14; r++) for (let i = 0; i < 12; i++) s += rect(i * 84 - (r % 2) * 42, r * 31, 80, 27, rnd(r * 12 + i) > 0.5 ? '#17141b' : '#1b171f');
      const on = Math.floor(t * 9) % 14 !== 0;
      s += rect(620, 90, 190, 52, '#0a0a10', '#444', 3, 6) + txt(715, 128, 'OPEN', 34, on ? '#ff4aa5' : '#4a2038', 'middle', CF) + circ(715, 118, 150, 'url(#kr)', on ? 0.5 : 0.1);
      s += rect(70, 330, 150, 100, '#1d3a2a', '#0e1c14', 3, 6) + rect(62, 318, 166, 16, '#264a36', '#0e1c14', 3, 4) + L(300, 0, 300, 430, 14, '#23232c') + L(330, 0, 330, 430, 8, '#1c1c24');
      s += rect(0, 430, 960, 110, '#0b0b10') + floor + ell(560, 470, 90, 10, '#2a3a5a', 0.6) + ell(560, 470, 60 + S(t * 2) * 3, 6, '#6fa0ff', 0.12);
      return s;
    },
  },
  dojo: {
    ground: flat, x0: 480, x1: 480, vx: 150, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = rect(0, 0, 960, 430, '#1a1410') + rect(0, 0, 960, 40, '#2a1d14');
      for (let i = 0; i < 12; i++) s += L(i * 80, 40, i * 80, 430, 3, '#2a2018');
      s += rect(380, 80, 200, 250, '#e9e2cc', '#3a2a1a', 5, 2) + circ(480, 170, 52, R, 0.9) + txt(480, 300, '道', 54, K, 'middle', 'serif');
      s += L(360, 70, 600, 70, 8, '#3a2a1a');
      s += rect(70, 250, 14, 180, '#3a2a1a') + L(60, 280, 160, 280, 8, '#5a4a30') + L(60, 330, 160, 330, 8, '#5a4a30') + L(76, 250, 150, 200, 6, '#b9b9c4');
      s += rect(0, 430, 960, 110, '#2a1f16') + floor;
      for (let i = 0; i < 6; i++) s += L(i * 190 - 40, 430, i * 190 - 120, 540, 3, '#3a2c1e');
      s += circ(480, 200, 240, 'url(#kw)', 0.25 + 0.05 * S(t));
      return s;
    },
  },
  campfire: {
    ground: flat, x0: 400, x1: 400, seat: { x: 400, y: 392 }, vx: 880, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = rect(0, 0, 960, 430, '#070a18');
      for (let i = 0; i < 70; i++) s += circ(rnd(i) * 960, rnd(i, 2) * 300, 1.2, '#fff', 0.3 + 0.5 * A(S(t * 2 + i)));
      for (let i = 0; i < 12; i++) s += pine(i * 90 + 30, 430, 170 + rnd(i, 4) * 130, '#06100c');
      s += rect(0, 430, 960, 110, '#0c0a08') + floor + rect(330, 392, 150, 34, '#3a2a1a', '#1c140c', 3, 14) + circ(405, 409, 14, '#2a1d12');
      const fx = 640; s += circ(fx, 400, 190 + S(t * 9) * 12, 'url(#kw)', 0.9) + L(fx - 40, 428, fx + 36, 416, 12, '#3a2a1a') + L(fx + 40, 428, fx - 36, 416, 12, '#2a1d12');
      for (let i = 0; i < 3; i++) { const h = 58 - i * 14 + S(t * 11 + i * 2) * 8; s += `<path d="M${fx - 26 + i * 8} 420 Q${fx - 20 + i * 6} ${f1(420 - h * 0.6)} ${fx} ${f1(420 - h)} Q${fx + 20 - i * 6} ${f1(420 - h * 0.6)} ${fx + 26 - i * 8} 420Z" fill="${['#ff5a1f', '#ff9a3b', '#ffe08a'][i]}"/>`; }
      for (let i = 0; i < 8; i++) s += circ(fx + S(t * 2 + i) * 30, 400 - mod(t * 60 + i * 40, 240), 2, '#ffb347', 0.8 - mod(t * 60 + i * 40, 240) / 300);
      return s;
    },
  },
  farm: {
    ground: flat, x0: 100, x1: 800, vx: 880, vy: 430, spread: true,
    bg: ({ t }) => {
      let s = `<rect width="960" height="430" fill="url(#ks)"/>` + circ(160, 330 - cl(t / 5, 0, 1) * 30, 60, '#ffd9a0', 0.92) + poly([[0, 430], [0, 340], [300, 360], [600, 330], [960, 350], [960, 430]], '#1c1a14');
      s += rect(620, 230, 190, 160, '#8f2d2d', '#4a1414', 3) + poly([[600, 232], [715, 160], [830, 232]], '#6a1f1f', 1, '#3a0f0f', 3) + rect(682, 300, 66, 90, '#3a1010', '#e9d9a0', 3) + L(682, 300, 748, 390, 3, '#e9d9a0') + L(748, 300, 682, 390, 3, '#e9d9a0');
      s += L(210, 430, 210, 190, 8, '#bdb8a6') + `<g transform="rotate(${f1(t * 60)} 210 190)">` + [0, 90, 180, 270].map((a) => `<polygon points="206,190 214,190 218,114 202,114" fill="#e9e5d6" transform="rotate(${a} 210 190)"/>`).join('') + `</g>` + circ(210, 190, 7, '#555');
      s += ell(420, 410, 60, 36, '#c9a24a') + ell(430, 388, 36, 20, '#d9b25a');
      s += rect(0, 430, 960, 110, '#1a160e') + floor;
      for (let i = 0; i < 24; i++) s += L(i * 44, 392, i * 44, 430, 3, '#6a5a3a');
      s += L(0, 402, 960, 402, 3, '#6a5a3a') + L(0, 418, 960, 418, 3, '#6a5a3a');
      for (let i = 0; i < 5; i++) s += L(i * 260 - 100, 540, i * 260 + 120, 440, 4, '#2c2414');
      return s;
    },
  },
  arcade: {
    ground: flat, x0: 480, x1: 480, vx: 880, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = rect(0, 0, 960, 430, '#0a0614') + rect(0, 0, 960, 40, '#14082a') + txt(480, 30, 'A R C A D E', 24, Math.floor(t * 3) % 2 ? '#ff4aa5' : '#5fe3ff', 'middle', CF);
      const cols = ['#ff4aa5', '#5fe3ff', '#ffd23f', '#7dff9a', '#b46fff'];
      [60, 190, 650, 780].forEach((cx, i) => { s += rect(cx, 150, 110, 280, '#161226', cols[i % 5], 3, 6) + rect(cx + 12, 170, 86, 66, '#06050c', 'none', 0, 4) + ro(cx + 12, 170, 86, 66, cols[(i + 1) % 5], 0.35 + 0.25 * S(t * 4 + i * 2), 4) + circ(cx + 55, 262, 7, cols[i % 5]) + circ(cx + 30, 262, 5, '#fff') + circ(cx + 55, 300, 150, 'url(#kb)', 0.25); });
      s += rect(0, 430, 960, 110, '#0e0a1c') + floor;
      for (let i = 0; i < 16; i++) s += circ((i % 8) * 130 + 30 + (i > 7 ? 60 : 0), 470 + (i > 7 ? 40 : 0), 5, cols[i % 5], 0.35);
      return s;
    },
  },
  waterfall: {
    ground: flat, x0: 480, x1: 480, vx: 150, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = `<rect width="960" height="430" fill="url(#kd)"/>` + poly([[0, 430], [0, 60], [330, 40], [360, 430]], '#14151c') + poly([[960, 430], [960, 80], [640, 50], [610, 430]], '#14151c') + rect(360, 40, 250, 390, '#26405a', 'none', 0);
      for (let i = 0; i < 26; i++) { const wx = 366 + rnd(i) * 238, wy = mod(t * (260 + rnd(i, 2) * 160) + rnd(i, 3) * 400, 400) + 40; s += L(wx, wy, wx, wy + 40 + rnd(i, 4) * 30, 3, '#bfe0ff').replace('stroke-linecap', 'opacity=".6" stroke-linecap'); }
      s += ell(485, 430, 190, 26, '#bfe0ff', 0.25 + 0.1 * S(t * 3)) + rect(0, 430, 960, 110, '#0e1218') + floor;
      for (let i = 0; i < 7; i++) s += ell(120 + i * 130, 448 + (i % 2) * 20, 50 + rnd(i) * 30, 12, '#1c2230');
      s += ell(484, 436, 130, 10, '#8fc0ff', 0.12).replace('<ellipse', '<ellipse filter="url(#kg)"');
      return s;
    },
  },
  playground: {
    ground: flat, x0: 480, x1: 480, vx: 880, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = `<rect width="960" height="430" fill="url(#ks)"/>` + poly([[0, 430], [0, 360], [320, 380], [960, 350], [960, 430]], '#241a2c');
      const sw = 22 * S(t * 2);
      s += L(570, 150, 640, 430, 8, '#4a4a58') + L(780, 150, 710, 430, 8, '#4a4a58') + L(560, 150, 790, 150, 8, '#4a4a58');
      [640, 710].forEach((bx, i) => { const a = (i ? -sw : sw); s += `<g transform="rotate(${f1(a)} ${bx} 150)">` + L(bx, 150, bx, 360, 3, '#999') + rect(bx - 22, 360, 44, 10, '#c8782a', '#5a3a14', 2, 3) + `</g>`; });
      s += poly([[130, 430], [130, 200], [210, 200], [330, 400], [330, 430]], '#2f4a6a', 1, '#1c2c40', 3) + rect(110, 180, 120, 20, '#c8782a') + L(130, 200, 130, 430, 8, '#555') + L(210, 200, 210, 430, 8, '#555');
      s += rect(0, 430, 960, 110, '#2a2216') + floor + ell(480, 500, 240, 22, '#3a2f1c');
      return s;
    },
  },
  warehouse: {
    ground: flat, x0: 120, x1: 800, vx: 880, vy: 430, spread: true,
    bg: ({ t }) => {
      let s = rect(0, 0, 960, 430, '#0e0f14');
      for (let i = 0; i < 12; i++) s += rect(i * 80, 0, 4, 430, '#16171e');
      s += rect(620, 100, 260, 330, '#1a1b24', '#46485c', 4) + [0, 1, 2, 3, 4, 5, 6, 7].map((i) => L(620, 110 + i * 40, 880, 110 + i * 40, 3, '#2c2e3c')).join('');
      const sw = 10 * S(t * 1.2); s += L(300, 0, 300, 130, 3, '#666') + `<g transform="rotate(${f1(sw)} 300 130)">` + poly([[270, 130], [330, 130], [345, 154], [255, 154]], '#2a2a30') + circ(300, 160, 130, 'url(#kw)', 0.7) + `</g>`;
      [[60, 370, 80], [140, 370, 80], [100, 290, 80], [420, 380, 60], [480, 380, 60]].forEach(([cx, cy, sz]) => { s += rect(cx, cy, sz, cy + sz > 430 ? 430 - cy : sz, '#6a4a2a', '#2a1c0e', 3) + L(cx, cy, cx + sz, Math.min(cy + sz, 430), 2, '#3a2a14'); });
      return s + rect(0, 430, 960, 110, '#0c0c10') + floor;
    },
  },
  courtroom: {
    ground: flat, x0: 480, x1: 480, vx: 880, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = rect(0, 0, 960, 430, '#1a1410');
      for (let i = 0; i < 12; i++) s += rect(i * 80 + 4, 40, 72, 330, '#22190f', '#3a2c1c', 2);
      s += circ(480, 100, 44, '#bfa24a', 0.9) + circ(480, 100, 32, '#1a1410') + txt(480, 112, '⚖', 34, '#bfa24a');
      s += rect(330, 220, 300, 170, '#3a2a1a', '#1c140c', 3) + rect(310, 200, 340, 24, '#4a3820', '#1c140c', 3);
      const hit = Math.pow(A(S(t * 2.2)), 6); s += `<g transform="rotate(${f1(-30 * hit)} 600 200)">` + L(600, 200, 640, 180, 7, '#7a5a30') + rect(626, 162, 22, 14, '#8a6a3a', 'none', 0, 3) + `</g>` + rect(590, 202, 40, 6, '#5a4020');
      s += L(0, 410, 960, 410, 6, '#3a2c1c') + rect(0, 430, 960, 110, '#16100a') + floor;
      for (let i = 0; i < 22; i++) s += L(i * 44 + 10, 370, i * 44 + 10, 430, 3, '#3a2c1c').replace('stroke-linecap', 'opacity=".0" stroke-linecap');
      return s;
    },
  },
  festival: {
    ground: flat, x0: 120, x1: 800, vx: 880, vy: 430, spread: true,
    bg: ({ t }) => {
      let s = rect(0, 0, 960, 430, '#0a0a1c');
      for (let i = 0; i < 40; i++) s += circ(rnd(i) * 960, rnd(i, 2) * 200, 1.1, '#fff', 0.3 + 0.4 * A(S(t * 2 + i)));
      for (let b = 0; b < 3; b++) { const k = mod(t * 0.45 + b * 0.33, 1), bx = 200 + b * 270, by = 120 + (b % 2) * 50, cols = ['#ff4aa5', '#ffd23f', '#5fe3ff']; if (k < 0.8) for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, r = k * 90; s += circ(bx + S(a) * r, by + C(a) * r + k * 20, 2.5 * (1 - k), cols[b], 1 - k); } else s += L(bx, 330, bx, by + 30, 2, '#fff'); }
      for (let r = 0; r < 2; r++) { let d = `M0 ${70 + r * 50}`; for (let k = 1; k <= 8; k++) d += ` Q${k * 120 - 60} ${130 + r * 50} ${k * 120} ${70 + r * 50}`; s += `<path d="${d}" stroke="#444" stroke-width="2" fill="none"/>`; for (let i = 0; i < 16; i++) { const lx = i * 60 + 30, ly = 100 + r * 50 + 10 * Math.sin(((lx % 120) / 120) * Math.PI); s += circ(lx, ly + 6, 18, 'url(#kw)', 0.5) + `<ellipse cx="${lx}" cy="${f1(ly + 8)}" rx="8" ry="11" fill="${['#e63b3b', '#ffb347', '#e63b3b'][i % 3]}" opacity="${(0.8 + 0.2 * S(t * 3 + i)).toFixed(2)}"/>`; } }
      [90, 640].forEach((sx, i) => { s += rect(sx, 290, 190, 140, '#1c1226', '#4a3a5a', 3) + poly([[sx - 10, 290], [sx + 95, 240], [sx + 200, 290]], i ? '#2a6a8a' : '#8a2a4a') + rect(sx + 14, 330, 162, 24, '#2a1c3a') + circ(sx + 95, 320, 70, 'url(#kw)', 0.4); });
      return s + rect(0, 430, 960, 110, '#10101c') + floor;
    },
  },
  // ---- v5 sets (+18, original night/dusk palette)
  harbor: {
    ground: flat, x0: 120, x1: 800, vx: 860, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = `<rect width="960" height="430" fill="url(#kd)"/>` + moon(780, 80, 22);
      for (let i = 0; i < 22; i++) s += star(rnd(i) * 960, rnd(i, 2) * 170, 2 + rnd(i, 3) * 3, 0.3 + 0.6 * A(S(t * 1.6 + i)));
      s += rect(0, 300, 960, 130, '#0d2a36');
      for (const cx of [120, 330]) s += L(cx, 300, cx, 140, 8, '#07141a') + L(cx - 60, 140, cx + 130, 140, 6, '#07141a') + L(cx + 110, 140, cx + 110, 210 + S(t * 1.5 + cx) * 6, 2, '#07141a') + circ(cx, 134, 4, R, A(S(t * 3 + cx)));
      for (let i = 0; i < 3; i++) { const bx = 480 + i * 150, bob = S(t * 1.2 + i) * 3; s += `<g transform="translate(0 ${f1(bob)})">` + poly([[bx - 60, 296], [bx + 70, 296], [bx + 50, 322], [bx - 44, 322]], '#10222c') + L(bx, 296, bx, 236, 4, '#10222c') + poly([[bx, 240], [bx + 40, 292], [bx, 292]], '#1d3a48') + circ(bx - 30, 306, 3, '#ffc27a') + `</g>`; }
      for (let i = 0; i < 8; i++) s += `<path d="M0 ${312 + i * 14} q60 ${f1(S(t * 1.5 + i) * 4 - 4)} 120 0 t120 0 t120 0 t120 0 t120 0 t120 0 t120 0 t120 0" stroke="#2f7a86" stroke-width="2" fill="none" opacity="${(0.6 - i * 0.05).toFixed(2)}"/>`;
      s += rect(0, 430, 960, 110, '#1c2a2e') + floor;
      for (let i = 0; i < 6; i++) s += rect(60 + i * 160, 412, 14, 18, '#0d1a1e') + circ(67 + i * 160, 410, 6, '#ffc27a', 0.8);
      return s;
    },
  },
  observatory: {
    ground: flat, x0: 120, x1: 520, vx: 860, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = rect(0, 0, 960, 430, '#08121f');
      s += `<ellipse cx="400" cy="140" rx="420" ry="40" fill="#8fb0ff" opacity=".08" transform="rotate(-24 400 140)"/>`;
      for (let i = 0; i < 60; i++) s += star(rnd(i) * 960, rnd(i, 2) * 330, 1.5 + rnd(i, 3) * 3.5, 0.25 + 0.7 * A(S(t * 1.3 + i)));
      s += `<path d="M560 430 L560 300 A140 140 0 0 1 840 300 L840 430Z" fill="#17283a" stroke="#2f4a62" stroke-width="3"/>` + poly([[680, 160], [720, 160], [730, 300], [670, 300]], '#08121f') + poly([[690, 160], [710, 160], [716, 300], [684, 300]], '#2a4a7a', 0.5);
      const a = -0.6 + S(t * 0.4) * 0.12;
      s += L(700, 330, 700 + S(a) * 150, 330 - C(a) * 150, 14, '#3a5a78') + L(700, 330, 700 + S(a) * 150, 330 - C(a) * 150, 5, '#8fb8d8');
      s += rect(0, 430, 960, 110, '#101c28') + floor + rect(580, 360, 60, 70, '#0e1824', '#2f4a62', 2) + circ(610, 372, 5, '#ffc27a', 0.6 + 0.4 * A(S(t * 2)));
      return s;
    },
  },
  treehouse: {
    ground: flat, x0: 120, x1: 800, seat: undefined, vx: 860, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = `<rect width="960" height="540" fill="#0b2127"/>` + moon(130, 80, 24);
      s += rect(560, 0, 120, 540, '#1b2a22') + L(580, 0, 580, 540, 3, '#2c4034') + L(640, 0, 640, 540, 3, '#2c4034');
      for (let i = 0; i < 9; i++) s += circ(i * 120 + 20, 20 + rnd(i, 4) * 50, 70 + rnd(i) * 30, '#10372f', 0.95);
      s += rect(420, 330, 420, 14, '#6a4a2a', '#3a2a16', 2) + rect(440, 190, 380, 140, '#241a14', '#6a4a2a', 3) + poly([[430, 190], [630, 130], [830, 190]], '#3a2a1c', 1, '#6a4a2a', 3);
      s += rect(490, 230, 70, 60, '#ffc27a', 'none', 0, 4).replace('<rect', `<rect opacity="${(0.75 + 0.15 * S(t * 3)).toFixed(2)}"`) + circ(525, 260, 120, 'url(#kw)', 0.5);
      for (let i = 0; i < 7; i++) s += L(430 + i * 62, 344, 430 + i * 62, 380, 4, '#6a4a2a');
      for (let k = 0; k < 8; k++) s += L(420, 346 + k * 24, 460, 346 + k * 24, 4, '#a88a5a');
      s += L(420, 346, 420, 540, 3, '#a88a5a') + L(460, 346, 460, 540, 3, '#a88a5a');
      s += rect(0, 430, 960, 110, '#0a1c16') + floor;
      for (let i = 0; i < 14; i++) s += circ(rnd(i) * 960 + S(t + i) * 20, 120 + rnd(i, 2) * 300, 2.2, '#d6ff7a', 0.35 + 0.5 * A(S(t * 2 + i)));
      return s;
    },
  },
  rainy_window: {
    ground: flat, x0: 480, x1: 480, vx: 160, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = rect(0, 0, 960, 430, '#1b1620') + `<clipPath id="krw"><rect x="520" y="60" width="360" height="260" rx="10"/></clipPath>` + rect(520, 60, 360, 260, '#0a1a2a', '#7a5a3a', 6, 10);
      s += `<g clip-path="url(#krw)">`;
      for (let i = 0; i < 16; i++) s += circ(540 + rnd(i) * 320, 120 + rnd(i, 2) * 180, 14 + rnd(i, 3) * 20, ['#ff6fa5', '#ffc27a', '#6fe0ff', '#9f8bff'][i % 4], 0.35);
      for (let i = 0; i < 22; i++) { const x = 530 + rnd(i, 5) * 340, y = mod(t * (160 + rnd(i, 6) * 120) + rnd(i, 7) * 300, 300) + 40; s += L(x, y, x - 2, y + 22, 2, '#cfe8ff').replace('stroke-linecap', 'opacity=".5" stroke-linecap'); }
      s += `</g>` + L(700, 60, 700, 320, 4, '#7a5a3a') + rect(500, 320, 400, 14, '#4a3626') + circ(850, 300, 18, '#1a3a24') + L(850, 320, 850, 330, 6, '#4a3626');
      s += rect(120, 120, 10, 310, '#2a2230') + circ(125, 110, 50, 'url(#kw)', 0.8 + 0.1 * S(t * 2)) + poly([[95, 120], [155, 120], [140, 90], [110, 90]], '#ffc27a', 0.9);
      return s + rect(0, 430, 960, 110, '#120e16') + floor;
    },
  },
  noodle_stall: {
    ground: flat, x0: 120, x1: 460, vx: 880, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = `<rect width="960" height="430" fill="#0d1a2a"/>`;
      for (let i = 0; i < 6; i++) { const h = 120 + rnd(i, 8) * 140, x = i * 170 - 20; s += rect(x, 430 - h, 150, h, '#0a1420') + ro(x + 20, 430 - h + 20, 30, 18, '#ffc27a', 0.5); }
      s += rect(520, 190, 400, 240, '#2a1a14', '#5a3a26', 3);
      for (let i = 0; i < 8; i++) s += poly([[520 + i * 50, 190], [570 + i * 50, 190], [580 + i * 50, 230], [530 + i * 50, 230]], i % 2 ? '#e8e0cf' : '#c4372f');
      s += rect(520, 330, 400, 18, '#6a4a2a') + rect(640, 290, 70, 40, '#9a9a9a', '#555', 2, 6);
      for (let i = 0; i < 3; i++) s += arc(`M${665 + i * 14} 286 q-8 -14 0 -26 q8 -12 0 -24`, '#e8e8e8', 3).replace('<path', `<path opacity="${(0.7 - ((t * 24 + i * 9) % 36) / 55).toFixed(2)}"`);
      for (let i = 0; i < 4; i++) { const lx = 560 + i * 110; s += L(lx, 190, lx, 236, 2, '#555') + `<ellipse cx="${lx}" cy="248" rx="14" ry="18" fill="#e63b3b" opacity="${(0.8 + 0.2 * S(t * 3 + i)).toFixed(2)}"/>` + circ(lx, 248, 46, 'url(#kw)', 0.5); }
      for (let i = 0; i < 3; i++) s += rect(560 + i * 110, 380, 40, 10, '#3a2a1c') + L(580 + i * 110, 390, 580 + i * 110, 430, 6, '#3a2a1c');
      return s + rect(0, 430, 960, 110, '#101420') + floor;
    },
  },
  platform: {
    ground: flat, x0: 120, x1: 800, vx: 880, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = rect(0, 0, 960, 430, '#0c1420') + rect(0, 120, 960, 220, '#050a12');
      for (let c = 0; c < 4; c++) { const x = mod(t * 220 + c * 330, 1500) - 340; s += rect(x, 150, 300, 150, '#26384a', '#4a6078', 2, 10); for (let w = 0; w < 5; w++) s += rect(x + 14 + w * 56, 176, 40, 44, '#ffe9b0', 'none', 0, 4).replace('<rect', '<rect opacity=".85"'); }
      for (const px of [160, 560, 900]) s += rect(px - 14, 0, 28, 430, '#1a2430') + L(px, 40, px, 0, 2, '#555');
      s += rect(300, 30, 140, 50, '#101820', '#4a6078', 3, 4) + txt(370, 63, 'PLATFORM 4', 18, '#ffe9b0', 'middle', 'monospace') + circ(700, 60, 28, '#e8e8e8') + L(700, 60, 700 + S(t * 0.5) * 16, 60 - C(t * 0.5) * 16, 3, K) + L(700, 60, 710, 66, 3, K);
      s += rect(0, 430, 960, 110, '#1e2a34') + floor + rect(0, 486, 960, 8, '#d9b31a') + rect(0, 494, 960, 46, '#0a1016');
      return s;
    },
  },
  greenhouse: {
    ground: flat, x0: 120, x1: 800, vx: 860, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = rect(0, 0, 960, 430, '#0c2420') + poly([[0, 430], [0, 100], [480, 20], [960, 100], [960, 430]], '#0f2e2a', 1, '#3a6a5a', 3);
      for (let i = 1; i < 8; i++) s += L(i * 120, 430, 480 + (i * 120 - 480) * 0.25, 22 + Math.abs(i - 4) * 14, 2, '#3a6a5a');
      for (let i = 0; i < 4; i++) s += poly([[300 + i * 90, 20], [330 + i * 90, 20], [160 + i * 130, 430], [90 + i * 130, 430]], '#cfffe8', 0.04 + 0.03 * S(t + i));
      for (let i = 0; i < 6; i++) { const x = 70 + i * 150; s += poly([[x - 26, 400], [x + 26, 400], [x + 18, 430], [x - 18, 430]], '#7a4a2a') + `<path d="M${x} 400 Q${x - 30} 350 ${x - 46} ${f1(320 + S(t + i) * 3)} M${x} 400 Q${x + 4} 340 ${x + 6} ${f1(300 + S(t * 1.2 + i) * 3)} M${x} 400 Q${x + 30} 350 ${x + 48} ${f1(324 + S(t + i) * 3)}" stroke="#4fc98a" stroke-width="7" fill="none" stroke-linecap="round"/>`; }
      for (let i = 0; i < 12; i++) s += L(i * 84 + 20, 30, i * 84 + 20 + S(i) * 6, 90 + rnd(i) * 60, 3, '#2f8a5a');
      return s + rect(0, 430, 960, 110, '#0a1a16') + floor;
    },
  },
  canyon: {
    ground: flat, x0: 120, x1: 800, vx: 860, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = `<rect width="960" height="430" fill="url(#ks)"/>` + circ(700, 220 - cl(t / 5, 0, 1) * 10, 54, '#ffd9a0', 0.9);
      s += poly([[0, 430], [0, 150], [80, 160], [120, 100], [210, 110], [260, 190], [330, 430]], '#5a2a30') + poly([[960, 430], [960, 130], [880, 150], [830, 80], [740, 100], [700, 200], [640, 430]], '#5a2a30');
      s += poly([[0, 430], [0, 260], [100, 250], [160, 300], [230, 430]], '#3a1c26') + poly([[960, 430], [960, 240], [860, 260], [800, 310], [730, 430]], '#3a1c26');
      for (let i = 0; i < 5; i++) s += L(0, 190 + i * 40, 300 - i * 20, 200 + i * 40, 2, '#7a3a3a').replace('stroke-linecap', 'opacity=".4" stroke-linecap') + L(960, 170 + i * 40, 660 + i * 20, 180 + i * 40, 2, '#7a3a3a').replace('stroke-linecap', 'opacity=".4" stroke-linecap');
      s += poly([[300, 430], [360, 330], [420, 430]], '#2a1420') + poly([[500, 430], [540, 360], [600, 430]], '#2a1420');
      const bx = mod(t * 30, 1100) - 80; s += `<path d="M${f1(bx - 12)} 80 Q${f1(bx - 4)} 74 ${f1(bx)} 82 Q${f1(bx + 4)} 74 ${f1(bx + 12)} 80" stroke="#1a0f14" stroke-width="3" fill="none"/>`;
      return s + rect(0, 430, 960, 110, '#2a1a1c') + floor;
    },
  },
  bamboo: {
    ground: flat, x0: 120, x1: 800, vx: 860, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = `<rect width="960" height="540" fill="#0a1e1a"/>` + moon(780, 80, 26);
      for (let i = 0; i < 3; i++) s += poly([[120 + i * 280, 0], [180 + i * 280, 0], [90 + i * 280, 430], [10 + i * 280, 430]], '#cfffe8', 0.05);
      for (let i = 0; i < 22; i++) { const x = i * 46 + rnd(i) * 14, far = i % 2, w = far ? 8 : 14, col = far ? '#12362c' : '#0c2a22'; s += L(x, 0, x + S(t * 0.6 + i) * 2, 430, w, col); for (let k = 1; k < 8; k++) s += L(x - w / 2, k * 56, x + w / 2, k * 56, 2, '#071612'); }
      for (let i = 0; i < 3; i++) s += ell(mod(i * 330 + t * 14, 1200) - 120, 340 + i * 30, 240, 30, '#cfffe8', 0.07);
      return s + rect(0, 430, 960, 110, '#08160f') + floor;
    },
  },
  rice_terrace: {
    ground: flat, x0: 120, x1: 800, vx: 860, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = `<rect width="960" height="430" fill="url(#ks)"/>` + circ(200, 210, 50, '#ffd9a0', 0.9);
      const cols = ['#123a36', '#0f322e', '#0c2a28', '#0a2222'];
      for (let i = 0; i < 4; i++) { const y = 230 + i * 44; s += `<path d="M0 ${y} Q240 ${y - 40} 480 ${y - 10} T960 ${y - 20} L960 540 L0 540Z" fill="${cols[i]}" stroke="#2f7a76" stroke-width="2"/>` + `<path d="M0 ${y + 14} Q240 ${y - 20} 480 ${y + 4} T960 ${y - 4}" stroke="#ffc27a" stroke-width="2" fill="none" opacity="${(0.25 + 0.15 * S(t * 1.5 + i)).toFixed(2)}"/>`; }
      s += poly([[0, 230], [140, 150], [320, 230]], '#1a2a3a') + poly([[620, 220], [800, 120], [960, 210]], '#1a2a3a');
      return s + rect(0, 430, 960, 110, '#0a1c1c') + floor;
    },
  },
  ruins: {
    ground: flat, x0: 120, x1: 800, vx: 860, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = `<rect width="960" height="430" fill="url(#kd)"/>` + moon(180, 90, 30);
      for (let i = 0; i < 18; i++) s += star(rnd(i) * 960, rnd(i, 2) * 200, 2 + rnd(i, 3) * 3, 0.3 + 0.6 * A(S(t * 1.6 + i)));
      for (let i = 0; i < 5; i++) { const x = 90 + i * 190, h = 120 + rnd(i, 4) * 160, broken = i % 2; s += rect(x, 430 - h, 46, h, '#2a2f3a', '#4a5260', 2) + (broken ? poly([[x, 430 - h], [x + 14, 430 - h - 14], [x + 24, 430 - h + 6], [x + 46, 430 - h - 10], [x + 46, 430 - h]], '#2a2f3a') : rect(x - 8, 430 - h - 16, 62, 16, '#343a46')); for (let k = 1; k < 4; k++) s += L(x + 12 * k, 430 - h + 10, x + 12 * k, 430, 1.5, '#4a5260').replace('stroke-linecap', 'opacity=".5" stroke-linecap'); }
      s += `<path d="M280 300 Q380 200 480 300" stroke="#343a46" stroke-width="16" fill="none"/>`;
      s += rect(0, 430, 960, 110, '#14181e') + floor;
      for (let i = 0; i < 8; i++) s += poly([[30 + i * 120, 430], [50 + i * 120, 410], [72 + i * 120, 430]], '#252a34');
      return s;
    },
  },
  pier: {
    ground: flat, x0: 120, x1: 800, vx: 860, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = `<rect width="960" height="300" fill="url(#kd)"/>` + moon(640, 90, 34);
      for (let i = 0; i < 24; i++) s += star(rnd(i) * 960, rnd(i, 2) * 160, 2 + rnd(i, 3) * 3, 0.3 + 0.6 * A(S(t * 1.6 + i)));
      s += rect(0, 300, 960, 130, '#0d2a36');
      for (let i = 0; i < 9; i++) s += L(640 + S(t * 2 + i) * 14, 312 + i * 13, 640 + 20 + S(t * 2 + i) * 14 + (i % 2) * 14, 312 + i * 13, 4, '#fff1c9').replace('stroke-linecap', `opacity="${(0.5 - i * 0.04).toFixed(2)}" stroke-linecap`);
      s += rect(0, 430, 960, 110, '#2a2018') + floor;
      for (let i = 0; i < 14; i++) s += L(i * 70, 430, i * 70 - 30, 540, 2, '#14100c');
      for (const lx of [150, 560]) s += L(lx, 430, lx, 280, 6, '#14100c') + circ(lx, 276, 9, '#ffc27a') + circ(lx, 280, 90, 'url(#kw)', 0.6 + 0.1 * S(t * 3 + lx));
      return s;
    },
  },
  snow_cabin: {
    ground: flat, x0: 120, x1: 800, vx: 860, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = `<rect width="960" height="430" fill="url(#kd)"/>` + moon(150, 80, 24);
      for (let i = 0; i < 26; i++) s += star(rnd(i) * 960, rnd(i, 2) * 190, 2 + rnd(i, 3) * 3, 0.3 + 0.6 * A(S(t * 1.6 + i)));
      s += `<path d="M0 380 Q200 330 420 370 T960 360 L960 540 L0 540Z" fill="#26364a"/>`;
      for (const px of [60, 220, 860]) s += pine(px, 400, 200, '#0a1a24') + poly([[px - 20, 340], [px, 290], [px + 20, 340]], '#e6ecff', 0.8);
      s += rect(520, 270, 220, 150, '#3a2418', '#6a4428', 3) + poly([[500, 270], [630, 200], [760, 270]], '#e6ecff', 1, '#9fb0c8', 3) + rect(690, 200, 24, 50, '#4a3022');
      for (let i = 0; i < 3; i++) s += circ(702 + S(t + i) * 8, mod(210 - t * 20 - i * 24, 72) + 130, 8 + i * 3, '#cfd6e6', 0.4 - i * 0.08);
      s += rect(550, 310, 56, 50, '#ffc27a', 'none', 0, 4).replace('<rect', `<rect opacity="${(0.8 + 0.15 * S(t * 3)).toFixed(2)}"`) + circ(578, 336, 100, 'url(#kw)', 0.55) + rect(650, 330, 50, 90, '#2a1a10');
      return s + rect(0, 430, 960, 110, '#2a3a52') + floor;
    },
  },
  bookshop: {
    ground: flat, x0: 120, x1: 800, vx: 860, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = rect(0, 0, 960, 430, '#1e1410') + floor;
      const bc = ['#8a3a3a', '#3a6a7a', '#7a8a3a', '#8a6a3a', '#5a3a8a', '#3a7a5a'];
      for (const bx of [30, 330, 650]) { s += rect(bx, 60, 280, 370, '#2a1c14', '#5a3a26', 3); for (let r = 0; r < 4; r++) { let x = bx + 8; for (let i = 0; i < 14; i++) { const w = 12 + rnd(i + r * 14 + bx) * 10, h = 50 + rnd(i * 5 + r + bx, 2) * 24; s += rect(x, 60 + r * 90 + 82 - h, w, h, bc[Math.floor(rnd(i + r * 9 + bx, 3) * 6)]); x += w + 2; if (x > bx + 266) break; } s += rect(bx, 60 + r * 90 + 82, 280, 6, '#5a3a26'); } }
      s += L(300, 60, 300, 430, 5, '#a88a5a') + L(345, 60, 345, 430, 5, '#a88a5a'); for (let k = 0; k < 8; k++) s += L(300, 90 + k * 40, 345, 90 + k * 40, 3, '#a88a5a');
      s += `<path d="M0 30 Q480 ${f1(80 + S(t) * 5)} 960 30" stroke="#555" stroke-width="2" fill="none"/>`;
      for (let i = 0; i < 14; i++) { const px = 30 + i * 68, py = 32 + 40 * Math.sin((px / 960) * Math.PI); s += circ(px, py, 6, '#ffc27a', 0.5 + 0.45 * A(S(t * 2 + i))) + circ(px, py, 22, 'url(#kw)', 0.3); }
      return s;
    },
  },
  volcano: {
    ground: flat, x0: 120, x1: 800, vx: 860, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = rect(0, 0, 960, 430, '#1a0f16') + circ(480, 130, 260, '#ff5a2a', 0.18 + 0.05 * S(t * 2));
      s += poly([[120, 430], [400, 140], [560, 140], [860, 430]], '#120a10') + poly([[400, 140], [440, 120], [520, 120], [560, 140]], '#ff7a2a');
      s += `<path d="M470 140 Q440 260 380 430 M500 140 Q510 280 520 430" stroke="#ff6a2a" stroke-width="5" fill="none" opacity="${(0.7 + 0.2 * S(t * 3)).toFixed(2)}"/>`;
      for (let i = 0; i < 22; i++) { const k = mod(t * 0.4 + rnd(i) * 3, 2.4); s += circ(480 + (rnd(i, 2) - 0.5) * 240 * k + S(t + i) * 6, 130 - k * 110 + k * k * 40, 2.4 * (1 - k / 2.4) + 0.6, '#ffb85c', 0.9 * (1 - k / 2.4)); }
      s += rect(0, 430, 960, 110, '#1a1214') + floor + ell(480, 470, 400, 12, '#ff6a2a', 0.5 + 0.2 * S(t * 3));
      return s;
    },
  },
  savanna: {
    ground: flat, x0: 120, x1: 800, vx: 860, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = `<rect width="960" height="430" fill="url(#ks)"/>` + circ(480, 320 - cl(t / 5, 0, 1) * 30, 90, '#ffd9a0', 0.92);
      s += `<path d="M0 400 Q240 370 480 392 T960 384 L960 540 L0 540Z" fill="#2a1a18"/>`;
      for (const [tx, sc] of [[180, 1], [520, 0.7], [800, 1.1]] as Array<[number, number]>) s += L(tx, 420, tx - 4 * sc, 330 - 20 * sc, 8 * sc, '#120a0e') + `<path d="M${tx - 110 * sc} ${300 - 20 * sc} Q${tx} ${250 - 40 * sc} ${tx + 110 * sc} ${300 - 20 * sc} Q${tx} ${280 - 20 * sc} ${tx - 110 * sc} ${300 - 20 * sc}Z" fill="#120a0e"/>`;
      for (let i = 0; i < 3; i++) { const bx = mod(t * 40 + i * 330, 1100) - 70, by = 90 + i * 40; s += `<path d="M${f1(bx - 12)} ${by} Q${f1(bx - 4)} ${f1(by - 8 + S(t * 8 + i) * 4)} ${f1(bx)} ${by} Q${f1(bx + 4)} ${f1(by - 8 + S(t * 8 + i) * 4)} ${f1(bx + 12)} ${by}" stroke="#120a0e" stroke-width="3" fill="none"/>`; }
      s += rect(0, 430, 960, 110, '#1a120c') + floor;
      for (let i = 0; i < 70; i++) s += L(i * 14 + rnd(i) * 6, 440, i * 14 + S(t * 2 + i * 0.5) * 5, 418 - rnd(i, 2) * 14, 2, '#6a4a22');
      return s;
    },
  },
  moon_surface: {
    ground: flat, x0: 120, x1: 800, vx: 860, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = rect(0, 0, 960, 540, '#04060c');
      for (let i = 0; i < 60; i++) s += star(rnd(i) * 960, rnd(i, 2) * 400, 1.5 + rnd(i, 3) * 3, 0.3 + 0.6 * A(S(t * 1.3 + i)));
      s += circ(700, 140, 70, '#2a6ab0') + circ(680, 130, 22, '#3a8a5a', 0.9) + circ(720, 170, 16, '#3a8a5a', 0.9) + circ(700, 140, 70, '#fff', 0.06) + circ(700, 140, 96, 'url(#kb)', 0.3);
      s += `<path d="M0 400 Q300 370 560 396 T960 380 L960 540 L0 540Z" fill="#2b2c33"/>`;
      for (const [cx, cy, rx] of [[200, 470, 120], [560, 500, 90], [860, 460, 100]] as Array<[number, number, number]>) s += ell(cx, cy, rx, rx * 0.16, '#1c1d24') + ell(cx, cy - 2, rx * 0.9, rx * 0.1, '#3a3b44', 0.6);
      return s + floor;
    },
  },
  rooftop_garden: {
    ground: flat, x0: 120, x1: 800, vx: 860, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = `<rect width="960" height="430" fill="url(#kd)"/>` + moon(800, 80, 24);
      for (let i = 0; i < 24; i++) s += star(rnd(i) * 960, rnd(i, 2) * 190, 2 + rnd(i, 3) * 3, 0.3 + 0.6 * A(S(t * 1.6 + i)));
      for (let i = 0; i < 10; i++) { const h = 50 + rnd(i, 5) * 90, x = i * 100 - 10; s += rect(x, 420 - h, 84, h + 20, '#0a1620') + ro(x + 12, 430 - h, 8, 10, '#ffc27a', 0.7); }
      s += rect(150, 190, 12, 240, '#2a2018') + rect(520, 190, 12, 240, '#2a2018') + rect(140, 180, 400, 12, '#3a2c20');
      for (let i = 0; i < 16; i++) { const px = 150 + i * 25, py = 196 + 14 * Math.sin(i * 1.3); s += circ(px, py + 8, 5, ['#ffc27a', '#ff9fc0', '#8fe3d6'][i % 3], 0.6 + 0.4 * A(S(t * 2 + i))) + circ(px, py + 8, 20, 'url(#kw)', 0.25); }
      for (const [px, w] of [[60, 80], [620, 110], [800, 90]] as Array<[number, number]>) { s += rect(px, 380, w, 50, '#3a2418', '#5a3a26', 2, 4); for (let k = 0; k < 5; k++) s += L(px + 10 + k * (w - 20) / 4, 380, px + 6 + k * (w - 10) / 4 + S(t + k) * 3, 330 - rnd(k + px) * 30, 5, '#3fa86a'); }
      return s + rect(0, 430, 960, 110, '#16161d') + floor;
    },
  },
  crowd_void: {
    ground: flat, x0: 480, x1: 480, vx: 820, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = `<rect width="960" height="540" fill="url(#kchar)"/>`;
      [70, 130, 195, 255, 310, 650, 705, 765, 830, 890].forEach((cx, i) => {
        const h = 105 + rnd(i, 4) * 32, bob = S(t * 1.4 + i) * 1.5;
        s += circ(cx, 430 - h - 22 + bob, 19, '#060609') + rect(cx - 17, 430 - h + bob, 34, h, '#060609', 'none', 0, 10);
        if (i % 4 === 1) s += circ(cx - 5, 430 - h - 24 + bob, 2, R, 0.7) + circ(cx + 5, 430 - h - 24 + bob, 2, R, 0.7);
      });
      return s + `<polygon points="430,0 530,0 640,430 320,430" fill="url(#ksp)"/>` + rect(0, 430, 960, 110, '#07080c') + floor;
    },
  },
  abyss_edge: {
    ground: (x) => (x <= 580 ? 430 : 520), x0: 140, x1: 520, vx: 800, vy: 430, spread: true,
    bg: ({ t }) => {
      let s = `<rect width="960" height="540" fill="url(#kchar)"/>` + circ(780, 390, 260, 'url(#kw)', 0.25) + circ(780, 420, 180, 'url(#kr)', 0.28);
      s += poly([[0, 430], [580, 430], [560, 470], [595, 540], [0, 540]], '#0c0d12') + L(0, 430, 580, 430, 3, '#343642');
      for (let i = 0; i < 16; i++) s += circ(600 + rnd(i) * 340, 540 - mod(t * (26 + rnd(i, 2) * 30) + rnd(i, 3) * 300, 320), 1.8, i % 3 ? '#ffd9a0' : R, 0.45);
      return s;
    },
  },
  thought_spiral: {
    ground: flat, x0: 480, x1: 480, vx: 820, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = `<rect width="960" height="540" fill="url(#kchar)"/><g transform="rotate(${f1(t * 10)} 480 230)">`;
      for (let i = 1; i <= 7; i++) s += `<circle cx="480" cy="230" r="${i * 42}" fill="none" stroke="${i % 2 ? '#262834' : R}" stroke-width="${i % 2 ? 2 : 1.5}" stroke-dasharray="${i * 18} ${i * 10}" opacity="${i % 2 ? 0.55 : 0.35}"/>`;
      return s + `</g>` + rect(0, 430, 960, 110, '#06070a') + floor;
    },
  },
  dopamine_glow: {
    ground: flat, x0: 260, x1: 260, seat: { x: 280, y: 378 }, vx: 150, vy: 430, spread: false,
    bg: ({ t }) => {
      const p = 0.7 + 0.25 * S(t * 4);
      let s = rect(0, 0, 960, 430, '#040509') + poly([[620, 90], [620, 380], [180, 430], [180, 260]], '#4f8cff', 0.08 * p);
      s += rect(620, 80, 190, 310, '#0e1b33', '#6aa2ff', 4, 18) + ro(636, 108, 158, 250, '#6faeff', 0.25 * p, 8) + circ(715, 235, 220, 'url(#kb)', 0.6 * p);
      for (let i = 0; i < 4; i++) s += ro(652, 130 + i * 54, 126, 36, '#bfe0ff', 0.28, 6);
      return s + rect(0, 430, 960, 110, '#06080f') + floor;
    },
  },
  comparison_stairs: {
    ground: flat, x0: 140, x1: 820, vx: 860, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = `<rect width="960" height="540" fill="url(#kchar)"/>`;
      [[120, 180], [240, 250], [720, 220], [840, 290]].forEach(([px, h], i) => {
        s += rect(px - 44, 430 - h, 88, h, '#14161e', '#2d303d', 2) + circ(px, 430 - h - 54, 14, '#ffd9a0', 0.85) + rect(px - 10, 430 - h - 40, 20, 40, '#ffd9a0', 'none', 0, 6) + circ(px, 430 - h - 30, 85, 'url(#kw)', 0.35 + 0.1 * S(t * 2 + i));
      });
      return s + rect(0, 430, 960, 110, '#06070a') + floor;
    },
  },
  draft_floor: {
    ground: flat, x0: 480, x1: 480, vx: 820, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = `<rect width="960" height="540" fill="url(#kchar)"/>` + circ(480, 240, 220, 'url(#kw)', 0.35 + 0.05 * S(t * 2)) + rect(0, 430, 960, 110, '#08090d') + floor;
      for (let i = 0; i < 16; i++) {
        const px = 90 + rnd(i, 2) * 780, py = 422 + rnd(i, 3) * 65;
        s += `<rect x="${f1(px)}" y="${f1(py)}" width="28" height="20" rx="2" fill="#dcd8ca" opacity=".75" transform="rotate(${f1((rnd(i) - 0.5) * 45)} ${f1(px)} ${f1(py)})"/>`;
        if (i % 3 === 0) s += L(px + 4, py + 4, px + 22, py + 16, 2, R);
      }
      return s;
    },
  },
  roots_soil: {
    ground: () => 310, x0: 280, x1: 280, vx: 780, vy: 310, spread: false,
    bg: ({ t }) => {
      const grow = cl(t / 4, 0, 1);
      let s = `<rect width="960" height="310" fill="url(#kd)"/>` + moon(800, 75, 22);
      for (let i = 0; i < 20; i++) s += star(rnd(i) * 960, rnd(i, 2) * 190, 2 + rnd(i, 3) * 2.5, 0.3 + 0.5 * A(S(t * 1.5 + i)));
      const sx = 640, sh2 = 16 + 44 * grow;
      s += L(sx, 310, sx, 310 - sh2, 4, '#6bff9c') + ell(sx - 9, 310 - sh2 + 4, 9, 4, '#6bff9c', 0.9) + ell(sx + 9, 310 - sh2 + 8, 9, 4, '#6bff9c', 0.9);
      s += rect(0, 310, 960, 230, '#120d0a') + L(0, 310, 960, 310, 4, '#3a2b20');
      for (let i = 0; i < 9; i++) {
        const ang = (i - 4) * 22, len = (60 + rnd(i, 2) * 120) * (0.35 + 0.65 * grow);
        const ex = sx + S(rad(ang)) * len, ey = 310 + C(rad(ang)) * len * 0.85;
        s += arc(`M${sx} 310 Q${f1((sx + ex) / 2 + S(t + i) * 14)} ${f1((310 + ey) / 2)} ${f1(ex)} ${f1(ey)}`, i % 2 ? '#ffb347' : '#ff7a2a', 3.5);
      }
      return s;
    },
  },
  gaming_room: {
    ground: flat, x0: 440, x1: 440, seat: { x: 420, y: 378 }, vx: 160, vy: 430, spread: false,
    bg: ({ t }) => {
      const fl = 0.6 + 0.35 * S(t * 7);
      let s = rect(0, 0, 960, 430, '#070810') + floor;
      s += rect(120, 70, 90, 120, '#121320', '#2e3044', 3) + rect(134, 88, 62, 16, R, 'none', 0, 2);
      s += rect(270, 56, 78, 32, '#0b0c14', '#44485c', 2, 4) + txt(309, 79, '3:42', 20, R, 'middle', 'monospace');
      s += rect(520, 360, 350, 14, '#1e202c', '#3b3e52', 2, 4) + L(550, 374, 550, 430, 10, '#181a24') + L(840, 374, 840, 430, 10, '#181a24');
      s += rect(580, 220, 180, 114, '#0c162c', '#5fe3ff', 4, 6) + ro(592, 232, 156, 90, '#5fe3ff', 0.25 * fl, 4) + circ(660, 275, 220, 'url(#kb)', 0.55 * fl);
      s += L(670, 334, 670, 360, 10, '#2e3044') + rect(790, 270, 54, 90, '#12141e', '#2e3044', 2, 4) + circ(817, 300, 12, '#ff4aa5', 0.4 + 0.4 * A(S(t * 4)));
      return s;
    },
  },
  winter_track: {
    ground: flat, x0: 100, x1: 820, vx: 860, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = rect(0, 0, 960, 430, '#091422') + poly([[0, 430], [180, 220], [380, 430]], '#102032') + poly([[300, 430], [560, 180], [820, 430]], '#0c1828') + poly([[680, 430], [880, 240], [960, 430]], '#102032');
      s += circ(780, 400, 180, 'url(#kw)', 0.22) + rect(0, 430, 960, 110, '#1e2c40') + floor;
      for (let i = 0; i < 8; i++) { const o = mod(i * 140 - t * 140, 1120) - 80; s += L(o, 476, o + 48, 476, 3, '#587494'); }
      for (let i = 0; i < 75; i++) s += circ(mod(rnd(i) * 960 - t * (55 + rnd(i, 3) * 40), 960), mod(rnd(i, 2) * 540 + t * (45 + rnd(i, 4) * 50), 540), 1.4 + rnd(i, 5) * 1.8, '#e6f0ff', 0.72);
      return s;
    },
  },
  hallway_whisper: {
    ground: flat, x0: 480, x1: 480, vx: 820, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = rect(0, 0, 960, 540, '#07080d') + poly([[0, 0], [340, 150], [340, 350], [0, 540]], '#0e1018') + poly([[960, 0], [620, 150], [620, 350], [960, 540]], '#0e1018');
      s += rect(340, 150, 280, 200, '#05060a', '#1b1d28', 2) + rect(0, 430, 960, 110, '#090a10') + floor;
      [95, 190, 275, 685, 770, 865].forEach((wx, i) => {
        const h = 115 + (i % 2) * 18;
        s += circ(wx, 430 - h - 20, 18, '#040407') + rect(wx - 15, 430 - h, 30, h, '#040407', 'none', 0, 8);
        s += circ(wx - 4, 430 - h - 22, 2.2, R, 0.55 + 0.35 * A(S(t * 2 + i))) + circ(wx + 4, 430 - h - 22, 2.2, R, 0.55 + 0.35 * A(S(t * 2 + i)));
      });
      return s;
    },
  },
  mirror_fight: {
    ground: flat, x0: 340, x1: 360, vx: 650, vy: 430, spread: true,
    bg: ({ t }) => {
      let s = rect(0, 0, 960, 540, '#050508') + circ(480, 260, 240, 'url(#kr)', 0.25 + 0.1 * S(t * 4));
      for (let i = 0; i < 8; i++) {
        const mx = 100 + i * 110, my = 110 + (i % 3) * 55 + S(t * 1.5 + i) * 8;
        s += poly([[mx - 14, my + 20], [mx - 4, my - 24], [mx + 18, my - 10], [mx + 6, my + 24]], '#9fc8ff', 0.22, R, 1.5);
      }
      return s + rect(0, 430, 960, 110, '#08080c') + floor;
    },
  },
  self_worth_void: {
    ground: flat, x0: 480, x1: 480, vx: 820, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = rect(0, 0, 960, 540, '#05060a');
      for (let i = 0; i < 3; i++) { const gx = 320 + i * 160; s += poly([[gx - 28, 0], [gx + 28, 0], [gx + 64, 430], [gx - 64, 430]], '#ffd9a0', 0.05 + 0.03 * S(t + i)); }
      s += rect(0, 430, 960, 110, '#08090e') + floor;
      for (let i = 0; i < 6; i++) s += `<ellipse cx="${f1(290 + i * 16)}" cy="436" rx="6" ry="4" fill="none" stroke="#6c7280" stroke-width="2.5"/>` + `<ellipse cx="${f1(590 + i * 16)}" cy="436" rx="6" ry="4" fill="none" stroke="#6c7280" stroke-width="2.5"/>`;
      return s;
    },
  },
  hourglass_chamber: {
    ground: flat, x0: 360, x1: 360, vx: 820, vy: 430, spread: false,
    bg: ({ t }) => {
      let s = rect(0, 0, 960, 430, '#07080e') + rect(0, 430, 960, 110, '#0b0c14') + floor;
      const gx = 680; s += rect(gx - 85, 70, 170, 14, '#8a6b32') + rect(gx - 85, 416, 170, 14, '#8a6b32');
      s += `<path d="M${gx - 70} 84 L${gx + 70} 84 L${gx + 10} 250 L${gx + 70} 416 L${gx - 70} 416 L${gx - 10} 250Z" fill="#0d1322" stroke="#9fc0e6" stroke-width="3"/>`;
      s += poly([[gx - 50, 140], [gx + 50, 140], [gx, 242]], '#f2c36b', 0.75) + poly([[gx - 62, 416], [gx + 62, 416], [gx, 326]], '#f2c36b', 0.85);
      for (let i = 0; i < 10; i++) s += circ(gx + S(i) * 2, 250 + mod(t * 140 + i * 16, 155), 2, '#f2c36b', 0.9);
      return s;
    },
  },
};

// ---------------------------------------------------------------- villain
function vill(x: number, y: number, a: number, spread: boolean): string {
  const sh = `<circle cx="${x}" cy="${y - 110}" r="34"/><rect x="${x - 26}" y="${y - 76}" width="52" height="76" rx="22"/>`;
  const arms = spread
    ? L(x - 20, y - 62, x - 82, y - 72, 16, '#050505') + L(x + 20, y - 62, x + 82, y - 72, 16, '#050505')
    : L(x - 24, y - 60, x - 30, y - 14, 16, '#050505') + L(x + 24, y - 60, x + 30, y - 14, 16, '#050505');
  return `<g opacity="${a.toFixed(2)}"><g filter="url(#kg)" fill="${R}" stroke="${R}" stroke-width="10">${sh}</g><g fill="#050505">${sh}</g>${arms}<ellipse cx="${x - 12}" cy="${y - 116}" rx="5" ry="3" fill="${R}"/><ellipse cx="${x + 12}" cy="${y - 116}" rx="5" ry="3" fill="${R}"/><path d="M${x - 14} ${y - 98} Q${x} ${y - 86} ${x + 14} ${y - 98}" stroke="${R}" stroke-width="3" fill="none"/></g>`;
}

// ---------------------------------------------------------------- public API
export function renderKit(sc: KitSceneInput, t: number, dur: number, aspect: KitAspect = '16:9'): string {
  const set = SETS[sc.set] || SETS.bedroom;
  const fx = sc.fx || [];
  const has = (k: KitFx) => fx.includes(k);
  let pose: KitPose = POSES[sc.pose] ? sc.pose : 'stand';
  if ((pose === 'sleep' || pose === 'wake_slap') && sc.set !== 'bedroom') pose = 'nod_off';
  const def = POSES[pose];
  const face: KitFace = sc.face || def.face || 'tired';
  const band = sc.band ?? false;
  const ch = CHARS[sc.character || 'hero'] || CHARS.hero;
  const moving = !!def.move;
  const u = cl(t / Math.max(dur, 0.1), 0, 1);
  let x = moving ? set.x0 + (set.x1 - set.x0) * u : (set.x0 + set.x1) / 2;
  if (!moving && !set.seat && sc.pos) x = sc.pos === 'left' ? 260 : sc.pos === 'right' ? 700 : x;
  const gy = set.ground(x);

  // Channel look: the character fills the frame. Walking / group scenes stay wide, everything else defaults to a medium shot.
  const shotKind: KitShot = sc.shot ?? (moving || (sc.cast && sc.cast.length) || ['jump', 'levitate', 'fall', 'flip', 'swim', 'crawl', 'sleep', 'wake_slap', 'snooze_hit'].includes(pose) ? 'wide' : 'medium');
  const isCloseShot = shotKind === 'closeup' || shotKind === 'medium';
  const blurSet = sc.blurBg ?? isCloseShot;
  const setBg = set.bg({ t, dur, pose });
  let w = `<rect width="960" height="540" fill="#0a0a0d"/>` + (blurSet ? `<g filter="url(#kbgblur)">${setBg}</g>` : setBg);
  if (has('stars') && sc.set !== 'rooftop') for (let i = 0; i < 32; i++) w += star(rnd(i) * 960, rnd(i, 2) * 260, 2.5 + rnd(i, 3) * 3.5, 0.25 + 0.6 * A(S(t * 1.6 + i)));
  if (has('villain')) w += vill(set.vx, set.vy, cl((t - dur * 0.15) / 0.8, 0, 1) * 0.95, set.spread);
  if (has('spotlight')) w += `<polygon points="${f1(x - 30)},0 ${f1(x + 30)},0 ${f1(x + 170)},${f1(gy)} ${f1(x - 170)},${f1(gy)}" fill="url(#ksp)"/>`;
  if (has('speed') && (moving || pose === 'punch')) for (let i = 0; i < 6; i++) w += L(x - 50 - i * 14, gy - 120 + i * 17, x - 120 - i * 30, gy - 120 + i * 17, 3, '#ffd23f');
  if (has('aura')) w += circ(x, gy - 100, 170 + 14 * S(t * 5), 'url(#kw)', 0.9);
  if (has('shadow')) w += ell(x, gy + 2, 80 * (sc.scale || 1) * ch.scale, 10, '#000', 0.45);
  else if (!['jump', 'levitate', 'fall', 'flip', 'swim'].includes(pose)) w += ell(x, gy + 2, 42 * (sc.scale || 1) * ch.scale, 7, '#000', 0.35);
  if (has('cracks')) w += L(x, gy, x - 90, gy + 48, 3, '#2a181c') + L(x, gy, x + 80, gy + 54, 3, '#2a181c') + L(x - 20, gy + 12, x - 55, gy + 64, 2, R) + L(x + 25, gy + 16, x + 70, gy + 40, 2, '#ffd9a0');
  if (has('rim_glow')) w += circ(x, gy - 88, 125, 'url(#krim)', 0.85);
  if (has('inner_shadow')) w += `<g transform="translate(${f1(x)} ${f1(gy)}) scale(1.22) translate(${f1(-x)} ${f1(-gy)})">${vill(x + (sc.flip ? -52 : 52), gy, 0.72, true)}</g>`;
  // extra characters (drawn behind the main figure); they stand on the ground even in seated sets
  const standSet: SetDef = { ...set, seat: undefined };
  (sc.cast || []).forEach((m) => {
    const mp: KitPose = m.pose && POSES[m.pose] ? m.pose : 'stand';
    const md = POSES[mp];
    const mx = typeof m.pos === 'number' ? m.pos : m.pos === 'left' ? 260 : m.pos === 'right' ? 700 : m.pos === 'center' ? 480 : x < 480 ? 700 : 260;
    const sub: KitSceneInput = { ...sc, pose: mp, prop: m.prop, flip: m.flip, scale: m.scale, band: m.band };
    w += `<g filter="url(#kout)">${figure(sub, mp, t, mx, set.ground(mx), standSet, m.face || md.face || 'calm', m.band ?? false, CHARS[m.character] || CHARS.hero)}</g>`;
  });
  if (!sc.noChar) w += pose === 'sleep' || pose === 'wake_slap' ? `<g filter="url(#kout)">${sleeper(t, dur, pose === 'wake_slap', face, band, ch)}</g>` : `<g filter="url(#kout)">${figure(sc, pose, t, x, gy, set, face, band, ch)}</g>`;
  if (has('fog')) for (let i = 0; i < 4; i++) w += `<ellipse cx="${f1(((rnd(i) * 1100 + t * (14 + i * 6)) % 1200) - 120)}" cy="${f1(330 + i * 46)}" rx="260" ry="44" fill="#fff" opacity=".07" filter="url(#kf)"/>`;
  if (has('rain')) for (let i = 0; i < 80; i++) { const rx = rnd(i) * 1000 - 20, ry = (rnd(i, 2) * 560 + t * 640) % 560; w += L(rx, ry, rx - 8, ry + 22, 1.5, '#9fb8ff').replace('stroke-linecap', 'opacity=".45" stroke-linecap'); }
  if (has('snow')) for (let i = 0; i < 60; i++) w += circ(((rnd(i) * 960 + S(t + i) * 24) % 960 + 960) % 960, (rnd(i, 2) * 540 + t * (30 + rnd(i, 3) * 40)) % 540, 1.5 + rnd(i, 4) * 1.8, '#fff', 0.8);
  if (has('dust')) for (let i = 0; i < 26; i++) w += circ(((rnd(i) * 960 + t * 10 + S(t + i) * 14) % 960), ((rnd(i, 2) * 540 - t * 8 + 540) % 540), 1.4 + rnd(i, 3), '#ffd9a0', 0.4);
  if (has('red_tint')) w += `<rect width="960" height="540" fill="${R}" opacity="${(0.05 * cl(t / 0.8, 0, 1)).toFixed(3)}"/>`;
  if (has('blue_tint')) w += `<rect width="960" height="540" fill="#3b6cff" opacity=".07"/>`;
  if (has('warm_tint')) w += `<rect width="960" height="540" fill="#ff9a3b" opacity=".08"/>`;
  if (has('crimson_dust')) for (let i = 0; i < 28; i++) w += circ(rnd(i, 4) * 960 + S(t * 1.2 + i) * 18, 550 - mod(t * (28 + rnd(i, 5) * 40) + rnd(i, 6) * 550, 550), 1.5 + rnd(i, 7) * 1.8, i % 3 ? R : '#e9e5d6', 0.45 + 0.35 * A(S(t * 3 + i)));
  if (has('thought_web')) for (let i = 0; i < 12; i++) { const a = rad(i * 30 + t * 24), r1 = 38 + (i % 3) * 14, r2 = 72 + (i % 2) * 20; w += arc(`M${f1(x + S(a) * r1)} ${f1(gy - 120 - C(a) * r1)} Q${f1(x + S(a + 0.6) * r2)} ${f1(gy - 120 - C(a + 0.6) * r2)} ${f1(x + S(a + 1.2) * r1)} ${f1(gy - 120 - C(a + 1.2) * r1)}`, i % 3 === 0 ? R : '#cfcfdf', 1.8); }
  // ---- v3 fx (+35): world layer
  if (has('godrays')) for (let i = 0; i < 5; i++) { const a = 80 + i * 90; w += poly([[a, 0], [a + 40, 0], [a + 260 + i * 30, 540], [a + 110 + i * 30, 540]], '#fff', 0.04 + 0.03 * S(t * 1.1 + i)); }
  if (has('aurora')) for (let i = 0; i < 3; i++) { let d = `M0 ${90 + i * 36}`; for (let k = 1; k <= 8; k++) d += ` L${k * 120} ${f1(90 + i * 36 + S(t * 0.8 + k * 0.9 + i) * 34)}`; w += `<path d="${d} L960 0 L0 0Z" fill="url(#kau)" opacity="${(0.28 - i * 0.07).toFixed(2)}" filter="url(#kf)"/>`; }
  if (has('embers')) for (let i = 0; i < 34; i++) w += circ(rnd(i) * 960 + S(t * 1.5 + i) * 18, 560 - mod(t * (40 + rnd(i, 2) * 70) + rnd(i, 3) * 560, 560), 1.4 + rnd(i, 4) * 2, i % 3 ? '#ff9a3b' : '#ffd23f', 0.5 + 0.4 * A(S(t * 5 + i)));
  if (has('fireflies')) for (let i = 0; i < 20; i++) { const px = rnd(i, 5) * 960 + S(t * 0.9 + i) * 40, py = 200 + rnd(i, 6) * 250 + C(t * 1.1 + i * 2) * 26; w += circ(px, py, 9, 'url(#kw)', 0.5) + circ(px, py, 2.2, '#e8ff8a', 0.5 + 0.5 * A(S(t * 2.4 + i))); }
  if (has('confetti')) for (let i = 0; i < 60; i++) { const cy = mod(rnd(i, 2) * 560 + t * (90 + rnd(i, 3) * 120), 580) - 20, cx = rnd(i) * 960 + S(t * 2 + i) * 30; w += `<rect x="${f1(cx)}" y="${f1(cy)}" width="9" height="5" fill="${['#ff3b3b', '#ffd23f', '#6fa0ff', '#7dff9a', '#ff7be5'][i % 5]}" transform="rotate(${f1(t * 220 + i * 37)} ${f1(cx)} ${f1(cy)})"/>`; }
  if (has('petals')) for (let i = 0; i < 28; i++) { const py = mod(rnd(i, 2) * 560 + t * (36 + rnd(i, 3) * 30), 580) - 20, px = mod(rnd(i) * 960 + S(t * 1.2 + i) * 40 + t * 10, 960); w += `<ellipse cx="${f1(px)}" cy="${f1(py)}" rx="6" ry="3" fill="#ffb6c9" opacity=".8" transform="rotate(${f1(t * 90 + i * 50)} ${f1(px)} ${f1(py)})"/>`; }
  if (has('leaves')) for (let i = 0; i < 24; i++) { const py = mod(rnd(i, 2) * 560 + t * (44 + rnd(i, 3) * 40), 580) - 20, px = mod(rnd(i) * 960 + S(t * 1.3 + i) * 50 + t * 14, 960); w += `<ellipse cx="${f1(px)}" cy="${f1(py)}" rx="8" ry="4" fill="${['#c8782a', '#8a4a1e', '#d9a02e'][i % 3]}" opacity=".85" transform="rotate(${f1(t * 120 + i * 40)} ${f1(px)} ${f1(py)})"/>`; }
  if (has('sparkles')) for (let i = 0; i < 16; i++) { const sx = rnd(i, 7) * 960, sy = rnd(i, 8) * 430, ss = (4 + rnd(i, 9) * 10) * A(S(t * 3 + i * 1.7)); w += `<path d="M${f1(sx)} ${f1(sy - ss)} Q${f1(sx)} ${f1(sy)} ${f1(sx + ss)} ${f1(sy)} Q${f1(sx)} ${f1(sy)} ${f1(sx)} ${f1(sy + ss)} Q${f1(sx)} ${f1(sy)} ${f1(sx - ss)} ${f1(sy)} Q${f1(sx)} ${f1(sy)} ${f1(sx)} ${f1(sy - ss)}Z" fill="${i % 2 ? '#fff' : '#ffd23f'}" opacity=".9"/>`; }
  if (has('smoke')) for (let i = 0; i < 6; i++) { const k = mod(t * 0.25 + i / 6, 1); w += ell(220 + i * 110 + S(t + i) * 30, 520 - k * 420, 50 + k * 70, 30 + k * 40, '#9a9aa8', 0.16 * (1 - k)).replace('<ellipse', '<ellipse filter="url(#kg)"'); }
  if (has('meteor')) for (let i = 0; i < 3; i++) { const k = mod(t * 0.5 + i * 0.37, 1.4), mx = 880 - i * 260 - k * 520, my = -30 + i * 30 + k * 380; w += L(mx, my, mx + 90, my - 65, 3, '#fff').replace('stroke-linecap', `opacity="${(0.9 * (1 - k / 1.4)).toFixed(2)}" stroke-linecap`) + circ(mx, my, 3.5, '#fff', 0.9 * (1 - k / 1.4)); }
  if (has('wind_lines')) for (let i = 0; i < 14; i++) { const wy = 40 + rnd(i, 2) * 460, wx = mod(t * (500 + rnd(i, 3) * 400) + rnd(i) * 1200, 1400) - 200; w += L(wx, wy, wx + 90 + rnd(i, 4) * 90, wy, 1.6, '#fff').replace('stroke-linecap', 'opacity=".25" stroke-linecap'); }
  if (has('green_tint')) w += `<rect width="960" height="540" fill="#2aff6a" opacity=".08"/>`;
  if (has('purple_tint')) w += `<rect width="960" height="540" fill="#9b4dff" opacity=".1"/>`;
  if (has('golden_hour')) w += `<rect width="960" height="540" fill="#ffb347" opacity=".13"/>` + circ(900, 40, 320, 'url(#kw)', 0.7);
  if (has('night')) w += `<rect width="960" height="540" fill="#0a1030" opacity=".38"/>`;
  if (has('bw')) w = `<g filter="url(#kbw)">${w}</g>`;
  if (has('sepia')) w = `<g filter="url(#ksep)">${w}</g>`;
  if (has('chroma') || has('vhs')) w = `<g filter="url(#kca)">${w}</g>`;
  if (has('blur_in')) { const sd = 9 * cl(1 - t / 1.2, 0, 1); if (sd > 0.05) w = `<filter id="kbi" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="${sd.toFixed(2)}"/></filter><g filter="url(#kbi)">${w}</g>`; }

  let cam = '';
  let camX = x; // where the character ends up on screen after the shot zoom (used to centre the 9:16 window)
  if (shotKind !== 'wide') {
    const z = shotKind === 'closeup' ? 1.88 : shotKind === 'medium' ? 1.42 : 1.18; // locked: no zoom drift
    const tx = shotKind === 'closeup' ? x : (x + 480) * 0.5;
    camX = 480 + (x - tx) * z;
    const ty = shotKind === 'closeup' ? gy - 114 : shotKind === 'medium' ? gy - 82 : gy - 90;
    const dx = 0, dy = 0; // locked: no handheld wobble
    cam += `translate(${f1(480 + dx)} ${f1(270 + dy)}) scale(${z.toFixed(4)}) translate(${f1(-tx)} ${f1(-ty)}) `;
  }
  if (has('push_in')) { const z = 1 + 0.12 * u; cam += `translate(480 270) scale(${z.toFixed(4)}) translate(-480 -270) `; }
  if (has('shake')) cam += `translate(${f1(S(t * 60) * 4)} ${f1(C(t * 53) * 3)}) `;
  if (has('zoom_out')) { const z = 1.22 - 0.22 * u; cam += `translate(480 270) scale(${z.toFixed(4)}) translate(-480 -270) `; }
  if (has('pan_left')) cam += `translate(${f1(30 - 60 * u)} 0) translate(480 270) scale(1.07) translate(-480 -270) `;
  if (has('pan_right')) cam += `translate(${f1(-30 + 60 * u)} 0) translate(480 270) scale(1.07) translate(-480 -270) `;
  if (has('dutch')) cam += `rotate(-5 480 270) translate(480 270) scale(1.12) translate(-480 -270) `;
  if (has('zoom_pulse')) { const z = 1 + 0.035 * Math.pow(A(S(t * 3.2)), 8); cam += `translate(480 270) scale(${z.toFixed(4)}) translate(-480 -270) `; }
  if (has('glitch') && (t * 3) % 1 < 0.12) cam += `translate(${f1((rnd(Math.floor(t * 30)) - 0.5) * 22)} 0) `;

  const isVertical = aspect === '9:16';
  const vw = isVertical ? KIT_VERTICAL_W : 960;
  const vx = isVertical ? Math.round(cl(camX - vw / 2, 0, 960 - vw)) : 0;
  const vc = vx + vw / 2;

  let top = '';
  if (has('vignette')) top += `<rect width="960" height="540" fill="url(#kv)"/>`;
  if (has('heartbeat')) { const b = Math.pow(A(S(t * 3.2)), 8); top += `<rect width="960" height="540" fill="url(#kr)" opacity="${(0.25 + 0.75 * b).toFixed(2)}"/>`; }
  if (has('lightning')) {
    const k = (t % 2.7) / 2.7, n = Math.floor(t / 2.7);
    if (k < 0.05 || (k > 0.09 && k < 0.12)) { const bx = 120 + rnd(n) * 700; top += `<rect width="960" height="540" fill="#dfe8ff" opacity=".4"/><polyline points="${f1(bx)},0 ${f1(bx - 30)},120 ${f1(bx + 10)},130 ${f1(bx - 40)},260" fill="none" stroke="#fff" stroke-width="4"/>`; }
  }
  if (has('grain')) top += `<filter id="kn"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="1" seed="${Math.floor(t * 12) % 50}"/><feColorMatrix type="saturate" values="0"/></filter><rect width="960" height="540" filter="url(#kn)" opacity=".09"/>`;
  if (has('flash')) top += `<rect width="960" height="540" fill="#fff" opacity="${Math.max(0, 0.8 - t * 2.5).toFixed(2)}"/>`;
  if (has('scanlines') || has('vhs')) top += `<rect width="960" height="540" fill="url(#ksl)"/>`;
  if (has('vhs')) top += ro(0, mod(t * 110, 620) - 40, 960, 22, '#fff', 0.07) + txt(40, has('letterbox') ? 100 : 70, 'PLAY ▶', 22, '#e8e8e8', 'start', 'monospace');
  if (has('strobe')) top += ro(0, 0, 960, 540, '#fff', (Math.floor(t * 12) % 2) * 0.32);
  if (has('speedlines')) { const sd = Math.floor(t * 18); for (let i = 0; i < 44; i++) { const a = rad(i * 8.2 + rnd(sd, i) * 4), r1 = 240 + rnd(i, 2) * 120; top += L(480 + S(a) * r1, 270 - C(a) * r1 * 0.6, 480 + S(a) * 700, 270 - C(a) * 700 * 0.6, 2, '#fff').replace('stroke-linecap', 'opacity=".35" stroke-linecap'); } }
  if (has('shockwave')) { const k = mod(t * 1.1, 1); top += `<circle cx="${f1(x)}" cy="${f1(gy - 90)}" r="${f1(k * 560)}" fill="none" stroke="#fff" stroke-width="${f1(10 * (1 - k) + 1)}" opacity="${(0.7 * (1 - k)).toFixed(2)}"/>`; }
  if (has('lens_flare')) { const fp = 0.8 + 0.2 * S(t * 1.4); top += circ(800, 90, 150, 'url(#kw)', 0.9 * fp); for (let i = 1; i <= 4; i++) top += circ(800 - i * 130, 90 + i * 73, 10 + i * 7, '#ffd9a0', 0.12 * fp); }
  if (has('fade_in')) top += ro(0, 0, 960, 540, '#000', 1 - cl(t / 0.8, 0, 1));
  if (has('fade_out')) top += ro(0, 0, 960, 540, '#000', cl((t - (dur - 0.8)) / 0.8, 0, 1));
  if (has('iris')) { const ir = 720 * (1 - cl((t - (dur - 1.1)) / 1.0, 0, 1)); if (ir < 720) top += ir <= 1 ? ro(0, 0, 960, 540, '#000', 1) : `<path d="M0 0H960V540H0Z M${f1(x - ir)} ${f1(gy - 100)} a${f1(ir)} ${f1(ir)} 0 1 0 ${f1(2 * ir)} 0 a${f1(ir)} ${f1(ir)} 0 1 0 ${f1(-2 * ir)} 0Z" fill="#000" fill-rule="evenodd"/>`; }
  if (has('letterbox')) top += `<rect width="960" height="48" fill="#000"/><rect y="492" width="960" height="48" fill="#000"/>`;
  if (has('red_pulse')) top += `<rect width="960" height="540" fill="url(#kr)" opacity="${(0.18 + 0.28 * Math.pow(A(S(t * 2.8)), 4)).toFixed(2)}"/>`;
  if (sc.villain) {
    const vtx = isVertical ? vc : sc.pos === 'left' ? 660 : sc.pos === 'right' ? 240 : 190;
    const vY = isVertical ? (has('letterbox') ? 130 : 104) : (sc.day ? 150 : 122);
    const vFs = isVertical ? 30 : 54, vHalf = Math.min(sc.villain.length * vFs * 0.27 + 16, (isVertical ? vw : 960) / 2 - 16), vcx = Math.min(Math.max(vtx, vx + vHalf + 12), vx + vw - vHalf - 12);
    top += `<text x="${f1(vcx)}" y="${vY}" text-anchor="middle" fill="${R}" font-size="${isVertical ? 30 : 54}" font-weight="900" font-family="${CF2}" stroke="#000" stroke-width="${isVertical ? 6 : 10}" stroke-linejoin="round" paint-order="stroke" filter="url(#kredglow)" opacity="${cl((t - dur * 0.3) / 0.4, 0, 1).toFixed(2)}">${esc(sc.villain)}</text>`;
  }
  if (sc.caption) {
    // Day One Films look: short punchy card, huge bold rounded letters, white + red punchline, black outline.
    const [a0, b0] = sc.caption.split('|');
    const a = a0.trim(), b = (b0 || '').trim();
    const maxW = isVertical ? vw - 28 : 880;
    const base = isVertical ? 34 : 58;
    const fit = (txt: string) => Math.max(isVertical ? 18 : 28, Math.min(base, maxW / (Math.max(txt.length, 1) * 0.5)));
    const pos = sc.captionPos || 'bottom'; // bottom keeps the big character's face clear
    const fa = fit(a), fb = b ? fit(b) : 0;
    const gap = Math.max(fa, fb) * 1.12;
    const topY = isVertical && has('letterbox') ? 96 : sc.day ? 118 : 74;
    const y1 = pos === 'top' ? topY + fa * 0.35 : (b ? 540 - 44 - gap : 540 - 40) - (has('letterbox') ? 48 : 0);
    const capOp = cl(t / 0.3, 0, 1) * cl((dur - t) / 0.25, 0, 1);
    const line = (txt: string, y: number, size: number, col: string) =>
      `<text x="${vc}" y="${f1(y)}" text-anchor="middle" font-size="${f1(size)}" font-weight="900" font-family="${CF2}" fill="${col}" stroke="#000" stroke-width="${f1(size * 0.2)}" stroke-linejoin="round" paint-order="stroke" letter-spacing="0.5">${esc(txt)}</text>`;
    top += `<g opacity="${capOp.toFixed(2)}" filter="url(#ktextshadow)">${line(a, y1, fa, '#ffffff')}${b ? line(b, y1 + gap, fb, R) : ''}</g>`;
  }
  if (sc.title) {
    const tt = sc.title.toUpperCase(), ts = Math.min(isVertical ? 44 : 92, (isVertical ? vw - 40 : 860) / (tt.length * 0.62));
    const tw = tt.length * ts * 0.6, ux = vc - tw / 2, ty = 270 - (sc.caption ? 40 : 0);
    const tOp = cl(t / 0.5, 0, 1);
    top += `<g opacity="${tOp.toFixed(2)}"><text x="${vc}" y="${f1(ty)}" text-anchor="middle" font-size="${f1(ts)}" font-weight="900" font-family="${CF2}" fill="#fff" stroke="#000" stroke-width="${f1(ts * 0.14)}" stroke-linejoin="round" paint-order="stroke">${esc(tt)}</text><rect x="${f1(ux)}" y="${f1(ty + ts * 0.18)}" width="${f1(tw)}" height="${f1(Math.max(5, ts * 0.07))}" rx="3" fill="${R}"/></g>`;
  }
  if (sc.day) top += `<text x="${vx + 26}" y="${has('letterbox') ? (isVertical ? 88 : 96) : (isVertical ? 56 : 66)}" fill="#fff" font-size="${isVertical ? 30 : 56}" font-weight="900" font-family="${CF2}" stroke="#000" stroke-width="${isVertical ? 6 : 11}" stroke-linejoin="round" paint-order="stroke" filter="url(#ktextshadow)">${esc(formatKitDay(sc.day, sc.dayUnit).toUpperCase())}.</text>`;
  if (isVertical) {
    // Full-frame overlays are authored for 960px; shrink them to the visible 9:16 window.
    top = top.replace(/<rect\b([^>]*?)\bwidth="960"/g, (_m, a: string) =>
      /(?<![a-z])x="/.test(a) ? `<rect${a.replace(/(?<![a-z])x="[^"]*"/, `x="${vx}"`)}width="${vw}"` : `<rect x="${vx}"${a}width="${vw}"`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vx} 0 ${vw} 540" width="100%" height="100%" preserveAspectRatio="xMidYMid meet">${DEFS}<g transform="${cam}">${w}</g>${top}</svg>`;
}
