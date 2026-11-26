import type { FilmScene, SfxCue } from '../types/film';

export interface SfxLibraryEntry {
  id: string;
  label: string;
  category: string;
  tags: string[];
  cue: Exclude<SfxCue, 'none'>;
  /** Optional path relative to public/; if missing, the renderer uses its synthesized fallback. */
  file?: string;
  gain?: number;
  license?: string;
  licenseUrl?: string;
  sourceUrl?: string;
}

/** Starter sound-design map. Add licensed WAV files in public/audio/sfx and set file on an entry. */
export const SFX_LIBRARY: SfxLibraryEntry[] = [
  { id: 'cinematic_impact', label: 'Cinematic impact', category: 'cinematic', tags: ['impact','hit','slam','reveal','shock','crash','ধাক্কা','আঘাত'], cue: 'boom', gain: .72 },
  { id: 'explosion', label: 'Explosion / destruction (synthetic fallback)', category: 'destruction', tags: ['explosion','explode','bomb','blast','destroy','ধ্বংস','বিস্ফোরণ'], cue: 'boom', gain: .75 },
  { id: 'punch', label: 'Punch / body impact (synthetic fallback)', category: 'combat', tags: ['punch','fight','ঘুষি','মারল','আঘাত','লড়াই'], cue: 'boom', gain: .65 },
  { id: 'door_slam', label: 'Door slam (synthetic fallback)', category: 'foley', tags: ['door','slam','দরজা','বন্ধ'], cue: 'boom', gain: .58 },
  { id: 'whoosh_transition', label: 'Fast transition whoosh', category: 'transitions', tags: ['transition','cut','swipe','zoom','whoosh','দ্রুত','পরিবর্তন'], cue: 'whoosh', gain: .5 },
  { id: 'footsteps', label: 'Recorded footsteps on grass', category: 'foley', tags: ['walk','walking','footstep','footsteps','run','running','পা','হাঁটা','দৌড়'], cue: 'tick', file: 'audio/sfx/footsteps.wav', license: 'Mixkit Sound Effects Free License', licenseUrl: 'https://mixkit.co/license/modal/sfxFree/', sourceUrl: 'https://mixkit.co/free-sound-effects/footsteps/', gain: .58 },
  { id: 'rain', label: 'Recorded rain ambience', category: 'weather', tags: ['rain','raining','বৃষ্টি','বর্ষা'], cue: 'whoosh', file: 'audio/sfx/rain.wav', license: 'Mixkit Sound Effects Free License', licenseUrl: 'https://mixkit.co/license/modal/sfxFree/', sourceUrl: 'https://mixkit.co/free-sound-effects/rain/', gain: .38 },
  { id: 'forest_birds', label: 'Recorded forest and birds ambience', category: 'animals', tags: ['animal','bird','birds','forest','wildlife','পাখি','বন্যপ্রাণী','জঙ্গল'], cue: 'whoosh', file: 'audio/sfx/forest_birds.wav', license: 'Mixkit Sound Effects Free License', licenseUrl: 'https://mixkit.co/license/modal/sfxFree/', sourceUrl: 'https://mixkit.co/free-sound-effects/animals/', gain: .35 },
  { id: 'night_crickets', label: 'Recorded night insects ambience', category: 'animals', tags: ['cricket','crickets','insect','insects','ঝিঁঝিঁ','পোকা'], cue: 'tick', file: 'audio/sfx/night_crickets.wav', license: 'Mixkit Sound Effects Free License', licenseUrl: 'https://mixkit.co/license/modal/sfxFree/', sourceUrl: 'https://mixkit.co/free-sound-effects/animals/', gain: .35 },
  { id: 'tech_ambience', label: 'Recorded synthetic technology ambience', category: 'machinery', tags: ['machine','engine','mechanism','factory','computer','technology','যন্ত্র','কারখানা'], cue: 'tick', file: 'audio/sfx/tech_ambience.wav', license: 'Mixkit Sound Effects Free License', licenseUrl: 'https://mixkit.co/license/modal/sfxFree/', sourceUrl: 'https://mixkit.co/free-sound-effects/technology/', gain: .30 },
  { id: 'clock_tick', label: 'Clock / time tick (synthetic fallback)', category: 'time', tags: ['clock','time','countdown','second','সময়','ঘড়ি'], cue: 'tick', gain: .55 },
  { id: 'typing', label: 'Typing / interface clicks (synthetic fallback)', category: 'technology', tags: ['type','typing','computer','keyboard','click','কম্পিউটার','টাইপ'], cue: 'tick', gain: .35 },
  { id: 'heartbeat', label: 'Heartbeat pulse (synthetic fallback)', category: 'human', tags: ['heart','heartbeat','fear','panic','হৃদস্পন্দন','ভয়'], cue: 'tick', gain: .4 },
  { id: 'notification', label: 'Notification ping', category: 'technology', tags: ['notification','message','alert','signal','বার্তা','নোটিফিকেশন'], cue: 'chime', gain: .4 },
  { id: 'success', label: 'Success / discovery chime', category: 'cinematic', tags: ['success','discover','solution','answer','hope','জয়','সমাধান','আবিষ্কার'], cue: 'chime', gain: .6 },
  { id: 'magic', label: 'Magic / mystery sparkle', category: 'fantasy', tags: ['magic','mystery','sparkle','secret','জাদু','রহস্য'], cue: 'chime', gain: .5 },
  { id: 'ending', label: 'Ending / emotional resolve', category: 'cinematic', tags: ['ending','final','resolve','শেষ','সমাপ্তি'], cue: 'chime', gain: .55 },
  { id: 'mechanism_tick', label: 'Mechanical tick (synthetic fallback)', category: 'machinery', tags: ['mechanism','factory','যন্ত্র','কারখানা'], cue: 'tick', gain: .3 },
  { id: 'paper_reveal', label: 'Paper / page reveal (synthetic fallback)', category: 'foley', tags: ['paper','page','book','document','কাগজ','বই'], cue: 'whoosh', gain: .3 },
  { id: 'scary_sting', label: 'Horror sting (synthetic fallback)', category: 'horror', tags: ['horror','scary','terror','danger','ভয়ংকর','বিপদ'], cue: 'boom', gain: .55 },
  // Legacy sound IDs retained so older saved JSON remains playable.
  { id: 'footstep', label: 'Legacy footstep ID', category: 'foley', tags: [], cue: 'tick', file: 'audio/sfx/footsteps.wav', license: 'Mixkit Sound Effects Free License', licenseUrl: 'https://mixkit.co/license/modal/sfxFree/', sourceUrl: 'https://mixkit.co/free-sound-effects/footsteps/', gain: .58 },
  { id: 'machine', label: 'Legacy machine ID', category: 'machinery', tags: [], cue: 'tick', file: 'audio/sfx/tech_ambience.wav', license: 'Mixkit Sound Effects Free License', licenseUrl: 'https://mixkit.co/license/modal/sfxFree/', sourceUrl: 'https://mixkit.co/free-sound-effects/technology/', gain: .30 },
  { id: 'animal_roar', label: 'Legacy wildlife ID (birds/forest only)', category: 'animals', tags: [], cue: 'whoosh', file: 'audio/sfx/forest_birds.wav', license: 'Mixkit Sound Effects Free License', licenseUrl: 'https://mixkit.co/license/modal/sfxFree/', sourceUrl: 'https://mixkit.co/free-sound-effects/animals/', gain: .35 },
  { id: 'night_insects', label: 'Legacy night insects ID', category: 'animals', tags: [], cue: 'tick', file: 'audio/sfx/night_crickets.wav', license: 'Mixkit Sound Effects Free License', licenseUrl: 'https://mixkit.co/license/modal/sfxFree/', sourceUrl: 'https://mixkit.co/free-sound-effects/animals/', gain: .35 },
  { id: 'rain_ambience', label: 'Legacy rain ambience ID', category: 'weather', tags: [], cue: 'whoosh', file: 'audio/sfx/rain.wav', license: 'Mixkit Sound Effects Free License', licenseUrl: 'https://mixkit.co/license/modal/sfxFree/', sourceUrl: 'https://mixkit.co/free-sound-effects/rain/', gain: .38 },
  { id: 'thunder', label: 'Thunder impact (synthetic fallback; not a recorded thunder asset)', category: 'weather', tags: [], cue: 'boom', gain: .5 },
  { id: 'water', label: 'Water movement (synthetic whoosh fallback)', category: 'nature', tags: [], cue: 'whoosh', gain: .34 },
  { id: 'vehicle_pass', label: 'Vehicle passing (synthetic whoosh fallback)', category: 'vehicles', tags: [], cue: 'whoosh', gain: .5 },
  { id: 'fire', label: 'Fire crackle (synthetic fallback)', category: 'nature', tags: [], cue: 'tick', gain: .28 },
  { id: 'gunshot', label: 'Sharp impact (synthetic fallback)', category: 'action', tags: [], cue: 'boom', gain: .55 },
];

const norm = (s: string) => s.toLocaleLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ');

/** Explicit audioEvents win. Otherwise choose the strongest semantic match from scene copy + kit data. */
export function selectSceneSfx(scene: FilmScene): SfxLibraryEntry | null {
  const explicit = (scene as FilmScene & { audioEvents?: { soundId?: string }[] }).audioEvents;
  if (explicit?.length) {
    const found = SFX_LIBRARY.find((entry) => entry.id === explicit[0].soundId);
    if (found) return found;
  }
  const kitText = JSON.stringify(scene.kit ?? {});
  const haystack = ` ${norm([scene.headline, scene.subtext, scene.storyBeat, scene.visualDescription, kitText].join(' '))} `;
  let best: SfxLibraryEntry | null = null;
  let bestScore = 0;
  for (const entry of SFX_LIBRARY) {
    let score = 0;
    for (const tag of entry.tags) {
      const needle = norm(tag).trim();
      if (needle && haystack.includes(` ${needle} `)) score += needle.includes(' ') ? 2 : 1;
    }
    if (score > bestScore) { best = entry; bestScore = score; }
  }
  return bestScore > 0 ? best : null;
}
