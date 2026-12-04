/**
 * Builds the soundtrack for a film JSON, for the GitHub Actions render:
 *   1. Background music / ambient bed
 *   2. Per-scene and per-clip SFX cues / licensed WAV assets
 *   Speech, dialogue, narration, voiceover and TTS are intentionally disabled.
 * Everything is mixed into ONE wav: <public-dir>/audio/soundtrack.wav
 *
 *
 * Usage: tsx scripts/ci-audio.ts --film films/x.json --public-dir .remotion-ci/public
 */
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import type { FilmProject, MusicMood } from '../src/types/film.ts';
import { SFX_LIBRARY, selectSceneSfx } from '../src/engine/sfxSelector.ts';
import { kitSfxPlan, type KitSfxEvent } from '../src/engine/kitSfx.ts';
import { bankSound } from './kit-foley.ts';
import { normalizeProject, printNormalize } from '../src/engine/kitNormalize.ts';
import { moodFor } from '../src/engine/cinematicDirector.ts';
import { pickAmbienceForScene, renderAmbienceBed } from './ci-ambience.ts';

const SR = 44100;

function getArg(name: string, fallback: string): string {
  const idx = process.argv.indexOf(`--${name}`);
  return idx !== -1 && process.argv[idx + 1] ? process.argv[idx + 1] : fallback;
}

const filmPath = path.resolve(process.cwd(), getArg('film', 'films/sample-film.json'));
const publicDir = path.resolve(process.cwd(), getArg('public-dir', '.remotion-ci/public'));

const SCALES: Record<MusicMood, { bass1: number; bass2: number; motif: number[]; stepSec: number }> = {
  melancholic_am: { bass1: 55, bass2: 82.41, motif: [220, 261.63, 329.63, 246.94, 174.61, 220, 261.63, 196.0], stepSec: 1.85 },
  hopeful_c: { bass1: 65.41, bass2: 98.0, motif: [261.63, 329.63, 392.0, 493.88, 349.23, 329.63, 293.66, 392.0], stepSec: 1.7 },
  tense_dm: { bass1: 73.42, bass2: 110.0, motif: [146.83, 174.61, 220.0, 233.08, 277.18, 220.0, 174.61, 164.81], stepSec: 1.5 },
  zen_pentatonic: { bass1: 87.31, bass2: 130.81, motif: [261.63, 293.66, 349.23, 392.0, 440.0, 392.0, 349.23, 293.66], stepSec: 2.1 },
  motivational_pulse: { bass1: 65.41, bass2: 98.0, motif: [261.63, 293.66, 329.63, 392.0, 440.0, 392.0, 329.63, 293.66], stepSec: 1.15 },
  epic_orchestral: { bass1: 49.0, bass2: 73.42, motif: [196.0, 246.94, 293.66, 392.0, 349.23, 293.66, 246.94, 392.0], stepSec: 1.35 },
  emotional_build: { bass1: 55.0, bass2: 82.41, motif: [220.0, 261.63, 293.66, 329.63, 392.0, 329.63, 293.66, 261.63], stepSec: 1.55 },
  dark_ambient: { bass1: 41.2, bass2: 61.74, motif: [164.81, 196.0, 207.65, 246.94, 207.65, 196.0, 174.61, 164.81], stepSec: 2.25 },
};

// Deterministic PRNG so re-renders sound identical.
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

/** Decode a WAV/PCM audio asset (base64), used for licensed SFX files. */
function decodeClip(b64: string): Float32Array {
  const buf = Buffer.from(b64, 'base64');
  let rate = 24000;
  let channels = 1;
  let pcmStart = 0;
  let bits = 16;
  let isFloat = false;
  if (buf.length > 44 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WAVE') {
    let off = 12;
    while (off + 8 <= buf.length) {
      const id = buf.toString('ascii', off, off + 4);
      const size = buf.readUInt32LE(off + 4);
      if (id === 'fmt ') {
        const tag = buf.readUInt16LE(off + 8);
        channels = buf.readUInt16LE(off + 10);
        rate = buf.readUInt32LE(off + 12);
        bits = buf.readUInt16LE(off + 22);
        isFloat = tag === 3;
      } else if (id === 'data') {
        pcmStart = off + 8;
        break;
      }
      off += 8 + size + (size % 2);
    }
  }
  const bytesPer = bits / 8;
  const frames = Math.floor((buf.length - pcmStart) / (bytesPer * channels));
  const mono = new Float32Array(frames);
  for (let i = 0; i < frames; i++) {
    let sum = 0;
    for (let c = 0; c < channels; c++) {
      const o = pcmStart + (i * channels + c) * bytesPer;
      if (isFloat && bits === 32) sum += buf.readFloatLE(o);
      else if (bits === 32) sum += buf.readInt32LE(o) / 2147483648;
      else if (bits === 24) sum += buf.readIntLE(o, 3) / 8388608;
      else sum += buf.readInt16LE(o) / 32768;
    }
    mono[i] = sum / channels;
  }
  if (rate === SR) return mono;
  const outLen = Math.floor((mono.length * SR) / rate);
  const out = new Float32Array(outLen);
  for (let i = 0; i < outLen; i++) {
    const pos = (i * rate) / SR;
    const i0 = Math.floor(pos);
    const frac = pos - i0;
    out[i] = mono[i0] * (1 - frac) + (mono[Math.min(i0 + 1, mono.length - 1)] ?? 0) * frac;
  }
  return out;
}

function addAt(mix: Float32Array, src: Float32Array, startSample: number, gain: number) {
  for (let i = 0; i < src.length; i++) {
    const j = startSample + i;
    if (j >= mix.length) break;
    if (j >= 0) mix[j] += src[i] * gain;
  }
}

function sfx(cue: string): Float32Array | null {
  const rnd = mulberry32(7);
  if (cue === 'boom') {
    const n = Math.floor(SR * 1.2);
    const out = new Float32Array(n);
    let phase = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      const f = 115 * Math.pow(32 / 115, Math.min(1, t / 0.9));
      phase += (2 * Math.PI * f) / SR;
      out[i] = Math.sin(phase) * Math.exp(-t * 3.2) * 0.9;
    }
    return out;
  }
  if (cue === 'whoosh') {
    const n = Math.floor(SR * 0.65);
    const out = new Float32Array(n);
    let lp = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      const fc = t < 0.35 ? 180 * Math.pow(1350 / 180, t / 0.35) : 1350 * Math.pow(220 / 1350, (t - 0.35) / 0.3);
      const a = 1 - Math.exp((-2 * Math.PI * fc) / SR);
      lp += a * ((rnd() * 2 - 1) - lp);
      const env = Math.sin((Math.PI * i) / n);
      out[i] = lp * env * 1.6;
    }
    return out;
  }
  if (cue === 'tick') {
    const n = Math.floor(SR * 0.12);
    const out = new Float32Array(n);
    let phase = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      const f = 1200 * Math.pow(300 / 1200, Math.min(1, t / 0.045));
      phase += (2 * Math.PI * f) / SR;
      out[i] = Math.sin(phase) * Math.exp(-t * 45) * 0.5;
    }
    return out;
  }
  if (cue === 'chime') {
    const freqs = [220, 329.63, 440, 523.25];
    const n = Math.floor(SR * 2.6);
    const out = new Float32Array(n);
    freqs.forEach((f, idx) => {
      const start = Math.floor(SR * idx * 0.08);
      for (let i = 0; start + i < n; i++) {
        const t = i / SR;
        out[start + i] += Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 1.9) * 0.18;
      }
    });
    return out;
  }
  return null;
}

function renderMusic(totalSec: number, mood: MusicMood): Float32Array {
  const scale = SCALES[mood] ?? SCALES.melancholic_am;
  const n = Math.floor(totalSec * SR);
  const out = new Float32Array(n);
  const rnd = mulberry32(1234);

  // Drone: sawtooth + triangle through a low-pass, with no speech ducking (silent film mix).
  const baseGain = 0.155;
  const cutoff = mood === 'tense_dm' ? 195 : 165;
  const lpA = 1 - Math.exp((-2 * Math.PI * cutoff) / SR);
  let lp = 0;
  let p1 = 0;
  let p2 = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    p1 = (p1 + scale.bass1 / SR) % 1;
    p2 = (p2 + scale.bass2 / SR) % 1;
    const saw = 2 * p1 - 1;
    const tri = 4 * Math.abs(p2 - 0.5) - 1;
    lp += lpA * ((saw * 0.5 + tri * 0.5) - lp);
    const fadeIn = Math.min(1, t / 1.2);
    out[i] = lp * baseGain * fadeIn * 2.2;
  }

  // Sparse piano-ish motif.
  let idx = 0;
  let t = 1.2;
  while (t < totalSec - 0.5) {
    const freq = scale.motif[idx % scale.motif.length];
    const vel = 0.55 + rnd() * 0.45;
    const len = Math.floor(SR * 3);
    const start = Math.floor(t * SR);
    let flt = 0;
    for (let i = 0; i < len && start + i < n; i++) {
      const tt = i / SR;
      const fc = 300 + (950 + vel * 260 - 300) * Math.exp(-tt / 1.0);
      const a = 1 - Math.exp((-2 * Math.PI * fc) / SR);
      const env = Math.min(1, tt / 0.01) * Math.exp(-tt * 1.7);
      const raw = Math.sin(2 * Math.PI * freq * tt) * 0.6 + Math.sin(2 * Math.PI * freq * 2 * tt) * 0.25;
      flt += a * (raw - flt);
      const g = 0.8;
      out[start + i] += flt * env * vel * 0.16 * g;
    }
    idx = (idx + (rnd() > 0.8 ? 2 : 1)) % scale.motif.length;
    t += scale.stepSec + (rnd() - 0.5) * 0.48;
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// Short-film soundtrack (style "short_film"): soft chord pad + bell/piano motif + designed SFX,
// shared reverb, music ducking under SFX and loudness mastering. Replaces the constant low drone,
// which put ~95% of its energy below 160 Hz (an unchanging rumble that phones cannot play and
// headphones hear as noise).
// ---------------------------------------------------------------------------------------------
const CHORDS: Record<MusicMood, { notes: number[][]; bass: number[] }> = {
  melancholic_am: {
    notes: [[220, 261.63, 329.63], [174.61, 220, 261.63], [196, 261.63, 329.63], [196, 246.94, 293.66]],
    bass: [110, 87.31, 130.81, 98],
  },
  hopeful_c: {
    notes: [[261.63, 329.63, 392], [220, 261.63, 329.63], [174.61, 220, 261.63], [196, 246.94, 293.66]],
    bass: [130.81, 110, 87.31, 98],
  },
  tense_dm: {
    notes: [[146.83, 174.61, 220], [233.08, 293.66, 349.23], [196, 233.08, 293.66], [220, 277.18, 329.63]],
    bass: [73.42, 116.54, 98, 110],
  },
  zen_pentatonic: {
    notes: [[261.63, 293.66, 392], [220, 261.63, 329.63], [174.61, 261.63, 349.23], [196, 293.66, 392]],
    bass: [130.81, 110, 87.31, 98],
  },
  motivational_pulse: { notes: [[261.63, 329.63, 392], [293.66, 369.99, 440], [220, 293.66, 392], [246.94, 329.63, 392]], bass: [65.41, 73.42, 55, 61.74] },
  epic_orchestral: { notes: [[196, 246.94, 293.66], [146.83, 196, 246.94], [174.61, 220, 261.63], [164.81, 220, 293.66]], bass: [49, 73.42, 55, 65.41] },
  emotional_build: { notes: [[220, 261.63, 329.63], [196, 246.94, 293.66], [174.61, 220, 261.63], [196, 261.63, 329.63]], bass: [55, 65.41, 73.42, 82.41] },
  dark_ambient: { notes: [[164.81, 196, 246.94], [146.83, 174.61, 220], [155.56, 185, 233.08], [164.81, 196, 233.08]], bass: [41.2, 49, 46.25, 55] },
};

function lowPass(x: Float32Array, fc: number) {
  const a = 1 - Math.exp((-2 * Math.PI * fc) / SR);
  let y = 0;
  for (let i = 0; i < x.length; i++) {
    y += a * (x[i] - y);
    x[i] = y;
  }
}

function highPass(x: Float32Array, fc: number) {
  const a = Math.exp((-2 * Math.PI * fc) / SR);
  let y = 0;
  let px = 0;
  for (let i = 0; i < x.length; i++) {
    const xi = x[i];
    y = a * (y + xi - px);
    px = xi;
    x[i] = y;
  }
}

/** Small Schroeder reverb (4 damped combs + 3 allpasses). Returns dry + wet. */
function reverb(x: Float32Array, wet: number): Float32Array {
  const out = new Float32Array(x.length);
  const combs = [1687, 1601, 2053, 2251].map((d) => ({ buf: new Float32Array(d), i: 0, lp: 0 }));
  const aps = [225, 556, 441].map((d) => ({ buf: new Float32Array(d), i: 0 }));
  for (let n = 0; n < x.length; n++) {
    let s = 0;
    for (const c of combs) {
      const y = c.buf[c.i];
      c.lp = y * 0.65 + c.lp * 0.35;
      c.buf[c.i] = x[n] + c.lp * 0.82;
      c.i = (c.i + 1) % c.buf.length;
      s += y;
    }
    s *= 0.25;
    for (const a of aps) {
      const d = a.buf[a.i];
      const v = s + 0.5 * d;
      a.buf[a.i] = v;
      s = -0.5 * v + d;
      a.i = (a.i + 1) % a.buf.length;
    }
    out[n] = x[n] + s * wet;
  }
  return out;
}

/** Soft bell/piano-like pluck: fundamental + two partials that fade faster. */
function addPluck(out: Float32Array, freq: number, atSec: number, gain: number, lenSec: number) {
  const start = Math.floor(atSec * SR);
  const len = Math.floor(lenSec * SR);
  for (let i = 0; i < len && start + i < out.length; i++) {
    const t = i / SR;
    const att = Math.min(1, t / 0.006);
    const v =
      Math.sin(2 * Math.PI * freq * t) * Math.exp(-t * 1.5) +
      0.35 * Math.sin(2 * Math.PI * freq * 2 * t) * Math.exp(-t * 3.2) +
      0.12 * Math.sin(2 * Math.PI * freq * 3 * t) * Math.exp(-t * 5.5);
    out[start + i] += v * att * gain;
  }
}

/** উষ্ণ Felt Piano (হ্যামার অ্যাটাক + নরম ওভারটোন—সিনেম্যাটিক স্যাড ভিডিওর জন্য সেরা) */
function addFeltPiano(out: Float32Array, freq: number, atSec: number, gain: number, lenSec = 3.8) {
  const start = Math.floor(atSec * SR);
  const len = Math.floor(lenSec * SR);
  for (let i = 0; i < len && start + i < out.length; i++) {
    const t = i / SR;
    const att = Math.min(1, t / 0.008);
    // মৃদু হ্যামার থাম্প (felt cover feel)
    const hammer = Math.sin(2 * Math.PI * (freq * 0.5) * t) * Math.exp(-t * 42) * 0.22;
    const body =
      Math.sin(2 * Math.PI * freq * t) * Math.exp(-t * 1.15) +
      0.24 * Math.sin(2 * Math.PI * freq * 2.001 * t) * Math.exp(-t * 2.6) +
      0.07 * Math.sin(2 * Math.PI * freq * 3.003 * t) * Math.exp(-t * 4.8);
    out[start + i] += (body + hammer) * att * gain;
  }
}

/** আবেগময় Warm Strings Swell (ক্লাইম্যাক্স বা হোপফুল সিনে ভায়োলিন/চেলোর মতো ফুলে ওঠা) */
function addStringsSwell(out: Float32Array, chord: number[], t0: number, lenSec: number, gain: number) {
  const start = Math.floor(t0 * SR);
  const len = Math.floor(lenSec * SR);
  let lp = 0;
  for (let i = 0; i < len; i++) {
    const j = start + i;
    if (j < 0 || j >= out.length) continue;
    const t = i / SR;
    const env = Math.sin(Math.PI * Math.min(1, t / lenSec)); // ধীরে ফুলে উঠে আবার মিলিয়ে যাবে
    let raw = 0;
    for (const f of chord) {
      // তিনটি ডিটিউনড ভয়েস স্ট্রিংস কোরাস তৈরি করে
      const p1 = ((t * f * 0.996) % 1) * 2 - 1;
      const p2 = ((t * f * 1.004) % 1) * 2 - 1;
      const p3 = Math.sin(2 * Math.PI * f * 2 * t) * 0.25;
      raw += p1 * 0.35 + p2 * 0.35 + p3;
    }
    const fc = 450 + 950 * env;
    const alpha = 1 - Math.exp((-2 * Math.PI * fc) / SR);
    lp += alpha * (raw - lp);
    out[j] += lp * env * gain;
  }
}

/** টেনশন বা মোটিভেশনের জন্য মৃদু সাব-পালস / হার্টবিট বিট */
function addCinematicPulse(out: Float32Array, totalSec: number, bpm: number, gain: number) {
  const stepSec = 60 / bpm;
  for (let at = 0.5; at < totalSec - 0.5; at += stepSec) {
    const s0 = Math.floor(at * SR);
    const len = Math.floor(SR * 0.28);
    let ph = 0;
    for (let i = 0; i < len && s0 + i < out.length; i++) {
      const t = i / SR;
      const f = 74 - 32 * Math.min(1, t / 0.14);
      ph += (2 * Math.PI * f) / SR;
      out[s0 + i] += Math.sin(ph) * Math.exp(-t * 14) * Math.min(1, t / 0.005) * gain;
    }
  }
}

function renderMusicV2(totalSec: number, mood: MusicMood, seed = 11): Float32Array {
  const set = CHORDS[mood] ?? CHORDS.melancholic_am;
  const scale = SCALES[mood] ?? SCALES.melancholic_am;
  const n = Math.floor(totalSec * SR);
  const out = new Float32Array(n);
  const rnd = mulberry32(seed);

  // Pad + bass: one chord every 8 s, overlapping so chords melt into each other.
  const chordSec = 8;
  const nChords = Math.ceil(totalSec / chordSec) + 1;
  for (let c = 0; c < nChords; c++) {
    const chord = set.notes[c % set.notes.length];
    const bass = set.bass[c % set.bass.length];
    const t0 = c * chordSec - 1.5;
    const lenSec = chordSec + 3;
    const start = Math.floor(t0 * SR);
    const voices = chord.flatMap((f) => [f * 0.9985, f * 1.0015]);
    for (let i = 0; i < lenSec * SR; i++) {
      const j = start + i;
      if (j < 0 || j >= n) continue;
      const t = i / SR;
      const env = Math.min(1, t / 2.2) * Math.min(1, (lenSec - t) / 2.2);
      const trem = 1 + 0.1 * Math.sin(2 * Math.PI * 0.17 * t + c);
      let v = 0;
      for (const f of voices) v += Math.sin(2 * Math.PI * f * t) + 0.3 * Math.sin(2 * Math.PI * f * 2 * t);
      const b = (Math.sin(2 * Math.PI * bass * t) + 0.3 * Math.sin(2 * Math.PI * bass * 2 * t) + 0.12 * Math.sin(2 * Math.PI * bass * 3 * t)) * 0.13;
      out[j] += (v * 0.03 * trem + b) * env;
    }
  }

  // Sparse bell/piano motif (louder and higher than before, so it is audible on phone speakers).
  let idx = 0;
  let t = 2.0;
  while (t < totalSec - 1.0) {
    if (rnd() > 0.2) {
      const f = scale.motif[idx % scale.motif.length];
      const vel = 0.6 + rnd() * 0.4;
      addPluck(out, f, t, vel * 0.17, 3.4);
      if (rnd() > 0.55) addPluck(out, f * 2, t + 0.012, vel * 0.05, 2.2);
    }
    idx = (idx + (rnd() > 0.75 ? 2 : 1)) % scale.motif.length;
    t += scale.stepSec * 0.9 + (rnd() - 0.5) * 0.5;
  }

  // Felt Piano মেলোডি লেয়ার (অধিক স্বাভাবিক আবেগের জন্য)
  let pIdx = 0;
  let pt = 1.4;
  while (pt < totalSec - 1.2) {
    const f = scale.motif[(pIdx + 2) % scale.motif.length];
    const vel = 0.55 + rnd() * 0.35;
    if (mood === 'melancholic_am' || mood === 'emotional_build' || mood === 'hopeful_c') {
      addFeltPiano(out, f, pt, vel * 0.14, 3.6);
      if (rnd() > 0.65) addFeltPiano(out, f * 0.5, pt + 0.03, vel * 0.07, 4.2); // বেস নোট
    }
    pIdx++;
    pt += scale.stepSec * 1.25;
  }

  // Strings Swell (আবেগময় ও এপিক সিনে)
  if (mood === 'epic_orchestral' || mood === 'emotional_build' || mood === 'hopeful_c') {
    for (let c = 0; c < nChords; c++) {
      const chord = set.notes[c % set.notes.length];
      addStringsSwell(out, chord, c * chordSec, chordSec + 1.5, mood === 'epic_orchestral' ? 0.055 : 0.035);
    }
  }

  // Rhythmic Pulse (সাসপেন্স ও মোটিভেশনের জন্য)
  if (mood === 'tense_dm') addCinematicPulse(out, totalSec, 68, 0.14);
  if (mood === 'motivational_pulse') addCinematicPulse(out, totalSec, 92, 0.13);

  // Dynamics: quiet start, builds towards ~60% of the film, eases off for the ending.
  for (let i = 0; i < n; i++) {
    const p = i / n;
    const build = p < 0.6 ? 0.55 + 0.45 * (p / 0.6) : p < 0.88 ? 1 : 1 - ((p - 0.88) / 0.12) * 0.3;
    out[i] *= build * Math.min(1, i / (SR * 1.5));
  }
  highPass(out, 60);
  highPass(out, 60);
  return out;
}

function sfxV2(cue: string): Float32Array | null {
  const rnd = mulberry32(11);
  if (cue === 'boom') {
    const n = Math.floor(SR * 1.8);
    const out = new Float32Array(n);
    let ph = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      ph += (2 * Math.PI * (48 + 110 * Math.exp(-t * 7))) / SR;
      let v = Math.sin(ph) * Math.exp(-t * 2.6) + 0.45 * Math.sin(2 * Math.PI * 92 * t) * Math.exp(-t * 9);
      out[i] = Math.tanh(v * 1.8) * 0.62; // mild saturation: harmonics that small speakers can reproduce
    }
    const nb = Math.floor(SR * 0.09);
    let lp = 0;
    for (let i = 0; i < nb; i++) {
      lp += 0.35 * (rnd() * 2 - 1 - lp);
      out[i] += lp * Math.exp((-i / SR) * 45) * 0.9;
    }
    return out;
  }
  if (cue === 'whoosh') {
    const n = Math.floor(SR * 0.95);
    const out = new Float32Array(n);
    let lp = 0;
    let slow = 0;
    for (let i = 0; i < n; i++) {
      const p = i / n;
      const fc = 500 * Math.pow(10, Math.sin(Math.PI * p));
      lp += (1 - Math.exp((-2 * Math.PI * fc) / SR)) * (rnd() * 2 - 1 - lp);
      slow += 0.03 * (lp - slow);
      out[i] = (lp - slow) * Math.pow(Math.sin(Math.PI * p), 2) * 2.2;
    }
    return out;
  }
  if (cue === 'tick') {
    const out = new Float32Array(Math.floor(SR * 1.2));
    const click = (atSec: number, f: number, gain: number) => {
      const s0 = Math.floor(atSec * SR);
      for (let i = 0; i < SR * 0.14 && s0 + i < out.length; i++) {
        const t = i / SR;
        out[s0 + i] +=
          ((rnd() * 2 - 1) * Math.exp(-t * 420) * 0.5 +
            Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 55) * 0.7 +
            Math.sin(2 * Math.PI * f * 0.38 * t) * Math.exp(-t * 35) * 0.5) * gain;
      }
    };
    click(0, 1900, 0.55); // tick
    click(0.55, 1500, 0.45); // tock
    return out;
  }
  if (cue === 'chime') {
    const ratios = [1, 2.01, 2.76, 4.07, 5.43];
    const amps = [1, 0.45, 0.3, 0.16, 0.08];
    const decays = [1.1, 1.6, 2.2, 3.0, 4.0];
    const out = new Float32Array(Math.floor(SR * 4));
    const strike = (atSec: number, f: number, gain: number) => {
      const s0 = Math.floor(atSec * SR);
      for (let i = 0; s0 + i < out.length; i++) {
        const t = i / SR;
        let v = 0;
        for (let k = 0; k < ratios.length; k++) v += Math.sin(2 * Math.PI * f * ratios[k] * t) * amps[k] * Math.exp(-t * decays[k]);
        out[s0 + i] += v * Math.min(1, t / 0.003) * gain;
      }
    };
    strike(0, 523.25, 0.2);
    strike(0.22, 783.99, 0.14);
    return out;
  }
  return null;
}

function loadLibrarySfx(id: string): Float32Array | null {
  const entry = SFX_LIBRARY.find((item) => item.id === id);
  if (!entry?.file) return null;
  const candidates = [path.resolve(process.cwd(), 'public', entry.file), path.resolve(process.cwd(), entry.file)];
  const file = candidates.find((candidate) => fs.existsSync(candidate));
  if (!file) return null;
  try { return decodeClip(fs.readFileSync(file).toString('base64')); }
  catch (error) { console.warn(`Could not decode SFX ${entry.id}:`, error); return null; }
}

type FxEvent = { samples: Float32Array; gain: number; atSec: number; durationSec?: number; loop?: boolean; /** false = repeating foley/bed, do not duck the music for it */ duck?: boolean };

/** KIT_SFX=off turns the kit-driven sound plan off (old text/cue based selection only). */
const KIT_SFX_ON = (process.env.KIT_SFX ?? 'on').toLowerCase() !== 'off';

/** What was scheduled per scene; written to out/sfx-plan.json and out/sfx-plan.md for review. */
const sfxPlanLog: { scene: string; mode: string; events: { sound: string; at: number; gain: number; loop: boolean; why: string; played: boolean }[] }[] = [];

function kitEventsToFx(plan: KitSfxEvent[], offsetSec: number, log: (typeof sfxPlanLog)[number]['events']): FxEvent[] {
  const out: FxEvent[] = [];
  for (const ev of plan) {
    let samples: Float32Array | null = null;
    if (ev.source === 'bank') samples = bankSound(ev.soundId);
    else {
      samples = loadLibrarySfx(ev.soundId);
      const entry = SFX_LIBRARY.find((item) => item.id === ev.soundId);
      if (!samples && entry && !entry.file) samples = sfxV2(entry.cue);
    }
    log.push({ sound: `${ev.source}:${ev.soundId}`, at: Math.round((offsetSec + ev.atSec) * 100) / 100, gain: ev.gain, loop: !!ev.loop, why: ev.why, played: !!samples });
    const repeating = !!ev.loop || (ev.source === 'bank' && ['step', 'keytap', 'pencil', 'heartbeat'].includes(ev.soundId));
    if (samples) out.push({ samples, gain: ev.gain, atSec: offsetSec + ev.atSec, durationSec: ev.durationSec, loop: ev.loop, duck: !repeating });
  }
  return out;
}

function resolveSceneFx(scene: FilmProject['scenes'][number]): FxEvent[] {
  const explicitScene: { soundId: string; atSec?: number; gain?: number; durationSec?: number; loop?: boolean }[] = [...(scene.audioEvents || [])];
  const rawEvents: (typeof explicitScene[number] & { why?: string })[] = explicitScene.map((event) => ({ ...event, why: 'scene audioEvents' }));
  const rawPlanEvents: (typeof sfxPlanLog)[number]['events'] = [];
  const kitFx: FxEvent[] = [];
  const planEvents: (typeof sfxPlanLog)[number]['events'] = [];
  const clips = Array.isArray(scene.clips) ? scene.clips.filter((clip) => clip && Number(clip.durationSec) > 0) : [];
  const useKit = KIT_SFX_ON && explicitScene.length === 0; // sounds written by hand in the JSON always win

  if (clips.length) {
    let elapsed = 0;
    clips.forEach((clip, clipIndex) => {
      const clipDuration = Math.max(0.25, Number(clip.durationSec) || 0.25);
      const requestedOverlap = Math.max(0, Number(clip.transitionOverlapSec ?? scene.transitionOverlapSec ?? 0.7));
      const overlap = clipIndex > 0 && (clip.transition || 'cross_dissolve') === 'cross_dissolve'
        ? Math.min(requestedOverlap, clipDuration * 0.45, 1.2)
        : 0;
      const clipStart = Math.max(0, elapsed - overlap);
      const clipEvents = clip.audioEvents || [];
      if (clipEvents.length) {
        for (const event of clipEvents) rawEvents.push({ ...event, atSec: clipStart + (event.atSec || 0), why: 'clip audioEvents' });
      } else {
        if (useKit) kitFx.push(...kitEventsToFx(kitSfxPlan(clip.kit || scene.kit, clipDuration), clipStart, planEvents));
        // A clip cue is authored direction: keep it even when kit Foley is enabled.
        if (clip.sfxCue && clip.sfxCue !== 'none') {
          const fallbackId: Record<string, string> = { boom: 'cinematic_impact', whoosh: 'whoosh_transition', tick: 'clock_tick', chime: 'ending' };
          const fallback = SFX_LIBRARY.find((entry) => entry.id === fallbackId[clip.sfxCue!]);
          if (fallback) rawEvents.push({ soundId: fallback.id, atSec: clipStart + 0.08, gain: fallback.gain ?? 0.55, why: `clip sfxCue:${clip.sfxCue}` });
        }
      }
      elapsed += clipDuration - overlap;
    });
  } else if (useKit) {
    kitFx.push(...kitEventsToFx(kitSfxPlan(scene.kit, scene.durationSec), 0, planEvents));
  }

  const fromRaw: FxEvent[] = rawEvents.flatMap((event) => {
    const entry = SFX_LIBRARY.find((item) => item.id === event.soundId);
    if (!entry) return [];
    const samples = loadLibrarySfx(entry.id) ?? (entry.file ? null : sfxV2(entry.cue));
    const gain = event.gain ?? entry.gain ?? 0.55;
    const atSec = event.atSec ?? 0.08;
    rawPlanEvents.push({ sound: `library:${entry.id}`, at: Math.round(atSec * 100) / 100, gain, loop: !!event.loop, why: event.why || 'JSON audioEvents', played: !!samples });
    return samples ? [{ samples, gain, atSec, durationSec: event.durationSec, loop: event.loop }] : [];
  });

  // Explicit clip events and automatic kit cues may point at the same sound; collapse near-identical starts.
  const dedupe = (events: FxEvent[]) => events.filter((event, i, all) => !all.slice(0, i).some((prior) => prior.samples === event.samples && Math.abs(prior.atSec - event.atSec) < 0.12));
  if (kitFx.length) {
    // Kit-selected Foley/ambience is authoritative. Add a cue accent only when
    // the plan did not already schedule an equivalent effect; unrelated Foley
    // (e.g. footsteps) must not suppress an authored impact or chime cue.
    const cue = scene.sfxCue;
    const equivalent: Record<string, RegExp> = {
      boom: /impact|thud|punch|clank|shockwave/,
      whoosh: /whoosh|speed|flash|throw/,
      tick: /tick|heartbeat|step|keytap/,
      chime: /success|notification|magic|chime/,
    };
    const alreadyCovered = !!cue && planEvents.some((event) => !event.loop && (equivalent[cue]?.test(event.sound) ?? false));
    const accent = !alreadyCovered && cue && cue !== 'none' ? sfxV2(cue) : null;
    const gain = ({ boom: 0.38, whoosh: 0.28, tick: 0.32, chime: 0.34 } as Record<string, number>)[String(cue)] ?? 0.3;
    const extra: FxEvent[] = accent ? [{ samples: accent, gain, atSec: 0.08 }] : [];
    const cueLog = accent ? [{ sound: `cue:${cue}`, at: 0.08, gain, loop: false, why: 'scene sfxCue accent', played: true }] : [];
    sfxPlanLog.push({ scene: scene.id, mode: 'kit', events: [...planEvents, ...rawPlanEvents, ...cueLog] });
    return dedupe([...kitFx, ...fromRaw, ...extra]).map((event) => ({ ...event, gain: Math.min(event.gain, 0.58) }));
  }
  if (fromRaw.length) {
    sfxPlanLog.push({ scene: scene.id, mode: explicitScene.length ? 'json-audioEvents' : 'clip-events', events: rawPlanEvents });
    return dedupe(fromRaw).map((event) => ({ ...event, gain: Math.min(event.gain, 0.72) }));
  }
  const cue = scene.sfxCue;
  if (cue && cue !== 'none') {
    const samples = sfxV2(cue);
    const gain = ({ boom: 0.9, whoosh: 0.6, tick: 0.75, chime: 0.85 } as Record<string, number>)[cue] ?? 0.7;
    sfxPlanLog.push({ scene: scene.id, mode: samples ? 'sfxCue' : 'silent', events: samples ? [{ sound: `cue:${cue}`, at: 0.08, gain, loop: false, why: 'scene sfxCue', played: true }] : [] });
    return samples ? [{ samples, gain, atSec: 0.08 }] : [];
  }
  if (planEvents.length || rawPlanEvents.length) {
    sfxPlanLog.push({ scene: scene.id, mode: explicitScene.length ? 'json-audioEvents' : 'kit', events: [...planEvents, ...rawPlanEvents] });
    return [];
  }
  const selected = selectSceneSfx(scene);
  if (selected) {
    const samples = loadLibrarySfx(selected.id) ?? (selected.file ? null : sfxV2(selected.cue));
    if (samples) {
      sfxPlanLog.push({ scene: scene.id, mode: 'text-match', events: [{ sound: `library:${selected.id}`, at: 0.08, gain: selected.gain ?? 0.55, loop: false, why: 'scene text', played: true }] });
      return [{ samples, gain: selected.gain ?? 0.55, atSec: 0.08 }];
    }
    if (selected.file) {
      sfxPlanLog.push({ scene: scene.id, mode: 'text-match', events: [{ sound: `library:${selected.id}`, at: 0.08, gain: selected.gain ?? 0.55, loop: false, why: 'scene text; recorded asset unavailable', played: false }] });
      return [];
    }
  }
  sfxPlanLog.push({ scene: scene.id, mode: 'silent', events: [] });
  return [];
}

function stableSeed(value: string): number { let h = 2166136261; for (const c of value) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }
function renderSceneMusic(project: FilmProject, starts: number[], totalSec: number, render: (len: number, mood: MusicMood, seed: number) => Float32Array = renderMusicV2): Float32Array {
  const mix = new Float32Array(Math.floor(totalSec * SR));
  const crossfadeSec = 1.35;
  project.scenes.forEach((scene, i) => {
    const clipList = Array.isArray(scene.clips) ? scene.clips.filter((c) => c && Number(c.durationSec) > 0) : [];
    const duration = Math.max(0.25, clipList.length ? clipList.reduce((a, c, ci) => {
      const d = Math.max(0.25, Number(c.durationSec) || 0.25);
      const ov = ci > 0 && (c.transition || 'cross_dissolve') === 'cross_dissolve' ? Math.min(Math.max(0, Number(c.transitionOverlapSec ?? scene.transitionOverlapSec ?? 0.7)), d * 0.45) : 0;
      return a + d - ov;
    }, 0) : Number(scene.durationSec) || 0.25);
    const mood = scene.musicMood || project.musicMood || 'melancholic_am';
    const seed = stableSeed(`${project.id || project.title}:${scene.id}:${mood}`);
    const trackDuration = duration + (i > 0 ? crossfadeSec : 0);
    const track = render(trackDuration, mood, seed);
    const offsetSec = Math.max(0, starts[i] - (i > 0 ? crossfadeSec : 0));
    const offset = Math.floor(offsetSec * SR);
    const fadeIn = i > 0 ? Math.min(crossfadeSec, duration * 0.45) : 0;
    const fadeOut = i < project.scenes.length - 1 ? Math.min(crossfadeSec, trackDuration * 0.45) : 0;
    for (let j = 0; j < track.length && offset + j < mix.length; j++) {
      const t = j / SR;
      let env = 1;
      if (fadeIn > 0 && t < fadeIn) env *= t / fadeIn;
      if (fadeOut > 0 && t > trackDuration - fadeOut) env *= Math.max(0, (trackDuration - t) / fadeOut);
      mix[offset + j] += track[j] * env;
    }
  });
  return mix;
}

function buildShortFilmMix(project: FilmProject, starts: number[], totalSec: number): Float32Array {
  const n = Math.floor(totalSec * SR);
  const mood = project.musicMood || 'melancholic_am';
  const music = project.droneEnabled === false ? new Float32Array(n) : renderSceneMusic(project, starts, totalSec);
  const sfxBus = new Float32Array(n);
  const duck = new Float32Array(n).fill(1);
  const ambienceGain = Number(process.env.SF_AMBIENCE ?? '0.42');
  const cutWhoosh = Number(process.env.SF_CUT_WHOOSH ?? '0.2'); // soft swish on plain hard cuts; 0 = off

  project.scenes.forEach((scene, i) => {
    // Procedural ambience bed per scene (set/fx based); set SF_AMBIENCE=0 to turn it off.
    if (ambienceGain > 0) {
      const sceneDur = Math.max(0.5, Number(scene.durationSec) || 5);
      const ambKind = pickAmbienceForScene(scene.kit?.set || 'bedroom', scene.kit?.fx || []);
      const ambSamples = renderAmbienceBed(ambKind, sceneDur + 0.8, 700 + i * 31);
      addAt(sfxBus, ambSamples, Math.floor(starts[i] * SR), ambienceGain);
    }
    let events = resolveSceneFx(scene);
    if (!events.length && (!scene.sfxCue || scene.sfxCue === 'none') && i > 0 && scene.transition === 'hard_cut' && cutWhoosh > 0) {
      const fx = sfxV2('whoosh');
      if (fx) events = [{ samples: fx, gain: cutWhoosh, atSec: 0.08 }];
    }
    for (const event of events) {
      const at = Math.floor((starts[i] + event.atSec) * SR);
      if (event.loop && event.durationSec && event.durationSec > 0) {
        const endAt = Math.min(n, at + Math.floor(event.durationSec * SR));
        for (let cursor = at; cursor < endAt; cursor += event.samples.length) addAt(sfxBus, event.samples, cursor, event.gain);
      } else {
        addAt(sfxBus, event.samples, at, event.gain);
      }
      const depth = event.gain >= 0.5 ? 0.55 : 0.8;
      for (let k = 0; event.duck !== false && k < SR * 1.8; k++) {
        const j = at + k;
        if (j < 0 || j >= n) continue;
        const t = k / SR;
        const d = t < 0.05 ? 1 - (1 - depth) * (t / 0.05) : t < 0.6 ? depth : depth + (1 - depth) * Math.min(1, (t - 0.6) / 1.2);
        if (d < duck[j]) duck[j] = d;
      }
    }
  });

  for (let i = 0; i < n; i++) music[i] *= duck[i];
  const musicWet = reverb(music, 0.35);
  const sfxWet = reverb(sfxBus, 0.28);
  const mix = new Float32Array(n);
  for (let i = 0; i < n; i++) mix[i] = musicWet[i] + sfxWet[i];
  highPass(mix, 40);

  // Loudness: bring the mix to about -17 dBFS RMS (phones are quiet), then soft-limit.
  let sum = 0;
  for (let i = 0; i < n; i++) sum += mix[i] * mix[i];
  const rms = Math.sqrt(sum / Math.max(1, n));
  const gain = rms > 1e-6 ? Math.max(0.5, Math.min(4, 0.14 / rms)) : 1;
  const fadeN = Math.min(n, Math.floor(SR * 2.5));
  for (let i = 0; i < n; i++) {
    let v = mix[i] * gain;
    if (i >= n - fadeN) v *= (n - 1 - i) / fadeN;
    mix[i] = Math.tanh(v) * 0.93;
  }
  return mix;
}

function writeWav(file: string, samples: Float32Array) {
  const data = Buffer.alloc(samples.length * 2);
  for (let i = 0; i < samples.length; i++) {
    data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, samples[i])) * 32767), i * 2);
  }
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(SR, 24);
  header.writeUInt32LE(SR * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(data.length, 40);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, Buffer.concat([header, data]));
}

async function main() {
  const project = JSON.parse(fs.readFileSync(filmPath, 'utf8')) as FilmProject;
  const kitCheck = normalizeProject(project);
  printNormalize(kitCheck, 'ci-audio');
  if (kitCheck.errors.length) process.exit(1);
  // StoryKit is intentionally silent: only background music, ambience and SFX are mixed.
  console.log('Silent StoryKit audio mode: speech, dialogue, narration, voiceover and TTS are disabled. Music + ambience + SFX only.');

  // Music changes with the story: a mood written in the JSON for a scene always wins; a scene without one
  // gets its own mood from its set, pose, face and place in the story (any film style, not only short_film).
  project.scenes.forEach((scene, index) => {
    if (!scene.musicMood) scene.musicMood = moodFor(scene, index, project.scenes.length);
  });
  const moodPlan = project.scenes.map((scene) => ({ scene: scene.id, mood: (scene.musicMood || project.musicMood || 'melancholic_am') as MusicMood }));
  console.log('Music per scene: ' + moodPlan.map((m) => `${m.scene}=${m.mood}`).join(', '));

  const starts: number[] = [];
  let acc = 0;
  project.scenes.forEach((s, sceneIndex) => {
    const clips = Array.isArray(s.clips) ? s.clips.filter((c) => c && Number(c.durationSec) > 0) : [];
    const sceneDuration = clips.length ? clips.reduce((sum, c, clipIndex) => {
      const d = Math.max(0.25, Number(c.durationSec) || 0.25);
      const ov = clipIndex > 0 && (c.transition || 'cross_dissolve') === 'cross_dissolve' ? Math.min(Math.max(0, Number(c.transitionOverlapSec ?? s.transitionOverlapSec ?? 0.7)), d * 0.45, 1.2) : 0;
      return sum + d - ov;
    }, 0) : Math.max(0.25, Number(s.durationSec) || 0.25);
    const sceneOverlap = sceneIndex > 0 && (s.transition || 'cross_dissolve') === 'cross_dissolve'
      ? Math.min(Math.max(0, Number(s.transitionOverlapSec ?? 0.7)), sceneDuration * 0.45, 1.2)
      : 0;
    starts.push(Math.max(0, acc - sceneOverlap));
    acc += sceneDuration - sceneOverlap;
  });
  const totalSec = acc;

  let mix: Float32Array;
  if (project.style === 'short_film') {
    mix = buildShortFilmMix(project, starts, totalSec);
  } else {
    // One drone per scene, in that scene's mood (crossfaded), instead of a single track for the whole film.
    mix = project.droneEnabled === false
      ? new Float32Array(Math.floor(totalSec * SR))
      : renderSceneMusic(project, starts, totalSec, (len, mood) => renderMusic(len, mood));

    const mixRef = mix;
    project.scenes.forEach((scene, i) => {
      const events = resolveSceneFx(scene);
      for (const event of events) {
        const at = Math.floor((starts[i] + event.atSec) * SR);
        if (event.loop && event.durationSec && event.durationSec > 0) {
          const endAt = Math.min(mixRef.length, at + Math.floor(event.durationSec * SR));
          for (let cursor = at; cursor < endAt; cursor += event.samples.length) addAt(mixRef, event.samples, cursor, event.gain);
        } else addAt(mixRef, event.samples, at, event.gain);
      }
    });

    // Fade out the last 2 s, then soft-limit so nothing clips.
    const fadeN = Math.min(mixRef.length, SR * 2);
    for (let i = 0; i < fadeN; i++) mixRef[mixRef.length - 1 - i] *= i / fadeN;
    for (let i = 0; i < mixRef.length; i++) mixRef[i] = Math.tanh(mixRef[i] * 1.1) * 0.95;
  }

  const outFile = path.join(publicDir, 'audio', 'soundtrack.wav');
  writeWav(outFile, mix);
  fs.writeFileSync(filmPath, JSON.stringify(project, null, 2), 'utf8');
  // Review files: which kit piece produced which sound, scene by scene.
  const planOut = path.resolve(process.cwd(), process.env.SFX_PLAN_OUT || 'out/sfx-plan.json');
  fs.mkdirSync(path.dirname(planOut), { recursive: true });
  fs.writeFileSync(planOut, JSON.stringify({ kitSfx: KIT_SFX_ON, scenes: sfxPlanLog }, null, 2), 'utf8');
  const md: string[] = ['## Kit sound plan', '', `Kit-driven SFX: **${KIT_SFX_ON ? 'on' : 'off'}** · total ${totalSec}s`, '', '| Scene | Source | Sounds (kit piece → sound) |', '|---|---|---|'];
  for (const row of sfxPlanLog) {
    const groups = new Map<string, number>();
    for (const e of row.events) { const k = `${e.why} → ${e.sound}${e.played ? '' : ' (skipped: no WAV)'}`; groups.set(k, (groups.get(k) || 0) + 1); }
    const text = [...groups.entries()].map(([k, n]) => (n > 1 ? `${k} ×${n}` : k)).join('<br>') || '—';
    md.push(`| ${row.scene} | ${row.mode} | ${text} |`);
  }
  md.push('', '## Background music per scene', '', '| Scene | Mood |', '|---|---|');
  for (const m of moodPlan) md.push(`| ${m.scene} | ${m.mood} |`);
  fs.writeFileSync(planOut.replace(/\.json$/, '.md'), md.join('\n') + '\n', 'utf8');
  console.log(`Soundtrack written: ${outFile} (${totalSec}s, speech disabled; music + ambience + SFX only).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
