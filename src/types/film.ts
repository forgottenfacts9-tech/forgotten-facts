import type { KitCharacter, KitSceneInput } from '../engine/storyKit';

export type AspectRatio = '16:9' | '9:16';

export type ExportResolution = '1080p' | '4k';

export type VisualTheme =
  | 'cinema_noir'
  | 'warm_paper'
  | 'cyber_blueprint'
  | 'vintage_sepia';

export type StoryFormat =
  | 'story_parable'
  | 'historical_case'
  | 'first_person_diary'
  | 'contrarian_breakdown'
  | 'socratic_dialogue';

export type SfxCue = 'none' | 'boom' | 'whoosh' | 'tick' | 'chime';

export type CinemaFps = 12 | 24 | 60;

/**
 * 'cards'      (default) headline + subtext cards, narration, cinema bars, grain.
 * 'short_film' silent animated short: only the storyKit scene is shown. Text comes from the
 *              kit itself (kit.day, kit.villain, kit.caption). No narration, no cards,
 *              no bars / grain / progress bar / watermark / camera shake. Music + SFX only.
 */
export type FilmStyle = 'cards' | 'short_film';

export type CaptionFont = 'outfit' | 'serif' | 'mono';

export type SceneLayout =
  | 'center_stage'
  | 'rule_of_thirds_left'
  | 'rule_of_thirds_right'
  | 'cinematic_closeup'
  | 'wide_establishing';

export type SceneTransition =
  | 'dip_black'
  | 'cross_dissolve'
  | 'hard_cut'
  | 'light_flash';

export type MusicMood =
  | 'melancholic_am'
  | 'hopeful_c'
  | 'tense_dm'
  | 'zen_pentatonic';

export type AiVoiceName = 'Charon' | 'Zephyr' | 'Kore' | 'Fenrir' | 'Puck';

export type AiVoiceStyle =
  | 'natural_human'
  | 'intimate_whisper'
  | 'warm_documentary'
  | 'conversational';

export interface FilmScene {
  id: string;
  /**
   * Everything visual (set, character, pose, face, prop, fx, cast, camera) comes from
   * storyKit.ts. The JSON just names the kit pieces; renderKit() animates them.
   */
  kit: KitSceneInput;
  layout?: SceneLayout;
  transition?: SceneTransition;
  accentOverride?: string;
  headline: string;
  highlightWord: string;
  subtext: string;
  narration: string;
  durationSec: number;
  sfxCue: SfxCue;
  cameraZoom: 'in' | 'out' | 'static';
  visualThemeOverride?: VisualTheme | 'auto';
  voiceOverride?: AiVoiceName | 'auto';
}

export interface FilmProject {
  id: string;
  title: string;
  aspectRatio: AspectRatio;
  accentColor: string;
  fps: CinemaFps;
  /** See FilmStyle. Omit for the classic card style. */
  style?: FilmStyle;
  grainIntensity: number; // 0 to 1
  droneEnabled: boolean;
  musicMood?: MusicMood;
  visualTheme?: VisualTheme;
  storyFormat?: StoryFormat;
  personalAngle?: string;
  aiVoiceName?: AiVoiceName;
  aiVoiceStyle?: AiVoiceStyle;
  voiceStudioWarmth?: boolean;
  /** Default main character for every scene (a scene's kit.character overrides it). */
  character?: KitCharacter;
  captionFont?: CaptionFont;
  cinemaBars?: boolean;
  showProgressBar?: boolean;
  watermarkText?: string;
  scenes: FilmScene[];
}

export const LAYOUT_LABELS: Record<SceneLayout, string> = {
  center_stage: 'Center Stage',
  rule_of_thirds_left: 'Left Third (Editorial)',
  rule_of_thirds_right: 'Right Third (Editorial)',
  cinematic_closeup: 'Intimate Close-Up',
  wide_establishing: 'Wide Establishing Shot',
};

export const TRANSITION_LABELS: Record<SceneTransition, string> = {
  dip_black: 'Cinema Dip-to-Black',
  cross_dissolve: 'Soft Atmosphere Dissolve',
  hard_cut: 'Documentary Hard Cut',
  light_flash: 'Warm Light Bloom Cut',
};

export const MUSIC_MOOD_LABELS: Record<MusicMood, string> = {
  melancholic_am: 'Melancholic A Minor (Deep)',
  hopeful_c: 'Hopeful Warm C Major',
  tense_dm: 'Suspense D Minor Pulse',
  zen_pentatonic: 'Calm Zen Pentatonic',
};

export const AI_VOICE_LABELS: Record<AiVoiceName, string> = {
  Charon: 'Charon — Deep Reflective Male',
  Zephyr: 'Zephyr — Warm Storyteller',
  Kore: 'Kore — Calm Empathetic Female',
  Fenrir: 'Fenrir — Grounded Documentary',
  Puck: 'Puck — Candid Conversational',
};

export const AI_VOICE_STYLE_LABELS: Record<AiVoiceStyle, string> = {
  natural_human: 'Natural Human Storyteller',
  intimate_whisper: 'Late-Night Close Mic (Intimate)',
  warm_documentary: 'Warm Video Essayist',
  conversational: 'Casual Unscripted Feel',
};

export const VISUAL_THEME_LABELS: Record<VisualTheme, string> = {
  cinema_noir: '35mm Obsidian Cinema',
  warm_paper: 'Warm Parchment & Ink Essay',
  cyber_blueprint: 'Technical Blueprint Grid',
  vintage_sepia: 'Analog Sepia Documentary',
};

export const STORY_FORMAT_LABELS: Record<StoryFormat, string> = {
  story_parable: 'Short Narrative Parable',
  historical_case: 'Real Case Study & Science',
  first_person_diary: 'Raw First-Person Journal',
  contrarian_breakdown: 'Myth-Busting Essay',
  socratic_dialogue: 'Two-Voice Inner Dialogue',
};

export const SFX_LABELS: Record<SfxCue, string> = {
  none: 'Silent Transition',
  boom: 'Sub-Bass Impact',
  whoosh: 'Atmospheric Whoosh',
  tick: 'Clock Pulse',
  chime: 'Resolution Tone',
};

export const ACCENT_PRESETS = [
  { name: 'Cinema Amber', hex: '#F97316' },
  { name: 'Crimson Warning', hex: '#EF4444' },
  { name: 'Cold Screen Blue', hex: '#38BDF8' },
  { name: 'Warm Ivory', hex: '#E7E5E4' },
] as const;
