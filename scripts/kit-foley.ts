/**
 * kit-foley.ts — small deterministic synth bank for the sounds that kitSfx.ts schedules
 * exactly in sync with the animation (footsteps, thuds, key taps, heartbeat ...).
 * No speech, no downloads, no licences: generated from math, same output every run.
 */
const SR = 44100;

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One soft shoe footfall: low thump + a short low-passed noise scuff. */
function step(): Float32Array {
  const rnd = mulberry32(21);
  const n = Math.floor(SR * 0.2);
  const out = new Float32Array(n);
  let lp = 0;
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    ph += (2 * Math.PI * (95 - 45 * Math.min(1, t / 0.08))) / SR;
    lp += 0.18 * ((rnd() * 2 - 1) - lp);
    out[i] = (Math.sin(ph) * Math.exp(-t * 38) * 0.9 + lp * Math.exp(-t * 55) * 1.1) * Math.min(1, t / 0.002);
  }
  return out;
}

/** Heavier body impact / landing / stomp. */
function thud(): Float32Array {
  const rnd = mulberry32(22);
  const n = Math.floor(SR * 0.7);
  const out = new Float32Array(n);
  let ph = 0;
  let lp = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    ph += (2 * Math.PI * (62 - 28 * Math.min(1, t / 0.25))) / SR;
    lp += 0.1 * ((rnd() * 2 - 1) - lp);
    out[i] = Math.tanh((Math.sin(ph) * Math.exp(-t * 9) + lp * Math.exp(-t * 30) * 0.9) * 1.6) * 0.75;
  }
  return out;
}

/** Loopable keyboard tapping, 0.9 s, irregular rhythm. */
function keytap(): Float32Array {
  const rnd = mulberry32(23);
  const out = new Float32Array(Math.floor(SR * 0.9));
  const times = [0.0, 0.11, 0.19, 0.34, 0.41, 0.52, 0.6, 0.77];
  for (const at of times) {
    const s0 = Math.floor(at * SR);
    const f = 1800 + rnd() * 1400;
    for (let i = 0; i < SR * 0.05 && s0 + i < out.length; i++) {
      const t = i / SR;
      out[s0 + i] += ((rnd() * 2 - 1) * Math.exp(-t * 260) * 0.5 + Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 180) * 0.35) * (0.7 + rnd() * 0.3);
    }
  }
  return out;
}

/** Loopable pencil scratching on paper, 0.8 s. */
function pencil(): Float32Array {
  const rnd = mulberry32(24);
  const n = Math.floor(SR * 0.8);
  const out = new Float32Array(n);
  let lp = 0;
  let hp = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const x = rnd() * 2 - 1;
    lp += 0.45 * (x - lp);
    hp += 0.08 * (lp - hp);
    const strokes = 0.5 + 0.5 * Math.sin(2 * Math.PI * 3.1 * t) * Math.sin(2 * Math.PI * 1.3 * t + 1);
    out[i] = (lp - hp) * strokes * 0.45;
  }
  return out;
}

/** Metal clank (dumbbell set down, key on metal). */
function clank(): Float32Array {
  const n = Math.floor(SR * 0.6);
  const out = new Float32Array(n);
  const rnd = mulberry32(25);
  const partials = [[420, 1], [1130, 0.7], [1870, 0.5], [2790, 0.3]];
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    let v = 0;
    for (const [f, a] of partials) v += Math.sin(2 * Math.PI * f * t) * a * Math.exp(-t * (7 + f / 300));
    v += (rnd() * 2 - 1) * Math.exp(-t * 300) * 0.6;
    out[i] = v * 0.4;
  }
  return out;
}

/** Loopable heartbeat lub-dub, exactly 1.0 s. */
function heartbeat(): Float32Array {
  const out = new Float32Array(SR);
  const beat = (at: number, f: number, g: number) => {
    const s0 = Math.floor(at * SR);
    for (let i = 0; i < SR * 0.25 && s0 + i < out.length; i++) {
      const t = i / SR;
      out[s0 + i] += Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 20) * Math.min(1, t / 0.004) * g;
    }
  };
  beat(0, 58, 0.9);
  beat(0.24, 50, 0.65);
  return out;
}

/** Loopable alarm-clock buzz: four harsh beeps then a pause, exactly 1.0 s. */
function alarm(): Float32Array {
  const out = new Float32Array(SR);
  for (let b = 0; b < 4; b++) {
    const s0 = Math.floor((b * 0.16) * SR);
    for (let i = 0; i < SR * 0.09 && s0 + i < out.length; i++) {
      const t = i / SR;
      const sq = Math.sign(Math.sin(2 * Math.PI * 2100 * t)) * 0.5 + Math.sin(2 * Math.PI * 4200 * t) * 0.15;
      out[s0 + i] += sq * Math.min(1, t / 0.003) * Math.min(1, (0.09 - t) / 0.006) * 0.45;
    }
  }
  return out;
}

/** Loopable heavy breathing (inhale + exhale), 3.2 s. */
function breath(): Float32Array {
  const rnd = mulberry32(26);
  const n = Math.floor(SR * 3.2);
  const out = new Float32Array(n);
  let lp = 0, bp = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const ph = (t % 3.2) / 3.2;
    const env = ph < 0.4 ? Math.pow(Math.sin((Math.PI * ph) / 0.4), 2) * 0.8 : ph < 0.55 ? 0 : ph < 0.95 ? Math.pow(Math.sin((Math.PI * (ph - 0.55)) / 0.4), 2) : 0;
    lp += 0.12 * ((rnd() * 2 - 1) - lp);
    bp += 0.5 * (lp - bp);
    out[i] = (lp - bp * 0.3) * env * 0.55;
  }
  return out;
}

/** Hard punch / slap impact: noise burst + low thump. */
function punch(): Float32Array {
  const rnd = mulberry32(27);
  const n = Math.floor(SR * 0.4);
  const out = new Float32Array(n);
  let lp = 0, ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    ph += (2 * Math.PI * (120 - 70 * Math.min(1, t / 0.12))) / SR;
    lp += 0.3 * ((rnd() * 2 - 1) - lp);
    out[i] = Math.tanh((Math.sin(ph) * Math.exp(-t * 16) * 1.1 + lp * Math.exp(-t * 55) * 0.9) * 1.5) * 0.8;
  }
  return out;
}

/** Distant thunder: dark rumbling noise with a crack at the start, 3.5 s. */
function thunder(): Float32Array {
  const rnd = mulberry32(28);
  const n = Math.floor(SR * 3.5);
  const out = new Float32Array(n);
  let lp = 0, lp2 = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const x = rnd() * 2 - 1;
    lp += 0.02 * (x - lp);
    lp2 += 0.2 * (x - lp2);
    const roll = 0.6 + 0.4 * Math.sin(2 * Math.PI * 3.3 * t + 2 * Math.sin(2 * Math.PI * 0.7 * t));
    out[i] = (lp * 5.5 * Math.exp(-t * 0.9) * roll + lp2 * Math.exp(-t * 14) * 0.8) * Math.min(1, t / 0.01);
  }
  return out;
}

const BANK: Record<string, () => Float32Array> = { step, thud, keytap, pencil, clank, heartbeat, alarm, breath, punch, thunder };
const cache = new Map<string, Float32Array>();

export function bankSound(id: string): Float32Array | null {
  const make = BANK[id];
  if (!make) return null;
  let s = cache.get(id);
  if (!s) { s = make(); cache.set(id, s); }
  return s;
}

export const BANK_IDS = Object.keys(BANK);
