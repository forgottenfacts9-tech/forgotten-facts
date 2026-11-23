import { useEffect, useState } from 'react';
import { Check, Copy, Download, Play } from 'lucide-react';
import type { ExportResolution, FilmProject } from '../types/film';
import {
  generateGitHubWorkflowYaml,
  generateRemotionCode,
  generateStandaloneHtmlCode,
} from '../engine/codeGenerator';

interface CodeWorkbenchProps {
  project: FilmProject;
  onApplyProjectJson: (updated: FilmProject) => void;
  onSwitchToStudio: () => void;
}

type CodeMode = 'json' | 'remotion' | 'html' | 'github';

export function CodeWorkbench({
  project,
  onApplyProjectJson,
  onSwitchToStudio,
}: CodeWorkbenchProps) {
  const [mode, setMode] = useState<CodeMode>('remotion');
  const [resolution, setResolution] = useState<ExportResolution>('4k');
  const [jsonDraft, setJsonDraft] = useState(() => JSON.stringify(project, null, 2));
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setJsonDraft(JSON.stringify(project, null, 2));
    setJsonError(null);
  }, [project]);

  const remotionCode = generateRemotionCode(project, resolution);
  const htmlCode = generateStandaloneHtmlCode(project);
  const githubYaml = generateGitHubWorkflowYaml(project, resolution);

  const activeText =
    mode === 'json'
      ? jsonDraft
      : mode === 'remotion'
      ? remotionCode
      : mode === 'github'
      ? githubYaml
      : htmlCode;

  const safeSlug =
    project.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'current-film';

  const handleCopy = async () => {
    await navigator.clipboard.writeText(activeText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownload = () => {
    const filename =
      mode === 'json'
        ? `${safeSlug}.json`
        : mode === 'remotion'
        ? 'DayOneFilm.tsx'
        : mode === 'github'
        ? 'render-film.yml'
        : 'dayone-film.html';
    const blob = new Blob([activeText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadFilmJson = () => {
    const blob = new Blob([jsonDraft], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safeSlug}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleApplyJson = () => {
    try {
      const parsed = JSON.parse(jsonDraft) as FilmProject;
      if (!parsed || !Array.isArray(parsed.scenes) || parsed.scenes.length === 0) {
        setJsonError('JSON must include a non-empty "scenes" array.');
        return;
      }
      setJsonError(null);
      onApplyProjectJson(parsed);
      onSwitchToStudio();
    } catch (err) {
      setJsonError(err instanceof Error ? err.message : 'Invalid JSON syntax.');
    }
  };

  const dimsLabel =
    project.aspectRatio === '9:16'
      ? resolution === '4k'
        ? '2160×3840'
        : '1080×1920'
      : resolution === '4k'
      ? '3840×2160'
      : '1920×1080';

  return (
    <div className="max-w-[1200px] mx-auto w-full space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-white">
            Programmatic Code & 4K Remotion Export
          </h1>
          <p className="mt-1 text-sm text-neutral-400">
            Includes all 6 animated SVG vector scenes, custom SVG character support, 35mm film
            grain, and {dimsLabel} resolution config.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-neutral-200 bg-[#14171D] hover:bg-neutral-800 border border-neutral-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#F97316]" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied' : 'Copy Code'}</span>
          </button>

          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-neutral-950 bg-[#F97316] hover:bg-[#FB923C] rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>
              Download{' '}
              {mode === 'json'
                ? '.json'
                : mode === 'remotion'
                ? 'DayOneFilm.tsx'
                : mode === 'github'
                ? 'render-film.yml'
                : '.html'}
            </span>
          </button>
        </div>
      </div>

      {/* Mode Switcher + Resolution Switch */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-800/80 pb-3">
        <div className="flex items-center gap-1 p-1 bg-[#12151B] border border-neutral-800 rounded-lg overflow-x-auto">
          {(
            [
              { id: 'remotion', label: 'Remotion (DayOneFilm.tsx)' },
              { id: 'github', label: 'GitHub Workflow (.yml)' },
              { id: 'json', label: 'Editable Scene JSON' },
              { id: 'html', label: 'Standalone HTML5 Canvas' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMode(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                mode === tab.id
                  ? 'bg-neutral-800 text-white'
                  : 'text-neutral-400 hover:text-neutral-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3">
          {(mode === 'remotion' || mode === 'github') && (
            <div className="flex items-center gap-1 p-1 bg-[#12151B] border border-neutral-800 rounded-lg">
              {(['1080p', '4k'] as ExportResolution[]).map((res) => (
                <button
                  key={res}
                  type="button"
                  onClick={() => setResolution(res)}
                  className={`px-2.5 py-1 text-xs font-mono uppercase rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    resolution === res
                      ? 'bg-[#F97316] text-neutral-950 font-semibold'
                      : 'text-neutral-400 hover:text-neutral-200'
                  }`}
                >
                  {res === '4k' ? '4K UHD' : '1080p'}
                </button>
              ))}
            </div>
          )}

          {mode === 'github' && (
            <button
              type="button"
              onClick={handleDownloadFilmJson}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-neutral-200 bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5 text-[#F97316]" />
              <span>Download films/{safeSlug}.json</span>
            </button>
          )}

          {mode === 'json' && (
            <button
              type="button"
              onClick={handleApplyJson}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Play className="w-3.5 h-3.5 text-[#F97316]" />
              <span>Apply JSON & Preview</span>
            </button>
          )}
        </div>
      </div>

      {mode === 'github' && (
        <div className="px-4 py-3 text-xs text-neutral-300 bg-[#11141A] border border-neutral-800 rounded-lg leading-relaxed">
          এই প্রজেক্টে <span className="font-mono text-white">.github/workflows/render-film.yml</span>{' '}
          এবং <span className="font-mono text-white">.github/workflows/ai-autopilot-film.yml</span>{' '}
          যুক্ত করা আছে। আপনার প্রজেক্টের JSON (<span className="font-mono text-[#F97316]">films/{safeSlug}.json</span>)
          রিপোতে পুশ করলে বা GitHub Actions ট্যাব থেকে <strong className="text-white">Run workflow</strong>{' '}
          চাপলে ক্লাউডেই ফুল MP4 রেন্ডার হয়ে Artifact হিসেবে ডাউনলোডের জন্য তৈরি হবে।
        </div>
      )}

      {jsonError && mode === 'json' && (
        <div className="px-4 py-2.5 text-xs text-red-300 bg-red-950/40 border border-red-800/60 rounded-lg">
          Syntax error: {jsonError}
        </div>
      )}

      <div className="bg-[#0D0F13] border border-neutral-800/90 rounded-xl overflow-hidden">
        {mode === 'json' ? (
          <textarea
            aria-label="Editable film project JSON"
            value={jsonDraft}
            onChange={(e) => setJsonDraft(e.target.value)}
            spellCheck={false}
            className="w-full h-[540px] p-5 bg-transparent font-mono text-xs leading-6 text-neutral-200 focus:outline-none resize-y"
          />
        ) : (
          <pre className="w-full h-[540px] p-5 overflow-auto font-mono text-xs leading-6 text-neutral-200">
            <code>{activeText}</code>
          </pre>
        )}
      </div>
    </div>
  );
}
