import type { MusicMood, SfxCue } from '../types/film';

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
  private voiceBuffer: AudioBuffer | null = null;
  private voiceSource: AudioBufferSourceNode | null = null;
  private sceneVoiceBuffers: (AudioBuffer | null)[] = [];
  private activeSceneVoice: AudioBufferSourceNode | null = null;
  private isMuted = false;
  private voiceStudioWarmth = true;
  private duckRestoreTimer: number | null = null;
  private baseDroneGain = 0.085;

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

  public setVoiceStudioWarmth(enabled: boolean): void {
    this.voiceStudioWarmth = enabled;
  }

  private connectVoiceWithWarmth(ctx: AudioContext, source: AudioBufferSourceNode, destination: AudioNode, durationSec: number): void {
    const voiceGain = ctx.createGain();
    const now = ctx.currentTime;
    // Soft 25ms fade-in and 60ms fade-out so scene voice clips never pop or cut abruptly
    const endAt = now + Math.max(0.12, durationSec);
    voiceGain.gain.setValueAtTime(0.001, now);
    voiceGain.gain.linearRampToValueAtTime(1.16, now + 0.025);
    voiceGain.gain.setValueAtTime(1.16, Math.max(now + 0.03, endAt - 0.06));
    voiceGain.gain.linearRampToValueAtTime(0.001, endAt);

    if (!this.voiceStudioWarmth) {
      source.connect(voiceGain);
      voiceGain.connect(destination);
      return;
    }

    // Broadcast Shure-style Studio Mic EQ chain: clean rumble, add chest warmth, tame digital sibilance
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 85;

    const chestWarmth = ctx.createBiquadFilter();
    chestWarmth.type = 'peaking';
    chestWarmth.frequency.value = 175;
    chestWarmth.Q.value = 0.9;
    chestWarmth.gain.value = 2.8;

    const presence = ctx.createBiquadFilter();
    presence.type = 'peaking';
    presence.frequency.value = 2900;
    presence.Q.value = 1.1;
    presence.gain.value = 1.6;

    const deEssSmooth = ctx.createBiquadFilter();
    deEssSmooth.type = 'lowpass';
    deEssSmooth.frequency.value = 10500;

    source.connect(hp);
    hp.connect(chestWarmth);
    chestWarmth.connect(presence);
    presence.connect(deEssSmooth);
    deEssSmooth.connect(voiceGain);
    voiceGain.connect(destination);
  }

  public async loadVoiceoverFile(file: File): Promise<number> {
    const ctx = this.ensureContext();
    const arr = await file.arrayBuffer();
    this.voiceBuffer = await ctx.decodeAudioData(arr);
    this.sceneVoiceBuffers = [];
    return this.voiceBuffer.duration;
  }

  public async loadVoiceoverBlob(blob: Blob): Promise<number> {
    const ctx = this.ensureContext();
    const arr = await blob.arrayBuffer();
    this.voiceBuffer = await ctx.decodeAudioData(arr);
    this.sceneVoiceBuffers = [];
    return this.voiceBuffer.duration;
  }

  public async loadSceneVoiceovers(base64WavClips: (string | null)[]): Promise<number[]> {
    const ctx = this.ensureContext();
    this.voiceBuffer = null;
    const durations: number[] = [];

    const decoded = await Promise.all(
      base64WavClips.map(async (b64) => {
        if (!b64) return null;
        const bin = atob(b64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) {
          bytes[i] = bin.charCodeAt(i);
        }
        try {
          return await ctx.decodeAudioData(bytes.buffer);
        } catch {
          return null;
        }
      })
    );

    this.sceneVoiceBuffers = decoded;
    for (const buf of decoded) {
      durations.push(buf ? buf.duration : 0);
    }
    return durations;
  }

  public clearVoiceover(): void {
    this.stopVoiceover();
    this.voiceBuffer = null;
    this.sceneVoiceBuffers = [];
  }

  public hasSceneVoiceovers(): boolean {
    return this.sceneVoiceBuffers.some((b) => b !== null);
  }

  public hasAnyVoiceover(): boolean {
    return this.voiceBuffer !== null || this.hasSceneVoiceovers();
  }

  public playSceneVoiceover(sceneIndex: number): void {
    const buf = this.sceneVoiceBuffers[sceneIndex];
    if (!buf || !this.masterGain) return;
    const ctx = this.ensureContext();

    if (this.activeSceneVoice) {
      try {
        this.activeSceneVoice.stop();
      } catch {
        // ignore
      }
      this.activeSceneVoice.disconnect();
      this.activeSceneVoice = null;
    }
    if (this.duckRestoreTimer !== null) {
      clearTimeout(this.duckRestoreTimer);
      this.duckRestoreTimer = null;
    }

    // Dynamic music ducking while speaking, smoothly swelling back during silent breaths
    if (this.droneGain) {
      this.droneGain.gain.setTargetAtTime(0.05, ctx.currentTime, 0.18);
      this.duckRestoreTimer = window.setTimeout(() => {
        if (this.droneGain && this.ctx) {
          this.droneGain.gain.setTargetAtTime(this.baseDroneGain, this.ctx.currentTime, 0.45);
        }
      }, Math.max(150, (buf.duration + 0.12) * 1000));
    }

    const src = ctx.createBufferSource();
    src.buffer = buf;
    this.connectVoiceWithWarmth(ctx, src, this.masterGain, buf.duration);
    src.start(0);
    this.activeSceneVoice = src;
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

    const ducked = this.hasAnyVoiceover();
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime((ducked ? 0.046 : 0.082) * velocity, now + 0.04);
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

      const targetDroneGain = this.hasAnyVoiceover() ? 0.088 : 0.155;
      this.baseDroneGain = targetDroneGain;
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

    if (this.voiceBuffer && this.masterGain && offsetSec < this.voiceBuffer.duration) {
      this.voiceSource = ctx.createBufferSource();
      this.voiceSource.buffer = this.voiceBuffer;
      this.connectVoiceWithWarmth(
        ctx,
        this.voiceSource,
        this.masterGain,
        this.voiceBuffer.duration - Math.max(0, offsetSec)
      );
      this.voiceSource.start(0, Math.max(0, offsetSec));
    }
  }

  private stopVoiceover(): void {
    if (this.voiceSource) {
      try {
        this.voiceSource.stop();
      } catch {
        // already stopped
      }
      this.voiceSource.disconnect();
      this.voiceSource = null;
    }
    if (this.activeSceneVoice) {
      try {
        this.activeSceneVoice.stop();
      } catch {
        // already stopped
      }
      this.activeSceneVoice.disconnect();
      this.activeSceneVoice = null;
    }
  }

  public stopPlayback(): void {
    if (this.duckRestoreTimer !== null) {
      clearTimeout(this.duckRestoreTimer);
      this.duckRestoreTimer = null;
    }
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
    this.stopVoiceover();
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
