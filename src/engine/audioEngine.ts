import type { MusicMood, SceneAudioEvent, SfxCue } from '../types/film';
import { SFX_LIBRARY } from './sfxSelector';

const MUSIC_SCALES: Record<
  MusicMood,
  { bass1: number; bass2: number; motif: number[]; baseStepMs: number }
> = {
  melancholic_am: {
    bass1: 55,
    bass2: 82.41,
    motif: [220, 261.63, 329.63, 246.94, 174.61, 220, 261.63, 196.0],
    baseStepMs: 1850,
  },
  hopeful_c: {
    bass1: 65.41,
    bass2: 98.0,
    motif: [261.63, 329.63, 392.0, 493.88, 349.23, 329.63, 293.66, 392.0],
    baseStepMs: 1700,
  },
  tense_dm: {
    bass1: 73.42,
    bass2: 110.0,
    motif: [146.83, 174.61, 220.0, 233.08, 277.18, 220.0, 174.61, 164.81],
    baseStepMs: 1500,
  },
  zen_pentatonic: {
    bass1: 87.31,
    bass2: 130.81,
    motif: [261.63, 293.66, 349.23, 392.0, 440.0, 392.0, 349.23, 293.66],
    baseStepMs: 2100,
  },
  motivational_pulse: { bass1: 65.41, bass2: 98, motif: [261.63, 293.66, 329.63, 392, 440, 392, 329.63, 293.66], baseStepMs: 1150 },
  epic_orchestral: { bass1: 49, bass2: 73.42, motif: [196, 246.94, 293.66, 392, 349.23, 293.66, 246.94, 392], baseStepMs: 1350 },
  emotional_build: { bass1: 55, bass2: 82.41, motif: [220, 261.63, 293.66, 329.63, 392, 329.63, 293.66, 261.63], baseStepMs: 1550 },
  dark_ambient: { bass1: 41.2, bass2: 61.74, motif: [164.81, 196, 207.65, 246.94, 207.65, 196, 174.61, 164.81], baseStepMs: 2250 },
  nostalgic_gm: { bass1: 49, bass2: 73.42, motif: [392, 466.16, 587.33, 523.25, 466.16, 392, 349.23, 293.66], baseStepMs: 1900 },
  lofi_chill_f: { bass1: 43.65, bass2: 65.41, motif: [349.23, 440, 523.25, 659.25, 523.25, 440, 392, 440], baseStepMs: 1750 },
  heroic_d: { bass1: 36.71, bass2: 55, motif: [587.33, 739.99, 880, 739.99, 659.25, 587.33, 493.88, 440], baseStepMs: 1250 },
  suspense_cm: { bass1: 32.7, bass2: 49, motif: [261.63, 311.13, 392, 415.3, 392, 311.13, 293.66, 261.63], baseStepMs: 1300 },
  tender_eb: { bass1: 38.89, bass2: 58.27, motif: [466.16, 622.25, 783.99, 698.46, 622.25, 466.16, 523.25, 466.16], baseStepMs: 2000 },
  sorrow_fsm: { bass1: 46.25, bass2: 69.3, motif: [369.99, 440, 554.37, 493.88, 440, 369.99, 329.63, 277.18], baseStepMs: 2150 },
  triumphant_bb: { bass1: 58.27, bass2: 87.31, motif: [466.16, 587.33, 698.46, 932.33, 698.46, 587.33, 523.25, 698.46], baseStepMs: 1200 },
  mystery_wt: { bass1: 65.41, bass2: 92.5, motif: [261.63, 293.66, 329.63, 369.99, 415.3, 369.99, 329.63, 293.66], baseStepMs: 1850 },
  quiet_resolve_a: { bass1: 55, bass2: 82.41, motif: [440, 493.88, 523.25, 659.25, 587.33, 523.25, 493.88, 440], baseStepMs: 1950 },
  dawn_hope_a: { bass1: 55, bass2: 82.41, motif: [440, 554.37, 659.25, 739.99, 659.25, 554.37, 493.88, 440], baseStepMs: 1800 },
  market_buzz_c: { bass1: 65.41, bass2: 98, motif: [523.25, 587.33, 659.25, 783.99, 659.25, 587.33, 523.25, 392], baseStepMs: 1100 },
  night_loneliness_em: { bass1: 41.2, bass2: 61.74, motif: [329.63, 349.23, 392, 493.88, 392, 349.23, 329.63, 246.94], baseStepMs: 2200 },
  bittersweet_g: { bass1: 49, bass2: 73.42, motif: [392, 493.88, 587.33, 659.25, 587.33, 493.88, 440, 392], baseStepMs: 1850 },
  tick_clock_gm: { bass1: 49, bass2: 73.42, motif: [392, 440, 466.16, 440, 392, 369.99, 392, 293.66], baseStepMs: 900 },
  cold_dread_bm: { bass1: 30.87, bass2: 46.25, motif: [246.94, 293.66, 369.99, 392, 369.99, 293.66, 277.18, 246.94], baseStepMs: 2100 },
  hospital_hush_dm: { bass1: 36.71, bass2: 55, motif: [293.66, 349.23, 440, 392, 349.23, 329.63, 293.66, 220], baseStepMs: 2300 },
  piano_ambient_c: { bass1: 65.41, bass2: 98, motif: [523.25, 659.25, 783.99, 659.25, 587.33, 523.25, 392, 329.63], baseStepMs: 2000 },
  urgent_run_em: { bass1: 41.2, bass2: 61.74, motif: [329.63, 392, 493.88, 587.33, 493.88, 392, 369.99, 329.63], baseStepMs: 1000 },
  golden_hour_d: { bass1: 36.71, bass2: 55, motif: [369.99, 440, 587.33, 554.37, 440, 369.99, 329.63, 293.66], baseStepMs: 1900 },
  final_credits_f: { bass1: 43.65, bass2: 65.41, motif: [440, 523.25, 698.46, 659.25, 523.25, 440, 392, 349.23], baseStepMs: 2000 },
};

export class CinemaAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private mediaDest: MediaStreamAudioDestinationNode | null = null;
  private droneOsc1: OscillatorNode | null = null;
  private droneOsc2: OscillatorNode | null = null;
  private droneGain: GainNode | null = null;
  private noiseSource: AudioBufferSourceNode | null = null;
  private noiseGain: GainNode | null = null;
  private pianoTimer: number | null = null;
  private isMuted = false;

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.value = -16;
      compressor.knee.value = 18;
      compressor.ratio.value = 4;
      compressor.attack.value = 0.008;
      compressor.release.value = 0.25;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.isMuted ? 0 : 0.9;
      this.masterGain.connect(compressor);

      compressor.connect(this.ctx.destination);

      this.mediaDest = this.ctx.createMediaStreamDestination();
      compressor.connect(this.mediaDest);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public getExportAudioStream(): MediaStream | null {
    this.ensureContext();
    return this.mediaDest?.stream ?? null;
  }

  public setMuted(muted: boolean): void {
    this.isMuted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.88, this.ctx.currentTime, 0.05);
    }
  }

  private playMelancholicPianoNote(freq: number, velocity = 1): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    const fundamental = this.ctx.createOscillator();
    const overtone = this.ctx.createOscillator();
    fundamental.type = 'triangle';
    overtone.type = 'sine';
    fundamental.frequency.value = freq;
    overtone.frequency.value = freq * 2;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(950 + velocity * 260, now);
    filter.frequency.exponentialRampToValueAtTime(300, now + 2.5);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.082 * velocity, now + 0.04);
    env.gain.exponentialRampToValueAtTime(0.0008, now + 3.2);

    const overGain = this.ctx.createGain();
    overGain.gain.value = 0.26;

    fundamental.connect(filter);
    overtone.connect(overGain);
    overGain.connect(filter);
    filter.connect(env);
    env.connect(this.masterGain);

    fundamental.start(now);
    overtone.start(now);
    fundamental.stop(now + 3.3);
    overtone.stop(now + 3.3);
  }

  public startPlayback(
    droneEnabled: boolean,
    offsetSec = 0,
    musicMood: MusicMood = 'melancholic_am'
  ): void {
    const ctx = this.ensureContext();
    this.stopPlayback();

    const scale = MUSIC_SCALES[musicMood] || MUSIC_SCALES.melancholic_am;

    if (droneEnabled && this.masterGain) {
      // Deep cinema sub-bass pad tuned to chosen musical key
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = musicMood === 'tense_dm' ? 195 : 165;

      const targetDroneGain = 0.155;
      this.droneGain = ctx.createGain();
      this.droneGain.gain.setValueAtTime(0.001, ctx.currentTime);
      this.droneGain.gain.exponentialRampToValueAtTime(targetDroneGain, ctx.currentTime + 1.2);

      this.droneOsc1 = ctx.createOscillator();
      this.droneOsc1.type = 'sawtooth';
      this.droneOsc1.frequency.value = scale.bass1;

      this.droneOsc2 = ctx.createOscillator();
      this.droneOsc2.type = 'triangle';
      this.droneOsc2.frequency.value = scale.bass2;

      this.droneOsc1.connect(filter);
      this.droneOsc2.connect(filter);
      filter.connect(this.droneGain);
      this.droneGain.connect(this.masterGain);

      this.droneOsc1.start();
      this.droneOsc2.start();

      // Soft nocturnal rain / room atmosphere texture
      const bufferSize = ctx.sampleRate * 2;
      const noiseBuf = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      const noiseFilter = ctx.createBiquadFilter();
      noiseFilter.type = 'bandpass';
      noiseFilter.frequency.value = 680;
      noiseFilter.Q.value = 0.6;

      this.noiseGain = ctx.createGain();
      this.noiseGain.gain.value = 0.03;

      this.noiseSource = ctx.createBufferSource();
      this.noiseSource.buffer = noiseBuf;
      this.noiseSource.loop = true;
      this.noiseSource.connect(noiseFilter);
      noiseFilter.connect(this.noiseGain);
      this.noiseGain.connect(this.masterGain);
      this.noiseSource.start();

      // Human rubato piano phrasing (non-mechanical timing & velocity variation)
      let noteIdx = Math.floor((offsetSec * 0.6) % scale.motif.length);
      const scheduleNextNote = () => {
        const freq = scale.motif[noteIdx % scale.motif.length];
        const vel = 0.78 + Math.random() * 0.34;
        this.playMelancholicPianoNote(freq, vel);
        noteIdx = (noteIdx + (Math.random() > 0.8 ? 2 : 1)) % scale.motif.length;
        const rubatoMs = scale.baseStepMs + (Math.random() - 0.5) * 480;
        this.pianoTimer = window.setTimeout(scheduleNextNote, rubatoMs);
      };
      scheduleNextNote();
    }


  }

  public stopPlayback(): void {
    if (this.pianoTimer !== null) {
      clearTimeout(this.pianoTimer);
      this.pianoTimer = null;
    }
    if (this.droneOsc1) {
      try {
        this.droneOsc1.stop();
      } catch {
        // ignore
      }
      this.droneOsc1.disconnect();
      this.droneOsc1 = null;
    }
    if (this.droneOsc2) {
      try {
        this.droneOsc2.stop();
      } catch {
        // ignore
      }
      this.droneOsc2.disconnect();
      this.droneOsc2 = null;
    }
    if (this.droneGain) {
      this.droneGain.disconnect();
      this.droneGain = null;
    }
    if (this.noiseSource) {
      try {
        this.noiseSource.stop();
      } catch {
        // ignore
      }
      this.noiseSource.disconnect();
      this.noiseSource = null;
    }
    if (this.noiseGain) {
      this.noiseGain.disconnect();
      this.noiseGain = null;
    }
  }

  /** Play a recorded StoryKit library WAV in preview/export when the asset is locally available. */
  public async triggerLibrarySfx(soundId: string, event?: SceneAudioEvent): Promise<void> {
    const entry = SFX_LIBRARY.find((item) => item.id === soundId);
    if (!entry) return;
    if (!entry.file) { this.triggerSfx(entry.cue); return; }
    try {
      const ctx = this.ensureContext();
      const response = await fetch(`/${entry.file.replace(/^\//, '')}`);
      if (!response.ok) throw new Error(`SFX asset unavailable: ${entry.file}`);
      const buffer = await ctx.decodeAudioData(await response.arrayBuffer());
      const source = ctx.createBufferSource();
      const gain = ctx.createGain();
      source.buffer = buffer;
      gain.gain.value = event?.gain ?? entry.gain ?? 0.55;
      source.loop = event?.loop === true;
      source.connect(gain);
      gain.connect(this.masterGain!);
      const startAt = ctx.currentTime + Math.max(0, event?.atSec || 0);
      source.start(startAt);
      if (source.loop && event?.durationSec && event.durationSec > 0) source.stop(startAt + event!.durationSec!);
    } catch {
      // Keep preview usable when a licensed source asset has not been downloaded locally.
      this.triggerSfx(entry.cue);
    }
  }

  public triggerSfx(cue: SfxCue): void {
    if (cue === 'none') return;
    const ctx = this.ensureContext();
    if (!this.masterGain) return;
    const now = ctx.currentTime;

    if (cue === 'boom') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(115, now);
      osc.frequency.exponentialRampToValueAtTime(32, now + 0.9);
      gain.gain.setValueAtTime(0.48, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.15);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 1.2);
    } else if (cue === 'whoosh') {
      const len = Math.floor(ctx.sampleRate * 0.65);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = buf;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(180, now);
      filter.frequency.exponentialRampToValueAtTime(1350, now + 0.35);
      filter.frequency.exponentialRampToValueAtTime(220, now + 0.65);
      filter.Q.value = 1.6;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.01, now);
      gain.gain.linearRampToValueAtTime(0.22, now + 0.25);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      src.start(now);
    } else if (cue === 'tick') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1200, now);
      osc.frequency.exponentialRampToValueAtTime(300, now + 0.045);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.07);
    } else if (cue === 'chime') {
      [220, 329.63, 440, 523.25].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.08);
        gain.gain.setValueAtTime(0.001, now + idx * 0.08);
        gain.gain.linearRampToValueAtTime(0.09, now + idx * 0.08 + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 2.1);
        osc.connect(gain);
        gain.connect(this.masterGain!);
        osc.start(now + idx * 0.08);
        osc.stop(now + 2.15);
      });
    }
  }
}
