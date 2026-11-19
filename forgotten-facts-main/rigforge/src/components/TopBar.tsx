import React, { useRef } from 'react';
import { Download, RotateCcw, Upload } from 'lucide-react';
import { StudioMode } from '../rig/types';

interface TopBarProps {
  mode: StudioMode;
  onModeChange: (mode: StudioMode) => void;
  onResetPose: () => void;
  onUploadImage: (file: File) => void;
  onOpenExport: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  mode,
  onModeChange,
  onResetPose,
  onUploadImage,
  onOpenExport,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const modes: { id: StudioMode; label: string }[] = [
    { id: 'pose', label: 'Pose & IK' },
    { id: 'animate', label: 'Animate' },
    { id: 'edit_rig', label: 'Edit Rig' },
  ];

  return (
    <header className="h-13 shrink-0 flex items-center justify-between gap-8 px-5 bg-[#12151D] border-b border-[#232836]">
      {/* Zone 1: Single text element wordmark */}
      <span className="text-base font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0">
        RigForge
      </span>

      {/* Zone 2: Clean single-line mode controls & actions */}
      <nav className="flex items-center gap-6 min-w-0">
        <div
          className="flex items-center gap-1 p-1 bg-[#1A1E29] border border-[#262C3B] rounded-lg"
          role="tablist"
          aria-label="Studio Mode"
        >
          {modes.map((m) => {
            const active = mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onModeChange(m.id)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                  active
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
                }`}
              >
                {m.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onResetPose}
          className="flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-white transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded px-1.5 py-1"
        >
          <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
          <span>Reset Pose</span>
        </button>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-white transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded px-1.5 py-1"
        >
          <Upload className="w-3.5 h-3.5 text-slate-400" />
          <span>Upload Sprite</span>
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/webp,image/jpeg"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onUploadImage(file);
            e.target.value = '';
          }}
        />
      </nav>

      {/* Zone 3: Primary CTA */}
      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={onOpenExport}
          className="flex items-center gap-2 px-4 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export</span>
        </button>
      </div>
    </header>
  );
};
