import React, { useState } from 'react';
import { Loader2, Wand2, X } from 'lucide-react';
import {
  AI_VOICE_LABELS,
  CHARACTER_STYLE_LABELS,
  STORY_FORMAT_LABELS,
  VISUAL_THEME_LABELS,
  type AspectRatio,
  type CharacterStyle,
  type FilmProject,
  type StoryFormat,
  type VisualTheme,
} from '../types/film';

interface AiDirectorModalProps {
  isOpen: boolean;
  defaultAspectRatio: AspectRatio;
  defaultCharacterStyle: CharacterStyle;
  onClose: () => void;
  onGenerated: (project: FilmProject) => void;
}

export function AiDirectorModal({
  isOpen,
  defaultAspectRatio,
  defaultCharacterStyle,
  onClose,
  onGenerated,
}: AiDirectorModalProps) {
  const [topic, setTopic] = useState('');
  const [personalAngle, setPersonalAngle] = useState('');
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>(defaultAspectRatio);
  const [language, setLanguage] = useState<'English' | 'Bengali'>('English');
  const [sceneCount, setSceneCount] = useState(12);
  const [storyFormat, setStoryFormat] = useState<StoryFormat>('story_parable');
  const [visualTheme, setVisualTheme] = useState<VisualTheme | 'auto'>('auto');
  const [characterStyle, setCharacterStyle] = useState<CharacterStyle | 'auto'>(
    defaultCharacterStyle || 'auto'
  );
  const [aiVoiceName, setAiVoiceName] = useState<string>('auto');
  const [rotateStyles, setRotateStyles] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) {
      setError('Please enter a topic or psychological theme.');
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/generate-film', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: topic.trim(),
          personalAngle: personalAngle.trim(),
          aspectRatio,
          sceneCount,
          language,
          storyFormat,
          visualTheme,
          characterStyle,
          aiVoiceName,
          rotateStyles,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Generation failed.');
      }

      onGenerated(data as FilmProject);
      setTopic('');
      setPersonalAngle('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not generate script.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-director-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
    >
      <div className="w-full max-w-xl max-h-[92vh] overflow-y-auto bg-[#11141A] border border-neutral-800 rounded-xl p-6 space-y-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 id="ai-director-title" className="font-display text-lg font-semibold text-white">
            AI Script & Scene Director
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1 text-neutral-400 hover:text-white rounded"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="ai-topic" className="block text-xs font-medium text-neutral-300">
              Film Topic or Psychological Theme
            </label>
            <textarea
              id="ai-topic"
              rows={2}
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g. Moving in silence while nobody believes in you, or Breaking phone addiction"
              className="w-full px-3.5 py-2.5 text-sm bg-[#0A0B0D] border border-neutral-800 rounded-lg text-white placeholder:text-neutral-600 focus:outline-none focus:border-[#F97316] resize-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="ai-personal-angle" className="block text-xs font-medium text-neutral-300">
              Your Personal Angle / Real Story{' '}
              <span className="text-neutral-500 font-normal">(Prevents generic AI scripts)</span>
            </label>
            <textarea
              id="ai-personal-angle"
              rows={2}
              value={personalAngle}
              onChange={(e) => setPersonalAngle(e.target.value)}
              placeholder="Optional: Add a real experience, contrarian opinion, or observation from your own life..."
              className="w-full px-3.5 py-2 text-xs bg-[#0A0B0D] border border-neutral-800 rounded-lg text-neutral-100 placeholder:text-neutral-600 focus:outline-none focus:border-[#F97316] resize-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="ai-story-format" className="block text-xs font-medium text-neutral-400">
                Storytelling Structure
              </label>
              <select
                id="ai-story-format"
                value={storyFormat}
                onChange={(e) => setStoryFormat(e.target.value as StoryFormat)}
                className="w-full px-3 py-2 text-xs bg-[#0A0B0D] border border-neutral-800 rounded-lg text-neutral-200 focus:outline-none focus:border-[#F97316]"
              >
                {Object.entries(STORY_FORMAT_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="ai-visual-theme" className="block text-xs font-medium text-neutral-400">
                Canvas Visual Theme
              </label>
              <select
                id="ai-visual-theme"
                value={visualTheme}
                onChange={(e) => setVisualTheme(e.target.value as VisualTheme | 'auto')}
                className="w-full px-3 py-2 text-xs bg-[#0A0B0D] border border-neutral-800 rounded-lg text-neutral-200 focus:outline-none focus:border-[#F97316]"
              >
                <option value="auto">Auto (Match Topic Mood)</option>
                {Object.entries(VISUAL_THEME_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="ai-char" className="block text-xs font-medium text-neutral-400">
                Character Archetype
              </label>
              <select
                id="ai-char"
                value={characterStyle}
                onChange={(e) => setCharacterStyle(e.target.value as CharacterStyle | 'auto')}
                className="w-full px-3 py-2 text-xs bg-[#0A0B0D] border border-neutral-800 rounded-lg text-neutral-200 focus:outline-none focus:border-[#F97316]"
              >
                <option value="auto">Auto (Vary per Film)</option>
                {Object.entries(CHARACTER_STYLE_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="ai-voice" className="block text-xs font-medium text-neutral-400">
                Lead Voice Persona
              </label>
              <select
                id="ai-voice"
                value={aiVoiceName}
                onChange={(e) => setAiVoiceName(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-[#0A0B0D] border border-neutral-800 rounded-lg text-neutral-200 focus:outline-none focus:border-[#F97316]"
              >
                <option value="auto">Auto (Best Voice Match)</option>
                {Object.entries(AI_VOICE_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="ai-scenes" className="block text-xs font-medium text-neutral-400">
                Length
              </label>
              <select
                id="ai-scenes"
                value={sceneCount}
                onChange={(e) => setSceneCount(Number(e.target.value))}
                className="w-full px-2.5 py-2 text-xs font-mono bg-[#0A0B0D] border border-neutral-800 rounded-lg text-neutral-200 focus:outline-none focus:border-[#F97316]"
              >
                <option value={4}>4 (~30s)</option>
                <option value={6}>6 (~45s)</option>
                <option value={12}>12 (~2m)</option>
                <option value={18}>18 (~3m)</option>
                <option value={24}>24 (~4–5m)</option>
                <option value={40}>40 (~8m+)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="ai-ratio" className="block text-xs font-medium text-neutral-400">
                Format
              </label>
              <select
                id="ai-ratio"
                value={aspectRatio}
                onChange={(e) => setAspectRatio(e.target.value as AspectRatio)}
                className="w-full px-2.5 py-2 text-xs bg-[#0A0B0D] border border-neutral-800 rounded-lg text-neutral-200 focus:outline-none focus:border-[#F97316]"
              >
                <option value="16:9">16:9 YouTube</option>
                <option value="9:16">9:16 Shorts</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="ai-lang" className="block text-xs font-medium text-neutral-400">
                Language
              </label>
              <select
                id="ai-lang"
                value={language}
                onChange={(e) => setLanguage(e.target.value as 'English' | 'Bengali')}
                className="w-full px-2.5 py-2 text-xs bg-[#0A0B0D] border border-neutral-800 rounded-lg text-neutral-200 focus:outline-none focus:border-[#F97316]"
              >
                <option value="English">English</option>
                <option value="Bengali">Bengali</option>
              </select>
            </div>
          </div>

          <label className="flex items-center justify-between gap-3 px-3 py-2.5 bg-[#0A0B0D] border border-neutral-800 rounded-lg cursor-pointer">
            <div className="space-y-0.5">
              <span className="block text-xs font-medium text-neutral-200">
                Rotate Characters &amp; Visual Styles Inside Film
              </span>
              <span className="block text-[11px] text-neutral-500">
                Mixes Comic Hoodie sprites, Ink Sketch, Detective &amp; theme changes across scenes
              </span>
            </div>
            <input
              type="checkbox"
              checked={rotateStyles}
              onChange={(e) => setRotateStyles(e.target.checked)}
              className="w-4 h-4 accent-[#F97316] rounded cursor-pointer shrink-0"
            />
          </label>

          {error && (
            <div className="px-3 py-2 text-xs text-red-300 bg-red-950/40 border border-red-800/60 rounded-lg">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-neutral-300 hover:text-white bg-transparent border border-neutral-800 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-neutral-950 bg-[#F97316] hover:bg-[#FB923C] disabled:opacity-60 rounded-lg transition-colors"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Writing {sceneCount} Scenes...</span>
                </>
              ) : (
                <>
                  <Wand2 className="w-3.5 h-3.5" />
                  <span>Generate Draft</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
