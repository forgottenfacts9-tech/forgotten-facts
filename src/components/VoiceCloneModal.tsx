import { useEffect, useRef, useState } from 'react';
import {
  AudioWaveform,
  Loader2,
  Mic,
  Sparkles,
  Square,
  Upload,
  Volume2,
  X,
  FileJson,
} from 'lucide-react';
import type { FilmScene } from '../types/film';
import { encodeAudioBlobToWavSample, type EncodedWavSample } from '../utils/wavEncoder';

interface VoiceCloneModalProps {
  isOpen: boolean;
  scenes: FilmScene[];
  selectedSceneIndex: number;
  onClose: () => void;
  onClonedClipsReady: (clips: (string | null)[], label: string, isFullFilm: boolean) => Promise<void>;
}

export function VoiceCloneModal({
  isOpen,
  scenes,
  selectedSceneIndex,
  onClose,
  onClonedClipsReady,
}: VoiceCloneModalProps) {
  const [sample, setSample] = useState<EncodedWavSample | null>(null);
  const [sampleLabel, setSampleLabel] = useState<string>('');
  const [refText, setRefText] = useState('');
  const [speed, setSpeed] = useState(1.0);
  const [crossFadeDuration, setCrossFadeDuration] = useState(0.15);
  const [removeSilence, setRemoveSilence] = useState(false);

  const [isRecording, setIsRecording] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isCloning, setIsCloning] = useState(false);
  const [cloneProgress, setCloneProgress] = useState<string | null>(null);
  const [previewAudioUrl, setPreviewAudioUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const packInputRef = useRef<HTMLInputElement>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) clearInterval(timerRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      if (sample?.blobUrl) URL.revokeObjectURL(sample.blobUrl);
      if (previewAudioUrl) URL.revokeObjectURL(previewAudioUrl);
    };
  }, [sample?.blobUrl, previewAudioUrl]);

  if (!isOpen) return null;

  const stopMicTracks = () => {
    if (timerRef.current !== null) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };

  const handleUploadSample = async (file: File) => {
    setError(null);
    try {
      const encoded = await encodeAudioBlobToWavSample(file, 15);
      if (sample?.blobUrl) URL.revokeObjectURL(sample.blobUrl);
      setSample(encoded);
      setSampleLabel(file.name);
    } catch {
      setError('Could not decode audio file. Please upload a clean WAV, MP3, or M4A clip.');
    }
  };

  const handleImportKagglePack = async (file: File) => {
    setError(null);
    setIsCloning(true);
    setCloneProgress('Loading Kaggle cloned voice pack...');
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as { clips?: (string | null)[]; title?: string };
      if (!Array.isArray(parsed.clips) || parsed.clips.length === 0) {
        throw new Error('Invalid pack JSON: missing "clips" array.');
      }
      await onClonedClipsReady(
        parsed.clips,
        `Kaggle F5-TTS (${parsed.title || file.name})`,
        true
      );
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not import Kaggle cloned_voice_pack.json.'
      );
    } finally {
      setIsCloning(false);
      setCloneProgress(null);
    }
  };

  const handleToggleRecordSample = async () => {
    if (isRecording) {
      stopMicTracks();
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.stop();
      }
      setIsRecording(false);
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('Microphone recording is not supported in this browser.');
      return;
    }

    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const chunks: BlobPart[] = [];
      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };

      recorder.onstop = async () => {
        stopMicTracks();
        const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
        try {
          const encoded = await encodeAudioBlobToWavSample(blob, 15);
          if (sample?.blobUrl) URL.revokeObjectURL(sample.blobUrl);
          setSample(encoded);
          setSampleLabel('Mic Reference Sample');
        } catch {
          setError('Could not encode recorded reference clip to WAV.');
        }
      };

      setRecordingSec(0);
      setIsRecording(true);
      recorder.start();
      const startedAt = Date.now();
      timerRef.current = window.setInterval(() => {
        const elapsed = (Date.now() - startedAt) / 1000;
        setRecordingSec(elapsed);
        if (elapsed >= 14.5 && recorder.state === 'recording') {
          recorder.stop();
          setIsRecording(false);
          stopMicTracks();
        }
      }, 100);
    } catch {
      setError('Microphone permission denied. Please allow access or upload a sample WAV/MP3.');
    }
  };

  const handleAutoTranscribe = async () => {
    if (!sample || isTranscribing) return;
    setIsTranscribing(true);
    setError(null);
    try {
      const res = await fetch('/api/transcribe-audio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64: sample.base64,
          mimeType: sample.mimeType,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Transcription failed.');
      }
      if (data.transcript) {
        setRefText(data.transcript);
      } else {
        setError('No spoken words detected in the reference clip.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Auto-transcription failed.');
    } finally {
      setIsTranscribing(false);
    }
  };

  const runCloneSynthesis = async (singleSceneOnly: boolean) => {
    if (!sample || isCloning) return;
    setIsCloning(true);
    setError(null);
    if (previewAudioUrl) {
      URL.revokeObjectURL(previewAudioUrl);
      setPreviewAudioUrl(null);
    }

    try {
      const targetScenes = singleSceneOnly
        ? [scenes[Math.min(selectedSceneIndex, Math.max(0, scenes.length - 1))]]
        : scenes;

      const payloadScenes = targetScenes.map((s) => ({
        text: s?.narration?.trim() || s?.headline || '',
      }));

      if (singleSceneOnly) {
        setCloneProgress(`Cloning Scene ${selectedSceneIndex + 1} with F5-TTS...`);
        const res = await fetch('/api/f5-tts-clone', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            refAudioBase64: sample.base64,
            refAudioMime: sample.mimeType,
            refText,
            scenes: payloadScenes,
            speed,
            removeSilence,
            crossFadeDuration,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'F5-TTS synthesis failed.');

        const base64Clip = Array.isArray(data.clips) ? data.clips[0] : null;
        if (!base64Clip) throw new Error('F5-TTS returned an empty audio clip.');

        if (data.inferredRefText && !refText.trim()) {
          setRefText(data.inferredRefText);
        }

        const bytes = Uint8Array.from(atob(base64Clip), (c) => c.charCodeAt(0));
        const previewBlob = new Blob([bytes], { type: 'audio/wav' });
        setPreviewAudioUrl(URL.createObjectURL(previewBlob));
        return;
      }

      const batchSize = 3;
      const allClips: (string | null)[] = [];
      for (let start = 0; start < payloadScenes.length; start += batchSize) {
        const batch = payloadScenes.slice(start, start + batchSize);
        const endCount = Math.min(start + batch.length, payloadScenes.length);
        setCloneProgress(`F5-TTS Cloning ${endCount}/${payloadScenes.length} scenes...`);

        const res = await fetch('/api/f5-tts-clone', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            refAudioBase64: sample.base64,
            refAudioMime: sample.mimeType,
            refText,
            scenes: batch,
            speed,
            removeSilence,
            crossFadeDuration,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'F5-TTS synthesis failed.');

        const clips = Array.isArray(data.clips) ? (data.clips as (string | null)[]) : [];
        allClips.push(...clips);
      }

      await onClonedClipsReady(
        allClips,
        `F5-TTS Clone (${sampleLabel || 'My Voice'})`,
        true
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'F5-TTS voice cloning failed.');
    } finally {
      setIsCloning(false);
      setCloneProgress(null);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="voice-clone-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
    >
      <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto bg-[#11141A] border border-neutral-800 rounded-xl p-6 space-y-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-neutral-800/80 pb-3.5">
          <div className="flex items-center gap-2.5">
            <AudioWaveform className="w-4 h-4 text-[#F97316]" />
            <div>
              <h2 id="voice-clone-title" className="font-display text-base font-semibold text-white">
                F5-TTS Zero-Shot Voice Cloning
              </h2>
              <p className="text-[11px] text-neutral-400">
                Clone your own voice from a 5–15 second clean sample across every film scene.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close voice clone dialog"
            className="p-1 text-neutral-400 hover:text-white rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Step 1: Reference Audio */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-neutral-300">
              1. Reference Voice Sample (5–15s clean audio, no background music)
            </span>
            {sample && (
              <span className="text-[11px] font-mono text-emerald-400 tabular-nums">
                {sample.durationSec.toFixed(1)}s WAV ready
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleToggleRecordSample}
              disabled={isCloning}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border rounded-lg transition-colors ${
                isRecording
                  ? 'text-white bg-red-600 hover:bg-red-500 border-red-500'
                  : 'text-white bg-neutral-800 hover:bg-neutral-700 border-neutral-700'
              }`}
            >
              {isRecording ? (
                <>
                  <Square className="w-3 h-3 fill-current" />
                  <span className="tabular-nums">Stop ({recordingSec.toFixed(1)}s / 15s)</span>
                </>
              ) : (
                <>
                  <Mic className="w-3.5 h-3.5 text-red-400" />
                  <span>Record 5–15s Mic Sample</span>
                </>
              )}
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleUploadSample(file);
                e.target.value = '';
              }}
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isRecording || isCloning}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-neutral-200 bg-[#0A0B0D] hover:bg-neutral-800 border border-neutral-800 rounded-lg transition-colors"
            >
              <Upload className="w-3.5 h-3.5 text-[#F97316]" />
              <span>Upload WAV / MP3</span>
            </button>

            <input
              ref={packInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleImportKagglePack(file);
                e.target.value = '';
              }}
            />

            <button
              type="button"
              onClick={() => packInputRef.current?.click()}
              disabled={isRecording || isCloning}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-emerald-300 bg-emerald-950/30 hover:bg-emerald-950/60 border border-emerald-800/60 rounded-lg transition-colors"
            >
              <FileJson className="w-3.5 h-3.5" />
              <span>Import Kaggle Pack (.json)</span>
            </button>
          </div>

          {sample && (
            <div className="p-2.5 rounded-lg bg-[#0A0B0D] border border-neutral-800 space-y-2">
              <div className="flex items-center justify-between text-[11px] text-neutral-400">
                <span className="truncate">{sampleLabel}</span>
                <span>16-bit Mono WAV</span>
              </div>
              <audio controls src={sample.blobUrl} className="w-full h-8" />
            </div>
          )}
        </div>

        {/* Step 2: Reference Transcript */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="f5-ref-text" className="text-xs font-medium text-neutral-300">
              2. Reference Transcript (exact words spoken in sample)
            </label>
            <button
              type="button"
              onClick={handleAutoTranscribe}
              disabled={!sample || isTranscribing || isCloning}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-neutral-200 bg-neutral-800 hover:bg-neutral-700 disabled:opacity-40 border border-neutral-700 rounded-md transition-colors"
            >
              {isTranscribing ? (
                <>
                  <Loader2 className="w-3 h-3 animate-spin text-[#F97316]" />
                  <span>Transcribing...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3 h-3 text-[#F97316]" />
                  <span>Auto-Transcribe</span>
                </>
              )}
            </button>
          </div>
          <textarea
            id="f5-ref-text"
            rows={2}
            value={refText}
            onChange={(e) => setRefText(e.target.value)}
            placeholder="Type exact spoken words from your reference clip (or leave blank for F5-TTS Whisper auto-ASR)..."
            className="w-full px-3 py-2 text-xs bg-[#0A0B0D] border border-neutral-800 rounded-lg text-white placeholder:text-neutral-600 focus:outline-none focus:border-[#F97316] resize-none"
          />
        </div>

        {/* Step 3: Tuning */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 rounded-lg bg-[#0A0B0D] border border-neutral-800">
          <div className="space-y-1">
            <div className="flex justify-between text-[11px] text-neutral-400">
              <span>Speed</span>
              <span className="font-mono text-neutral-200 tabular-nums">{speed.toFixed(2)}x</span>
            </div>
            <input
              type="range"
              aria-label="Cloned speech speed"
              min={0.75}
              max={1.25}
              step={0.05}
              value={speed}
              onChange={(e) => setSpeed(Number(e.target.value))}
              className="w-full accent-[#F97316] cursor-pointer"
            />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-[11px] text-neutral-400">
              <span>Cross-Fade</span>
              <span className="font-mono text-neutral-200 tabular-nums">
                {crossFadeDuration.toFixed(2)}s
              </span>
            </div>
            <input
              type="range"
              aria-label="Chunk cross-fade duration"
              min={0.05}
              max={0.35}
              step={0.05}
              value={crossFadeDuration}
              onChange={(e) => setCrossFadeDuration(Number(e.target.value))}
              className="w-full accent-[#F97316] cursor-pointer"
            />
          </div>

          <label className="flex items-center gap-2 text-xs text-neutral-300 cursor-pointer self-center">
            <input
              type="checkbox"
              checked={removeSilence}
              onChange={(e) => setRemoveSilence(e.target.checked)}
              className="accent-[#F97316]"
            />
            <span>Trim Long Silences</span>
          </label>
        </div>

        <p className="text-[11px] text-neutral-500 leading-relaxed">
          Synthesize live via <span className="font-mono text-neutral-400">SWivid/F5-TTS</span> or run the <span className="font-mono text-neutral-400">DayOne Studio - Trigger Kaggle F5-TTS Kernel</span> GitHub Workflow on free Kaggle GPU and click <strong className="text-neutral-300">Import Kaggle Pack (.json)</strong>.
        </p>

        {previewAudioUrl && (
          <div className="p-3 rounded-lg bg-emerald-950/20 border border-emerald-800/50 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-300">
              <Volume2 className="w-3.5 h-3.5" />
              <span>Preview: Scene {selectedSceneIndex + 1} Cloned Output</span>
            </div>
            <audio controls src={previewAudioUrl} className="w-full h-8" />
          </div>
        )}

        {error && (
          <div className="px-3 py-2.5 text-xs text-red-300 bg-red-950/40 border border-red-800/60 rounded-lg leading-relaxed">
            {error}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-neutral-800/80">
          <button
            type="button"
            onClick={onClose}
            disabled={isCloning}
            className="px-4 py-2 text-xs font-medium text-neutral-400 hover:text-white"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={() => runCloneSynthesis(true)}
            disabled={!sample || isRecording || isCloning}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-neutral-100 bg-neutral-800 hover:bg-neutral-700 disabled:opacity-50 border border-neutral-700 rounded-lg transition-colors"
          >
            {isCloning && cloneProgress?.includes('Scene') ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#F97316]" />
            ) : (
              <Volume2 className="w-3.5 h-3.5 text-[#F97316]" />
            )}
            <span>Test Scene {selectedSceneIndex + 1}</span>
          </button>

          <button
            type="button"
            onClick={() => runCloneSynthesis(false)}
            disabled={!sample || isRecording || isCloning}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-neutral-950 bg-[#F97316] hover:bg-[#FB923C] disabled:opacity-50 rounded-lg transition-colors"
          >
            {isCloning ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>{cloneProgress || 'Synthesizing...'}</span>
              </>
            ) : (
              <>
                <AudioWaveform className="w-3.5 h-3.5" />
                <span>Clone All {scenes.length} Scenes</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
