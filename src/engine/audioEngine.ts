import type { SceneAudioEvent, SfxCue } from '../types/film';
import { SFX_LIBRARY } from './sfxSelector';

export class CinemaAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private mediaDest: MediaStreamAudioDestinationNode | null = null;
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
