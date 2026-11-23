export type AspectRatio = '16:9' | '9:16';

export type ExportResolution = '1080p' | '4k';

export type CharacterStyle =
  | 'hoodie_hero'
  | 'comic_hoodie'
  | 'trench_detective'
  | 'sketch_pencil'
  | 'geometric_astronaut'
  | 'image_card'
  | 'silhouette';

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

export const DEFAULT_HERO_IMAGE = '/assets/aistudio/file_0000000054e481fab424ac0204e79ddf_4e2ba33e.png';

export type SceneArchetype =
  | 'phone_glow'
  | 'roots_underground'
  | 'overthinking_spiral'
  | 'lonely_horizon'
  | 'comparison_stairs'
  | 'minimal_monolith'
  | 'custom_svg';

export type SfxCue = 'none' | 'boom' | 'whoosh' | 'tick' | 'chime';

export type CinemaFps = 12 | 24 | 60;

export type CaptionFont = 'outfit' | 'serif' | 'mono';

export type CharacterRigPose =
  | 'auto'
  | 'standing_idle'
  | 'walking'
  | 'crossed_arms'
  | 'thinking'
  | 'explaining'
  | 'phone_scroll'
  | 'sitting_deep'
  | 'reaching_up';

export type CharacterExpression =
  | 'determined'
  | 'calm'
  | 'talking'
  | 'thoughtful'
  | 'sad'
  | 'smiling';

export type CharacterFacing = 'center' | 'left' | 'right';

export type SceneBackground =
  | 'auto'
  | 'midnight_void'
  | 'moonlit_bedroom'
  | 'cyber_city_rain'
  | 'crimson_sunset'
  | 'dawn_sunrise'
  | 'deep_ocean_abyss'
  | 'starry_cosmos'
  | 'rainy_streetlamp'
  | 'misty_pine_forest'
  | 'minimal_desk_lamp'
  | 'aurora_night'
  | 'subway_tunnel'
  | 'snowfall_winter'
  | 'desert_dunes'
  | 'storm_lightning'
  | 'library_archive'
  | 'zen_temple_mist'
  | 'rooftop_overlook'
  | 'volcanic_embers'
  | 'custom_image';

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
  archetype: SceneArchetype;
  background?: SceneBackground;
  backgroundImageUrl?: string;
  layout?: SceneLayout;
  transition?: SceneTransition;
  accentOverride?: string;
  customSvg?: string;
  headline: string;
  highlightWord: string;
  subtext: string;
  narration: string;
  durationSec: number;
  sfxCue: SfxCue;
  cameraZoom: 'in' | 'out' | 'static';
  characterPose?: CharacterRigPose;
  characterExpression?: CharacterExpression;
  characterFacing?: CharacterFacing;
  characterStyleOverride?: CharacterStyle | 'auto';
  characterImageUrl?: string;
  spritePoseId?: string;
  visualThemeOverride?: VisualTheme | 'auto';
  voiceOverride?: AiVoiceName | 'auto';
}

export interface FilmProject {
  id: string;
  title: string;
  aspectRatio: AspectRatio;
  accentColor: string;
  fps: CinemaFps;
  grainIntensity: number; // 0 to 1
  droneEnabled: boolean;
  musicMood?: MusicMood;
  visualTheme?: VisualTheme;
  storyFormat?: StoryFormat;
  personalAngle?: string;
  aiVoiceName?: AiVoiceName;
  aiVoiceStyle?: AiVoiceStyle;
  voiceStudioWarmth?: boolean;
  characterStyle: CharacterStyle;
  characterImageUrl?: string;
  captionFont?: CaptionFont;
  cinemaBars?: boolean;
  showProgressBar?: boolean;
  watermarkText?: string;
  scenes: FilmScene[];
}

export const RIG_POSE_LABELS: Record<CharacterRigPose, string> = {
  auto: 'Auto (Match Scene)',
  standing_idle: 'Standing & Breathing',
  walking: 'Natural Walking Gait',
  explaining: 'Talking & Hand Gestures',
  thinking: 'Thinking (Hand on Chin)',
  crossed_arms: 'Confident Arms Crossed',
  phone_scroll: 'Hunched Phone Scroll',
  sitting_deep: 'Sitting & Reflecting',
  reaching_up: 'Reaching Toward Light',
};

export const EXPRESSION_LABELS: Record<CharacterExpression, string> = {
  determined: 'Focused & Determined',
  calm: 'Calm & Neutral',
  talking: 'Speaking (Lip Sync)',
  thoughtful: 'Thoughtful Side Gaze',
  sad: 'Heavy & Exhausted',
  smiling: 'Confident Subtle Smile',
};

export const ARCHETYPE_LABELS: Record<SceneArchetype, string> = {
  phone_glow: 'Phone Glow Silhouette',
  roots_underground: 'Underground Roots Growth',
  overthinking_spiral: 'Orbiting Thought Spiral',
  lonely_horizon: 'Cliffside Horizon & Fog',
  comparison_stairs: 'Endless Comparison Stairs',
  minimal_monolith: 'Minimalist Monolith & Light',
  custom_svg: 'Custom SVG Character / Graphic',
};

export const BACKGROUND_LABELS: Record<SceneBackground, string> = {
  auto: 'Auto (Match Scene)',
  midnight_void: 'Midnight Charcoal Void',
  moonlit_bedroom: '2AM Moonlit Bedroom Window',
  cyber_city_rain: 'Neon Rainy City Skyline',
  crimson_sunset: 'Crimson & Amber Dusk',
  dawn_sunrise: 'Golden Sunrise Dawn',
  deep_ocean_abyss: 'Deep Ocean Abyss',
  starry_cosmos: 'Starry Deep Space & Nebula',
  rainy_streetlamp: 'Lonely Rainy Streetlamp',
  misty_pine_forest: 'Misty Pine Mountain Forest',
  minimal_desk_lamp: 'Late-Night Study Desk & Lamp',
  aurora_night: 'Northern Lights Aurora',
  subway_tunnel: 'Moving Metro / Subway Lights',
  snowfall_winter: 'Silent Winter Snowfall',
  desert_dunes: 'Endless Desert Twilight Dunes',
  storm_lightning: 'Dark Storm & Lightning',
  library_archive: 'Quiet Candlelit Library',
  zen_temple_mist: 'Minimalist Zen Courtyard Mist',
  rooftop_overlook: 'City Rooftop Night Overlook',
  volcanic_embers: 'Glowing Embers & Ash',
  custom_image: 'Custom Background Photo',
};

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

export const CHARACTER_STYLE_LABELS: Record<CharacterStyle, string> = {
  hoodie_hero: 'Minimalist Hoodie Hero (2D Rig)',
  comic_hoodie: 'Anime Comic Hoodie (Sprite Pack)',
  trench_detective: 'Noir Trench & Fedora',
  sketch_pencil: 'Hand-Drawn Ink Sketch',
  geometric_astronaut: 'Cyber Explorer Helmet',
  image_card: 'Custom Uploaded Photo / Art',
  silhouette: 'Classic Shadow Silhouette',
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

export const CUSTOM_SVG_SNIPPETS: { name: string; svg: string }[] = [
  {
    name: 'Late Night Desk Focus',
    svg: `<svg viewBox="0 0 400 300" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="lamp" cx="50%" cy="22%" r="60%">
      <stop offset="0%" stop-color="#F97316" stop-opacity="0.45"/>
      <stop offset="100%" stop-color="#090A0D" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <polygon points="150,70 250,70 330,240 70,240" fill="url(#lamp)"/>
  <path d="M196 30 L196 68" stroke="#E8EAED" stroke-width="3"/>
  <path d="M168 70 L232 70 L218 52 L182 52 Z" fill="#14171D" stroke="#F97316" stroke-width="2"/>
  <rect x="85" y="236" width="230" height="8" rx="2" fill="#181C24"/>
  <circle cx="190" cy="162" r="20" fill="#0D0F14" stroke="#E8EAED" stroke-opacity="0.45" stroke-width="2"/>
  <path d="M154 236 Q165 186 195 186 Q225 186 232 236 Z" fill="#0D0F14" stroke="#E8EAED" stroke-opacity="0.4" stroke-width="2"/>
  <rect x="215" y="218" width="44" height="18" rx="2" fill="#0A0B0D" stroke="#F97316" stroke-width="1.5"/>
</svg>`,
  },
  {
    name: 'Hourglass of Time',
    svg: `<svg viewBox="0 0 400 300" xmlns="http://www.w3.org/2000/svg">
  <circle cx="200" cy="150" r="115" fill="none" stroke="#F97316" stroke-opacity="0.2" stroke-width="1.5" stroke-dasharray="6 6"/>
  <line x1="145" y1="62" x2="255" y2="62" stroke="#E8EAED" stroke-width="3"/>
  <line x1="145" y1="238" x2="255" y2="238" stroke="#E8EAED" stroke-width="3"/>
  <path d="M156 64 L244 64 L205 148 L244 236 L156 236 L195 148 Z" fill="#0D0F14" stroke="#E8EAED" stroke-opacity="0.65" stroke-width="2"/>
  <polygon points="170,234 230,234 200,194" fill="#F97316" fill-opacity="0.75"/>
  <line x1="200" y1="150" x2="200" y2="195" stroke="#F97316" stroke-width="2" stroke-dasharray="3 3"/>
</svg>`,
  },
  {
    name: 'Broken Chains',
    svg: `<svg viewBox="0 0 400 300" xmlns="http://www.w3.org/2000/svg">
  <g transform="translate(200,150)">
    <rect x="-118" y="-18" width="64" height="36" rx="18" fill="none" stroke="#E8EAED" stroke-opacity="0.45" stroke-width="6" transform="rotate(-14)"/>
    <rect x="-62" y="-18" width="52" height="36" rx="18" fill="none" stroke="#F97316" stroke-width="6" transform="rotate(-22)"/>
    <rect x="14" y="-18" width="52" height="36" rx="18" fill="none" stroke="#F97316" stroke-width="6" transform="rotate(22)"/>
    <rect x="58" y="-18" width="64" height="36" rx="18" fill="none" stroke="#E8EAED" stroke-opacity="0.45" stroke-width="6" transform="rotate(14)"/>
    <line x1="0" y1="-48" x2="0" y2="-22" stroke="#F97316" stroke-width="2.5"/>
    <line x1="-18" y1="-40" x2="-8" y2="-20" stroke="#F97316" stroke-width="2"/>
    <line x1="18" y1="-40" x2="8" y2="-20" stroke="#F97316" stroke-width="2"/>
  </g>
</svg>`,
  },
];
