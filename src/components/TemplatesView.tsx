import { Play } from 'lucide-react';
import { FILM_PRESETS } from '../data/presets';
import { ARCHETYPE_LABELS, type FilmProject } from '../types/film';
import { getTotalDuration } from '../engine/canvasRenderer';

interface TemplatesViewProps {
  activeProjectId: string;
  onSelectPreset: (preset: FilmProject) => void;
}

export function TemplatesView({ activeProjectId, onSelectPreset }: TemplatesViewProps) {
  return (
    <div className="max-w-[1200px] mx-auto w-full space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold text-white">
          Starter Film Templates
        </h1>
        <p className="mt-1 text-sm text-neutral-400">
          Load a complete animated short film structure into the Studio, customize its code or
          scenes, and export directly.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {FILM_PRESETS.map((preset) => {
          const isSelected = preset.id === activeProjectId;
          const totalSec = getTotalDuration(preset);

          return (
            <div
              key={preset.id}
              className={`flex flex-col justify-between p-6 rounded-xl border bg-[#0D0F13] transition-colors ${
                isSelected ? 'border-[#F97316]' : 'border-neutral-800/80 hover:border-neutral-700'
              }`}
            >
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-xs text-neutral-400 font-mono tabular-nums">
                  <span>{preset.aspectRatio}</span>
                  <span aria-hidden="true">·</span>
                  <span>{preset.fps} fps</span>
                  <span aria-hidden="true">·</span>
                  <span>{totalSec}s</span>
                </div>

                <div className="flex items-center gap-2.5">
                  <span
                    className="w-3 h-3 rounded-sm shrink-0"
                    style={{ backgroundColor: preset.accentColor }}
                    aria-hidden="true"
                  />
                  <h2 className="font-display text-lg font-semibold text-white">
                    {preset.title}
                  </h2>
                </div>

                <ul className="space-y-2 text-xs text-neutral-400 border-t border-neutral-800/70 pt-4">
                  {preset.scenes.map((scene, idx) => (
                    <li key={scene.id} className="flex items-baseline gap-2">
                      <span className="font-mono tabular-nums text-neutral-600">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span className="text-neutral-300 truncate">{scene.headline}</span>
                    </li>
                  ))}
                </ul>

                <p className="text-xs text-neutral-500">
                  Visuals: {preset.scenes.map((s) => ARCHETYPE_LABELS[s.archetype]).slice(0, 2).join(', ')}
                </p>
              </div>

              <button
                type="button"
                onClick={() => onSelectPreset(structuredClone(preset))}
                className="mt-6 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-neutral-800 hover:bg-[#F97316] hover:text-neutral-950 rounded-lg transition-colors whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Load into Studio</span>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
