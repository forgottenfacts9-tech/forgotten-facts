import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  AlertCircle,
  Download,
  Copy,
  Check,
  Loader2,
  Sparkles,
  X,
} from 'lucide-react';
import {
  CHARACTER_STYLE_LABELS,
  STORY_FORMAT_LABELS,
  VISUAL_THEME_LABELS,
  type FilmProject,
} from '../types/film';
import { generateThumbnailDataUrl, getTotalDuration } from '../engine/canvasRenderer';

export type VoiceSourceType = 'none' | 'human' | 'cloned' | 'ai';

interface YouTubeKitModalProps {
  isOpen: boolean;
  project: FilmProject;
  selectedSceneIndex: number;
  voiceSourceType: VoiceSourceType;
  humanEditCount: number;
  onClose: () => void;
}

interface SeoMetadata {
  titles: string[];
  description: string;
  pinnedComment: string;
  tags: string[];
}

function formatChapterTime(totalSec: number): string {
  const mins = Math.floor(totalSec / 60);
  const secs = Math.floor(totalSec % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function YouTubeKitModal({
  isOpen,
  project,
  selectedSceneIndex,
  voiceSourceType,
  humanEditCount,
  onClose,
}: YouTubeKitModalProps) {
  const [thumbSceneIdx, setThumbSceneIdx] = useState(selectedSceneIndex);
  const [thumbDataUrl, setThumbDataUrl] = useState('');
  const [seoLanguage, setSeoLanguage] = useState<'English' | 'Bengali'>('English');
  const [seoData, setSeoData] = useState<SeoMetadata | null>(null);
  const [isGeneratingSeo, setIsGeneratingSeo] = useState(false);
  const [seoError, setSeoError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setThumbSceneIdx(selectedSceneIndex);
  }, [isOpen, selectedSceneIndex]);

  useEffect(() => {
    if (!isOpen) return;
    const url = generateThumbnailDataUrl(project, thumbSceneIdx);
    setThumbDataUrl(url);
  }, [isOpen, project, thumbSceneIdx]);

  if (!isOpen) return null;

  const totalSec = getTotalDuration(project);
  const distinctArchetypes = new Set(project.scenes.map((s) => s.archetype)).size;
  const distinctBackgrounds = new Set(
    project.scenes.map((s) => s.background || s.archetype)
  ).size;
  const distinctLayouts = new Set(
    project.scenes.map((s) => s.layout || 'center_stage')
  ).size;
  const distinctDurations = new Set(project.scenes.map((s) => s.durationSec)).size;
  const hasConsecutiveRepeat = project.scenes.some(
    (s, idx) =>
      idx > 0 &&
      (s.archetype === project.scenes[idx - 1].archetype ||
        (s.layout || 'center_stage') ===
          (project.scenes[idx - 1].layout || 'center_stage'))
  );
  const hasVariedPacing = project.scenes.length <= 1 || distinctDurations >= 2;
  const hasVisualUniqueness =
    distinctArchetypes >= 3 &&
    distinctBackgrounds >= Math.min(3, project.scenes.length) &&
    distinctLayouts >= 2 &&
    !hasConsecutiveRepeat;
  const hasWatermark = Boolean(project.watermarkText?.trim());
  const isShortsEligible = project.aspectRatio === '9:16' && totalSec <= 60;
  const isMidRollEligible = project.aspectRatio === '16:9' && totalSec >= 480;
  const distinctVoices = new Set(
    project.scenes.map((s) =>
      s.voiceOverride && s.voiceOverride !== 'auto'
        ? s.voiceOverride
        : project.aiVoiceName || 'Charon'
    )
  ).size;
  const distinctCharacters = new Set(
    project.scenes.map((s) =>
      s.characterStyleOverride && s.characterStyleOverride !== 'auto'
        ? s.characterStyleOverride
        : project.characterStyle || 'hoodie_hero'
    )
  ).size;
  const distinctThemes = new Set(
    project.scenes.map((s) =>
      s.visualThemeOverride && s.visualThemeOverride !== 'auto'
        ? s.visualThemeOverride
        : project.visualTheme || 'cinema_noir'
    )
  ).size;
  const hasMixedMediaVariety = distinctCharacters >= 2 || distinctThemes >= 2;
  const hasHumanCoAuthorship =
    humanEditCount > 0 ||
    voiceSourceType === 'human' ||
    voiceSourceType === 'cloned' ||
    Boolean(project.personalAngle?.trim());
  const activeVisualThemeLabel =
    VISUAL_THEME_LABELS[project.visualTheme || 'cinema_noir'];
  const activeCharStyleLabel =
    CHARACTER_STYLE_LABELS[project.characterStyle || 'hoodie_hero'];
  const activeStoryFormatLabel =
    STORY_FORMAT_LABELS[project.storyFormat || 'story_parable'];

  let chapterElapsed = 0;
  const chaptersText = project.scenes
    .map((s, idx) => {
      const stamp = formatChapterTime(chapterElapsed);
      chapterElapsed += s.durationSec;
      const label = s.headline.trim() || `Chapter ${idx + 1}`;
      return `${stamp} ${label}`;
    })
    .join('\n');

  const handleCopy = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
  };

  const handleDownloadThumbnail = () => {
    if (!thumbDataUrl) return;
    const a = document.createElement('a');
    a.href = thumbDataUrl;
    const safeName = project.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    a.download = `${safeName || 'dayone'}-thumbnail-1280x720.png`;
    a.click();
  };

  const handleGenerateSeo = async () => {
    setIsGeneratingSeo(true);
    setSeoError(null);
    try {
      const res = await fetch('/api/youtube-metadata', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: project.title,
          scenes: project.scenes.map((s) => ({
            headline: s.headline,
            durationSec: s.durationSec,
          })),
          language: seoLanguage,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to generate SEO pack.');
      }
      setSeoData(data as SeoMetadata);
    } catch (err) {
      setSeoError(err instanceof Error ? err.message : 'SEO generation failed.');
    } finally {
      setIsGeneratingSeo(false);
    }
  };

  const fullDescriptionWithChapters = seoData
    ? `${seoData.description}\n\nChapters:\n${chaptersText}`
    : `Chapters:\n${chaptersText}`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="yt-kit-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
    >
      <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto bg-[#11141A] border border-neutral-800 rounded-xl p-6 space-y-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-neutral-800/80 pb-4">
          <div>
            <h2 id="yt-kit-title" className="font-display text-lg font-semibold text-white">
              YouTube Monetization & Publishing Kit
            </h2>
            <p className="mt-0.5 text-xs text-neutral-400">
              Audit originality for YouTube Partner Program, export a 1280×720 thumbnail, and
              generate chapters & SEO metadata.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close YouTube kit"
            className="p-1.5 text-neutral-400 hover:text-white rounded"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Monetization Readiness Checklist */}
        <section className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-400">
            Monetization Readiness Audit
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-[#0A0B0D] border border-neutral-800">
              {voiceSourceType === 'human' || voiceSourceType === 'cloned' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle
                  className={`w-4 h-4 shrink-0 mt-0.5 ${
                    voiceSourceType === 'ai' ? 'text-amber-400' : 'text-neutral-500'
                  }`}
                />
              )}
              <div className="text-xs space-y-0.5">
                <div className="font-medium text-neutral-200">
                  {voiceSourceType === 'human'
                    ? 'Human Voiceover Loaded'
                    : voiceSourceType === 'cloned'
                    ? 'Cloned Personal Voice Loaded (F5-TTS)'
                    : voiceSourceType === 'ai'
                    ? 'AI Voiceover Loaded'
                    : 'No Voiceover Loaded'}
                </div>
                <p className="text-neutral-400 leading-relaxed">
                  {voiceSourceType === 'human'
                    ? 'Strongest YPP signal: authentic human voice narration.'
                    : voiceSourceType === 'cloned'
                    ? 'Your unique cloned voice cadence — pair with edited visuals & personal angle for strong originality.'
                    : voiceSourceType === 'ai'
                    ? 'Safe with unique visuals & script. Recording or cloning your own voice gives highest YPP safety.'
                    : 'Use Record Voice, Clone Voice (F5-TTS), or AI Voiceover before exporting.'}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-[#0A0B0D] border border-neutral-800">
              {hasVisualUniqueness ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              )}
              <div className="text-xs space-y-0.5">
                <div className="font-medium text-neutral-200 tabular-nums">
                  Anti-Template Visuals ({distinctBackgrounds} worlds · {distinctLayouts} framings)
                </div>
                <p className="text-neutral-400 leading-relaxed">
                  {hasVisualUniqueness
                    ? 'Non-repeating camera framings, backgrounds & metaphors protect against mass-produced flags.'
                    : 'Vary Background World and Camera Framing on consecutive scenes so cuts never look automated.'}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-[#0A0B0D] border border-neutral-800">
              {hasVariedPacing ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              )}
              <div className="text-xs space-y-0.5">
                <div className="font-medium text-neutral-200 tabular-nums">
                  {hasVariedPacing
                    ? `Human Pacing & Rubato Audio (${distinctDurations} beat lengths)`
                    : 'Uniform Scene Pacing Detected'}
                </div>
                <p className="text-neutral-400 leading-relaxed">
                  {hasVariedPacing
                    ? 'Organic timing & human-rubato soundtrack avoid robotic cadence signatures.'
                    : 'Mix shorter 5s hooks and longer 8s scenes so pacing does not look copy-pasted.'}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-[#0A0B0D] border border-neutral-800">
              {hasWatermark ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 text-neutral-500 shrink-0 mt-0.5" />
              )}
              <div className="text-xs space-y-0.5">
                <div className="font-medium text-neutral-200">
                  {hasWatermark ? `Channel Watermark: ${project.watermarkText}` : 'Channel Watermark Missing'}
                </div>
                <p className="text-neutral-400 leading-relaxed">
                  {hasWatermark
                    ? 'Brand identity embedded cleanly to deter re-uploads.'
                    : 'Add @YourChannel in Film Look to protect originality.'}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-[#0A0B0D] border border-neutral-800">
              {hasHumanCoAuthorship ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              )}
              <div className="text-xs space-y-0.5">
                <div className="font-medium text-neutral-200 tabular-nums">
                  {hasHumanCoAuthorship
                    ? `Human Co-Authored (${humanEditCount} edits${project.personalAngle ? ' + personal angle' : ''})`
                    : 'Unedited AI Draft Warning'}
                </div>
                <p className="text-neutral-400 leading-relaxed">
                  {hasHumanCoAuthorship
                    ? 'Manual script/visual edits or personal thesis detected — protects against zero-edit autopilot flags.'
                    : 'Edit at least 1 scene line, change character/theme, or record your own voice before exporting.'}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-[#0A0B0D] border border-neutral-800">
              {hasMixedMediaVariety ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              )}
              <div className="text-xs space-y-0.5">
                <div className="font-medium text-neutral-200 tabular-nums">
                  {hasMixedMediaVariety
                    ? `Mixed-Media Variety (${distinctCharacters} chars · ${distinctThemes} themes)`
                    : `Single Style: ${activeCharStyleLabel}`}
                </div>
                <p className="text-neutral-400 leading-relaxed">
                  {activeVisualThemeLabel} · {activeStoryFormatLabel} · {distinctVoices} voice{distinctVoices > 1 ? 's' : ''}. {hasMixedMediaVariety ? 'In-video character & theme rotation avoids repetitive looks.' : 'Vary Scene Character or Visual Theme in Scene Inspector to break monotony.'}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-[#0A0B0D] border border-neutral-800 sm:col-span-2">
              <CheckCircle2 className="w-4 h-4 text-[#F97316] shrink-0 mt-0.5" />
              <div className="text-xs space-y-0.5">
                <div className="font-medium text-neutral-200 tabular-nums">
                  {isShortsEligible
                    ? `Shorts Ready (${Math.round(totalSec)}s · 9:16)`
                    : isMidRollEligible
                    ? `Mid-Roll Ads Eligible (${formatChapterTime(totalSec)} · 16:9)`
                    : `Standard Video (${formatChapterTime(totalSec)} · ${project.aspectRatio})`}
                </div>
                <p className="text-neutral-400 leading-relaxed">
                  {isMidRollEligible
                    ? '8+ minute length unlocks mid-roll ads for higher RPM.'
                    : isShortsEligible
                    ? 'Ready for YouTube Shorts ad revenue pool.'
                    : 'Tip: Reach 8:00+ (16:9) for mid-roll ads, or keep <= 60s (9:16) for Shorts.'}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 1280x720 Thumbnail Generator */}
        <section className="space-y-3 pt-2 border-t border-neutral-800/80">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-400">
              Custom Thumbnail (1280×720 PNG)
            </h3>
            <div className="flex items-center gap-2">
              <select
                aria-label="Select scene for thumbnail"
                value={thumbSceneIdx}
                onChange={(e) => setThumbSceneIdx(Number(e.target.value))}
                className="px-2.5 py-1.5 text-xs bg-[#0A0B0D] border border-neutral-800 rounded-lg text-neutral-200 focus:outline-none focus:border-[#F97316]"
              >
                {project.scenes.map((s, idx) => (
                  <option key={s.id} value={idx}>
                    Scene {idx + 1}: {s.headline.slice(0, 26)}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleDownloadThumbnail}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-neutral-950 bg-[#F97316] hover:bg-[#FB923C] rounded-lg transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Thumbnail</span>
              </button>
            </div>
          </div>

          {thumbDataUrl && (
            <div className="rounded-lg overflow-hidden border border-neutral-800 bg-black aspect-video max-w-md">
              <img
                src={thumbDataUrl}
                alt="YouTube thumbnail preview"
                className="w-full h-full object-cover"
              />
            </div>
          )}
        </section>

        {/* AI SEO & Chapters */}
        <section className="space-y-3 pt-2 border-t border-neutral-800/80">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-400">
              YouTube Titles, Chapters & SEO Tags
            </h3>
            <div className="flex items-center gap-2">
              <select
                aria-label="SEO metadata language"
                value={seoLanguage}
                onChange={(e) => setSeoLanguage(e.target.value as 'English' | 'Bengali')}
                className="px-2.5 py-1.5 text-xs bg-[#0A0B0D] border border-neutral-800 rounded-lg text-neutral-200 focus:outline-none focus:border-[#F97316]"
              >
                <option value="English">English</option>
                <option value="Bengali">Bengali</option>
              </select>
              <button
                type="button"
                onClick={handleGenerateSeo}
                disabled={isGeneratingSeo}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-neutral-800 hover:bg-neutral-700 disabled:opacity-60 border border-neutral-700 rounded-lg transition-colors whitespace-nowrap"
              >
                {isGeneratingSeo ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#F97316]" />
                    <span>Generating SEO...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5 text-[#F97316]" />
                    <span>Generate AI SEO Pack</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {seoError && (
            <div className="px-3 py-2 text-xs text-red-300 bg-red-950/40 border border-red-800/60 rounded-lg">
              {seoError}
            </div>
          )}

          {seoData && (
            <div className="space-y-3">
              <div className="p-3 rounded-lg bg-[#0A0B0D] border border-neutral-800 space-y-2">
                <div className="text-xs font-medium text-neutral-300">Suggested Titles</div>
                {seoData.titles.map((title, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-2 text-xs text-neutral-100 py-1 border-b border-neutral-800/60 last:border-b-0"
                  >
                    <span>{title}</span>
                    <button
                      type="button"
                      onClick={() => handleCopy(`title-${idx}`, title)}
                      className="text-neutral-400 hover:text-white shrink-0"
                      aria-label="Copy title"
                    >
                      {copiedKey === `title-${idx}` ? (
                        <Check className="w-3.5 h-3.5 text-[#F97316]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                ))}
              </div>

              <div className="p-3 rounded-lg bg-[#0A0B0D] border border-neutral-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-neutral-300">
                    Description + Timestamp Chapters
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy('desc', fullDescriptionWithChapters)}
                    className="inline-flex items-center gap-1 text-[11px] text-neutral-400 hover:text-white"
                  >
                    {copiedKey === 'desc' ? (
                      <>
                        <Check className="w-3 h-3 text-[#F97316]" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>Copy Description</span>
                      </>
                    )}
                  </button>
                </div>
                <pre className="text-[11px] text-neutral-300 whitespace-pre-wrap font-sans leading-relaxed max-h-40 overflow-y-auto">
                  {fullDescriptionWithChapters}
                </pre>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 rounded-lg bg-[#0A0B0D] border border-neutral-800 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-neutral-300">Pinned Comment</span>
                    <button
                      type="button"
                      onClick={() => handleCopy('comment', seoData.pinnedComment)}
                      className="text-neutral-400 hover:text-white"
                      aria-label="Copy pinned comment"
                    >
                      {copiedKey === 'comment' ? (
                        <Check className="w-3.5 h-3.5 text-[#F97316]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                  <p className="text-xs text-neutral-300 leading-relaxed">
                    {seoData.pinnedComment}
                  </p>
                </div>

                <div className="p-3 rounded-lg bg-[#0A0B0D] border border-neutral-800 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-neutral-300">SEO Tags</span>
                    <button
                      type="button"
                      onClick={() => handleCopy('tags', seoData.tags.join(', '))}
                      className="text-neutral-400 hover:text-white"
                      aria-label="Copy tags"
                    >
                      {copiedKey === 'tags' ? (
                        <Check className="w-3.5 h-3.5 text-[#F97316]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                  <p className="text-xs text-neutral-400 leading-relaxed">
                    {seoData.tags.join(', ')}
                  </p>
                </div>
              </div>
            </div>
          )}

          {!seoData && (
            <div className="p-3 rounded-lg bg-[#0A0B0D] border border-neutral-800 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-neutral-300">
                  Auto-Calculated Timestamp Chapters
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy('chapters', chaptersText)}
                  className="inline-flex items-center gap-1 text-[11px] text-neutral-400 hover:text-white"
                >
                  {copiedKey === 'chapters' ? (
                    <>
                      <Check className="w-3 h-3 text-[#F97316]" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Copy Chapters</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="text-[11px] font-mono text-neutral-400 whitespace-pre-wrap max-h-28 overflow-y-auto">
                {chaptersText}
              </pre>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
