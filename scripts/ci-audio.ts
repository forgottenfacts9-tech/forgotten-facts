/**
 * Builds the soundtrack for a film JSON, for the GitHub Actions render:
 *   1. Gemini TTS narration for every scene (skipped when NO_VOICE=1 or no API key)
 *   2. Ambient drone + sparse piano motif (mirrors src/engine/audioEngine.ts)
 *   3. Per-scene SFX cues
 * Everything is mixed into ONE wav: <public-dir>/audio/soundtrack.wav
 * Scene durations are extended in the film JSON so narration never gets cut off.
 *
 * Narration source (first match wins):
 *   1. --voice-dir <dir>: your cloned-voice clips (scene_00.wav, scene_01.wav ... from the Kaggle F5-TTS workflow)
 *   2. Gemini TTS stock voice (needs GEMINI_API_KEY, skipped when NO_VOICE=1)
 *   3. none (music + SFX only)
 *
 * Usage: tsx scripts/ci-audio.ts --film films/x.json --public-dir .remotion-ci/public
 */
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';
import type { FilmProject, MusicMood } from '../src/types/film.ts';

const SR = 44100;

function getArg(name: string, fallback: string): string {
  const idx = process.argv.indexOf(`--${name}`);
  return idx !== -1 && process.argv[idx + 1] ? process.argv[idx + 1] : fallback;
}

const filmPath = path.resolve(process.cwd(), getArg('film', 'films/sample-film.json'));
const publicDir = path.resolve(process.cwd(), getArg('public-dir', '.remotion-ci/public'));
const noVoice = process.env.NO_VOICE === '1';
const apiKey = process.env.GEMINI_API_KEY;
const voiceDirArg = getArg('voice-dir', '');
const TTS_MODEL = process.env.GEMINI_TTS_MODEL || 'gemini-3.8-flash-tts';
const TTS_FALLBACK_MODEL = process.env.GEMINI_TTS_FALLBACK_MODEL || 'gemini-3.8-flash-lite-tts';

const SCALES: Record<MusicMood, { bass1: number; bass2: number; motif: number[]; stepSec: number }> = {
  melancholic_am: { bass1: 55, bass2: 82.41, motif: [220, 261.63, 329.63, 246.94, 174.61, 220, 261.63, 196.0], stepSec: 1.85 },
  hopeful_c: { bass1: 65.41, bass2: 98.0, motif: [261.63, 329.63, 392.0, 493.88, 349.23, 329.63, 293.66, 392.0], stepSec: 1.7 },
  tense_dm: { bass1: 73.42, bass2: 110.0, motif: [146.83, 174.61, 220.0, 233.08, 277.18, 220.0, 174.61, 164.81], stepSec: 1.5 },
  zen_pentatonic: { bass1: 87.31, bass2: 130.81, motif: [261.63, 293.66, 349.23, 392.0, 440.0, 392.0, 349.23, 293.66], stepSec: 2.1 },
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

/** Decode a Gemini TTS clip (base64). Handles real WAV files and raw 16-bit PCM @24 kHz. */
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

async function synthesize(ai: GoogleGenAI, text: string, voiceName: string, model: string): Promise<string | null> {
  const res = await ai.models.generateContent({
    model,
    contents: [{ role: 'user', parts: [{ text }] }],
    config: {
      responseModalities: ['AUDIO'],
      speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName } } },
    },
  });
  return res.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data ?? null;
}

async function ttsWithRetry(ai: GoogleGenAI, text: string, voiceName: string): Promise<string | null> {
  const attempts: string[] = [TTS_MODEL, TTS_MODEL, TTS_FALLBACK_MODEL];
  for (let i = 0; i < attempts.length; i++) {
    try {
      const data = await synthesize(ai, text, voiceName, attempts[i]);
      if (data) return data;
    } catch (err) {
      console.warn(`  TTS attempt ${i + 1} (${attempts[i]}) failed: ${err instanceof Error ? err.message : err}`);
      await new Promise((r) => setTimeout(r, 1500 * (i + 1)));
    }
  }
  return null;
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

function renderMusic(totalSec: number, mood: MusicMood, hasVoice: boolean, voiceWindows: [number, number][]): Float32Array {
  const scale = SCALES[mood] ?? SCALES.melancholic_am;
  const n = Math.floor(totalSec * SR);
  const out = new Float32Array(n);
  const rnd = mulberry32(1234);

  // Drone: sawtooth + triangle through a low-pass, with ducking under narration.
  const baseGain = hasVoice ? 0.088 : 0.155;
  const duckGain = 0.05;
  const cutoff = mood === 'tense_dm' ? 195 : 165;
  const lpA = 1 - Math.exp((-2 * Math.PI * cutoff) / SR);
  let lp = 0;
  let duck = baseGain;
  let p1 = 0;
  let p2 = 0;
  let w = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    while (w < voiceWindows.length && t > voiceWindows[w][1]) w++;
    const speaking = w < voiceWindows.length && t >= voiceWindows[w][0];
    const target = speaking ? duckGain : baseGain;
    duck += (target - duck) * (speaking ? 0.00035 : 0.00012);
    p1 = (p1 + scale.bass1 / SR) % 1;
    p2 = (p2 + scale.bass2 / SR) % 1;
    const saw = 2 * p1 - 1;
    const tri = 4 * Math.abs(p2 - 0.5) - 1;
    lp += lpA * ((saw * 0.5 + tri * 0.5) - lp);
    const fadeIn = Math.min(1, t / 1.2);
    out[i] = lp * duck * fadeIn * 2.2;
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
      let g = hasVoice ? 0.5 : 0.8;
      const mid = t + tt;
      if (voiceWindows.some(([a0, a1]) => mid >= a0 && mid <= a1)) g *= 0.6;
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

function renderMusicV2(totalSec: number, mood: MusicMood): Float32Array {
  const set = CHORDS[mood] ?? CHORDS.melancholic_am;
  const scale = SCALES[mood] ?? SCALES.melancholic_am;
  const n = Math.floor(totalSec * SR);
  const out = new Float32Array(n);
  const rnd = mulberry32(4321);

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

function buildShortFilmMix(project: FilmProject, starts: number[], totalSec: number): Float32Array {
  const n = Math.floor(totalSec * SR);
  const mood = project.musicMood || 'melancholic_am';
  const music = project.droneEnabled === false ? new Float32Array(n) : renderMusicV2(totalSec, mood);
  const sfxBus = new Float32Array(n);
  const duck = new Float32Array(n).fill(1);
  const cutWhoosh = Number(process.env.SF_CUT_WHOOSH ?? '0.2'); // soft swish on plain hard cuts; 0 = off
  const gains: Record<string, number> = { boom: 0.9, whoosh: 0.6, tick: 0.75, chime: 0.85 };

  project.scenes.forEach((scene, i) => {
    let cue = scene.sfxCue;
    let gain = gains[cue] ?? 0.7;
    if ((!cue || cue === 'none') && i > 0 && scene.transition === 'hard_cut' && cutWhoosh > 0) {
      cue = 'whoosh';
      gain = cutWhoosh;
    }
    const fx = sfxV2(cue);
    if (!fx) return;
    const at = Math.floor((starts[i] + 0.08) * SR);
    addAt(sfxBus, fx, at, gain);
    // duck the music briefly so the effect reads clearly
    const depth = gain >= 0.5 ? 0.55 : 0.8;
    for (let k = 0; k < SR * 1.8; k++) {
      const j = at + k;
      if (j < 0 || j >= n) continue;
      const t = k / SR;
      const d = t < 0.05 ? 1 - (1 - depth) * (t / 0.05) : t < 0.6 ? depth : depth + (1 - depth) * Math.min(1, (t - 0.6) / 1.2);
      if (d < duck[j]) duck[j] = d;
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
  const voices: (Float32Array | null)[] = project.scenes.map(() => null);

  if (project.style === 'short_film') {
    console.log('short_film style: no narration. Music + SFX only.');
  } else if (voiceDirArg) {
    const dir = path.resolve(process.cwd(), voiceDirArg);
    const found = new Map<number, string>();
    const walk = (d: string) => {
      for (const e of fs.readdirSync(d, { withFileTypes: true })) {
        const full = path.join(d, e.name);
        if (e.isDirectory()) walk(full);
        else {
          const m = /scene_(\d+)\.wav$/i.exec(e.name);
          if (m) found.set(Number(m[1]), full);
        }
      }
    };
    if (fs.existsSync(dir)) walk(dir);
    console.log(`Using cloned-voice clips from ${dir}: found ${found.size} scene file(s).`);
    const missing: number[] = [];
    project.scenes.forEach((scene, i) => {
      const text = (scene.narration || scene.headline || '').trim();
      if (!text) return;
      const file = found.get(i);
      if (!file) {
        missing.push(i + 1);
        return;
      }
      voices[i] = decodeClip(fs.readFileSync(file).toString('base64'));
    });
    if (missing.length) {
      // Never mix your cloned voice with a different one.
      throw new Error(`Cloned-voice clip missing for scene(s): ${missing.join(', ')}. Re-run the Kaggle voice step.`);
    }
  } else if (!noVoice && apiKey) {
    const ai = new GoogleGenAI({ apiKey });
    const voiceName = project.aiVoiceName || process.env.VOICE_NAME || 'Charon';
    console.log(`Synthesizing narration (Gemini ${voiceName}) for ${project.scenes.length} scenes...`);
    const conc = 3;
    for (let start = 0; start < project.scenes.length; start += conc) {
      await Promise.all(
        project.scenes.slice(start, start + conc).map(async (scene, k) => {
          const i = start + k;
          const text = (scene.narration || scene.headline || '').replace(/\s+/g, ' ').trim();
          if (!text) return;
          const b64 = await ttsWithRetry(ai, text, voiceName);
          if (b64) voices[i] = decodeClip(b64);
          else console.warn(`  Scene ${i + 1}: no narration audio (continuing without it).`);
        })
      );
    }
  } else {
    console.log('No narration (no --voice-dir, and NO_VOICE=1 or no GEMINI_API_KEY). Music + SFX only.');
  }

  // Extend scenes so narration is never cut off (same rule as the studio UI).
  project.scenes.forEach((scene, i) => {
    const v = voices[i];
    if (v) scene.durationSec = Math.max(4, Math.ceil(v.length / SR + 1.1));
  });

  const starts: number[] = [];
  let acc = 0;
  for (const s of project.scenes) {
    starts.push(acc);
    acc += s.durationSec;
  }
  const totalSec = acc;
  const hasVoice = voices.some(Boolean);
  const voiceOffsetSec = 0.4;
  const windows: [number, number][] = voices
    .map((v, i) => (v ? ([starts[i] + voiceOffsetSec, starts[i] + voiceOffsetSec + v.length / SR] as [number, number]) : null))
    .filter((w): w is [number, number] => w !== null);

  let mix: Float32Array;
  if (project.style === 'short_film') {
    mix = buildShortFilmMix(project, starts, totalSec);
  } else {
    mix = renderMusic(totalSec, project.musicMood || 'melancholic_am', hasVoice, project.droneEnabled === false ? [] : windows);
    if (project.droneEnabled === false) mix.fill(0);

    const mixRef = mix;
    project.scenes.forEach((scene, i) => {
      const fx = sfx(scene.sfxCue);
      if (fx) addAt(mixRef, fx, Math.floor(starts[i] * SR), 0.7);
      const v = voices[i];
      if (v) addAt(mixRef, v, Math.floor((starts[i] + voiceOffsetSec) * SR), 1.0);
    });

    // Fade out the last 2 s, then soft-limit so nothing clips.
    const fadeN = Math.min(mixRef.length, SR * 2);
    for (let i = 0; i < fadeN; i++) mixRef[mixRef.length - 1 - i] *= i / fadeN;
    for (let i = 0; i < mixRef.length; i++) mixRef[i] = Math.tanh(mixRef[i] * 1.1) * 0.95;
  }

  const outFile = path.join(publicDir, 'audio', 'soundtrack.wav');
  writeWav(outFile, mix);
  fs.writeFileSync(filmPath, JSON.stringify(project, null, 2), 'utf8');
  console.log(`Soundtrack written: ${outFile} (${totalSec}s, voice ${hasVoice ? 'yes' : 'no'}). Scene durations synced in ${filmPath}.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
