import React, { useState } from 'react';
import { Loader2, Wand2, X } from 'lucide-react';
import { STORY_FORMAT_LABELS, type AspectRatio, type FilmProject, type StoryFormat } from '../types/film';

interface AiDirectorModalProps {
  isOpen: boolean;
  defaultAspectRatio: AspectRatio;
  onClose: () => void;
  onGenerated: (project: FilmProject) => void;
}

export function AiDirectorModal({ isOpen, defaultAspectRatio, onClose, onGenerated }: AiDirectorModalProps) {
  const [topic, setTopic] = useState('');
  const [personalAngle, setPersonalAngle] = useState('');
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>(defaultAspectRatio);
  const [language, setLanguage] = useState<'English' | 'Bengali'>('English');
  const [sceneCount, setSceneCount] = useState(12);
  const [storyFormat, setStoryFormat] = useState<StoryFormat>('story_parable');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) { setError('Please enter a film topic or psychological theme.'); return; }
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/generate-film', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic: topic.trim(), personalAngle: personalAngle.trim(), aspectRatio, sceneCount, language, storyFormat }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Generation failed.');
      onGenerated(data as FilmProject);
      setTopic('');
      setPersonalAngle('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not generate the film JSON.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="ai-director-title" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
      <div className="w-full max-w-xl max-h-[92vh] overflow-y-auto bg-[#11141A] border border-neutral-800 rounded-xl p-6 space-y-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 id="ai-director-title" className="font-display text-lg font-semibold text-white">AI Story & Scene Director</h2>
          <button type="button" onClick={onClose} aria-label="Close dialog" className="p-1 text-neutral-400 hover:text-white rounded"><X className="w-5 h-5" /></button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="ai-topic" className="block text-xs font-medium text-neutral-300">Film Topic or Psychological Theme</label>
            <textarea id="ai-topic" rows={2} value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="e.g. Breaking phone addiction, or why discipline is built in silence" className="w-full px-3.5 py-2.5 text-sm bg-[#0A0B0D] border border-neutral-800 rounded-lg text-white placeholder:text-neutral-600 focus:outline-none focus:border-[#F97316] resize-none" />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="ai-personal-angle" className="block text-xs font-medium text-neutral-300">Your Personal Angle / Real Observation <span className="text-neutral-500 font-normal">(Optional)</span></label>
            <textarea id="ai-personal-angle" rows={2} value={personalAngle} onChange={(e) => setPersonalAngle(e.target.value)} placeholder="Add your real observation, point of view or experience. Gemini must not invent one." className="w-full px-3.5 py-2 text-xs bg-[#0A0B0D] border border-neutral-800 rounded-lg text-neutral-100 placeholder:text-neutral-600 focus:outline-none focus:border-[#F97316] resize-none" />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="ai-story-format" className="block text-xs font-medium text-neutral-400">Storytelling Structure</label>
            <select id="ai-story-format" value={storyFormat} onChange={(e) => setStoryFormat(e.target.value as StoryFormat)} className="w-full px-3 py-2 text-xs bg-[#0A0B0D] border border-neutral-800 rounded-lg text-neutral-200 focus:outline-none focus:border-[#F97316]">
              {Object.entries(STORY_FORMAT_LABELS).filter(([key]) => key !== 'socratic_dialogue').map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </div>

          <div className="rounded-lg border border-neutral-800 bg-[#0A0B0D] px-3 py-2.5 text-xs text-neutral-400">
            স্থায়ী Channel Identity: একই Hero Character এবং Cinema Noir Art Style প্রতিটি ভিডিওতে বজায় থাকবে। শুধু গল্প, Scene, Action, Camera ও Sound Design গল্প অনুযায়ী বদলাবে। কোনো Voice, Dialogue, Narration বা TTS থাকবে না।
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="ai-scenes" className="block text-xs font-medium text-neutral-400">Length</label>
              <select id="ai-scenes" value={sceneCount} onChange={(e) => setSceneCount(Number(e.target.value))} className="w-full px-2.5 py-2 text-xs font-mono bg-[#0A0B0D] border border-neutral-800 rounded-lg text-neutral-200 focus:outline-none focus:border-[#F97316]">
                <option value={4}>4 (~30s)</option><option value={6}>6 (~45s)</option><option value={12}>12 (~2m)</option><option value={18}>18 (~3m)</option><option value={24}>24 (~4–5m)</option><option value={40}>40 (~8m+)</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="ai-ratio" className="block text-xs font-medium text-neutral-400">Format</label>
              <select id="ai-ratio" value={aspectRatio} onChange={(e) => setAspectRatio(e.target.value as AspectRatio)} className="w-full px-2.5 py-2 text-xs bg-[#0A0B0D] border border-neutral-800 rounded-lg text-neutral-200 focus:outline-none focus:border-[#F97316]"><option value="16:9">16:9 YouTube</option><option value="9:16">9:16 Shorts</option></select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="ai-lang" className="block text-xs font-medium text-neutral-400">Language</label>
              <select id="ai-lang" value={language} onChange={(e) => setLanguage(e.target.value as 'English' | 'Bengali')} className="w-full px-2.5 py-2 text-xs bg-[#0A0B0D] border border-neutral-800 rounded-lg text-neutral-200 focus:outline-none focus:border-[#F97316]"><option value="English">English</option><option value="Bengali">Bengali</option></select>
            </div>
          </div>

          {error && <div className="px-3 py-2 text-xs text-red-300 bg-red-950/40 border border-red-800/60 rounded-lg">{error}</div>}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button type="button" onClick={onClose} className="px-4 py-2 text-xs font-medium text-neutral-300 hover:text-white bg-transparent border border-neutral-800 rounded-lg">Cancel</button>
            <button type="submit" disabled={isLoading} className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-neutral-950 bg-[#F97316] hover:bg-[#FB923C] disabled:opacity-60 rounded-lg transition-colors">
              {isLoading ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /><span>Writing {sceneCount} Scenes...</span></> : <><Wand2 className="w-3.5 h-3.5" /><span>Generate Film JSON</span></>}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
