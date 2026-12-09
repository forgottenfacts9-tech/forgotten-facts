/**
 * Builds the soundtrack for a film JSON, for the GitHub Actions render:
 *   1. Background music from public/audio/music.mp3 (optional, made by ci-procedural-music.py)
 *   2. Per-scene and per-clip SFX cues / licensed WAV assets
 *   Speech, dialogue, narration, voiceover and TTS are intentionally disabled.
 * Everything is mixed into ONE wav: <public-dir>/audio/soundtrack.wav
 *
 *
 * Usage: tsx scripts/ci-audio.ts --film films/x.json --public-dir .remotion-ci/public
 */
import 'dotenv/config';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import type { FilmProject } from '../src/types/film.ts';
import { SFX_LIBRARY, selectSceneSfx } from '../src/engine/sfxSelector.ts';
import { kitSfxPlan, type KitSfxEvent } from '../src/engine/kitSfx.ts';
import { bankSound } from './kit-foley.ts';
import { normalizeProject, printNormalize } from '../src/engine/kitNormalize.ts';

const SR = 44100;

function getArg(name: string, fallback: string): string {
  const idx = process.argv.indexOf(`--${name}`);
  return idx !== -1 && process.argv[idx + 1] ? process.argv[idx + 1] : fallback;
}

const filmPath = path.resolve(process.cwd(), getArg('film', 'films/sample-film.json'));
const publicDir = path.resolve(process.cwd(), getArg('public-dir', '.remotion-ci/public'));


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

/** Background music produced by scripts/ci-procedural-music.py (optional). Returns null if absent. */
function loadAiMusic(totalSamples: number): Float32Array | null {
  const file = path.join(publicDir, 'audio', 'music.mp3');
  if (!fs.existsSync(file)) return null;
  try {
    const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-ac', '1', '-ar', String(SR), '-f', 'f32le', 'pipe:1'], { maxBuffer: 512 * 1024 * 1024 });
    const pcm = new Float32Array(raw.buffer, raw.byteOffset, Math.floor(raw.byteLength / 4));
    const out = new Float32Array(totalSamples);
    out.set(pcm.subarray(0, Math.min(pcm.length, totalSamples)));
    console.log(`Background music loaded: ${file} (${(pcm.length / SR).toFixed(1)}s)`);
    return out;
  } catch (err) {
    console.warn(`::warning::Could not decode background music, using SFX only: ${(err as Error).message}`);
    return null;
  }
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

function ambienceFallback(seconds: number, seed: number): Float32Array {
  const count = Math.max(1, Math.floor(Math.min(120, seconds) * SR));
  let state = seed >>> 0;
  const out = new Float32Array(count);
  let low = 0;
  for (let i = 0; i < count; i++) { state = (state * 1664525 + 1013904223) >>> 0; const noise = (state / 0xffffffff) * 2 - 1; low += 0.025 * (noise - low); out[i] = low * 0.11; }
  return out;
}
function kitEventsToFx(plan: KitSfxEvent[], offsetSec: number, log: (typeof sfxPlanLog)[number]['events']): FxEvent[] {
  const out: FxEvent[] = [];
  for (const ev of plan) {
    let samples: Float32Array | null = null;
    if (ev.source === 'bank') samples = bankSound(ev.soundId);
    else {
      samples = loadLibrarySfx(ev.soundId);
      const recordedOnly = (ev as KitSfxEvent & { recordedOnly?: boolean }).recordedOnly;
      if (!samples && recordedOnly) samples = ambienceFallback(ev.durationSec || 4, ev.soundId.split('').reduce((a, c) => a + c.charCodeAt(0), 17));
      if (!samples && !recordedOnly) {
        const entry = SFX_LIBRARY.find((item) => item.id === ev.soundId);
        samples = entry ? sfxV2(entry.cue) : null;
      }
    }
    log.push({ sound: `${ev.source}:${ev.soundId}`, at: Math.round((offsetSec + ev.atSec) * 100) / 100, gain: ev.gain, loop: !!ev.loop, why: ev.why, played: !!samples });
    const repeating = !!ev.loop || (ev.source === 'bank' && ['step', 'keytap', 'pencil', 'heartbeat', 'alarm', 'breath'].includes(ev.soundId));
    if (samples) out.push({ samples, gain: ev.gain, atSec: offsetSec + ev.atSec, durationSec: ev.durationSec, loop: ev.loop, duck: !repeating });
  }
  return out;
}

function resolveSceneFx(scene: FilmProject['scenes'][number]): FxEvent[] {
  const explicitScene: { soundId: string; atSec?: number; gain?: number; durationSec?: number; loop?: boolean }[] = [...(scene.audioEvents || [])];
  const rawEvents = [...explicitScene];
  const kitFx: FxEvent[] = [];
  const planEvents: (typeof sfxPlanLog)[number]['events'] = [];
  const clips = Array.isArray(scene.clips) ? scene.clips.filter((clip) => clip && Number(clip.durationSec) > 0) : [];
  const useKit = KIT_SFX_ON && explicitScene.length === 0; // sounds written by hand in the JSON always win

  if (clips.length) {
    let elapsed = 0;
    clips.forEach((clip, clipIndex) => {
      const clipDuration = Math.max(0.25, Number(clip.durationSec) || 0.25);
      const requestedOverlap = Math.max(0, Number(clip.transitionOverlapSec ?? scene.transitionOverlapSec ?? 0.35));
      const overlap = clipIndex > 0 && (clip.transition || 'cross_dissolve') === 'cross_dissolve'
        ? Math.min(requestedOverlap, clipDuration * 0.45)
        : 0;
      const clipStart = Math.max(0, elapsed - overlap);
      for (const event of clip.audioEvents || []) rawEvents.push({ ...event, atSec: clipStart + (event.atSec || 0) });
      if (useKit && !(clip.audioEvents || []).length) {
        kitFx.push(...kitEventsToFx(kitSfxPlan(clip.kit || scene.kit, clipDuration), clipStart, planEvents));
      } else if (!(clip.audioEvents || []).length && clip.sfxCue && clip.sfxCue !== 'none') {
        const fallbackId: Record<string, string> = { boom: 'cinematic_impact', whoosh: 'whoosh_transition', tick: 'clock_tick', chime: 'ending' };
        const fallback = SFX_LIBRARY.find((entry) => entry.id === fallbackId[clip.sfxCue!]);
        if (fallback) rawEvents.push({ soundId: fallback.id, atSec: clipStart, gain: fallback.gain ?? 0.55 });
      }
      elapsed += clipDuration - overlap;
    });
  } else if (useKit) {
    kitFx.push(...kitEventsToFx(kitSfxPlan(scene.kit, scene.durationSec), 0, planEvents));
  }

  const fromRaw: FxEvent[] = rawEvents.flatMap((event) => {
    const entry = SFX_LIBRARY.find((item) => item.id === event.soundId);
    if (!entry) return [];
    const samples = loadLibrarySfx(entry.id) ?? sfxV2(entry.cue);
    return samples ? [{ samples, gain: event.gain ?? entry.gain ?? 0.55, atSec: event.atSec ?? 0.08, durationSec: event.durationSec, loop: event.loop }] : [];
  });

  // Explicit clip events and automatic kit cues may point at the same sound; collapse near-identical starts.
  const dedupe = (events: FxEvent[]) => events.filter((event, i, all) => !all.slice(0, i).some((prior) => prior.samples === event.samples && Math.abs(prior.atSec - event.atSec) < 0.12));
  if (kitFx.length) {
    // Kit-selected Foley/ambience is authoritative. Add a cue accent only when
    // the plan did not already schedule a one-shot impact/transition sound.
    const cue = scene.sfxCue;
    const hasOneShot = planEvents.some((e) => !e.loop && /impact|thud|whoosh|chime|tick|clank|step/.test(e.sound));
    const accent = !hasOneShot && cue && cue !== 'none' ? sfxV2(cue) : null;
    const gain = ({ boom: 0.38, whoosh: 0.28, tick: 0.32, chime: 0.34 } as Record<string, number>)[String(cue)] ?? 0.3;
    const extra: FxEvent[] = accent ? [{ samples: accent, gain, atSec: 0.08 }] : [];
    sfxPlanLog.push({ scene: scene.id, mode: 'kit', events: planEvents });
    return dedupe([...kitFx, ...fromRaw, ...extra]).map((event) => ({ ...event, gain: Math.min(event.gain, 0.58) }));
  }
  if (fromRaw.length) {
    sfxPlanLog.push({ scene: scene.id, mode: explicitScene.length ? 'json-audioEvents' : 'clip-events', events: [] });
    return dedupe(fromRaw).map((event) => ({ ...event, gain: Math.min(event.gain, 0.72) }));
  }
  const selected = selectSceneSfx(scene);
  if (selected) {
    const samples = loadLibrarySfx(selected.id) ?? sfxV2(selected.cue);
    if (samples) {
      sfxPlanLog.push({ scene: scene.id, mode: 'text-match', events: [{ sound: `library:${selected.id}`, at: 0.08, gain: selected.gain ?? 0.55, loop: false, why: 'scene text', played: true }] });
      return [{ samples, gain: selected.gain ?? 0.55, atSec: 0.08 }];
    }
  }
  const cue = scene.sfxCue;
  const samples = sfxV2(cue);
  sfxPlanLog.push({ scene: scene.id, mode: samples ? 'sfxCue' : 'silent', events: [] });
  return samples ? [{ samples, gain: ({ boom: 0.9, whoosh: 0.6, tick: 0.75, chime: 0.85 } as Record<string, number>)[cue] ?? 0.7, atSec: 0.08 }] : [];
}

function stableSeed(value: string): number { let h = 2166136261; for (const c of value) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }

function buildShortFilmMix(project: FilmProject, starts: number[], totalSec: number): Float32Array {
  const n = Math.floor(totalSec * SR);
  const music = loadAiMusic(n) ?? new Float32Array(n);
  const sfxBus = new Float32Array(n);
  const duck = new Float32Array(n).fill(1);
  const cutWhoosh = Number(process.env.SF_CUT_WHOOSH ?? '0.2'); // soft swish on plain hard cuts; 0 = off

  project.scenes.forEach((scene, i) => {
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
  const fadeN = Math.min(n, Math.floor(SR * 1.5));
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
  // StoryKit is intentionally silent: procedural background music (if generated) + SFX are mixed.
  console.log('Silent StoryKit audio mode: speech, dialogue, narration, voiceover and TTS are disabled. Background music (optional) + SFX only.');

  const starts: number[] = [];
  let acc = 0;
  project.scenes.forEach((s, sceneIndex) => {
    const clips = Array.isArray(s.clips) ? s.clips.filter((c) => c && Number(c.durationSec) > 0) : [];
    const sceneDuration = clips.length ? clips.reduce((sum, c, clipIndex) => {
      const d = Math.max(0.25, Number(c.durationSec) || 0.25);
      const ov = clipIndex > 0 && (c.transition || 'cross_dissolve') === 'cross_dissolve' ? Math.min(Math.max(0, Number(c.transitionOverlapSec ?? s.transitionOverlapSec ?? 0.35)), d * 0.45) : 0;
      return sum + d - ov;
    }, 0) : Math.max(0.25, Number(s.durationSec) || 0.25);
    const sceneOverlap = sceneIndex > 0 && (s.transition || 'cross_dissolve') === 'cross_dissolve'
      ? Math.min(Math.max(0, Number(s.transitionOverlapSec ?? 0.35)), sceneDuration * 0.45)
      : 0;
    starts.push(Math.max(0, acc - sceneOverlap));
    acc += sceneDuration - sceneOverlap;
  });
  const totalSec = acc;

  let mix: Float32Array;
  if (project.style === 'short_film') {
    mix = buildShortFilmMix(project, starts, totalSec);
  } else {
    mix = loadAiMusic(Math.floor(totalSec * SR)) ?? new Float32Array(Math.floor(totalSec * SR));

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
  fs.writeFileSync(planOut.replace(/\.json$/, '.md'), md.join('\n') + '\n', 'utf8');
  console.log(`Soundtrack written: ${outFile} (${totalSec}s, speech disabled; music + ambience + SFX only).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
