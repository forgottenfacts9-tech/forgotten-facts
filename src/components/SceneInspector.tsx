import { useRef } from 'react';
import { Plus, Trash2, ArrowUp, ArrowDown, Upload } from 'lucide-react';
import {
  COMIC_SPRITE_CATEGORY_LABELS,
  COMIC_SPRITE_POSES,
  COMIC_SPRITE_SHEET_1,
  COMIC_SPRITE_SHEET_2,
  type SpriteCategory,
} from '../data/comicSprites';
import {
  ACCENT_PRESETS,
  AI_VOICE_LABELS,
  AI_VOICE_STYLE_LABELS,
  ARCHETYPE_LABELS,
  BACKGROUND_LABELS,
  CHARACTER_STYLE_LABELS,
  CUSTOM_SVG_SNIPPETS,
  DEFAULT_HERO_IMAGE,
  EXPRESSION_LABELS,
  LAYOUT_LABELS,
  MUSIC_MOOD_LABELS,
  RIG_POSE_LABELS,
  SFX_LABELS,
  TRANSITION_LABELS,
  VISUAL_THEME_LABELS,
  type AiVoiceName,
  type AiVoiceStyle,
  type CaptionFont,
  type CharacterExpression,
  type CharacterFacing,
  type CharacterRigPose,
  type CharacterStyle,
  type FilmProject,
  type FilmScene,
  type MusicMood,
  type SceneArchetype,
  type SceneBackground,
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
  const charImageInputRef = useRef<HTMLInputElement>(null);
  const sceneCharImageInputRef = useRef<HTMLInputElement>(null);
  const bgImageInputRef = useRef<HTMLInputElement>(null);
  const safeIndex = Math.min(selectedSceneIndex, Math.max(0, project.scenes.length - 1));
  const scene = project.scenes[safeIndex];
  const effectiveSceneChar: CharacterStyle =
    scene?.characterStyleOverride && scene.characterStyleOverride !== 'auto'
      ? scene.characterStyleOverride
      : project.characterStyle || 'hoodie_hero';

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
                    <span className="truncate">{ARCHETYPE_LABELS[item.archetype]}</span>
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

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label
                htmlFor="scene-archetype"
                className="block text-xs font-medium text-neutral-400"
              >
                Visual Metaphor
              </label>
              <select
                id="scene-archetype"
                value={scene.archetype}
                onChange={(e) => {
                  const nextType = e.target.value as SceneArchetype;
                  onUpdateScene(safeIndex, {
                    archetype: nextType,
                    customSvg:
                      nextType === 'custom_svg' && !scene.customSvg
                        ? CUSTOM_SVG_SNIPPETS[0].svg
                        : scene.customSvg,
                  });
                }}
                className="w-full px-3 py-2 text-xs bg-[#12151B] border border-neutral-800 rounded-lg text-neutral-200 focus:outline-none focus:border-[#F97316]"
              >
                {Object.entries(ARCHETYPE_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="scene-background"
                className="block text-xs font-medium text-neutral-400"
              >
                Background World
              </label>
              <select
                id="scene-background"
                value={scene.background || 'auto'}
                onChange={(e) =>
                  onUpdateScene(safeIndex, {
                    background: e.target.value as SceneBackground,
                  })
                }
                className="w-full px-3 py-2 text-xs bg-[#12151B] border border-neutral-800 rounded-lg text-neutral-200 focus:outline-none focus:border-[#F97316]"
              >
                {Object.entries(BACKGROUND_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {scene.background === 'custom_image' && (
            <div className="flex items-center justify-between gap-2 p-2.5 bg-[#11141A] border border-neutral-800 rounded-lg">
              <input
                type="text"
                value={scene.backgroundImageUrl || ''}
                onChange={(e) =>
                  onUpdateScene(safeIndex, { backgroundImageUrl: e.target.value })
                }
                placeholder="Paste image URL or upload..."
                className="flex-1 min-w-0 px-2.5 py-1.5 text-[11px] bg-[#090A0D] border border-neutral-800 rounded text-neutral-200 focus:outline-none focus:border-[#F97316]"
              />
              <input
                ref={bgImageInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    const reader = new FileReader();
                    reader.onload = () => {
                      if (typeof reader.result === 'string') {
                        onUpdateScene(safeIndex, { backgroundImageUrl: reader.result });
                      }
                    };
                    reader.readAsDataURL(file);
                  }
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => bgImageInputRef.current?.click()}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] text-neutral-200 bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 rounded whitespace-nowrap shrink-0"
              >
                <Upload className="w-3 h-3" />
                <span>Upload BG</span>
              </button>
            </div>
          )}

          {scene.archetype === 'custom_svg' && (
            <div className="space-y-2 p-3 bg-[#11141A] border border-neutral-800 rounded-lg">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="scene-custom-svg"
                  className="text-xs font-medium text-neutral-300"
                >
                  Custom SVG Markup
                </label>
                <div className="flex items-center gap-1">
                  {CUSTOM_SVG_SNIPPETS.map((snippet) => (
                    <button
                      key={snippet.name}
                      type="button"
                      onClick={() => onUpdateScene(safeIndex, { customSvg: snippet.svg })}
                      className="px-2 py-0.5 text-[10px] text-neutral-300 hover:text-white bg-neutral-800 hover:bg-neutral-700 rounded transition-colors whitespace-nowrap"
                    >
                      {snippet.name.split(' ')[0]}
                    </button>
                  ))}
                </div>
              </div>
              <textarea
                id="scene-custom-svg"
                rows={5}
                spellCheck={false}
                value={scene.customSvg || ''}
                onChange={(e) => onUpdateScene(safeIndex, { customSvg: e.target.value })}
                placeholder='<svg viewBox="0 0 400 300" xmlns="http://www.w3.org/2000/svg">...</svg>'
                className="w-full px-2.5 py-2 text-[11px] font-mono leading-5 bg-[#090A0D] border border-neutral-800 rounded-md text-neutral-200 focus:outline-none focus:border-[#F97316] resize-y"
              />
            </div>
          )}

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

          <div className="p-3 bg-[#11141A] border border-neutral-800 rounded-lg space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-neutral-300">
                Character, Photo &amp; Style Rotation
              </span>
              <div className="flex items-center p-0.5 bg-[#090A0D] border border-neutral-800 rounded-md">
                {(['left', 'center', 'right'] as CharacterFacing[]).map((dir) => (
                  <button
                    key={dir}
                    type="button"
                    onClick={() => onUpdateScene(safeIndex, { characterFacing: dir })}
                    className={`px-2 py-0.5 text-[10px] capitalize rounded transition-colors ${
                      (scene.characterFacing || 'center') === dir
                        ? 'bg-neutral-800 text-white'
                        : 'text-neutral-500 hover:text-neutral-300'
                    }`}
                  >
                    {dir}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label
                  htmlFor="scene-char-override"
                  className="block text-[11px] font-medium text-neutral-400"
                >
                  Scene Character
                </label>
                <select
                  id="scene-char-override"
                  value={scene.characterStyleOverride || 'auto'}
                  onChange={(e) =>
                    onUpdateScene(safeIndex, {
                      characterStyleOverride: e.target.value as CharacterStyle | 'auto',
                    })
                  }
                  className="w-full px-2.5 py-1.5 text-[11px] bg-[#0A0B0D] border border-neutral-800 rounded-md text-neutral-200 focus:outline-none focus:border-[#F97316]"
                >
                  <option value="auto">Auto (Film Default)</option>
                  {Object.entries(CHARACTER_STYLE_LABELS).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="scene-theme-override"
                  className="block text-[11px] font-medium text-neutral-400"
                >
                  Scene Visual Theme
                </label>
                <select
                  id="scene-theme-override"
                  value={scene.visualThemeOverride || 'auto'}
                  onChange={(e) =>
                    onUpdateScene(safeIndex, {
                      visualThemeOverride: e.target.value as VisualTheme | 'auto',
                    })
                  }
                  className="w-full px-2.5 py-1.5 text-[11px] bg-[#0A0B0D] border border-neutral-800 rounded-md text-neutral-200 focus:outline-none focus:border-[#F97316]"
                >
                  <option value="auto">Auto (Film Default)</option>
                  {Object.entries(VISUAL_THEME_LABELS).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {(effectiveSceneChar === 'comic_hoodie' ||
              (effectiveSceneChar === 'image_card' &&
                ((scene.characterImageUrl || '').includes('file_00000000c19481fa95ecdde8abaf6825') ||
                  (scene.characterImageUrl || '').includes('file_000000005e44823092150d115566ccf7')))) && (
              <div className="space-y-1">
                <label
                  htmlFor="scene-sprite-pose"
                  className="block text-[11px] font-medium text-neutral-400"
                >
                  Rigged Reference Pose ({Object.keys(COMIC_SPRITE_POSES).length} Poses &amp; Heads)
                </label>
                <select
                  id="scene-sprite-pose"
                  value={scene.spritePoseId || 'auto'}
                  onChange={(e) =>
                    onUpdateScene(safeIndex, {
                      spritePoseId: e.target.value,
                    })
                  }
                  className="w-full px-2.5 py-1.5 text-[11px] bg-[#0A0B0D] border border-neutral-800 rounded-md text-neutral-200 focus:outline-none focus:border-[#F97316]"
                >
                  <option value="auto">Auto (Match Action Pose &amp; Scene)</option>
                  {(Object.keys(COMIC_SPRITE_CATEGORY_LABELS) as SpriteCategory[]).map((cat) => {
                    const items = Object.values(COMIC_SPRITE_POSES).filter(
                      (p) => p.category === cat
                    );
                    if (items.length === 0) return null;
                    return (
                      <optgroup key={cat} label={COMIC_SPRITE_CATEGORY_LABELS[cat]}>
                        {items.map((poseItem) => (
                          <option key={poseItem.id} value={poseItem.id}>
                            {poseItem.label}
                          </option>
                        ))}
                      </optgroup>
                    );
                  })}
                </select>
              </div>
            )}

            {effectiveSceneChar === 'image_card' && (
              <div className="space-y-2 p-2 bg-[#0A0B0D] border border-neutral-800/80 rounded-md">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-neutral-400">
                    Scene Photo / Art
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onUpdateScene(safeIndex, { characterImageUrl: DEFAULT_HERO_IMAGE })}
                      className="px-1.5 py-0.5 text-[10px] text-neutral-300 bg-neutral-800 hover:bg-neutral-700 rounded"
                    >
                      Hero
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateScene(safeIndex, { characterImageUrl: COMIC_SPRITE_SHEET_1 })}
                      className="px-1.5 py-0.5 text-[10px] text-neutral-300 bg-neutral-800 hover:bg-neutral-700 rounded"
                    >
                      Sheet 1
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateScene(safeIndex, { characterImageUrl: COMIC_SPRITE_SHEET_2 })}
                      className="px-1.5 py-0.5 text-[10px] text-neutral-300 bg-neutral-800 hover:bg-neutral-700 rounded"
                    >
                      Sheet 2
                    </button>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={scene.characterImageUrl || ''}
                    onChange={(e) =>
                      onUpdateScene(safeIndex, { characterImageUrl: e.target.value })
                    }
                    placeholder="Inherits Film Art or paste URL..."
                    className="flex-1 min-w-0 px-2 py-1 text-[11px] bg-[#12151B] border border-neutral-800 rounded text-neutral-200 focus:outline-none focus:border-[#F97316]"
                  />
                  <input
                    ref={sceneCharImageInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        const reader = new FileReader();
                        reader.onload = () => {
                          if (typeof reader.result === 'string') {
                            onUpdateScene(safeIndex, { characterImageUrl: reader.result });
                          }
                        };
                        reader.readAsDataURL(file);
                      }
                      e.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => sceneCharImageInputRef.current?.click()}
                    className="inline-flex items-center gap-1 px-2 py-1 text-[11px] text-neutral-200 bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 rounded whitespace-nowrap shrink-0"
                  >
                    <Upload className="w-3 h-3" />
                    <span>Upload</span>
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label
                  htmlFor="scene-rig-pose"
                  className="block text-[11px] font-medium text-neutral-400"
                >
                  Action Pose Rig
                </label>
                <select
                  id="scene-rig-pose"
                  value={scene.characterPose || 'auto'}
                  onChange={(e) =>
                    onUpdateScene(safeIndex, {
                      characterPose: e.target.value as CharacterRigPose,
                    })
                  }
                  className="w-full px-2.5 py-1.5 text-[11px] bg-[#0A0B0D] border border-neutral-800 rounded-md text-neutral-200 focus:outline-none focus:border-[#F97316]"
                >
                  {Object.entries(RIG_POSE_LABELS).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="scene-rig-expression"
                  className="block text-[11px] font-medium text-neutral-400"
                >
                  Facial Expression
                </label>
                <select
                  id="scene-rig-expression"
                  value={scene.characterExpression || 'determined'}
                  onChange={(e) =>
                    onUpdateScene(safeIndex, {
                      characterExpression: e.target.value as CharacterExpression,
                    })
                  }
                  className="w-full px-2.5 py-1.5 text-[11px] bg-[#0A0B0D] border border-neutral-800 rounded-md text-neutral-200 focus:outline-none focus:border-[#F97316]"
                >
                  {Object.entries(EXPRESSION_LABELS).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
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
            <label htmlFor="film-character-style" className="block text-xs font-medium text-neutral-400">
              Character Rig Style
            </label>
            <select
              id="film-character-style"
              value={project.characterStyle || 'hoodie_hero'}
              onChange={(e) => onUpdateProject({ characterStyle: e.target.value as CharacterStyle })}
              className="w-full px-2.5 py-2 text-xs bg-[#12151B] border border-neutral-800 rounded-lg text-neutral-200 focus:outline-none focus:border-[#F97316]"
            >
              {Object.entries(CHARACTER_STYLE_LABELS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-2">
          {project.characterStyle === 'image_card' && (
            <div className="flex items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-2 min-w-0">
                <img
                  src={project.characterImageUrl || DEFAULT_HERO_IMAGE}
                  alt="Active character artwork"
                  className="w-8 h-8 rounded object-cover border border-neutral-700 shrink-0"
                />
                <span className="text-[11px] text-neutral-400 truncate">
                  Active Character Art
                </span>
              </div>
              <input
                ref={charImageInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    const reader = new FileReader();
                    reader.onload = () => {
                      if (typeof reader.result === 'string') {
                        onUpdateProject({ characterImageUrl: reader.result });
                      }
                    };
                    reader.readAsDataURL(file);
                  }
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => charImageInputRef.current?.click()}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] text-neutral-200 bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 rounded-md whitespace-nowrap shrink-0"
              >
                <Upload className="w-3 h-3" />
                <span>Replace Art</span>
              </button>
            </div>
          )}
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
