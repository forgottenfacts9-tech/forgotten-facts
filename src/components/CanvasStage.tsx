import React, { useRef } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
  Wand2,
  Upload,
  X,
  Mic,
  Square,
  Youtube,
  ChevronLeft,
  ChevronRight,
  Loader2,
  AudioWaveform,
} from 'lucide-react';
import type { AspectRatio, CinemaFps, FilmProject } from '../types/film';
import { getSceneAtTime, getTotalDuration } from '../engine/canvasRenderer';

interface CanvasStageProps {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  project: FilmProject;
  selectedSceneIndex: number;
  currentTime: number;
  isPlaying: boolean;
  isMuted: boolean;
  voiceoverName: string | null;
  isGeneratingVoice: boolean;
  voiceProgress: string | null;
  isRecordingVoice: boolean;
  recordingSec: number;
  onTogglePlay: () => void;
  onRestart: () => void;
  onSeek: (timeSec: number) => void;
  onSelectScene: (index: number) => void;
  onToggleMute: () => void;
  onChangeAspectRatio: (ratio: AspectRatio) => void;
  onChangeFps: (fps: CinemaFps) => void;
  onOpenAiDirector: () => void;
  onOpenYouTubeKit: () => void;
  onToggleRecordVoice: () => void;
  onGenerateAiVoiceover: () => void;
  onOpenVoiceClone: () => void;
  onUploadVoiceover: (file: File) => void;
  onClearVoiceover: () => void;
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const d = Math.floor((sec % 1) * 10);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${d}`;
}

export function CanvasStage({
  canvasRef,
  project,
  selectedSceneIndex,
  currentTime,
  isPlaying,
  isMuted,
  voiceoverName,
  isGeneratingVoice,
  voiceProgress,
  isRecordingVoice,
  recordingSec,
  onTogglePlay,
  onRestart,
  onSeek,
  onSelectScene,
  onToggleMute,
  onChangeAspectRatio,
  onChangeFps,
  onOpenAiDirector,
  onOpenYouTubeKit,
  onToggleRecordVoice,
  onGenerateAiVoiceover,
  onOpenVoiceClone,
  onUploadVoiceover,
  onClearVoiceover,
}: CanvasStageProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const totalDuration = getTotalDuration(project);
  const { index: activeSceneIndex } = getSceneAtTime(project, currentTime);
  const prompterScene = project.scenes[Math.min(selectedSceneIndex, Math.max(0, project.scenes.length - 1))];

  const canvasW = project.aspectRatio === '9:16' ? 720 : 1280;
  const canvasH = project.aspectRatio === '9:16' ? 1280 : 720;

  return (
    <div className="flex flex-col flex-1 min-w-0 bg-[#0D0F13] border border-neutral-800/80 rounded-xl overflow-hidden">
      {/* Studio Toolbar above canvas */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-neutral-800/80 bg-[#12151B]">
        <div className="flex items-center gap-4 min-w-0">
          <span className="text-sm font-medium text-neutral-200 truncate">{project.title}</span>
          <span className="text-xs text-neutral-500 whitespace-nowrap hidden sm:inline tabular-nums">
            Scene {activeSceneIndex + 1} / {project.scenes.length}
          </span>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Aspect Ratio Switch */}
          <div className="flex items-center p-0.5 bg-[#0A0B0D] border border-neutral-800 rounded-lg">
            {(['16:9', '9:16'] as AspectRatio[]).map((ratio) => (
              <button
                key={ratio}
                type="button"
                onClick={() => onChangeAspectRatio(ratio)}
                className={`px-2.5 py-1 text-xs font-mono rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  project.aspectRatio === ratio
                    ? 'bg-neutral-800 text-white'
                    : 'text-neutral-400 hover:text-neutral-200'
                }`}
              >
                {ratio}
              </button>
            ))}
          </div>

          {/* Cinema FPS Switch */}
          <div className="flex items-center p-0.5 bg-[#0A0B0D] border border-neutral-800 rounded-lg">
            {([12, 24, 60] as CinemaFps[]).map((fps) => (
              <button
                key={fps}
                type="button"
                onClick={() => onChangeFps(fps)}
                className={`px-2 py-1 text-xs font-mono tabular-nums rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  project.fps === fps
                    ? 'bg-neutral-800 text-white'
                    : 'text-neutral-400 hover:text-neutral-200'
                }`}
              >
                {fps}fps
              </button>
            ))}
          </div>

          {/* AI Script & Scene Director */}
          <button
            type="button"
            onClick={onOpenAiDirector}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-neutral-100 bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Wand2 className="w-3.5 h-3.5 text-[#F97316]" />
            <span>Generate with AI</span>
          </button>

          {/* YouTube Monetization & SEO Kit */}
          <button
            type="button"
            onClick={onOpenYouTubeKit}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-neutral-100 bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Youtube className="w-3.5 h-3.5 text-red-400" />
            <span>YouTube Kit</span>
          </button>
        </div>
      </div>

      {/* Centered Cinema Stage */}
      <div className="flex-1 flex items-center justify-center p-4 sm:p-6 bg-[#07080A] min-h-[340px] lg:min-h-[460px]">
        <div
          className={`relative flex items-center justify-center border border-neutral-800/90 bg-black shadow-2xl overflow-hidden ${
            project.aspectRatio === '9:16'
              ? 'h-[440px] sm:h-[500px] aspect-[9/16]'
              : 'w-full max-w-[820px] aspect-video'
          }`}
        >
          <canvas
            ref={canvasRef}
            width={canvasW}
            height={canvasH}
            onClick={onTogglePlay}
            className="w-full h-full object-contain cursor-pointer"
          />
        </div>
      </div>

      {/* Transport & Scrubber Bar */}
      <div className="px-4 py-3 border-t border-neutral-800/80 bg-[#12151B] space-y-2.5">
        <div className="flex items-center gap-3">
          <span className="text-xs font-mono tabular-nums text-neutral-300 w-16 shrink-0">
            {formatTime(currentTime)}
          </span>
          <input
            type="range"
            aria-label="Timeline scrubber"
            min={0}
            max={totalDuration}
            step={0.05}
            value={Math.min(currentTime, totalDuration)}
            onChange={(e) => onSeek(Number(e.target.value))}
            className="flex-1 accent-[#F97316] cursor-pointer h-1.5 bg-neutral-800 rounded-lg"
          />
          <span className="text-xs font-mono tabular-nums text-neutral-500 w-16 text-right shrink-0">
            {formatTime(totalDuration)}
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onTogglePlay}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{isPlaying ? 'Pause' : 'Play'}</span>
            </button>

            <button
              type="button"
              onClick={onRestart}
              aria-label="Restart from beginning"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-neutral-300 hover:text-white bg-transparent hover:bg-neutral-800 border border-neutral-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restart</span>
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-neutral-300 hover:text-white bg-transparent hover:bg-neutral-800 border border-neutral-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {isMuted ? (
                <VolumeX className="w-3.5 h-3.5 text-neutral-500" />
              ) : (
                <Volume2 className="w-3.5 h-3.5 text-[#F97316]" />
              )}
              <span>{isMuted ? 'Muted' : 'Audio On'}</span>
            </button>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={onToggleRecordVoice}
              disabled={isGeneratingVoice}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                isRecordingVoice
                  ? 'text-white bg-red-600/90 hover:bg-red-600 border-red-500'
                  : 'text-white bg-neutral-800 hover:bg-neutral-700 disabled:opacity-60 border-neutral-700'
              }`}
            >
              {isRecordingVoice ? (
                <>
                  <Square className="w-3 h-3 fill-current" />
                  <span className="tabular-nums">Stop Rec ({formatTime(recordingSec)})</span>
                </>
              ) : (
                <>
                  <Mic className="w-3.5 h-3.5 text-red-400" />
                  <span>Record Own Voice</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onGenerateAiVoiceover}
              disabled={isGeneratingVoice || isRecordingVoice}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-neutral-800 hover:bg-neutral-700 disabled:opacity-60 border border-neutral-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {isGeneratingVoice ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#F97316]" />
                  <span className="tabular-nums">{voiceProgress || 'Synthesizing Voice...'}</span>
                </>
              ) : (
                <>
                  <Mic className="w-3.5 h-3.5 text-[#F97316]" />
                  <span>AI Voice</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenVoiceClone}
              disabled={isGeneratingVoice || isRecordingVoice}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-neutral-800 hover:bg-neutral-700 disabled:opacity-60 border border-neutral-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <AudioWaveform className="w-3.5 h-3.5 text-emerald-400" />
              <span>Clone Voice (F5-TTS)</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onUploadVoiceover(file);
                e.target.value = '';
              }}
            />

            {voiceoverName ? (
              <div className="flex items-center gap-2 px-3 py-1.5 text-xs text-neutral-300 bg-[#0A0B0D] border border-neutral-800 rounded-lg">
                <span className="truncate max-w-[140px]">{voiceoverName}</span>
                <button
                  type="button"
                  onClick={onClearVoiceover}
                  aria-label="Remove voiceover audio"
                  className="text-neutral-500 hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-neutral-300 hover:text-white bg-transparent hover:bg-neutral-800 border border-neutral-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Upload Audio</span>
              </button>
            )}
          </div>
        </div>

        {isRecordingVoice && prompterScene && (
          <div className="flex items-center justify-between gap-3 p-3 bg-[#0A0B0D] border border-red-500/40 rounded-lg">
            <div className="min-w-0 space-y-0.5">
              <div className="text-[11px] font-mono uppercase tracking-wider text-red-400 tabular-nums">
                Teleprompter · Scene {selectedSceneIndex + 1}/{project.scenes.length}
              </div>
              <p className="text-xs sm:text-sm text-neutral-100 leading-relaxed">
                {prompterScene.narration || prompterScene.headline}
              </p>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => onSelectScene(Math.max(0, selectedSceneIndex - 1))}
                disabled={selectedSceneIndex === 0}
                aria-label="Previous scene script"
                className="p-1.5 text-neutral-400 hover:text-white disabled:opacity-30 bg-neutral-900 border border-neutral-800 rounded"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  onSelectScene(Math.min(project.scenes.length - 1, selectedSceneIndex + 1))
                }
                disabled={selectedSceneIndex >= project.scenes.length - 1}
                aria-label="Next scene script"
                className="p-1.5 text-neutral-400 hover:text-white disabled:opacity-30 bg-neutral-900 border border-neutral-800 rounded"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
