import { Download, Loader2 } from 'lucide-react';

export type WorkspaceTab = 'studio' | 'code' | 'templates' | 'workflow';

interface TopBarProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  onExportVideo: () => void;
  isExporting: boolean;
  exportProgress: number;
}

const NAV_ITEMS: { id: WorkspaceTab; label: string }[] = [
  { id: 'studio', label: 'Studio' },
  { id: 'code', label: 'Code Export' },
  { id: 'templates', label: 'Templates' },
  { id: 'workflow', label: 'Workflow' },
];

export function TopBar({
  activeTab,
  onSelectTab,
  onExportVideo,
  isExporting,
  exportProgress,
}: TopBarProps) {
  return (
    <header className="flex items-center justify-between gap-8 px-6 h-16 border-b border-neutral-800/90 bg-[#0A0B0D] shrink-0">
      <button
        type="button"
        onClick={() => onSelectTab('studio')}
        className="font-display text-lg font-semibold tracking-tight text-neutral-100 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316] rounded"
      >
        DayOne Studio
      </button>

      <nav aria-label="Primary" className="hidden md:flex items-center gap-7">
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`relative py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316] rounded ${
                isActive ? 'text-white' : 'text-neutral-400 hover:text-neutral-200'
              }`}
            >
              {item.label}
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 -bottom-[17px] h-[2px] bg-[#F97316]"
                />
              )}
            </button>
          );
        })}
      </nav>

      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={onExportVideo}
          disabled={isExporting}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-neutral-950 bg-[#F97316] hover:bg-[#FB923C] disabled:opacity-70 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          {isExporting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span className="tabular-nums">Rendering {Math.round(exportProgress * 100)}%</span>
            </>
          ) : (
            <>
              <Download className="w-4 h-4" />
              <span>Export Video</span>
            </>
          )}
        </button>
      </div>
    </header>
  );
}
