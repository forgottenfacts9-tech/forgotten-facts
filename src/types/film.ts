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
  | 'silent_two_perspectives'
  | 'socratic_dialogue'; // legacy ID; still silent, no spoken dialogue

export type SfxCue = 'none' | 'boom' | 'whoosh' | 'tick' | 'chime';

export type CinemaFps = 12 | 24 | 60;

/**
 * 'cards'      (default) headline + subtext cards, cinema bars, grain.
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
  | 'zen_pentatonic'
  | 'motivational_pulse'
  | 'epic_orchestral'
  | 'emotional_build'
  | 'dark_ambient'
  | 'nostalgic_gm'
  | 'lofi_chill_f'
  | 'heroic_d'
  | 'suspense_cm'
  | 'tender_eb'
  | 'sorrow_fsm'
  | 'triumphant_bb'
  | 'mystery_wt'
  | 'quiet_resolve_a'
  | 'dawn_hope_a'
  | 'market_buzz_c'
  | 'night_loneliness_em'
  | 'bittersweet_g'
  | 'tick_clock_gm'
  | 'cold_dread_bm'
  | 'hospital_hush_dm'
  | 'piano_ambient_c'
  | 'urgent_run_em'
  | 'golden_hour_d'
  | 'final_credits_f';

export interface SceneAudioEvent {
  soundId: string;
  /** Offset within the parent scene or clip. */
  atSec?: number;
  gain?: number;
  /** For ambience beds, repeat/hold the source for this many seconds. */
  durationSec?: number;
  loop?: boolean;
}

export interface FilmClip {
  /** A separate visual shot/cut inside its parent scene. */
  durationSec?: number;
  kit?: KitSceneInput;
  cameraZoom?: 'in' | 'out' | 'static';
  transition?: SceneTransition;
  /** Optional timeline overlap into the next clip; used only with cross_dissolve. Defaults to 0.35s. */
  transitionOverlapSec?: number;
  /** Clip-level direction is retained and passed to the renderer. */
  layout?: SceneLayout;
  accentOverride?: string;
  visualThemeOverride?: VisualTheme | 'auto';
  shotType?: string;
  visualDescription?: string;
  action?: string;
  cameraAngle?: string;
  cameraMove?: string;
  lighting?: string;
  composition?: string;
  focus?: string;
  sfxCue?: SfxCue;
  audioEvents?: SceneAudioEvent[];
}

export interface FilmScene {
  id: string;
  /**
   * Everything visual (set, character, pose, face, prop, fx, cast, camera) comes from
   * storyKit.ts. The JSON just names the kit pieces; renderKit() animates them.
   */
  kit: KitSceneInput;
  /** Optional per-scene soundtrack mood; auto-filled by cinematicDirector when omitted. */
  musicMood?: MusicMood;
  /** Detailed Gemini director notes retained in the project JSON. */
  storyBeat?: string;
  visualDescription?: string;
  locationDetail?: string;
  atmosphere?: string;
  lighting?: string;
  cameraAngle?: string;
  cameraMove?: string;
  shotType?: string;
  action?: string;
  composition?: string;
  focus?: string;
  continuityNotes?: string;
  /** Optional multi-shot timeline. When present, clips are cut within this scene duration. */
  clips?: FilmClip[];
  layout?: SceneLayout;
  transition?: SceneTransition;
  /** Optional timeline overlap into the next scene; used only with cross_dissolve. Defaults to 0.35s. */
  transitionOverlapSec?: number;
  accentOverride?: string;
  headline: string;
  highlightWord: string;
  subtext: string;
  durationSec: number;
  /** Legacy single cue; retained for old projects and manual editing. */
  sfxCue: SfxCue;
  /** Optional precise/multiple sound events. When omitted, the renderer auto-selects from scene text. */
  audioEvents?: SceneAudioEvent[];
  cameraZoom: 'in' | 'out' | 'static';
  visualThemeOverride?: VisualTheme | 'auto';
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
  /** Creator-supplied perspective only; Gemini must not invent lived experience. */
  creatorPerspective?: string;
  /** AI-generated editorial interpretation, explicitly not claimed as the creator's personal view. */
  editorialPerspective?: string;
  /** Concrete value or insight intended for viewers; not a voice track. */
  viewerValue?: string;
  storyPremise?: string;
  centralInsight?: string;
  storyArc?: { beginning?: string; escalation?: string; turningPoint?: string; consequence?: string; ending?: string };
  sourceNotes?: { claim: string; sourceTitle: string; sourceUrl: string }[];
  /** Gemini's honest anti-template self-audit (see src/engine/geminiStrictPolicy.ts). */
  uniquenessProof?: {
    uniqueHook: string;
    whyNotGenericTemplate: string;
    topicSpecificElements: string[];
    patternsAvoided: string[];
    couldBeReusedForAnyTopic: boolean;
    humanEditorialActionsRequired: string[];
  };
  strictValidation?: { passed: boolean; checkedAt: string };
  originalityReport?: { checkedAgainst?: number; nearestPreviousFilms?: { file: string; similarity: number }[]; note?: string };
  /** Default main character for every scene (a scene's kit.character overrides it). */
  character?: KitCharacter;
  /** short_film only. false = keep every durationSec exactly; true = always re-time; omitted = re-time only flat pacing. */
  autoRhythm?: boolean;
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
  motivational_pulse: 'Motivational Pulse',
  epic_orchestral: 'Epic Orchestral',
  emotional_build: 'Emotional Build',
  dark_ambient: 'Dark Ambient',
  nostalgic_gm: 'Nostalgic G Minor (Warm Memory)',
  lofi_chill_f: 'Lo-fi Chill F Major (Easy Mornings)',
  heroic_d: 'Heroic D Major (Resolve Rising)',
  suspense_cm: 'Suspense C Minor (Heartbeat Pressure)',
  tender_eb: 'Tender E-flat Major (Gentle Hope)',
  sorrow_fsm: 'Sorrow F-sharp Minor (Deep Regret)',
  triumphant_bb: 'Triumphant B-flat Major (Earned Victory)',
  mystery_wt: 'Mystery Whole-Tone (Temptation)',
  quiet_resolve_a: 'Quiet Resolve A Dorian (Steady Will)',
  dawn_hope_a: 'Dawn Hope A Major (Quiet Growth)',
  market_buzz_c: 'Market Buzz C Major (Payday Spark)',
  night_loneliness_em: 'Night Loneliness E Phrygian (Sleepless)',
  bittersweet_g: 'Bittersweet G Major (Smile Through Tears)',
  tick_clock_gm: 'Ticking Clock G Minor (Minimal Tension)',
  cold_dread_bm: 'Cold Dread B Minor (Creeping Fear)',
  hospital_hush_dm: 'Hospital Hush D Minor (Waiting Room)',
  piano_ambient_c: 'Soft Piano Ambient C Major (Reflection)',
  urgent_run_em: 'Urgent Drive E Minor (Racing Against Time)',
  golden_hour_d: 'Golden Hour D Major (Peaceful Payoff)',
  final_credits_f: 'Closing Credits F Major (Soft Goodbye)',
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
  silent_two_perspectives: 'Silent Two-Perspective Visual Contrast',
  socratic_dialogue: 'Silent Two-Perspective Visual Contrast (legacy ID)',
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
