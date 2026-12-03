/**
 * kitSfx.ts — sound effects chosen DIRECTLY from the story kit data of a scene.
 *
 * The scene JSON only names kit pieces (set, pose, face, prop, fx). This module turns those
 * names into sound events, so no sound has to be written by hand in the JSON and no text
 * guessing is needed:
 *
 *   set  -> ambience bed   (rain / forest birds / night crickets / machine hum)
 *   pose -> foley          (footsteps at the exact gait speed, punch hits, keyboard taps ...)
 *   prop -> one-shot       (phone ping, page rustle, trophy chime ...)
 *   face -> mood           (scared = heartbeat, surprised = hit)
 *   fx   -> weather/effect (rain, lightning, shockwave, wind, glitch ...)
 *
 * Timing follows the animation formulas in storyKit.ts (e.g. walk = gait(t*9) so one step
 * every PI/9 s), so footsteps and punches land with the picture.
 *
 * Pure data + math: no Node/DOM APIs, safe to import anywhere. Explicit `audioEvents` written
 * in the JSON always win over this plan (see scripts/ci-audio.ts).
 */
import type { KitSceneInput } from './storyKit';

/** 'library' ids live in sfxSelector.ts (recorded Mixkit WAV or synth fallback).
 *  'bank' ids are synthesized by scripts/kit-foley.ts (steps, thuds, key taps, heartbeat ...). */
export type KitSoundSource = 'library' | 'bank';

export interface KitSfxEvent {
  soundId: string;
  source: KitSoundSource;
  atSec: number;
  gain: number;
  durationSec?: number;
  loop?: boolean;
  /** Which kit piece caused this sound, e.g. "pose:walk". Shown in the CI job summary. */
  why: string;
}

const PI = Math.PI;
const r2 = (n: number) => Math.round(n * 100) / 100;

/** radians-per-second of the gait cycle in storyKit.ts -> a foot lands every PI / rate seconds. */
const GAIT_RATE: Record<string, { rate: number; gain: number }> = {
  walk: { rate: 9, gain: 0.5 }, run: { rate: 13, gain: 0.68 }, sprint: { rate: 16, gain: 0.74 },
  jog: { rate: 10, gain: 0.58 }, climb: { rate: 7, gain: 0.5 }, trudge: { rate: 5, gain: 0.42 },
  sneak: { rate: 4, gain: 0.2 }, tiptoe: { rate: 3, gain: 0.14 }, limp: { rate: 4, gain: 0.46 },
  skip: { rate: 8, gain: 0.46 }, drag: { rate: 4, gain: 0.4 }, crawl: { rate: 6, gain: 0.22 },
};

/** Looping body motion: [period of one cycle in s, first hit offset in s, library/bank id, gain, every Nth cycle]. */
const HITS: Record<string, { period: number; first: number; id: string; source: KitSoundSource; gain: number; every?: number }> = {
  punch: { period: PI / 8, first: PI / 16, id: 'punch', source: 'library', gain: 0.55, every: 3 },
  kick: { period: PI / 5, first: PI / 10, id: 'punch', source: 'library', gain: 0.5, every: 2 },
  stomp: { period: PI / 4, first: PI / 8, id: 'thud', source: 'bank', gain: 0.7 },
  throw: { period: PI / 3.2, first: PI / 6.4, id: 'whoosh_transition', source: 'library', gain: 0.4 },
  lift: { period: PI / 3, first: PI / 3, id: 'clank', source: 'bank', gain: 0.5 },
  jump: { period: PI / 3, first: PI / 3, id: 'thud', source: 'bank', gain: 0.55 },
  push: { period: PI / 3, first: 0.3, id: 'thud', source: 'bank', gain: 0.3 },
};

const FOOT_POSES = Object.keys(GAIT_RATE);

/** Poses whose sound is a continuous loop (key taps etc.). */
const LOOP_POSES: Record<string, { id: string; source: KitSoundSource; gain: number }> = {
  typing: { id: 'keytap', source: 'bank', gain: 0.4 },
  writing: { id: 'pencil', source: 'bank', gain: 0.3 },
};

/** Poses with a single mood sound near the start. */
const ONE_SHOT_POSES: Record<string, { id: string; source: KitSoundSource; gain: number; at: number }> = {
  wake_slap: { id: 'punch', source: 'library', gain: 0.35, at: 0.5 },
  victory: { id: 'success', source: 'library', gain: 0.5, at: 0.4 },
  cheer: { id: 'success', source: 'library', gain: 0.45, at: 0.3 },
  thumbs_up: { id: 'notification', source: 'library', gain: 0.35, at: 0.3 },
  levitate: { id: 'magic', source: 'library', gain: 0.4, at: 0.3 },
  meditate: { id: 'magic', source: 'library', gain: 0.25, at: 0.6 },
  pray: { id: 'magic', source: 'library', gain: 0.25, at: 0.6 },
  sit_phone: { id: 'notification', source: 'library', gain: 0.35, at: 0.5 },
  phone_call: { id: 'notification', source: 'library', gain: 0.35, at: 0.3 },
  cower: { id: 'scary_sting', source: 'library', gain: 0.4, at: 0.15 },
  peek: { id: 'whoosh_transition', source: 'library', gain: 0.25, at: 0.1 },
  fall: { id: 'thud', source: 'bank', gain: 0.8, at: 1.3 },
  stagger: { id: 'whoosh_transition', source: 'library', gain: 0.3, at: 0.2 },
  point_up: { id: 'notification', source: 'library', gain: 0.3, at: 0.3 },
  shout: { id: 'cinematic_impact', source: 'library', gain: 0.4, at: 0.2 },
};

const PROP_ONE_SHOT: Record<string, { id: string; source: KitSoundSource; gain: number; at: number }> = {
  phone: { id: 'notification', source: 'library', gain: 0.3, at: 0.5 },
  book: { id: 'paper_reveal', source: 'library', gain: 0.3, at: 0.2 },
  trophy: { id: 'success', source: 'library', gain: 0.5, at: 0.5 },
  key: { id: 'clank', source: 'bank', gain: 0.3, at: 0.4 },
  pencil: { id: 'pencil', source: 'bank', gain: 0.25, at: 0.3 },
};

/** Set -> recorded ambience bed (only used when the recorded WAV exists; synth beds would sound like repeating clips). */
const SET_AMBIENCE: Record<string, { id: string; gain: number }> = {
  forest: { id: 'forest_birds', gain: 0.35 }, field: { id: 'forest_birds', gain: 0.3 }, farm: { id: 'forest_birds', gain: 0.3 },
  park: { id: 'forest_birds', gain: 0.28 }, hill: { id: 'forest_birds', gain: 0.25 }, mountain: { id: 'forest_birds', gain: 0.22 },
  waterfall: { id: 'forest_birds', gain: 0.22 }, campfire: { id: 'night_crickets', gain: 0.3 },
  graveyard: { id: 'night_crickets', gain: 0.35 }, lighthouse: { id: 'night_crickets', gain: 0.2 },
  rooftop: { id: 'night_crickets', gain: 0.15 }, desert: { id: 'night_crickets', gain: 0.15 },
  server_room: { id: 'tech_ambience', gain: 0.3 }, lab: { id: 'tech_ambience', gain: 0.28 },
  space: { id: 'tech_ambience', gain: 0.22 }, arcade: { id: 'tech_ambience', gain: 0.22 },
  warehouse: { id: 'tech_ambience', gain: 0.2 }, garage: { id: 'tech_ambience', gain: 0.18 },
  // v5 sets
  treehouse: { id: 'forest_birds', gain: 0.28 }, bamboo: { id: 'forest_birds', gain: 0.25 }, rice_terrace: { id: 'forest_birds', gain: 0.25 },
  savanna: { id: 'forest_birds', gain: 0.22 }, greenhouse: { id: 'forest_birds', gain: 0.2 }, canyon: { id: 'night_crickets', gain: 0.12 },
  pier: { id: 'night_crickets', gain: 0.18 }, harbor: { id: 'night_crickets', gain: 0.15 }, snow_cabin: { id: 'night_crickets', gain: 0.12 },
  rooftop_garden: { id: 'night_crickets', gain: 0.18 }, observatory: { id: 'night_crickets', gain: 0.15 }, ruins: { id: 'night_crickets', gain: 0.2 },
  moon_surface: { id: 'tech_ambience', gain: 0.15 },
};

const FX_SOUND: Record<string, { id: string; source: KitSoundSource; gain: number; at?: number; loop?: boolean; recordedOnly?: boolean }> = {
  rain: { id: 'rain', source: 'library', gain: 0.4, loop: true, recordedOnly: true },
  lightning: { id: 'thunder', source: 'library', gain: 0.6, at: 0.8 },
  shockwave: { id: 'cinematic_impact', source: 'library', gain: 0.6, at: 0.3 },
  shake: { id: 'cinematic_impact', source: 'library', gain: 0.4, at: 0.1 },
  flash: { id: 'whoosh_transition', source: 'library', gain: 0.35, at: 0.1 },
  zoom_pulse: { id: 'cinematic_impact', source: 'library', gain: 0.3, at: 0.2 },
  speed: { id: 'whoosh_transition', source: 'library', gain: 0.3, at: 0.1 },
  speedlines: { id: 'whoosh_transition', source: 'library', gain: 0.3, at: 0.1 },
  wind_lines: { id: 'whoosh_transition', source: 'library', gain: 0.25, at: 0.1 },
  meteor: { id: 'whoosh_transition', source: 'library', gain: 0.4, at: 0.5 },
  glitch: { id: 'keytap', source: 'bank', gain: 0.35, at: 0.1 },
  vhs: { id: 'keytap', source: 'bank', gain: 0.2, at: 0.1 },
  strobe: { id: 'keytap', source: 'bank', gain: 0.25, at: 0.1 },
  heartbeat: { id: 'heartbeat', source: 'bank', gain: 0.45, loop: true },
  stars: { id: 'night_crickets', source: 'library', gain: 0.22, loop: true, recordedOnly: true },
  night: { id: 'night_crickets', source: 'library', gain: 0.25, loop: true, recordedOnly: true },
  fireflies: { id: 'night_crickets', source: 'library', gain: 0.28, loop: true, recordedOnly: true },
  confetti: { id: 'magic', source: 'library', gain: 0.4, at: 0.2 },
  sparkles: { id: 'magic', source: 'library', gain: 0.35, at: 0.2 },
  aurora: { id: 'magic', source: 'library', gain: 0.25, at: 0.3 },
  lens_flare: { id: 'success', source: 'library', gain: 0.3, at: 0.3 },
  godrays: { id: 'success', source: 'library', gain: 0.22, at: 0.4 },
};

const FACE_SOUND: Record<string, { id: string; source: KitSoundSource; gain: number; at?: number; loop?: boolean }> = {
  scared: { id: 'heartbeat', source: 'bank', gain: 0.35, loop: true },
  surprised: { id: 'cinematic_impact', source: 'library', gain: 0.3, at: 0.1 },
};

/** Higher = kept first when a scene has more than MAX_EVENTS_PER_SCENE kinds of sound. */
const PRIORITY: Record<string, number> = { pose: 5, fx: 4, prop: 3, face: 2, set: 1 };
const MAX_KINDS_PER_SCENE = 4;
const MAX_EVENTS_PER_KIND = 14;

/** storyKit renders 'sleep'/'wake_slap' outside the bedroom as 'nod_off'. Mirror that here. */
function effectivePose(kit: KitSceneInput): string {
  const pose = String(kit.pose || 'stand');
  if ((pose === 'sleep' || pose === 'wake_slap') && kit.set !== 'bedroom') return 'nod_off';
  return pose;
}

/** Sound plan for one kit scene lasting `durationSec`. Deterministic: same JSON -> same sound. */
export function kitSfxPlan(kit: KitSceneInput | undefined, durationSec: number): KitSfxEvent[] {
  if (!kit || !(durationSec > 0)) return [];
  const groups: { kind: string; events: KitSfxEvent[] }[] = [];
  const add = (kind: string, events: KitSfxEvent[]) => { if (events.length) groups.push({ kind, events }); };
  const pose = effectivePose(kit);
  const fx = Array.isArray(kit.fx) ? kit.fx.map(String) : [];

  // ---- pose
  const gait = GAIT_RATE[pose];
  if (gait) {
    const step = PI / gait.rate;
    const ev: KitSfxEvent[] = [];
    for (let t = step * 0.5, n = 0; t < durationSec - 0.05 && n < 400; t += step, n++) {
      ev.push({ soundId: 'step', source: 'bank', atSec: r2(t), gain: gait.gain * (n % 2 ? 0.88 : 1), why: `pose:${pose}` });
    }
    add('pose', ev);
  } else if (HITS[pose]) {
    const h = HITS[pose];
    const ev: KitSfxEvent[] = [];
    const every = h.every ?? 1;
    for (let k = 0, t = h.first; t < durationSec - 0.1 && ev.length < MAX_EVENTS_PER_KIND; k++, t = h.first + k * h.period * every) {
      ev.push({ soundId: h.id, source: h.source, atSec: r2(t), gain: h.gain, why: `pose:${pose}` });
    }
    add('pose', ev);
  } else if (LOOP_POSES[pose]) {
    const l = LOOP_POSES[pose];
    add('pose', [{ soundId: l.id, source: l.source, atSec: 0.1, gain: l.gain, durationSec: durationSec - 0.1, loop: true, why: `pose:${pose}` }]);
  } else if (ONE_SHOT_POSES[pose]) {
    const o = ONE_SHOT_POSES[pose];
    if (o.at < durationSec) add('pose', [{ soundId: o.id, source: o.source, atSec: o.at, gain: o.gain, why: `pose:${pose}` }]);
  }

  // ---- fx
  const fxEvents: KitSfxEvent[] = [];
  for (const name of fx) {
    const f = FX_SOUND[name];
    if (!f) continue;
    fxEvents.push({
      soundId: f.id, source: f.source, atSec: f.at ?? 0.05, gain: f.gain, why: `fx:${name}`,
      ...(f.loop ? { loop: true, durationSec: durationSec - 0.05 } : {}),
      ...(f.recordedOnly ? { recordedOnly: true } : {}),
    } as KitSfxEvent);
  }
  add('fx', fxEvents);

  // ---- prop (explicit prop, otherwise the prop a pose carries is already covered by the pose sound)
  const prop = kit.prop && kit.prop !== 'none' ? String(kit.prop) : '';
  const p = prop ? PROP_ONE_SHOT[prop] : undefined;
  if (p && p.at < durationSec) add('prop', [{ soundId: p.id, source: p.source, atSec: p.at, gain: p.gain, why: `prop:${prop}` }]);

  // ---- face
  const fc = kit.face ? FACE_SOUND[String(kit.face)] : undefined;
  if (fc) {
    add('face', [{
      soundId: fc.id, source: fc.source, atSec: fc.at ?? 0.1, gain: fc.gain, why: `face:${kit.face}`,
      ...(fc.loop ? { loop: true, durationSec: durationSec - 0.1 } : {}),
    }]);
  }

  // ---- set ambience bed (recorded WAV only)
  const amb = SET_AMBIENCE[String(kit.set)];
  if (amb) {
    add('set', [{ soundId: amb.id, source: 'library', atSec: 0, gain: amb.gain, durationSec, loop: true, recordedOnly: true, why: `set:${kit.set}` } as KitSfxEvent]);
  }

  // Keep the mix clean: max kinds per scene, and one event list per sound id.
  const kept = groups.sort((a, b) => PRIORITY[b.kind] - PRIORITY[a.kind]).slice(0, MAX_KINDS_PER_SCENE);
  const seen = new Set<string>();
  const out: KitSfxEvent[] = [];
  for (const g of kept) {
    const first = g.events[0];
    const key = `${first.source}:${first.soundId}`;
    if (seen.has(key) && first.loop) continue;
    seen.add(key);
    out.push(...g.events);
  }
  return out.sort((a, b) => a.atSec - b.atSec);
}

/** Extra flag read by scripts/ci-audio.ts: skip the event when the recorded WAV is missing. */
export interface KitSfxEventRecorded extends KitSfxEvent { recordedOnly?: boolean }
