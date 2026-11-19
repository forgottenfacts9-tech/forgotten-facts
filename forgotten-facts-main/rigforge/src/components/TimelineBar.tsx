import React, { useRef } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Clipboard,
  Copy,
  Diamond,
  FlipHorizontal,
  Pause,
  Play,
  Repeat,
  Trash2,
} from 'lucide-react';
import { AnimationClip } from '../rig/types';

interface TimelineBarProps {
  clip: AnimationClip;
  currentFrame: number;
  isPlaying: boolean;
  playbackSpeed: number;
  hasClipboardPose: boolean;
  onTogglePlay: () => void;
  onSeekFrame: (frame: number) => void;
  onAddKeyframe: () => void;
  onDeleteKeyframe: () => void;
  onToggleLoop: () => void;
  onChangeSpeed: (speed: number) => void;
  onCopyPose: () => void;
  onPastePose: () => void;
  onMirrorPose: () => void;
  onStepKeyframe: (dir: -1 | 1) => void;
}

export const TimelineBar: React.FC<TimelineBarProps> = ({
  clip,
  currentFrame,
  isPlaying,
  playbackSpeed,
  hasClipboardPose,
  onTogglePlay,
  onSeekFrame,
  onAddKeyframe,
  onDeleteKeyframe,
  onToggleLoop,
  onChangeSpeed,
  onCopyPose,
  onPastePose,
  onMirrorPose,
  onStepKeyframe,
}) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const roundedFrame = Math.round(currentFrame);
  const hasKeyAtFrame = clip.keyframes.some((k) => k.frame === roundedFrame);

  const handleScrub = (clientX: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    onSeekFrame(Math.round(ratio * clip.totalFrames));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    handleScrub(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.buttons !== 1) return;
    handleScrub(e.clientX);
  };

  const tickStep = clip.totalFrames <= 36 ? 4 : 6;
  const ticks: number[] = [];
  for (let f = 0; f <= clip.totalFrames; f += tickStep) {
    ticks.push(f);
  }

  return (
    <section
      aria-label="Animation Timeline"
      className="h-44 shrink-0 flex flex-col bg-[#12151D] border-t border-[#232836] select-none"
    >
      {/* Transport Bar */}
      <div className="h-10 px-4 flex items-center justify-between gap-4 border-b border-[#1E2330]">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onStepKeyframe(-1)}
            title="Previous Keyframe"
            className="p-1.5 text-slate-400 hover:text-white rounded hover:bg-white/5 transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            title="Play / Pause (Space)"
            className="flex items-center gap-1.5 px-3 py-1 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-md transition-colors whitespace-nowrap"
          >
            {isPlaying ? (
              <>
                <Pause className="w-3.5 h-3.5" />
                <span>Pause</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" />
                <span>Play</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => onStepKeyframe(1)}
            title="Next Keyframe"
            className="p-1.5 text-slate-400 hover:text-white rounded hover:bg-white/5 transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onToggleLoop}
            title="Loop Playback"
            className={`p-1.5 rounded transition-colors ${
              clip.loop
                ? 'text-blue-400 bg-blue-500/15'
                : 'text-slate-500 hover:text-slate-300'
            }`}
          >
            <Repeat className="w-3.5 h-3.5" />
          </button>

          <span className="h-4 w-px bg-[#252B3B] mx-1" />

          <span className="font-mono tabular-nums text-xs text-slate-200">
            {String(roundedFrame).padStart(3, '0')}
            <span className="text-slate-500">
              {' '}
              / {String(clip.totalFrames).padStart(3, '0')}
            </span>
          </span>

          <span className="text-xs text-slate-500 font-mono tabular-nums hidden sm:inline">
            · {clip.fps} fps
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onAddKeyframe}
            title="Set Keyframe at Current Frame (K)"
            className={`flex items-center gap-1.5 px-2.5 py-1 text-xs rounded border transition-colors whitespace-nowrap ${
              hasKeyAtFrame
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-[#1A1E29] border-[#293042] text-slate-300 hover:text-white'
            }`}
          >
            <Diamond className="w-3 h-3" />
            <span>{hasKeyAtFrame ? 'Update Key' : 'Add Key'}</span>
          </button>

          <button
            type="button"
            onClick={onDeleteKeyframe}
            disabled={!hasKeyAtFrame || clip.keyframes.length <= 1}
            title="Delete Keyframe at Current Frame"
            className="p-1.5 text-slate-400 hover:text-rose-400 disabled:opacity-30 disabled:pointer-events-none rounded hover:bg-white/5 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>

          <span className="h-4 w-px bg-[#252B3B] mx-0.5" />

          <button
            type="button"
            onClick={onCopyPose}
            title="Copy Current Pose"
            className="flex items-center gap-1 px-2 py-1 text-xs text-slate-300 hover:text-white rounded hover:bg-white/5 transition-colors whitespace-nowrap"
          >
            <Copy className="w-3.5 h-3.5 text-slate-400" />
            <span className="hidden md:inline">Copy</span>
          </button>

          <button
            type="button"
            onClick={onPastePose}
            disabled={!hasClipboardPose}
            title="Paste Copied Pose"
            className="flex items-center gap-1 px-2 py-1 text-xs text-slate-300 hover:text-white disabled:opacity-30 disabled:pointer-events-none rounded hover:bg-white/5 transition-colors whitespace-nowrap"
          >
            <Clipboard className="w-3.5 h-3.5 text-slate-400" />
            <span className="hidden md:inline">Paste</span>
          </button>

          <button
            type="button"
            onClick={onMirrorPose}
            title="Mirror Pose Left / Right"
            className="flex items-center gap-1 px-2 py-1 text-xs text-slate-300 hover:text-white rounded hover:bg-white/5 transition-colors whitespace-nowrap"
          >
            <FlipHorizontal className="w-3.5 h-3.5 text-slate-400" />
            <span className="hidden md:inline">Mirror L/R</span>
          </button>

          <span className="h-4 w-px bg-[#252B3B] mx-0.5" />

          <div className="flex items-center gap-1 text-xs">
            {[0.5, 1, 1.5].map((spd) => (
              <button
                key={spd}
                type="button"
                onClick={() => onChangeSpeed(spd)}
                className={`px-1.5 py-0.5 font-mono tabular-nums text-[11px] rounded transition-colors ${
                  playbackSpeed === spd
                    ? 'bg-[#252C3D] text-slate-100 font-medium'
                    : 'text-slate-500 hover:text-slate-300'
                }`}
              >
                {spd}x
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Dope Sheet Scrubber */}
      <div className="flex-1 flex min-h-0">
        {/* Track Labels */}
        <div className="w-40 shrink-0 border-r border-[#1E2330] px-4 py-2 flex flex-col justify-between text-[11px] text-slate-400">
          <div className="font-medium text-slate-300 truncate">{clip.name}</div>
          <div>Full Body Keyframes</div>
          <div className="font-mono tabular-nums text-slate-500">
            {clip.keyframes.length} keys
          </div>
        </div>

        {/* Interactive Scrub Area */}
        <div className="flex-1 px-5 py-2 flex flex-col justify-center">
          <div
            ref={trackRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            className="relative h-20 bg-[#0D0F15] border border-[#222735] rounded-lg cursor-ew-resize overflow-hidden"
          >
            {/* Frame Ticks */}
            {ticks.map((f) => {
              const pct = (f / clip.totalFrames) * 100;
              return (
                <div
                  key={f}
                  style={{ left: `${pct}%` }}
                  className="absolute top-0 bottom-0 w-px bg-[#1D2230] pointer-events-none"
                >
                  <span className="absolute top-1 left-1 text-[10px] font-mono tabular-nums text-slate-500">
                    {f}
                  </span>
                </div>
              );
            })}

            {/* Center Track Line */}
            <div className="absolute left-0 right-0 top-1/2 h-px bg-[#262C3D] pointer-events-none" />

            {/* Keyframe Diamonds */}
            {clip.keyframes.map((kf) => {
              const pct = (kf.frame / clip.totalFrames) * 100;
              const isCurrent = kf.frame === roundedFrame;
              return (
                <button
                  key={kf.frame}
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onSeekFrame(kf.frame);
                  }}
                  style={{ left: `${pct}%` }}
                  title={`Keyframe at frame ${kf.frame}`}
                  className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 rotate-45 rounded-[2px] border transition-transform hover:scale-125 ${
                    isCurrent
                      ? 'bg-emerald-400 border-white scale-110'
                      : 'bg-amber-400/90 border-[#0D0F15]'
                  }`}
                />
              );
            })}

            {/* Playhead */}
            <div
              style={{
                left: `${(currentFrame / clip.totalFrames) * 100}%`,
              }}
              className="absolute top-0 bottom-0 w-0.5 bg-blue-500 pointer-events-none"
            >
              <div className="absolute top-0 -translate-x-1/2 w-2.5 h-2.5 bg-blue-500 rounded-b-sm" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
