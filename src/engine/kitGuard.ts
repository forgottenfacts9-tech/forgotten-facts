const g = (...a: string[][]) => a.flat();
const HOME = ['bedroom', 'sofa', 'bathroom', 'attic', 'kitchen', 'mirror_room', 'balcony'];
const WORK = ['desk', 'office', 'library', 'classroom', 'server_room', 'lab', 'clock_room'];
const FIT = ['gym', 'boxing_ring', 'dojo'];

const POSE_SETS: Record<string, string[] | '*'> = {
  lie: g(HOME, ['hospital', 'gaming_room', 'hourglass_chamber', 'hallway_whisper', 'mirror_fight', 'self_worth_void']), sleep: g(HOME, ['hospital']), nod_off: g(HOME, WORK, ['sofa', 'train', 'bus_stop', 'subway', 'airport']),
  wake_slap: HOME, yawn: g(HOME, WORK, ['train', 'bus_stop', 'cafe']),
  levitate: ['space', 'underwater', 'temple', 'moon_surface', 'observatory'], swim: ['underwater', 'beach'], crawl: ['cave', 'desert'],
  climb: ['stairs', 'hill', 'mountain', 'cave', 'waterfall', 'lighthouse', 'castle', 'canyon', 'volcano', 'ruins', 'treehouse', 'rice_terrace'],
  run: ['street', 'park', 'field', 'forest', 'beach', 'highway', 'hill', 'mountain', 'finish_line', 'roots_soil', 'winter_track', 'stairs', 'alley', 'bridge', 'desert', 'snow', 'farm', 'corridor', 'airport', 'playground', 'market', 'skyline', 'rooftop', 'graveyard', 'subway', 'gym', 'pier', 'harbor', 'savanna', 'canyon', 'rice_terrace', 'ruins', 'platform', 'rooftop_garden', 'moon_surface', 'bamboo'],
  sprint: ['street', 'park', 'field', 'beach', 'highway', 'finish_line', 'alley', 'bridge', 'airport', 'playground', 'gym', 'pier', 'harbor', 'savanna', 'platform'],
  jog: ['street', 'park', 'field', 'beach', 'highway', 'finish_line', 'bridge', 'forest', 'gym', 'hill', 'pier', 'harbor', 'savanna', 'rice_terrace', 'bamboo'],
  ready_run: ['street', 'park', 'field', 'finish_line', 'highway', 'gym', 'beach'],
  lift: ['gym'], punch: FIT, kick: FIT, guard: FIT, squat: FIT, lunge: FIT,
  typing: g(WORK, ['cafe', 'bedroom', 'sofa', 'airport', 'train']),
  writing: g(WORK, ['cafe', 'bedroom', 'sofa']),
  reading: g(WORK, HOME, ['cafe', 'park', 'bus_stop', 'train', 'subway', 'airport', 'hospital', 'bookshop', 'rainy_window', 'treehouse', 'observatory', 'greenhouse']),
  victory: ['canyon', 'savanna', 'rice_terrace', 'pier', 'moon_surface', 'rooftop_garden', 'volcano', 'finish_line', 'podium', 'stage', 'hill', 'mountain', 'stairs', 'rooftop', 'field', 'festival', 'gym', 'boxing_ring', 'dojo', 'arcade', 'park', 'balcony', 'beach', 'lighthouse', 'skyline', 'castle', 'bridge'],
  cheer: ['savanna', 'pier', 'rooftop_garden', 'finish_line', 'podium', 'stage', 'hill', 'mountain', 'field', 'festival', 'gym', 'arcade', 'park', 'balcony', 'beach', 'playground', 'rooftop', 'skyline', 'stairs'],
  meditate: g(HOME, ['bamboo', 'observatory', 'rooftop_garden', 'rice_terrace', 'canyon', 'treehouse', 'pier', 'snow_cabin', 'greenhouse', 'temple', 'hill', 'beach', 'forest', 'mountain', 'campfire', 'waterfall', 'park', 'field', 'dojo']),
  drink: g(HOME, WORK, ['rainy_window', 'noodle_stall', 'bookshop', 'rooftop_garden', 'pier', 'platform', 'cafe', 'bus_stop', 'train', 'airport', 'park', 'market', 'balcony']),
};
const BANNED = ['handstand', 'cartwheel', 'flip', 'spin', 'fall'];
const SEATED_SETS = [...HOME, ...WORK, 'train', 'bus_stop', 'subway', 'airport', 'park', 'cafe', 'stage', 'podium', 'classroom', 'hospital', 'thought_spiral', 'dopamine_glow', 'crowd_void', 'draft_floor', 'comparison_stairs'];
const OUTDOOR_SETS = ['abyss_edge', 'harbor', 'pier', 'canyon', 'savanna', 'rice_terrace', 'ruins', 'platform', 'snow_cabin', 'rooftop_garden', 'noodle_stall', 'bamboo', 'street', 'bus_stop', 'park', 'bridge', 'alley', 'market', 'highway', 'field', 'farm', 'balcony', 'skyline', 'beach', 'hill', 'mountain', 'forest', 'snow', 'desert', 'rooftop', 'playground', 'finish_line'];
const SEATED_POSES = ['sit', 'sit_phone', 'sit_think', 'hug_knees', 'slump'];
const POSE_PROP: Record<string, string> = { sit_phone: 'phone', phone_call: 'phone', reading: 'book', typing: 'laptop', lift: 'dumbbell', victory: 'trophy', drink: 'coffee', writing: 'pencil', scroll_hypnosis: 'phone', tear_paper: 'sketchpad', mask_hold: 'mask' };
const PROP_SETS: Record<string, string[] | { not: string[] }> = {
  phone: { not: ['underwater', 'space', 'boxing_ring', 'dojo', 'waterfall', 'cave'] },
  book: g(WORK, HOME, ['cafe', 'park', 'bus_stop', 'train', 'subway', 'airport', 'hospital', 'bookshop', 'rainy_window', 'treehouse', 'observatory', 'greenhouse']),
  laptop: g(WORK, ['observatory', 'rainy_window', 'bookshop', 'cafe', 'bedroom', 'sofa', 'attic', 'kitchen', 'airport', 'train']),
  dumbbell: ['gym'],
  coffee: g(HOME, WORK, ['rainy_window', 'bookshop', 'rooftop_garden', 'platform', 'noodle_stall', 'observatory', 'cafe', 'bus_stop', 'train', 'airport', 'market', 'subway', 'park']),
  trophy: ['canyon', 'savanna', 'moon_surface', 'podium', 'stage', 'finish_line', 'gym', 'boxing_ring', 'dojo', 'festival', 'arcade', 'hill', 'mountain', 'stairs', 'balcony'],
  lantern: ['bamboo', 'ruins', 'treehouse', 'harbor', 'pier', 'snow_cabin', 'observatory', 'canyon', 'rice_terrace', 'cave', 'forest', 'attic', 'graveyard', 'campfire', 'alley', 'lighthouse', 'temple', 'warehouse', 'corridor', 'castle', 'field', 'farm', 'snow', 'desert'],
  umbrella: ['harbor', 'pier', 'platform', 'noodle_stall', 'rooftop_garden', 'rice_terrace', 'street', 'bus_stop', 'park', 'bridge', 'alley', 'market', 'highway', 'field', 'farm', 'balcony', 'skyline'],
  flag: ['canyon', 'volcano', 'moon_surface', 'ruins', 'savanna', 'rice_terrace', 'harbor', 'pier', 'finish_line', 'hill', 'mountain', 'podium', 'stage', 'stairs', 'field', 'rooftop', 'castle', 'lighthouse', 'festival', 'beach', 'desert', 'snow'],
  pencil: g(WORK, ['bookshop', 'observatory', 'cafe', 'bedroom', 'sofa', 'attic']),
  key: ['ruins', 'bookshop', 'bedroom', 'attic', 'garage', 'corridor', 'elevator', 'castle', 'warehouse', 'office', 'desk', 'lab', 'server_room', 'alley'],
};

const poseOk = (pose: string, set: string) => {
  if (BANNED.includes(pose)) return false;
  if (SEATED_POSES.includes(pose) && !SEATED_SETS.includes(set)) return false;
  const r = POSE_SETS[pose];
  return !r || r === '*' || r.includes(set);
};
const propOk = (prop: string, set: string) => {
  const r = PROP_SETS[prop];
  if (!r) return true;
  return Array.isArray(r) ? r.includes(set) : !r.not.includes(set);
};
const fallbackPose = (set: string) => (HOME.includes(set) || WORK.includes(set) ? 'sit' : 'stand');

let lastSet = '';
export const guardLastSet = () => lastSet || 'street';

export function guardKit<T extends Record<string, any>>(kit: T): T {
  const k: Record<string, any> = kit;
  const set = String(k.set);
  if (!poseOk(String(k.pose), set)) k.pose = fallbackPose(set);
  if (Array.isArray(k.fx)) k.fx = k.fx.filter((fx: unknown) => !(fx === 'rain' && !OUTDOOR_SETS.includes(set)));
  if (Array.isArray(k.cast)) k.cast = k.cast.map((m: Record<string, any>) => ({ ...m, ...(SEATED_POSES.includes(String(m.pose)) && !SEATED_SETS.includes(set) ? { pose: fallbackPose(set) } : {}) }));
  const eff = k.prop === undefined ? POSE_PROP[String(k.pose)] || 'none' : String(k.prop);
  if (eff !== 'none' && !propOk(eff, set)) k.prop = 'none';
  k.band = process.env.KIT_BAND === '1';
  if (process.env.KIT_KEEP_FLIP !== '1') k.flip = k.pos === 'right';
  if (typeof k.scale === 'number') k.scale = Math.max(0.85, Math.min(1.15, k.scale));
  if (Array.isArray(k.cast)) {
    k.cast = k.cast.map((m: Record<string, any>) => {
      if (m.pose && !poseOk(String(m.pose), set)) m.pose = fallbackPose(set);
      return m;
    });
  }
  lastSet = set;
  return kit;
}
