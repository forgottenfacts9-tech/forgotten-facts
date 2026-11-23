export interface EncodedWavSample {
  base64: string;
  mimeType: 'audio/wav';
  durationSec: number;
  blobUrl: string;
}

function writeString(view: DataView, offset: number, text: string): void {
  for (let i = 0; i < text.length; i++) {
    view.setUint8(offset + i, text.charCodeAt(i));
  }
}

export function audioBufferToMonoWavBuffer(buffer: AudioBuffer, maxDurationSec = 15): ArrayBuffer {
  const sampleRate = buffer.sampleRate;
  const maxFrames = Math.min(buffer.length, Math.floor(sampleRate * maxDurationSec));
  const numChannels = buffer.numberOfChannels;

  const mono = new Float32Array(maxFrames);
  for (let ch = 0; ch < numChannels; ch++) {
    const channelData = buffer.getChannelData(ch);
    for (let i = 0; i < maxFrames; i++) {
      mono[i] += channelData[i] / numChannels;
    }
  }

  const dataByteLength = maxFrames * 2;
  const wavBuffer = new ArrayBuffer(44 + dataByteLength);
  const view = new DataView(wavBuffer);

  writeString(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataByteLength, true);
  writeString(view, 8, 'WAVE');
  writeString(view, 12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // Byte rate
  view.setUint16(32, 2, true); // Block align
  view.setUint16(34, 16, true); // Bits per sample
  writeString(view, 36, 'data');
  view.setUint32(40, dataByteLength, true);

  let offset = 44;
  for (let i = 0; i < maxFrames; i++) {
    const sample = Math.max(-1, Math.min(1, mono[i]));
    view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
    offset += 2;
  }

  return wavBuffer;
}

export function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export async function encodeAudioBlobToWavSample(
  blob: Blob,
  maxDurationSec = 15
): Promise<EncodedWavSample> {
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    const rawBuffer = await blob.arrayBuffer();
    const decoded = await ctx.decodeAudioData(rawBuffer.slice(0));
    const wavArrayBuffer = audioBufferToMonoWavBuffer(decoded, maxDurationSec);
    const wavBlob = new Blob([wavArrayBuffer], { type: 'audio/wav' });
    const durationSec = Math.min(decoded.duration, maxDurationSec);
    return {
      base64: arrayBufferToBase64(wavArrayBuffer),
      mimeType: 'audio/wav',
      durationSec,
      blobUrl: URL.createObjectURL(wavBlob),
    };
  } finally {
    await ctx.close().catch(() => undefined);
  }
}
