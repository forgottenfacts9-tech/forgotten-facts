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

  const mix = renderMusic(totalSec, project.musicMood || 'melancholic_am', hasVoice, project.droneEnabled === false ? [] : windows);
  if (project.droneEnabled === false) mix.fill(0);

  project.scenes.forEach((scene, i) => {
    const fx = sfx(scene.sfxCue);
    if (fx) addAt(mix, fx, Math.floor(starts[i] * SR), 0.7);
    const v = voices[i];
    if (v) addAt(mix, v, Math.floor((starts[i] + voiceOffsetSec) * SR), 1.0);
  });

  // Fade out the last 2 s, then soft-limit so nothing clips.
  const fadeN = Math.min(mix.length, SR * 2);
  for (let i = 0; i < fadeN; i++) mix[mix.length - 1 - i] *= i / fadeN;
  for (let i = 0; i < mix.length; i++) mix[i] = Math.tanh(mix[i] * 1.1) * 0.95;

  const outFile = path.join(publicDir, 'audio', 'soundtrack.wav');
  writeWav(outFile, mix);
  fs.writeFileSync(filmPath, JSON.stringify(project, null, 2), 'utf8');
  console.log(`Soundtrack written: ${outFile} (${totalSec}s, voice ${hasVoice ? 'yes' : 'no'}). Scene durations synced in ${filmPath}.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
