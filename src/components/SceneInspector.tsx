import { Plus, Trash2, ArrowUp, ArrowDown, X } from 'lucide-react';
import {
  KIT_CHARACTERS,
  KIT_FACES,
  KIT_FX,
  KIT_POSES,
  KIT_PROPS,
  KIT_SETS,
  type KitCharacter,
  type KitFace,
  type KitFx,
  type KitPose,
  type KitProp,
  type KitSet,
} from '../engine/storyKit';
import {
  ACCENT_PRESETS,
  AI_VOICE_LABELS,
  AI_VOICE_STYLE_LABELS,
  LAYOUT_LABELS,
  MUSIC_MOOD_LABELS,
  SFX_LABELS,
  TRANSITION_LABELS,
  VISUAL_THEME_LABELS,
  type AiVoiceName,
  type AiVoiceStyle,
  type CaptionFont,
  type FilmProject,
  type FilmScene,
  type MusicMood,
  type SceneLayout,
  type SceneTransition,
  type SfxCue,
  type VisualTheme,
} from '../types/film';

interface SceneInspectorProps {
  project: FilmProject;
  selectedSceneIndex: number;
  onSelectScene: (index: number) => void;
  onUpdateProject: (patch: Partial<FilmProject>) => void;
  onUpdateScene: (index: number, patch: Partial<FilmScene>) => void;
  onAddScene: () => void;
  onDeleteScene: (index: number) => void;
  onMoveScene: (index: number, direction: -1 | 1) => void;
}

export function SceneInspector({
  project,
  selectedSceneIndex,
  onSelectScene,
  onUpdateProject,
  onUpdateScene,
  onAddScene,
  onDeleteScene,
  onMoveScene,
}: SceneInspectorProps) {
  const safeIndex = Math.min(selectedSceneIndex, Math.max(0, project.scenes.length - 1));
  const scene = project.scenes[safeIndex];
  const updateKit = (patch: Partial<FilmScene['kit']>) =>
    onUpdateScene(safeIndex, { kit: { ...scene.kit, ...patch } });
  const selectCls =
    'w-full px-2.5 py-2 text-xs bg-[#12151B] border border-neutral-800 rounded-lg text-neutral-200 focus:outline-none focus:border-[#F97316]';
  const labelCls = 'block text-xs font-medium text-neutral-400';
  const pretty = (v: string) => v.replace(/_/g, ' ');

  return (
    <aside className="w-full lg:w-[390px] xl:w-[420px] shrink-0 flex flex-col gap-5 bg-[#0D0F13] border border-neutral-800/80 rounded-xl p-5 overflow-y-auto max-h-[calc(100vh-112px)]">
      {/* Scene Timeline List */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-sm font-semibold text-neutral-100">
            Scenes ({project.scenes.length})
          </h2>
          <button
            type="button"
            onClick={onAddScene}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-neutral-200 bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Scene</span>
          </button>
        </div>

        <div className="space-y-1.5">
          {project.scenes.map((item, idx) => {
            const isSelected = idx === safeIndex;
            return (
              <div
                key={item.id}
                className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border transition-colors ${
                  isSelected
                    ? 'bg-[#171B22] border-[#F97316]/70 text-white'
                    : 'bg-[#111419] border-neutral-800/80 text-neutral-400 hover:border-neutral-700 hover:text-neutral-200'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectScene(idx)}
                  className="flex-1 text-left min-w-0 focus-visible:outline-none"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono tabular-nums text-neutral-500">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="text-xs font-medium truncate">
                      {item.headline || 'Untitled Scene'}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-neutral-500">
                    <span className="truncate">{pretty(item.kit?.set || 'bedroom')} · {pretty(item.kit?.pose || 'stand')}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{item.durationSec}s</span>
                  </div>
                </button>

                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onMoveScene(idx, -1)}
                    disabled={idx === 0}
                    aria-label="Move scene up"
                    className="p-1 text-neutral-500 hover:text-neutral-200 disabled:opacity-30"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onMoveScene(idx, 1)}
                    disabled={idx === project.scenes.length - 1}
                    aria-label="Move scene down"
                    className="p-1 text-neutral-500 hover:text-neutral-200 disabled:opacity-30"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteScene(idx)}
                    disabled={project.scenes.length <= 1}
                    aria-label="Delete scene"
                    className="p-1 text-neutral-500 hover:text-red-400 disabled:opacity-30"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="h-px bg-neutral-800/80" />

      {/* Active Scene Properties */}
      {scene && (
        <div className="space-y-3.5">
          <h3 className="font-display text-sm font-semibold text-neutral-100">
            Scene {safeIndex + 1} Properties
          </h3>

          {/* Story Kit: every visual + animation comes from storyKit.ts */}
          <div className="p-3 bg-[#11141A] border border-neutral-800 rounded-lg space-y-3">
            <span className="block text-xs font-medium text-neutral-300">
              Story Kit &middot; set, character, pose &amp; fx
            </span>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label htmlFor="kit-set" className={labelCls}>Set ({KIT_SETS.length})</label>
                <select id="kit-set" value={scene.kit?.set || 'bedroom'} onChange={(e) => updateKit({ set: e.target.value as KitSet })} className={selectCls}>
                  {KIT_SETS.map((k) => (<option key={k} value={k}>{pretty(k)}</option>))}
                </select>
              </div>
              <div className="space-y-1">
                <label htmlFor="kit-pose" className={labelCls}>Pose ({KIT_POSES.length})</label>
                <select id="kit-pose" value={scene.kit?.pose || 'stand'} onChange={(e) => updateKit({ pose: e.target.value as KitPose })} className={selectCls}>
                  {KIT_POSES.map((k) => (<option key={k} value={k}>{pretty(k)}</option>))}
                </select>
              </div>
              <div className="space-y-1">
                <label htmlFor="kit-face" className={labelCls}>Face</label>
                <select id="kit-face" value={scene.kit?.face || ''} onChange={(e) => updateKit({ face: (e.target.value || undefined) as KitFace | undefined })} className={selectCls}>
                  <option value="">Pose default</option>
                  {KIT_FACES.map((k) => (<option key={k} value={k}>{pretty(k)}</option>))}
                </select>
              </div>
              <div className="space-y-1">
                <label htmlFor="kit-prop" className={labelCls}>Prop</label>
                <select id="kit-prop" value={scene.kit?.prop || ''} onChange={(e) => updateKit({ prop: (e.target.value || undefined) as KitProp | undefined })} className={selectCls}>
                  <option value="">Pose default</option>
                  {KIT_PROPS.map((k) => (<option key={k} value={k}>{pretty(k)}</option>))}
                </select>
              </div>
              <div className="space-y-1">
                <label htmlFor="kit-character" className={labelCls}>Character</label>
                <select id="kit-character" value={scene.kit?.character || project.character || 'hero'} onChange={(e) => updateKit({ character: e.target.value as KitCharacter })} className={selectCls}>
                  {KIT_CHARACTERS.map((k) => (<option key={k} value={k}>{k}</option>))}
                </select>
              </div>
              <div className="space-y-1">
                <span className={labelCls}>Position &amp; facing</span>
                <div className="flex items-center gap-1">
                  {(['left', 'center', 'right'] as const).map((dir) => (
                    <button
                      key={dir}
                      type="button"
                      onClick={() => updateKit({ pos: dir })}
                      className={`flex-1 px-2 py-2 text-[10px] capitalize rounded border transition-colors ${
                        (scene.kit?.pos || 'center') === dir
                          ? 'bg-neutral-800 text-white border-neutral-600'
                          : 'text-neutral-500 border-neutral-800 hover:text-neutral-300'
                      }`}
                    >
                      {dir}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => updateKit({ flip: !scene.kit?.flip })}
                    className={`px-2 py-2 text-[10px] rounded border transition-colors ${
                      scene.kit?.flip ? 'bg-neutral-800 text-white border-neutral-600' : 'text-neutral-500 border-neutral-800 hover:text-neutral-300'
                    }`}
                  >
                    Flip
                  </button>
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="kit-fx" className={labelCls}>Effects ({KIT_FX.length} available)</label>
              <select
                id="kit-fx"
                value=""
                onChange={(e) => {
                  const fx = e.target.value as KitFx;
                  if (fx && !(scene.kit?.fx || []).includes(fx)) updateKit({ fx: [...(scene.kit?.fx || []), fx] });
                }}
                className={selectCls}
              >
                <option value="">Add an effect…</option>
                {KIT_FX.filter((k) => !(scene.kit?.fx || []).includes(k)).map((k) => (
                  <option key={k} value={k}>{pretty(k)}</option>
                ))}
              </select>
              <div className="flex flex-wrap gap-1.5">
                {(scene.kit?.fx || []).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => updateKit({ fx: (scene.kit?.fx || []).filter((x) => x !== k) })}
                    className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] text-neutral-200 bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 rounded-full"
                  >
                    {pretty(k)}
                    <X className="w-2.5 h-2.5" />
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="scene-headline"
              className="block text-xs font-medium text-neutral-400"
            >
              Kinetic Headline
            </label>
            <textarea
              id="scene-headline"
              rows={2}
              value={scene.headline}
              onChange={(e) => onUpdateScene(safeIndex, { headline: e.target.value })}
              className="w-full px-3 py-2 text-xs bg-[#12151B] border border-neutral-800 rounded-lg text-neutral-100 focus:outline-none focus:border-[#F97316] resize-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label
                htmlFor="scene-highlight"
                className="block text-xs font-medium text-neutral-400"
              >
                Accent Word
              </label>
              <input
                id="scene-highlight"
                type="text"
                value={scene.highlightWord}
                onChange={(e) => onUpdateScene(safeIndex, { highlightWord: e.target.value })}
                placeholder="e.g. silence"
                className="w-full px-3 py-2 text-xs bg-[#12151B] border border-neutral-800 rounded-lg text-neutral-100 focus:outline-none focus:border-[#F97316]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="scene-duration"
                className="block text-xs font-medium text-neutral-400"
              >
                Duration (sec)
              </label>
              <input
                id="scene-duration"
                type="number"
                min={2}
                max={20}
                value={scene.durationSec}
                onChange={(e) =>
                  onUpdateScene(safeIndex, {
                    durationSec: Math.max(2, Math.min(20, Number(e.target.value) || 5)),
                  })
                }
                className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-[#12151B] border border-neutral-800 rounded-lg text-neutral-100 focus:outline-none focus:border-[#F97316]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="scene-subtext"
              className="block text-xs font-medium text-neutral-400"
            >
              Supporting Subtext
            </label>
            <input
              id="scene-subtext"
              type="text"
              value={scene.subtext}
              onChange={(e) => onUpdateScene(safeIndex, { subtext: e.target.value })}
              className="w-full px-3 py-2 text-xs bg-[#12151B] border border-neutral-800 rounded-lg text-neutral-100 focus:outline-none focus:border-[#F97316]"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="scene-narration"
                className="block text-xs font-medium text-neutral-400"
              >
                Voiceover Narration
              </label>
              <select
                aria-label="Scene voice override"
                value={scene.voiceOverride || 'auto'}
                onChange={(e) =>
                  onUpdateScene(safeIndex, {
                    voiceOverride: e.target.value as AiVoiceName | 'auto',
                  })
                }
                className="px-2 py-0.5 text-[11px] bg-[#12151B] border border-neutral-800 rounded text-neutral-300 focus:outline-none focus:border-[#F97316]"
              >
                <option value="auto">Voice: Auto ({project.aiVoiceName || 'Charon'})</option>
                {Object.entries(AI_VOICE_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <textarea
              id="scene-narration"
              rows={2}
              value={scene.narration}
              onChange={(e) => onUpdateScene(safeIndex, { narration: e.target.value })}
              placeholder="Spoken narration line for this scene..."
              className="w-full px-3 py-2 text-xs bg-[#12151B] border border-neutral-800 rounded-lg text-neutral-100 focus:outline-none focus:border-[#F97316] resize-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label
                htmlFor="scene-sfx"
                className="block text-xs font-medium text-neutral-400"
              >
                Transition SFX
              </label>
              <select
                id="scene-sfx"
                value={scene.sfxCue}
                onChange={(e) => onUpdateScene(safeIndex, { sfxCue: e.target.value as SfxCue })}
                className="w-full px-3 py-2 text-xs bg-[#12151B] border border-neutral-800 rounded-lg text-neutral-200 focus:outline-none focus:border-[#F97316]"
              >
                {Object.entries(SFX_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-neutral-400">Camera Motion</span>
              <div className="flex items-center p-0.5 bg-[#12151B] border border-neutral-800 rounded-lg">
                {(['in', 'out', 'static'] as const).map((zoom) => (
                  <button
                    key={zoom}
                    type="button"
                    onClick={() => onUpdateScene(safeIndex, { cameraZoom: zoom })}
                    className={`flex-1 py-1.5 text-xs capitalize rounded-md transition-colors ${
                      scene.cameraZoom === zoom
                        ? 'bg-neutral-800 text-white'
                        : 'text-neutral-500 hover:text-neutral-300'
                    }`}
                  >
                    {zoom}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label
                htmlFor="scene-layout"
                className="block text-xs font-medium text-neutral-400"
              >
                Camera Framing
              </label>
              <select
                id="scene-layout"
                value={scene.layout || 'center_stage'}
                onChange={(e) =>
                  onUpdateScene(safeIndex, { layout: e.target.value as SceneLayout })
                }
                className="w-full px-3 py-2 text-xs bg-[#12151B] border border-neutral-800 rounded-lg text-neutral-200 focus:outline-none focus:border-[#F97316]"
              >
                {Object.entries(LAYOUT_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="scene-transition"
                className="block text-xs font-medium text-neutral-400"
              >
                Cut Transition
              </label>
              <select
                id="scene-transition"
                value={scene.transition || 'dip_black'}
                onChange={(e) =>
                  onUpdateScene(safeIndex, { transition: e.target.value as SceneTransition })
                }
                className="w-full px-3 py-2 text-xs bg-[#12151B] border border-neutral-800 rounded-lg text-neutral-200 focus:outline-none focus:border-[#F97316]"
              >
                {Object.entries(TRANSITION_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 px-3 py-2 bg-[#12151B] border border-neutral-800 rounded-lg">
            <div className="space-y-0.5">
              <span className="block text-xs font-medium text-neutral-300">
                Scene Color Grade Shift
              </span>
              <span className="block text-[10px] text-neutral-500">
                {scene.accentOverride
                  ? `Custom (${scene.accentOverride})`
                  : 'Inheriting film accent'}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {scene.accentOverride && (
                <button
                  type="button"
                  onClick={() => onUpdateScene(safeIndex, { accentOverride: undefined })}
                  className="px-2 py-1 text-[10px] text-neutral-300 hover:text-white bg-neutral-800 hover:bg-neutral-700 rounded"
                >
                  Reset
                </button>
              )}
              <input
                type="color"
                aria-label="Scene accent color override"
                value={scene.accentOverride || project.accentColor}
                onChange={(e) => onUpdateScene(safeIndex, { accentOverride: e.target.value })}
                className="w-7 h-7 bg-transparent border border-neutral-700 rounded cursor-pointer"
              />
            </div>
          </div>
        </div>
      )}

      <div className="h-px bg-neutral-800/80" />

      {/* Global Visual & Audio Look */}
      <div className="space-y-3.5">
        <h3 className="font-display text-sm font-semibold text-neutral-100">Film Look</h3>

        <div className="space-y-1.5">
          <label htmlFor="film-title" className="block text-xs font-medium text-neutral-400">
            Film Title
          </label>
          <input
            id="film-title"
            type="text"
            value={project.title}
            onChange={(e) => onUpdateProject({ title: e.target.value })}
            className="w-full px-3 py-2 text-xs bg-[#12151B] border border-neutral-800 rounded-lg text-neutral-100 focus:outline-none focus:border-[#F97316]"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label htmlFor="film-visual-theme" className="block text-xs font-medium text-neutral-400">
              Visual Canvas Theme
            </label>
            <select
              id="film-visual-theme"
              value={project.visualTheme || 'cinema_noir'}
              onChange={(e) => onUpdateProject({ visualTheme: e.target.value as VisualTheme })}
              className="w-full px-2.5 py-2 text-xs bg-[#12151B] border border-neutral-800 rounded-lg text-neutral-200 focus:outline-none focus:border-[#F97316]"
            >
              {Object.entries(VISUAL_THEME_LABELS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="film-character" className="block text-xs font-medium text-neutral-400">
              Main Character (Story Kit)
            </label>
            <select
              id="film-character"
              value={project.character || 'hero'}
              onChange={(e) => onUpdateProject({ character: e.target.value as KitCharacter })}
              className="w-full px-2.5 py-2 text-xs bg-[#12151B] border border-neutral-800 rounded-lg text-neutral-200 focus:outline-none focus:border-[#F97316]"
            >
              {KIT_CHARACTERS.map((key) => (
                <option key={key} value={key}>
                  {key}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="block text-xs font-medium text-neutral-400">Accent Glow Color</span>
          <div className="flex items-center gap-2">
            {ACCENT_PRESETS.map((preset) => (
              <button
                key={preset.hex}
                type="button"
                title={preset.name}
                aria-label={preset.name}
                onClick={() => onUpdateProject({ accentColor: preset.hex })}
                className={`w-7 h-7 rounded-md border transition-transform ${
                  project.accentColor.toLowerCase() === preset.hex.toLowerCase()
                    ? 'border-white scale-105'
                    : 'border-neutral-700 opacity-75 hover:opacity-100'
                }`}
                style={{ backgroundColor: preset.hex }}
              />
            ))}
            <input
              type="color"
              aria-label="Custom accent color"
              value={project.accentColor}
              onChange={(e) => onUpdateProject({ accentColor: e.target.value })}
              className="w-7 h-7 bg-transparent border border-neutral-700 rounded cursor-pointer"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="film-music-mood" className="block text-xs font-medium text-neutral-400">
            Music Progression &amp; Mood
          </label>
          <select
            id="film-music-mood"
            value={project.musicMood || 'melancholic_am'}
            onChange={(e) => onUpdateProject({ musicMood: e.target.value as MusicMood })}
            className="w-full px-3 py-2 text-xs bg-[#12151B] border border-neutral-800 rounded-lg text-neutral-200 focus:outline-none focus:border-[#F97316]"
          >
            {Object.entries(MUSIC_MOOD_LABELS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div className="p-3 bg-[#11141A] border border-neutral-800 rounded-lg space-y-2.5">
          <span className="block text-xs font-medium text-neutral-300">
            Natural AI Voice Settings
          </span>
          <div className="space-y-1.5">
            <label htmlFor="ai-voice-name" className="block text-[11px] font-medium text-neutral-400">
              Voice Persona
            </label>
            <select
              id="ai-voice-name"
              value={project.aiVoiceName || 'Charon'}
              onChange={(e) => onUpdateProject({ aiVoiceName: e.target.value as AiVoiceName })}
              className="w-full px-2.5 py-1.5 text-[11px] bg-[#0A0B0D] border border-neutral-800 rounded-md text-neutral-200 focus:outline-none focus:border-[#F97316]"
            >
              {Object.entries(AI_VOICE_LABELS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="ai-voice-style" className="block text-[11px] font-medium text-neutral-400">
              Human Delivery Style
            </label>
            <select
              id="ai-voice-style"
              value={project.aiVoiceStyle || 'natural_human'}
              onChange={(e) => onUpdateProject({ aiVoiceStyle: e.target.value as AiVoiceStyle })}
              className="w-full px-2.5 py-1.5 text-[11px] bg-[#0A0B0D] border border-neutral-800 rounded-md text-neutral-200 focus:outline-none focus:border-[#F97316]"
            >
              {Object.entries(AI_VOICE_STYLE_LABELS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <label className="flex items-center justify-between gap-3 pt-0.5 cursor-pointer">
            <span className="text-[11px] font-medium text-neutral-400">
              Studio Mic Warmth EQ
            </span>
            <input
              type="checkbox"
              checked={project.voiceStudioWarmth !== false}
              onChange={(e) => onUpdateProject({ voiceStudioWarmth: e.target.checked })}
              className="w-3.5 h-3.5 accent-[#F97316] rounded cursor-pointer"
            />
          </label>
        </div>

        <div className="space-y-1.5">
          <span className="block text-xs font-medium text-neutral-400">Caption Font</span>
          <div className="flex items-center p-0.5 bg-[#12151B] border border-neutral-800 rounded-lg">
            {(
              [
                { id: 'outfit', label: 'Modern Sans' },
                { id: 'serif', label: 'Cinema Serif' },
                { id: 'mono', label: 'Typewriter' },
              ] as { id: CaptionFont; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onUpdateProject({ captionFont: opt.id })}
                className={`flex-1 py-1.5 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                  (project.captionFont || 'outfit') === opt.id
                    ? 'bg-neutral-800 text-white'
                    : 'text-neutral-500 hover:text-neutral-300'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="film-watermark" className="block text-xs font-medium text-neutral-400">
            Channel Watermark
          </label>
          <input
            id="film-watermark"
            type="text"
            value={project.watermarkText || ''}
            onChange={(e) => onUpdateProject({ watermarkText: e.target.value })}
            placeholder="@YourChannel"
            className="w-full px-3 py-2 text-xs bg-[#12151B] border border-neutral-800 rounded-lg text-neutral-100 placeholder:text-neutral-600 focus:outline-none focus:border-[#F97316]"
          />
        </div>

        <div className="flex items-center justify-between gap-4">
          <label htmlFor="grain-slider" className="text-xs font-medium text-neutral-400">
            35mm Grain ({Math.round(project.grainIntensity * 100)}%)
          </label>
          <input
            id="grain-slider"
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={project.grainIntensity}
            onChange={(e) => onUpdateProject({ grainIntensity: Number(e.target.value) })}
            className="w-36 accent-[#F97316] cursor-pointer"
          />
        </div>

        <label className="flex items-center justify-between gap-3 cursor-pointer">
          <span className="text-xs font-medium text-neutral-400">
            Cinema Letterbox Bars (16:9)
          </span>
          <input
            type="checkbox"
            checked={project.cinemaBars !== false}
            onChange={(e) => onUpdateProject({ cinemaBars: e.target.checked })}
            className="w-4 h-4 accent-[#F97316] rounded cursor-pointer"
          />
        </label>

        <label className="flex items-center justify-between gap-3 cursor-pointer">
          <span className="text-xs font-medium text-neutral-400">
            Film Progress Bar
          </span>
          <input
            type="checkbox"
            checked={project.showProgressBar !== false}
            onChange={(e) => onUpdateProject({ showProgressBar: e.target.checked })}
            className="w-4 h-4 accent-[#F97316] rounded cursor-pointer"
          />
        </label>

        <label className="flex items-center justify-between gap-3 cursor-pointer">
          <span className="text-xs font-medium text-neutral-400">
            Synthesized Sub-Bass Drone
          </span>
          <input
            type="checkbox"
            checked={project.droneEnabled}
            onChange={(e) => onUpdateProject({ droneEnabled: e.target.checked })}
            className="w-4 h-4 accent-[#F97316] rounded cursor-pointer"
          />
        </label>
      </div>
    </aside>
  );
}
