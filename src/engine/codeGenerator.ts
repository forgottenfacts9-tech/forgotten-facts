import type { ExportResolution, FilmProject } from '../types/film';
import { COMIC_SPRITE_POSES } from '../data/comicSprites';

export interface RemotionCodeOptions {
  /**
   * CI mode: loads Google Fonts through @remotion/google-fonts and plays the
   * pre-mixed soundtrack (voiceover + music + SFX) found at public/<audioFile>.
   */
  ci?: boolean;
  audioFile?: string;
  /** CI mode only: set false to skip the <Audio> element (no soundtrack file). */
  audio?: boolean;
}

export function generateRemotionCode(
  project: FilmProject,
  resolution: ExportResolution = '4k',
  options: RemotionCodeOptions = {}
): string {
  const ci = options.ci === true;
  const withAudio = ci && options.audio !== false;
  const audioFile = options.audioFile || 'audio/soundtrack.wav';
  const isVertical = project.aspectRatio === '9:16';
  const is4k = resolution === '4k';
  const width = isVertical ? (is4k ? 2160 : 1080) : is4k ? 3840 : 1920;
  const height = isVertical ? (is4k ? 3840 : 1920) : is4k ? 2160 : 1080;
  const fps = project.fps;

  const scenesJson = JSON.stringify(
    project.scenes.map((s) => ({
      archetype: s.archetype,
      background: s.background || 'auto',
      backgroundImageUrl: s.backgroundImageUrl || '',
      layout: s.layout || 'center_stage',
      transition: s.transition || 'dip_black',
      accentOverride: s.accentOverride || '',
      customSvg: s.customSvg || '',
      headline: s.headline,
      highlightWord: s.highlightWord,
      subtext: s.subtext,
      durationInFrames: Math.round(s.durationSec * fps),
      cameraZoom: s.cameraZoom,
      sfxCue: s.sfxCue,
      characterPose: s.characterPose || 'auto',
      characterExpression: s.characterExpression || 'determined',
      characterFacing: s.characterFacing || 'center',
      characterStyleOverride: s.characterStyleOverride || 'auto',
      characterImageUrl: s.characterImageUrl || '',
      spritePoseId: s.spritePoseId || 'auto',
      visualThemeOverride: s.visualThemeOverride || 'auto',
    })),
    null,
    2
  );
  const comicPosesJson = JSON.stringify(COMIC_SPRITE_POSES);

  return `import React from 'react';
import {
  AbsoluteFill,
  Composition,
  Img,
  Sequence,
  continueRender,
  delayRender,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
${withAudio ? "  Audio,\n" : ''}} from 'remotion';
${ci ? `import { loadFont as loadOutfit } from '@remotion/google-fonts/Outfit';
import { loadFont as loadDMSans } from '@remotion/google-fonts/DMSans';
import { loadFont as loadPlayfair } from '@remotion/google-fonts/PlayfairDisplay';
import { loadFont as loadJetBrainsMono } from '@remotion/google-fonts/JetBrainsMono';

loadOutfit();
loadDMSans();
loadPlayfair();
loadJetBrainsMono();
` : ''}
// Root-relative assets (/assets/...) live in Remotion's public/ folder.
const asset = (u: string): string =>
  !u || /^(https?:|data:|blob:)/.test(u) || !u.startsWith('/') ? u : staticFile(u.slice(1));

interface SceneData {
  archetype:
    | 'phone_glow'
    | 'roots_underground'
    | 'overthinking_spiral'
    | 'lonely_horizon'
    | 'comparison_stairs'
    | 'minimal_monolith'
    | 'custom_svg';
  background?: string;
  backgroundImageUrl?: string;
  layout?: 'center_stage' | 'rule_of_thirds_left' | 'rule_of_thirds_right' | 'cinematic_closeup' | 'wide_establishing';
  transition?: 'dip_black' | 'cross_dissolve' | 'hard_cut' | 'light_flash';
  accentOverride?: string;
  customSvg?: string;
  headline: string;
  highlightWord: string;
  subtext: string;
  durationInFrames: number;
  cameraZoom: 'in' | 'out' | 'static';
  sfxCue: string;
  characterPose?: string;
  characterExpression?: string;
  characterFacing?: string;
  characterStyleOverride?: string;
  characterImageUrl?: string;
  spritePoseId?: string;
  visualThemeOverride?: string;
}

const ACCENT_COLOR = '${project.accentColor}';
const CHARACTER_STYLE = '${project.characterStyle || 'hoodie_hero'}';
const VISUAL_THEME = '${project.visualTheme || 'cinema_noir'}';
const isArticulatedRigStyle = (style: string) =>
  style === 'hoodie_hero' ||
  style === 'trench_detective' ||
  style === 'sketch_pencil' ||
  style === 'geometric_astronaut';
const usesCharacterRigOrSprite = (style: string) =>
  isArticulatedRigStyle(style) || style === 'comic_hoodie';
const HERO_IMAGE_URL = '${project.characterImageUrl || '/assets/aistudio/file_0000000054e481fab424ac0204e79ddf_4e2ba33e.png'}';
const CAPTION_FONT = '${project.captionFont || 'outfit'}';
const CINEMA_BARS = ${project.cinemaBars !== false};
const SHOW_PROGRESS_BAR = ${project.showProgressBar !== false};
const WATERMARK_TEXT = ${JSON.stringify(project.watermarkText?.trim() || '')};
const GRAIN_OPACITY = ${(project.grainIntensity * 0.14).toFixed(2)};
const SCENES: SceneData[] = ${scenesJson};
const COMIC_POSES: Record<
  string,
  {
    id: string;
    label?: string;
    sheetUrl: string;
    sx: number;
    sy: number;
    sw: number;
    sh: number;
    hasFullBackdrop?: boolean;
    rigMode?: string;
    headBottomRatio?: number;
    torsoBottomRatio?: number;
    fxType?: string;
  }
> = ${comicPosesJson};

function resolveComicSpriteForScene(
  explicitPoseId?: string,
  characterPose?: string,
  characterExpression?: string,
  archetype?: string
) {
  if (explicitPoseId && explicitPoseId !== 'auto' && COMIC_POSES[explicitPoseId]) {
    return COMIC_POSES[explicitPoseId];
  }
  if (characterPose === 'walking') return COMIC_POSES.walking;
  if (characterPose === 'crossed_arms') {
    return characterExpression === 'calm' ? COMIC_POSES.s2_crossed_arms : COMIC_POSES.crossed_arms;
  }
  if (characterPose === 'thinking') {
    return characterExpression === 'thoughtful' ? COMIC_POSES.s2_rock_thinking : COMIC_POSES.rock_thinking;
  }
  if (characterPose === 'explaining') {
    return characterExpression === 'talking' ? COMIC_POSES.pointing : COMIC_POSES.open_hand_stop;
  }
  if (characterPose === 'phone_scroll') return COMIC_POSES.laptop_night;
  if (characterPose === 'sitting_deep') {
    return characterExpression === 'sad' ? COMIC_POSES.kneeling_sad : COMIC_POSES.sitting_zen;
  }
  if (characterPose === 'reaching_up') return COMIC_POSES.blue_aura;
  if (archetype === 'phone_glow') return COMIC_POSES.laptop_night;
  if (archetype === 'roots_underground') return COMIC_POSES.reading_book;
  if (archetype === 'overthinking_spiral') return COMIC_POSES.hugging_knees;
  if (archetype === 'lonely_horizon') return COMIC_POSES.moon_cliff_stand;
  if (archetype === 'comparison_stairs') return COMIC_POSES.s2_speed_run;
  return COMIC_POSES.standing_pockets;
}

function resolveFontFamily(font: string): string {
  if (font === 'serif') return '"Playfair Display", Georgia, serif';
  if (font === 'mono') return '"JetBrains Mono", monospace';
  return 'Outfit, sans-serif';
}

function solveTwoBoneIK(
  ox: number,
  oy: number,
  tx: number,
  ty: number,
  l1: number,
  l2: number,
  bendSign: 1 | -1
): { jx: number; jy: number; ex: number; ey: number; endAngle: number } {
  const dx = tx - ox;
  const dy = ty - oy;
  const rawDist = Math.hypot(dx, dy) || 0.001;
  const minDist = Math.abs(l1 - l2) + 0.5;
  const maxDist = l1 + l2 - 0.5;
  const dist = Math.max(minDist, Math.min(maxDist, rawDist));

  const baseAngle = Math.atan2(dy, dx);
  const cosA = Math.max(-1, Math.min(1, (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist)));
  const angleA = Math.acos(cosA);
  const a1 = baseAngle + bendSign * angleA;

  const jx = ox + Math.cos(a1) * l1;
  const jy = oy + Math.sin(a1) * l1;
  const a2 = Math.atan2(ty - jy, tx - jx);
  const ex = jx + Math.cos(a2) * l2;
  const ey = jy + Math.sin(a2) * l2;

  return { jx, jy, ex, ey, endAngle: a2 };
}

const ArticulatedLimbSvg: React.FC<{
  x1: number;
  y1: number;
  jx: number;
  jy: number;
  x2: number;
  y2: number;
  w1: number;
  w2: number;
  fill: string;
}> = ({ x1, y1, jx, jy, x2, y2, w1, w2, fill }) => (
  <g strokeLinecap="round" strokeLinejoin="round">
    <line x1={x1} y1={y1} x2={jx} y2={jy} stroke="#07080B" strokeWidth={w1 + 4.8} />
    <line x1={jx} y1={jy} x2={x2} y2={y2} stroke="#07080B" strokeWidth={w2 + 4.8} />
    <line x1={x1} y1={y1} x2={jx} y2={jy} stroke={fill} strokeWidth={w1} />
    <line x1={jx} y1={jy} x2={x2} y2={y2} stroke={fill} strokeWidth={w2} />
  </g>
);

const ComicSpriteOverlay: React.FC<{
  frame: number;
  fps: number;
  accent: string;
  archetype?: string;
  spritePoseId?: string;
  pose?: string;
  expression?: string;
  facing?: string;
  anchorX?: number;
  anchorY?: number;
  heroScale?: number;
}> = ({
  frame,
  fps,
  accent,
  archetype = 'minimal_monolith',
  spritePoseId,
  pose,
  expression,
  facing = 'center',
  anchorX = 260,
  anchorY = 300,
  heroScale = 1,
}) => {
  const region = resolveComicSpriteForScene(spritePoseId, pose, expression, archetype);
  if (!region) return null;
  const t = frame / Math.max(1, fps);
  const rigMode = region.rigMode || (region.hasFullBackdrop ? 'card' : 'standing');
  const fxType = region.fxType || 'none';
  const headPct = Math.round((region.headBottomRatio ?? 0.3) * 100);
  const torsoPct = Math.round((region.torsoBottomRatio ?? 0.6) * 100);

  const targetH = (region.hasFullBackdrop ? 200 : rigMode === 'closeup_head' ? 172 : 184) * heroScale;
  const aspect = region.sw / region.sh;
  const drawW = Math.min(278 * heroScale, targetH * aspect);
  const drawH = drawW / aspect;
  const flipX = facing === 'left' ? -1 : 1;

  const waistY = -drawH * (1 - (region.torsoBottomRatio ?? 0.6));
  const neckY = -drawH * (1 - (region.headBottomRatio ?? 0.3));
  const localNeckY = neckY - waistY;

  const isSpeaking = expression === 'talking' || pose === 'explaining';
  const talkBeat = isSpeaking ? Math.sin(t * 8.6) * 0.5 + Math.sin(t * 13.4) * 0.3 : 0;
  const breathe = Math.sin(t * 2.15);

  let rootX = 0;
  let rootY = 0;
  let legScaleY = 1;
  let torsoDeg = Math.sin(t * 1.15) * 1.8 + talkBeat * 1.1;
  let torsoScaleY = 1 + breathe * 0.024;
  let headDeg = Math.sin(t * 0.92) * 3.1 + talkBeat * 1.8;
  let headShiftY = breathe * drawH * 0.005;

  if (rigMode === 'action') {
    const freq = fxType === 'speed_lines' || pose === 'walking' ? 7.4 : 4.8;
    const bounce = Math.abs(Math.sin(t * freq));
    rootX = Math.sin(t * freq * 0.5) * drawW * 0.018;
    rootY = -bounce * drawH * (fxType === 'speed_lines' ? 0.055 : 0.032);
    legScaleY = 1 - bounce * 0.045;
    torsoDeg = 2.6 + Math.cos(t * freq) * 2.9 + talkBeat;
    torsoScaleY = 1 + breathe * 0.024 + bounce * 0.02;
    headDeg = -Math.cos(t * freq) * 2.2 + Math.sin(t * 1.9) * 1.7 + talkBeat * 1.4;
    headShiftY = Math.sin(t * freq * 2) * drawH * 0.008;
  } else if (rigMode === 'sitting') {
    torsoDeg = Math.sin(t * 1.25) * 1.6 + talkBeat * 0.9;
    headDeg = Math.sin(t * 0.9) * 3.2 + talkBeat * 1.7;
  } else if (rigMode === 'closeup_head') {
    headDeg = Math.sin(t * 1.1) * 3.6 + talkBeat * 2.0;
    headShiftY = breathe * drawH * 0.012 - Math.abs(talkBeat) * drawH * 0.014;
  }

  const uid = \`\${region.id}-\${Math.round(anchorX)}\`;

  if (region.hasFullBackdrop) {
    const floatY = Math.sin(t * 1.9) * 3.2 * heroScale;
    const kbScale = 1.04 + (Math.sin(t * 0.9) * 0.5 + 0.5) * 0.08;
    const kbPanX = Math.sin(t * 0.65) * drawW * 0.025;
    const kbPanY = Math.cos(t * 0.55) * drawH * 0.02;
    return (
      <g transform={\`translate(\${anchorX}, \${anchorY + floatY}) scale(\${flipX}, 1)\`}>
        <defs>
          <clipPath id={\`comicClip-\${uid}\`}>
            <rect x={-drawW / 2} y={-drawH} width={drawW} height={drawH} rx={14} />
          </clipPath>
        </defs>
        <ellipse cx="0" cy="4" rx={Math.max(30, drawW * 0.36)} ry="7" fill="rgba(0,0,0,0.55)" />
        <g clipPath={\`url(#comicClip-\${uid})\`}>
          <g transform={\`translate(\${kbPanX}, \${-drawH / 2 + kbPanY}) scale(\${kbScale}) translate(0, \${drawH / 2})\`}>
            <svg x={-drawW / 2} y={-drawH} width={drawW} height={drawH} viewBox={\`\${region.sx} \${region.sy} \${region.sw} \${region.sh}\`}>
              <image href={asset(region.sheetUrl)} width="1536" height="1024" />
            </svg>
          </g>
        </g>
        <rect x={-drawW / 2} y={-drawH} width={drawW} height={drawH} rx={14} fill="none" stroke={accent} strokeOpacity="0.58" strokeWidth="2" />
      </g>
    );
  }

  return (
    <g transform={\`translate(\${anchorX}, \${anchorY}) scale(\${flipX}, 1)\`}>
      <defs>
        <clipPath id={\`comicClip-\${uid}\`}>
          <rect x={-drawW / 2} y={-drawH} width={drawW} height={drawH} rx={18} />
        </clipPath>
        <linearGradient id={\`gradLegs-\${uid}\`} x1="0" y1="0" x2="0" y2="1">
          <stop offset={\`\${Math.max(0, torsoPct - 9)}%\`} stopColor="black" />
          <stop offset={\`\${Math.min(100, torsoPct + 2)}%\`} stopColor="white" />
          <stop offset="100%" stopColor="white" />
        </linearGradient>
        <linearGradient id={\`gradTorso-\${uid}\`} x1="0" y1="0" x2="0" y2="1">
          <stop offset={\`\${Math.max(0, headPct - 7)}%\`} stopColor="black" />
          <stop offset={\`\${Math.min(100, headPct + 2)}%\`} stopColor="white" />
          <stop offset={\`\${Math.max(0, torsoPct - 2)}%\`} stopColor="white" />
          <stop offset={\`\${Math.min(100, torsoPct + 8)}%\`} stopColor="black" />
        </linearGradient>
        <linearGradient id={\`gradHead-\${uid}\`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="white" />
          <stop offset={\`\${Math.max(0, headPct - 2)}%\`} stopColor="white" />
          <stop offset={\`\${Math.min(100, headPct + 8)}%\`} stopColor="black" />
        </linearGradient>
        <mask id={\`maskLegs-\${uid}\`}>
          <rect x={-drawW / 2} y={-drawH} width={drawW} height={drawH} fill={\`url(#gradLegs-\${uid})\`} />
        </mask>
        <mask id={\`maskTorso-\${uid}\`}>
          <rect x={-drawW / 2} y={-drawH} width={drawW} height={drawH} fill={\`url(#gradTorso-\${uid})\`} />
        </mask>
        <mask id={\`maskHead-\${uid}\`}>
          <rect x={-drawW / 2} y={-drawH} width={drawW} height={drawH} fill={\`url(#gradHead-\${uid})\`} />
        </mask>
      </defs>

      {rigMode !== 'closeup_head' && (
        <ellipse cx={rootX * 0.5} cy="2" rx={Math.max(26, drawW * 0.34)} ry="7" fill="rgba(0,0,0,0.56)" />
      )}

      {/* Bone 1: Legs anchored to ground */}
      <g transform={\`translate(\${rootX}, \${rootY}) scale(1, \${legScaleY})\`} mask={\`url(#maskLegs-\${uid})\`}>
        <svg x={-drawW / 2} y={-drawH} width={drawW} height={drawH} viewBox={\`\${region.sx} \${region.sy} \${region.sw} \${region.sh}\`} clipPath={\`url(#comicClip-\${uid})\`}>
          <image href={asset(region.sheetUrl)} width="1536" height="1024" />
        </svg>
      </g>

      {/* Bone 2: Torso + Arms pivoting from Waist */}
      <g transform={\`translate(\${rootX}, \${rootY + waistY * legScaleY}) rotate(\${torsoDeg}) scale(\${1 - (torsoScaleY - 1) * 0.65}, \${torsoScaleY}) translate(0, \${-waistY})\`}>
        <g mask={\`url(#maskTorso-\${uid})\`}>
          <svg x={-drawW / 2} y={-drawH} width={drawW} height={drawH} viewBox={\`\${region.sx} \${region.sy} \${region.sw} \${region.sh}\`} clipPath={\`url(#comicClip-\${uid})\`}>
            <image href={asset(region.sheetUrl)} width="1536" height="1024" />
          </svg>
        </g>

        {/* Bone 3: Head pivoting independently from Neck */}
        <g transform={\`translate(0, \${waistY + localNeckY + headShiftY}) rotate(\${headDeg}) translate(0, \${-neckY})\`}>
          <g mask={\`url(#maskHead-\${uid})\`}>
            <svg x={-drawW / 2} y={-drawH} width={drawW} height={drawH} viewBox={\`\${region.sx} \${region.sy} \${region.sw} \${region.sh}\`} clipPath={\`url(#comicClip-\${uid})\`}>
              <image href={asset(region.sheetUrl)} width="1536" height="1024" />
            </svg>
          </g>
        </g>
      </g>

      {/* Animated FX Overlay */}
      {fxType === 'speed_lines' && (
        <g opacity="0.55">
          {[0, 1, 2, 3].map((i) => {
            const sweep = (((t * 2.8 + i * 0.25) % 1) - 0.5) * drawW * 1.1;
            const ly = -drawH * (0.25 + i * 0.16);
            return <line key={i} x1={sweep} y1={ly} x2={sweep - drawW * 0.35} y2={ly} stroke={accent} strokeWidth="2.4" strokeLinecap="round" />;
          })}
        </g>
      )}
      {(fxType === 'blue_aura' || fxType === 'lightning' || fxType === 'fire_aura') && (
        <g opacity={0.45 + Math.sin(t * 7.2) * 0.2}>
          <ellipse
            cx="0"
            cy={-drawH * 0.5}
            rx={drawW * 0.55}
            ry={drawH * 0.52}
            fill="none"
            stroke={fxType === 'fire_aura' ? '#FB923C' : accent}
            strokeWidth="2.5"
            strokeDasharray="10 8"
          />
        </g>
      )}
    </g>
  );
};

const HoodieHeroOverlay: React.FC<{
  frame: number;
  fps: number;
  accent: string;
  charStyle?: string;
  archetype?: string;
  pose?: string;
  expression?: string;
  facing?: string;
  anchorX?: number;
  anchorY?: number;
  heroScale?: number;
}> = ({
  frame,
  fps,
  accent,
  charStyle = CHARACTER_STYLE,
  archetype = 'minimal_monolith',
  pose = 'auto',
  expression = 'determined',
  facing = 'center',
  anchorX = 260,
  anchorY = 300,
  heroScale = 1,
}) => {
  const t = frame / Math.max(1, fps);
  const breathe = Math.sin(t * 2.2) * 1.5;
  const fallbackPose =
    archetype === 'phone_glow'
      ? 'phone_scroll'
      : archetype === 'roots_underground'
      ? 'standing_idle'
      : archetype === 'overthinking_spiral'
      ? 'thinking'
      : archetype === 'comparison_stairs'
      ? 'walking'
      : 'crossed_arms';
  const activePose = !pose || pose === 'auto' ? fallbackPose : pose;
  const flipX = facing === 'left' ? -1 : 1;
  const isTurned = facing === 'left' || facing === 'right';
  const blink = (t * 0.31) % 1 > 0.94;

  let pelvisX = 0;
  let pelvisY = -63.5;
  let torsoLean = 0;
  let headTilt = 0;
  let headShiftY = 0;

  let lFootTarget = { x: -12, y: -5 };
  let rFootTarget = { x: 12, y: -5 };
  let lLegBend: 1 | -1 = 1;
  let rLegBend: 1 | -1 = -1;

  if (activePose === 'standing_idle') {
    pelvisX = Math.sin(t * 1.1) * 1.5;
    pelvisY = -63.5 + breathe * 0.4;
    torsoLean = Math.sin(t * 1.1) * 0.025;
    headTilt = Math.sin(t * 0.85) * 0.04;
  } else if (activePose === 'walking') {
    const wp = t * 5.0;
    const s = Math.sin(wp);
    const liftL = Math.max(0, Math.cos(wp));
    const liftR = Math.max(0, -Math.cos(wp));
    pelvisY = -61.5 - Math.abs(s) * 3;
    torsoLean = 0.08;
    headTilt = -0.04 + Math.sin(wp * 2) * 0.02;
    lFootTarget = { x: -5 + s * 19, y: -5 - liftL * 11 };
    rFootTarget = { x: 5 - s * 19, y: -5 - liftR * 11 };
    lLegBend = -1;
    rLegBend = -1;
  } else if (activePose === 'crossed_arms') {
    pelvisX = Math.sin(t * 0.9) * 1.2;
    pelvisY = -63.5 + breathe * 0.35;
    headTilt = Math.sin(t * 0.7) * 0.025;
    lFootTarget = { x: -14, y: -5 };
    rFootTarget = { x: 14, y: -5 };
  } else if (activePose === 'thinking') {
    pelvisX = -1.5;
    pelvisY = -63.5 + breathe * 0.3;
    torsoLean = -0.02;
    headTilt = 0.11 + Math.sin(t * 0.9) * 0.03;
  } else if (activePose === 'explaining') {
    pelvisY = -63.5 + breathe * 0.45;
    torsoLean = 0.04 + Math.sin(t * 3.4) * 0.025;
    headTilt = Math.cos(t * 2.7) * 0.055;
  } else if (activePose === 'phone_scroll') {
    pelvisY = -61 + breathe * 0.25;
    torsoLean = 0.18;
    headTilt = 0.25 + Math.sin(t * 1.5) * 0.03;
    headShiftY = 2;
    lFootTarget = { x: -10, y: -5 };
    rFootTarget = { x: 12, y: -5 };
    lLegBend = -1;
    rLegBend = -1;
  } else if (activePose === 'sitting_deep') {
    pelvisX = -4;
    pelvisY = -35 + breathe * 0.35;
    torsoLean = 0.2;
    headTilt = 0.15 + Math.sin(t * 0.8) * 0.03;
    lFootTarget = { x: 11, y: -5 };
    rFootTarget = { x: 22, y: -5 };
    lLegBend = -1;
    rLegBend = -1;
  } else if (activePose === 'reaching_up') {
    pelvisY = -63.5 + breathe * 0.4;
    torsoLean = -0.05;
    headTilt = -0.14;
  }

  const torsoLen = 50;
  const cosT = Math.cos(torsoLean);
  const sinT = Math.sin(torsoLean);
  const toWorldTorso = (lx: number, ly: number) => ({
    x: pelvisX + lx * cosT - ly * sinT,
    y: pelvisY + lx * sinT + ly * cosT,
  });

  const shoulderCenter = toWorldTorso(0, -torsoLen + breathe * 0.5);
  const headX = shoulderCenter.x + Math.sin(headTilt) * 7;
  const headY = shoulderCenter.y - 29 + headShiftY;

  const hipL = toWorldTorso(-9, 1);
  const hipR = toWorldTorso(9, 1);
  const legL = solveTwoBoneIK(hipL.x, hipL.y, lFootTarget.x, lFootTarget.y, 30, 29, lLegBend);
  const legR = solveTwoBoneIK(hipR.x, hipR.y, rFootTarget.x, rFootTarget.y, 30, 29, rLegBend);

  const shL = toWorldTorso(-21, -torsoLen + 9 + breathe * 0.5);
  const shR = toWorldTorso(21, -torsoLen + 9 + breathe * 0.5);

  let lHandTarget = { x: shL.x - 5, y: shL.y + 42 };
  let rHandTarget = { x: shR.x + 5, y: shR.y + 42 };
  let lElbowBend: 1 | -1 = 1;
  let rElbowBend: 1 | -1 = -1;

  if (activePose === 'walking') {
    const stride = Math.sin(t * 5.0);
    lHandTarget = { x: shL.x - stride * 18, y: shL.y + 40 - Math.abs(stride) * 4 };
    rHandTarget = { x: shR.x + stride * 18, y: shR.y + 40 - Math.abs(stride) * 4 };
    lElbowBend = 1;
    rElbowBend = 1;
  } else if (activePose === 'crossed_arms') {
    lHandTarget = { x: shoulderCenter.x + 10, y: shoulderCenter.y + 26 };
    rHandTarget = { x: shoulderCenter.x - 10, y: shoulderCenter.y + 24 };
    lElbowBend = 1;
    rElbowBend = -1;
  } else if (activePose === 'thinking') {
    lHandTarget = { x: shoulderCenter.x + 4, y: shoulderCenter.y + 24 };
    rHandTarget = { x: headX + 4, y: headY + 27 };
    lElbowBend = 1;
    rElbowBend = -1;
  } else if (activePose === 'explaining') {
    const g1 = Math.sin(t * 3.4);
    const g2 = Math.cos(t * 2.7);
    lHandTarget = { x: shL.x - 16 + g1 * 7, y: shL.y + 14 + g2 * 6 };
    rHandTarget = { x: shR.x + 16 + g2 * 7, y: shR.y + 14 - g1 * 6 };
    lElbowBend = -1;
    rElbowBend = 1;
  } else if (activePose === 'phone_scroll') {
    const scrollY = Math.sin(t * 4.5) * 2.2;
    lHandTarget = { x: shoulderCenter.x + 22, y: shoulderCenter.y + 25 };
    rHandTarget = { x: shoulderCenter.x + 24, y: shoulderCenter.y + 20 + scrollY };
    lElbowBend = 1;
    rElbowBend = 1;
  } else if (activePose === 'sitting_deep') {
    lHandTarget = { x: legL.jx - 4, y: legL.jy - 4 };
    rHandTarget = { x: legR.jx - 4, y: legR.jy - 3 };
    lElbowBend = 1;
    rElbowBend = 1;
  } else if (activePose === 'reaching_up') {
    lHandTarget = { x: shL.x - 6, y: shL.y + 41 };
    rHandTarget = { x: shR.x + 16 + Math.sin(t * 1.8) * 3, y: shR.y - 36 + Math.cos(t * 1.8) * 2 };
    lElbowBend = 1;
    rElbowBend = 1;
  }

  const armL = solveTwoBoneIK(shL.x, shL.y, lHandTarget.x, lHandTarget.y, 24.5, 24, lElbowBend);
  const armR = solveTwoBoneIK(shR.x, shR.y, rHandTarget.x, rHandTarget.y, 24.5, 24, rElbowBend);
  const talkOpen = expression === 'talking' ? Math.max(1.5, Math.abs(Math.sin(t * 9.5)) * 4.2) : 0;
  const isDirectional = activePose === 'walking' || activePose === 'sitting_deep' || activePose === 'phone_scroll';
  const gazeX = (isTurned ? 2.2 : 0) + (expression === 'thoughtful' ? 2.4 : 0);
  const gazeY = activePose === 'phone_scroll' ? 2.4 : expression === 'thoughtful' ? -1.8 : 0;
  const eyeOffsetX = isTurned ? 3 : 0;
  const eyeSpacing = isTurned ? 9.5 : 11;

  const limbFill =
    charStyle === 'trench_detective'
      ? '#1E2430'
      : charStyle === 'sketch_pencil'
      ? '#E7E5E4'
      : charStyle === 'geometric_astronaut'
      ? '#1E293B'
      : '#171B26';
  const armFill =
    charStyle === 'trench_detective'
      ? '#272E3D'
      : charStyle === 'sketch_pencil'
      ? '#F5F5F4'
      : charStyle === 'geometric_astronaut'
      ? '#334155'
      : '#1C202B';
  const headFill =
    charStyle === 'sketch_pencil'
      ? '#FEFCE8'
      : charStyle === 'geometric_astronaut'
      ? '#E2E8F0'
      : '#F8FAFC';

  return (
    <g transform={\`translate(\${anchorX}, \${anchorY}) scale(\${heroScale * flipX}, \${heroScale})\`}>
      <ellipse cx={activePose === 'sitting_deep' ? 5 : pelvisX} cy="2" rx={activePose === 'sitting_deep' ? 38 : 34} ry="7" fill="rgba(0,0,0,0.55)" />

      {/* Legs */}
      <ArticulatedLimbSvg x1={hipL.x} y1={hipL.y} jx={legL.jx} jy={legL.jy} x2={legL.ex} y2={legL.ey} w1={15} w2={12} fill={limbFill} />
      <rect x={isDirectional ? legL.ex - 9 : legL.ex - 13} y={legL.ey - 2} width="22" height="11" rx="4" fill={headFill} stroke="#07080B" strokeWidth="2.5" />

      <ArticulatedLimbSvg x1={hipR.x} y1={hipR.y} jx={legR.jx} jy={legR.jy} x2={legR.ex} y2={legR.ey} w1={15} w2={12} fill={limbFill} />
      <rect x={legR.ex - 9} y={legR.ey - 2} width="22" height="11" rx="4" fill={headFill} stroke="#07080B" strokeWidth="2.5" />

      {/* Left Arm behind torso */}
      {activePose !== 'crossed_arms' && activePose !== 'phone_scroll' && (
        <>
          <ArticulatedLimbSvg x1={shL.x} y1={shL.y} jx={armL.jx} jy={armL.jy} x2={armL.ex} y2={armL.ey} w1={13} w2={10.5} fill={armFill} />
          <circle cx={armL.ex} cy={armL.ey} r="5.5" fill={headFill} stroke="#07080B" strokeWidth="2.2" />
        </>
      )}

      {/* Neck Bridge */}
      <line x1={shoulderCenter.x} y1={shoulderCenter.y + 2} x2={headX} y2={headY + 16} stroke="#07080B" strokeWidth="22" strokeLinecap="round" />
      <line x1={shoulderCenter.x} y1={shoulderCenter.y + 2} x2={headX} y2={headY + 16} stroke={limbFill} strokeWidth="17" strokeLinecap="round" />

      {/* Torso Wardrobe Variants */}
      <g transform={\`translate(\${pelvisX}, \${pelvisY}) rotate(\${(torsoLean * 180) / Math.PI})\`}>
        {charStyle === 'trench_detective' ? (
          <>
            <path d={\`M-26 16 L-24 \${-torsoLen + 4 + breathe * 0.5} Q0 \${-torsoLen - 6 + breathe * 0.5} 24 \${-torsoLen + 4 + breathe * 0.5} L26 16 Z\`} fill="#272E3D" stroke="#07080B" strokeWidth="3" strokeLinejoin="round" />
            <polygon points={\`-20,\${-torsoLen + 4 + breathe * 0.5} -8,\${-torsoLen + 14} 8,\${-torsoLen + 14} 20,\${-torsoLen + 4 + breathe * 0.5}\`} fill="#1B212E" stroke="#07080B" strokeWidth="2.2" />
            <rect x="-22" y="-12" width="44" height="5" rx="2" fill={accent} stroke="#07080B" strokeWidth="1.5" />
          </>
        ) : charStyle === 'sketch_pencil' ? (
          <>
            <path d={\`M-20 4 L-24 \${-torsoLen + 4 + breathe * 0.5} Q0 \${-torsoLen - 5 + breathe * 0.5} 24 \${-torsoLen + 4 + breathe * 0.5} L20 4 Z\`} fill="#F5F5F4" stroke="#1C1917" strokeWidth="2.8" strokeLinejoin="round" />
            <line x1="-14" y1={-torsoLen + 12} x2="10" y2={-torsoLen + 26} stroke="#78716C" strokeWidth="1.2" />
            <line x1="-12" y1={-torsoLen + 24} x2="12" y2={-torsoLen + 38} stroke="#78716C" strokeWidth="1.2" />
          </>
        ) : charStyle === 'geometric_astronaut' ? (
          <>
            <rect x="-24" y={-torsoLen + 2 + breathe * 0.5} width="48" height={torsoLen + 2} rx="12" fill="#334155" stroke="#07080B" strokeWidth="3" />
            <rect x="-12" y={-torsoLen + 14 + breathe * 0.5} width="24" height="16" rx="4" fill="#0F172A" stroke={accent} strokeWidth="1.6" />
            <circle cx="-5" cy={-torsoLen + 22 + breathe * 0.5} r="2.6" fill={accent} />
            <line x1="2" y1={-torsoLen + 22 + breathe * 0.5} x2="8" y2={-torsoLen + 22 + breathe * 0.5} stroke="#94A3B8" strokeWidth="2" />
          </>
        ) : (
          <>
            <path d={\`M-20 4 L-25 \${-torsoLen + 4 + breathe * 0.5} Q0 \${-torsoLen - 6 + breathe * 0.5} 25 \${-torsoLen + 4 + breathe * 0.5} L20 4 Z\`} fill="#181C26" stroke="#07080B" strokeWidth="3" strokeLinejoin="round" />
            <ellipse cx="0" cy={-torsoLen + 2 + breathe * 0.5} rx="20" ry="7" fill="#12151E" stroke="#07080B" strokeWidth="2.4" />
            <line x1="-6" y1={-torsoLen + 6 + breathe * 0.5} x2="-7" y2={-torsoLen + 24} stroke="#E2E8F0" strokeWidth="1.6" />
            <line x1="6" y1={-torsoLen + 6 + breathe * 0.5} x2="7" y2={-torsoLen + 24} stroke="#E2E8F0" strokeWidth="1.6" />
          </>
        )}
      </g>

      {/* Left Arm in front for crossed_arms / phone_scroll */}
      {(activePose === 'crossed_arms' || activePose === 'phone_scroll') && (
        <>
          <ArticulatedLimbSvg x1={shL.x} y1={shL.y} jx={armL.jx} jy={armL.jy} x2={armL.ex} y2={armL.ey} w1={13} w2={10.5} fill={armFill} />
          <circle cx={armL.ex} cy={armL.ey} r="5.5" fill={headFill} stroke="#07080B" strokeWidth="2.2" />
        </>
      )}

      {/* Glowing Phone Prop in Hands */}
      {activePose === 'phone_scroll' && (
        <g transform={\`translate(\${armL.ex + 4}, \${armL.ey - 9}) rotate(-16)\`}>
          <polygon points="-2,-13 -78,-52 -78,20 -2,13" fill={accent} fillOpacity="0.28" />
          <rect x="-3" y="-14" width="6" height="28" rx="1.5" fill="#E0F2FE" stroke="#07080B" strokeWidth="1.6" />
        </g>
      )}

      {/* Right Arm Foreground */}
      <ArticulatedLimbSvg x1={shR.x} y1={shR.y} jx={armR.jx} jy={armR.jy} x2={armR.ex} y2={armR.ey} w1={13} w2={10.5} fill={armFill} />
      <circle cx={armR.ex} cy={armR.ey} r="5.5" fill={headFill} stroke="#07080B" strokeWidth="2.2" />

      {/* Head & Facial Expression Rig */}
      <g transform={\`translate(\${headX}, \${headY}) rotate(\${(headTilt * 180) / Math.PI})\`}>
        <circle cx="0" cy="0" r="30" fill={headFill} stroke="#07080B" strokeWidth="3.2" />
        {charStyle === 'geometric_astronaut' ? (
          <>
            <rect x="-22" y="-12" width="44" height="24" rx="10" fill="#0F172A" stroke="#07080B" strokeWidth="2" />
            <path d="M-14 -7 L-3 -7" stroke="rgba(255,255,255,0.4)" strokeWidth="2.2" strokeLinecap="round" />
            <circle cx={eyeOffsetX - 7 + gazeX} cy={gazeY} r="3.2" fill={accent} />
            <circle cx={eyeOffsetX + 7 + gazeX} cy={gazeY} r="3.2" fill={accent} />
          </>
        ) : (
          <>
            {blink ? (
              <>
                <line x1={eyeOffsetX - eyeSpacing - 5} y1="2" x2={eyeOffsetX - eyeSpacing + 5} y2="2" stroke="#07080B" strokeWidth="2.5" />
                <line x1={eyeOffsetX + eyeSpacing - 5} y1="2" x2={eyeOffsetX + eyeSpacing + 5} y2="2" stroke="#07080B" strokeWidth="2.5" />
              </>
            ) : (
              <>
                <ellipse cx={eyeOffsetX - eyeSpacing} cy="2" rx="5.2" ry="6.2" fill="#FFFFFF" stroke="#07080B" strokeWidth="2" />
                <ellipse cx={eyeOffsetX + eyeSpacing} cy="2" rx="5.2" ry="6.2" fill="#FFFFFF" stroke="#07080B" strokeWidth="2" />
                <ellipse cx={eyeOffsetX - eyeSpacing + gazeX} cy={2 + gazeY} rx="3" ry="4" fill="#07080B" />
                <ellipse cx={eyeOffsetX + eyeSpacing + gazeX} cy={2 + gazeY} rx="3" ry="4" fill="#07080B" />
              </>
            )}
            {expression === 'sad' ? (
              <>
                <line x1={eyeOffsetX - eyeSpacing - 6} y1="-5" x2={eyeOffsetX - eyeSpacing + 5} y2="-8" stroke="#07080B" strokeWidth="2.8" strokeLinecap="round" />
                <line x1={eyeOffsetX + eyeSpacing + 6} y1="-5" x2={eyeOffsetX + eyeSpacing - 5} y2="-8" stroke="#07080B" strokeWidth="2.8" strokeLinecap="round" />
              </>
            ) : expression === 'calm' || expression === 'smiling' ? (
              <>
                <line x1={eyeOffsetX - eyeSpacing - 5.5} y1="-7" x2={eyeOffsetX - eyeSpacing + 5.5} y2="-7" stroke="#07080B" strokeWidth="2.8" strokeLinecap="round" />
                <line x1={eyeOffsetX + eyeSpacing - 5.5} y1="-7" x2={eyeOffsetX + eyeSpacing + 5.5} y2="-7" stroke="#07080B" strokeWidth="2.8" strokeLinecap="round" />
              </>
            ) : (
              <>
                <line x1={eyeOffsetX - eyeSpacing - 7} y1="-8" x2={eyeOffsetX - eyeSpacing + 5} y2="-4.5" stroke="#07080B" strokeWidth="2.8" strokeLinecap="round" />
                <line x1={eyeOffsetX + eyeSpacing + 7} y1="-8" x2={eyeOffsetX + eyeSpacing - 5} y2="-4.5" stroke="#07080B" strokeWidth="2.8" strokeLinecap="round" />
              </>
            )}
            {expression === 'talking' ? (
              <ellipse cx={eyeOffsetX} cy="15.5" rx="4.6" ry={talkOpen} fill="#07080B" />
            ) : expression === 'smiling' ? (
              <path d={\`M\${eyeOffsetX - 6} 13 Q\${eyeOffsetX} 19 \${eyeOffsetX + 6} 13\`} fill="none" stroke="#07080B" strokeWidth="2.2" />
            ) : expression === 'calm' || expression === 'thoughtful' ? (
              <line x1={eyeOffsetX - 4.5} y1="15.5" x2={eyeOffsetX + 4.5} y2="15.5" stroke="#07080B" strokeWidth="2.2" />
            ) : (
              <path d={\`M\${eyeOffsetX - 6} 17 Q\${eyeOffsetX} 13 \${eyeOffsetX + 6} 17\`} fill="none" stroke="#07080B" strokeWidth="2.2" />
            )}
          </>
        )}
        {charStyle === 'trench_detective' && (
          <g>
            <ellipse cx="0" cy="-21" rx="37" ry="6.5" fill="#1B212E" stroke="#07080B" strokeWidth="2.2" />
            <path d="M-21 -22 L-16 -41 L16 -41 L21 -22 Z" fill="#272E3D" stroke="#07080B" strokeWidth="2.2" />
            <rect x="-19" y="-26" width="38" height="4" fill={accent} />
          </g>
        )}
        {charStyle === 'sketch_pencil' && (
          <path d="M-12 -27 Q-4 -39 6 -28 Q14 -37 20 -23" fill="none" stroke="#1C1917" strokeWidth="2.6" strokeLinecap="round" />
        )}
        <circle cx="0" cy="0" r="32" fill="none" stroke={accent} strokeOpacity="0.35" strokeWidth="1.5" />
      </g>
    </g>
  );
};

const PhoneGlowSvg: React.FC<{ frame: number; progress: number; accent: string; charStyle: string }> = ({
  frame,
  progress,
  accent,
  charStyle,
}) => {
  const nod = Math.sin(frame * 0.08) * 3;
  const pulse = 0.92 + Math.sin(frame * 0.15) * 0.08;
  return (
    <svg width="520" height="400" viewBox="0 0 520 400">
      <defs>
        <radialGradient id="phoneGlow" cx="56%" cy="48%" r="48%">
          <stop offset="0%" stopColor={accent} stopOpacity={0.38 * pulse} />
          <stop offset="100%" stopColor="#090A0D" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="beamCone" x1="100%" y1="50%" x2="0%" y2="20%">
          <stop offset="0%" stopColor={accent} stopOpacity="0.5" />
          <stop offset="100%" stopColor="#090A0D" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="520" height="400" fill="url(#phoneGlow)" />
      <rect x="0" y="315" width="520" height="85" fill="#07080A" />
      {!usesCharacterRigOrSprite(charStyle) && (
        <>
          <path
            d="M140 325 Q165 210 238 182 Q295 190 325 255 L355 325 Z"
            fill="#0D0F14"
            stroke={accent}
            strokeOpacity="0.42"
            strokeWidth="2"
          />
          <circle
            cx="242"
            cy={148 + nod}
            r="34"
            fill="#0D0F14"
            stroke={accent}
            strokeOpacity="0.42"
            strokeWidth="2"
          />
          <g transform={\`translate(304, \${186 + nod * 0.5}) rotate(-18)\`}>
            <polygon points="-4,-22 -95,-75 -95,30 -4,22" fill="url(#beamCone)" />
            <rect x="-4" y="-26" width="8" height="52" rx="2" fill="#F3F4F6" />
          </g>
        </>
      )}
      {[0, 1, 2, 3, 4].map((i) => {
        const t = (progress * 1.4 + i * 0.22) % 1;
        const ny = 156 - t * 135;
        const nx = 304 + Math.sin(t * 6 + i) * 24;
        const op = Math.sin(t * Math.PI) * 0.55;
        return (
          <rect
            key={i}
            x={nx - 10}
            y={ny - 6}
            width="20"
            height="12"
            rx="2"
            fill="none"
            stroke={accent}
            strokeOpacity={op}
            strokeWidth="1.5"
          />
        );
      })}
    </svg>
  );
};

const RootsUndergroundSvg: React.FC<{ progress: number; accent: string }> = ({
  progress,
  accent,
}) => {
  const sprout = interpolate(progress, [0.15, 0.85], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const rootReveal = interpolate(progress, [0, 0.9], [420, 0], {
    extrapolateRight: 'clamp',
  });
  return (
    <svg width="520" height="400" viewBox="0 0 520 400">
      <line x1="50" y1="145" x2="470" y2="145" stroke="rgba(255,255,255,0.16)" strokeWidth="1.5" />
      <line
        x1="260"
        y1="145"
        x2="260"
        y2={145 - (16 + sprout * 46)}
        stroke="#E8EAED"
        strokeWidth="3"
      />
      {sprout > 0.2 && (
        <g opacity={sprout}>
          <ellipse
            cx={248}
            cy={145 - (24 + sprout * 32)}
            rx={11 * sprout}
            ry={5 * sprout}
            transform={\`rotate(-28 248 \${145 - (24 + sprout * 32)})\`}
            fill={accent}
          />
          <ellipse
            cx={272}
            cy={145 - (28 + sprout * 36)}
            rx={11 * sprout}
            ry={5 * sprout}
            transform={\`rotate(28 272 \${145 - (28 + sprout * 36)})\`}
            fill={accent}
          />
        </g>
      )}
      <g
        fill="none"
        stroke={accent}
        strokeLinecap="round"
        strokeDasharray="420"
        strokeDashoffset={rootReveal}
      >
        <path d="M260 145 Q255 210 260 285 Q245 330 220 365" strokeWidth="4" strokeOpacity="0.85" />
        <path d="M260 145 Q225 195 190 250 Q155 295 135 340" strokeWidth="3" strokeOpacity="0.68" />
        <path d="M260 145 Q295 195 330 250 Q365 295 385 340" strokeWidth="3" strokeOpacity="0.68" />
        <path d="M260 215 Q290 255 305 320" strokeWidth="2" strokeOpacity="0.5" />
        <path d="M205 225 Q185 260 198 315" strokeWidth="2" strokeOpacity="0.5" />
        <path d="M260 285 Q280 325 295 370" strokeWidth="1.8" strokeOpacity="0.45" />
      </g>
    </svg>
  );
};

const OverthinkingSpiralSvg: React.FC<{ frame: number; progress: number; accent: string; charStyle: string }> = ({
  frame,
  progress,
  accent,
  charStyle,
}) => {
  const handAngle = progress * 1080;
  return (
    <svg width="520" height="400" viewBox="0 0 520 400">
      {[1, 2, 3, 4, 5].map((ring) => {
        const radius = 52 + ring * 26;
        const speed = (ring % 2 === 0 ? 1 : -1) * (1.2 + ring * 0.45);
        const rot = frame * speed;
        return (
          <g key={ring} transform={\`rotate(\${rot} 260 185)\`}>
            <circle
              cx="260"
              cy="185"
              r={radius}
              fill="none"
              stroke={ring === 2 || ring === 4 ? accent : '#E8EAED'}
              strokeOpacity={ring === 2 ? 0.65 : 0.24}
              strokeWidth={ring === 2 ? 2.5 : 1.5}
              strokeDasharray={\`\${radius * 1.4} \${radius * 2.2}\`}
            />
            <circle cx={260 + radius} cy="185" r="3.5" fill={ring === 2 ? accent : '#E8EAED'} />
          </g>
        );
      })}
      {!usesCharacterRigOrSprite(charStyle) && (
        <>
          <circle cx="260" cy="185" r="32" fill="#0D0F14" stroke="#E8EAED" strokeOpacity="0.4" strokeWidth="2" />
          <path d="M205 278 Q260 215 315 278" fill="#0D0F14" stroke="#E8EAED" strokeOpacity="0.35" strokeWidth="2" />
          <line
            x1="260"
            y1="185"
            x2="260"
            y2="165"
            stroke={accent}
            strokeWidth="2.5"
            transform={\`rotate(\${handAngle} 260 185)\`}
          />
        </>
      )}
    </svg>
  );
};

const LonelyHorizonSvg: React.FC<{ frame: number; progress: number; accent: string; charStyle: string }> = ({
  frame,
  progress,
  accent,
  charStyle,
}) => {
  const orbY = 175 - progress * 26;
  const breath = Math.sin(frame * 0.09) * 1.5;
  return (
    <svg width="520" height="400" viewBox="0 0 520 400">
      <defs>
        <radialGradient id="sunGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={accent} stopOpacity="0.45" />
          <stop offset="100%" stopColor="#090A0D" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="260" cy={orbY} r="140" fill="url(#sunGlow)" />
      <circle cx="260" cy={orbY} r="62" fill="none" stroke={accent} strokeOpacity="0.65" strokeWidth="2" />
      <polygon points="0,235 110,190 215,222 355,175 520,226 520,400 0,400" fill="#11141B" />
      <polygon points="0,256 300,248 345,320 0,320" fill="#07080A" />
      {!usesCharacterRigOrSprite(charStyle) && (
        <>
          <polygon
            points={\`255,248 259,\${202 + breath} 273,\${202 + breath} 278,248\`}
            fill="#07080A"
            stroke={accent}
            strokeOpacity="0.55"
            strokeWidth="1.5"
          />
          <circle
            cx="266"
            cy={190 + breath}
            r="9"
            fill="#07080A"
            stroke={accent}
            strokeOpacity="0.55"
            strokeWidth="1.5"
          />
        </>
      )}
    </svg>
  );
};

const ComparisonStairsSvg: React.FC<{ frame: number; progress: number; accent: string; charStyle: string }> = ({
  frame,
  progress,
  accent,
  charStyle,
}) => {
  const stepOffset = interpolate(progress, [0, 1], [0, 1.3]);
  const px = 115 + stepOffset * 52;
  const py = 278 - stepOffset * 28;
  const bob = Math.abs(Math.sin(frame * 0.18)) * 3;
  return (
    <svg width="520" height="400" viewBox="0 0 520 400">
      <polyline
        points="65,305 120,305 120,277 175,277 175,249 230,249 230,221 285,221 285,193 340,193 340,165 395,165 395,137 450,137"
        fill="none"
        stroke="rgba(255,255,255,0.22)"
        strokeWidth="2"
      />
      {[2, 4, 6].map((idx) => {
        const fx = 65 + idx * 55 + 24;
        const fy = 305 - idx * 28;
        return (
          <g key={idx} opacity="0.22">
            <rect x={fx - 5} y={fy - 32} width="10" height="32" fill="#E8EAED" />
            <circle cx={fx} cy={fy - 40} r="6" fill="#E8EAED" />
          </g>
        );
      })}
      {!usesCharacterRigOrSprite(charStyle) && (
        <>
          <rect x={px - 6} y={py - 38 - bob} width="12" height="38" fill={accent} />
          <circle cx={px} cy={py - 46 - bob} r="7" fill={accent} />
        </>
      )}
    </svg>
  );
};

const MinimalMonolithSvg: React.FC<{ frame: number; progress: number; accent: string }> = ({
  frame,
  progress,
  accent,
}) => {
  const reveal = interpolate(progress, [0, 0.4], [18, 0], { extrapolateRight: 'clamp' });
  const beamW = 80 + Math.sin(frame * 0.06) * 12;
  return (
    <svg width="520" height="400" viewBox="0 0 520 400">
      <defs>
        <linearGradient id="beam" x1="50%" y1="0%" x2="50%" y2="100%">
          <stop offset="0%" stopColor={accent} stopOpacity="0.32" />
          <stop offset="100%" stopColor="#090A0D" stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon
        points={\`\${260 - beamW * 0.45},0 \${260 + beamW * 0.45},0 \${260 + beamW * 1.4},340 \${260 - beamW * 1.4},340\`}
        fill="url(#beam)"
      />
      <rect
        x="224"
        y={85 + reveal}
        width="72"
        height="210"
        fill="#090A0D"
        stroke={accent}
        strokeOpacity="0.65"
        strokeWidth="2"
      />
      <line x1="90" y1="312" x2="430" y2="312" stroke="rgba(255,255,255,0.14)" strokeWidth="1.5" />
    </svg>
  );
};

function resolveRemotionBg(bg: string | undefined, archetype: string): string {
  if (bg && bg !== 'auto') return bg;
  if (archetype === 'phone_glow') return 'moonlit_bedroom';
  if (archetype === 'roots_underground') return 'misty_pine_forest';
  if (archetype === 'overthinking_spiral') return 'starry_cosmos';
  if (archetype === 'lonely_horizon') return 'crimson_sunset';
  if (archetype === 'comparison_stairs') return 'cyber_city_rain';
  return 'midnight_void';
}

const BG_GRADIENTS: Record<string, string> = {
  midnight_void: 'radial-gradient(circle at 50% 42%, #10131A 0%, #07080B 100%)',
  moonlit_bedroom: 'linear-gradient(180deg, #070A12 0%, #0B0F1A 65%, #06070A 100%)',
  cyber_city_rain: 'linear-gradient(180deg, #070914 0%, #101426 55%, #07080C 100%)',
  crimson_sunset: 'linear-gradient(180deg, #0D0814 0%, #3B111E 45%, #7C2D12 72%, #08070A 100%)',
  dawn_sunrise: 'linear-gradient(180deg, #0B1324 0%, #1E293B 42%, #854D0E 68%, #090A0D 100%)',
  deep_ocean_abyss: 'linear-gradient(180deg, #092436 0%, #061523 50%, #030810 100%)',
  starry_cosmos: 'linear-gradient(135deg, #05060F 0%, #0B0D1F 50%, #070510 100%)',
  rainy_streetlamp: 'linear-gradient(180deg, #07090F 0%, #050608 100%)',
  misty_pine_forest: 'linear-gradient(180deg, #071113 0%, #0F1F22 60%, #050809 100%)',
  minimal_desk_lamp: 'linear-gradient(180deg, #090A0E 0%, #0D0F15 100%)',
  aurora_night: 'linear-gradient(180deg, #040914 0%, #071422 65%, #050609 100%)',
  subway_tunnel: 'linear-gradient(180deg, #06070B 0%, #0A0C14 55%, #050609 100%)',
  snowfall_winter: 'linear-gradient(180deg, #0B1220 0%, #152033 65%, #080B12 100%)',
  desert_dunes: 'linear-gradient(180deg, #120C18 0%, #3E2018 55%, #0A0708 100%)',
  storm_lightning: 'linear-gradient(180deg, #07090F 0%, #121826 60%, #06070A 100%)',
  library_archive: 'linear-gradient(180deg, #0F0B09 0%, #070606 100%)',
  zen_temple_mist: 'linear-gradient(180deg, #0A0D12 0%, #141923 60%, #07080B 100%)',
  rooftop_overlook: 'linear-gradient(180deg, #060812 0%, #11162B 65%, #06070A 100%)',
  volcanic_embers: 'linear-gradient(180deg, #090608 0%, #1B0B0A 60%, #070505 100%)',
};

const BackgroundBackdrop: React.FC<{
  bg: string;
  bgImage?: string;
  frame: number;
  accent: string;
}> = ({ bg, bgImage, frame, accent }) => {
  if (bg === 'custom_image' && bgImage) {
    return (
      <AbsoluteFill style={{ opacity: 0.6 }}>
        <Img src={asset(bgImage)} alt="Scene background" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(8,9,12,0.4) 0%, rgba(8,9,12,0.8) 100%)' }} />
      </AbsoluteFill>
    );
  }
  const drift = (frame * 2.5) % 1000;
  return (
    <AbsoluteFill style={{ background: BG_GRADIENTS[bg] || BG_GRADIENTS.midnight_void }}>
      <svg width="100%" height="100%" viewBox="0 0 1000 562" preserveAspectRatio="xMidYMid slice">
        {(bg === 'starry_cosmos' || bg === 'aurora_night' || bg === 'rooftop_overlook') &&
          Array.from({ length: 36 }).map((_, i) => (
            <circle
              key={i}
              cx={((i * 73) % 980) + 10}
              cy={((i * 41) % 340) + 12}
              r={i % 3 === 0 ? 2 : 1.1}
              fill="#F8FAFC"
              fillOpacity={0.35 + ((Math.sin(frame * 0.08 + i) + 1) * 0.3)}
            />
          ))}
        {bg === 'aurora_night' && (
          <path
            d={\`M0 140 Q250 \${100 + Math.sin(frame * 0.04) * 28} 500 130 T1000 120 L1000 260 L0 260 Z\`}
            fill="#34D399"
            fillOpacity="0.14"
          />
        )}
        {bg === 'cyber_city_rain' &&
          Array.from({ length: 14 }).map((_, i) => {
            const h = 110 + ((i * 53) % 160);
            return (
              <rect
                key={i}
                x={i * 72}
                y={360 - h}
                width={68}
                height={h + 210}
                fill={i % 2 === 0 ? '#0B0E18' : '#0E1220'}
              />
            );
          })}
        {bg === 'subway_tunnel' &&
          [0, 1, 2, 3, 4].map((i) => {
            const lx = (((i * 220 - drift * 3.5) % 1200) + 1200) % 1200 - 100;
            return (
              <rect
                key={i}
                x={lx}
                y="80"
                width="8"
                height="210"
                fill={i % 2 === 0 ? accent : '#E2E8F0'}
                fillOpacity="0.28"
              />
            );
          })}
        {bg === 'misty_pine_forest' &&
          Array.from({ length: 16 }).map((_, i) => {
            const tx = i * 66;
            const th = 120 + ((i * 37) % 90);
            return (
              <polygon
                key={i}
                points={\`\${tx},\${330 - th} \${tx - 38},330 \${tx + 38},330\`}
                fill="#070E10"
              />
            );
          })}
        {bg === 'desert_dunes' && (
          <path d="M0 320 Q260 270 540 325 T1000 300 L1000 562 L0 562 Z" fill="#1E110E" />
        )}
        {bg === 'volcanic_embers' &&
          Array.from({ length: 24 }).map((_, i) => (
            <circle
              key={i}
              cx={((i * 89 + Math.sin(frame * 0.06 + i) * 20) % 1000 + 1000) % 1000}
              cy={((560 - (frame * 2.2 + i * 35)) % 560 + 560) % 560}
              r="2.2"
              fill={i % 2 === 0 ? '#FB923C' : accent}
              fillOpacity="0.65"
            />
          ))}
        {bg === 'snowfall_winter' &&
          Array.from({ length: 30 }).map((_, i) => (
            <circle
              key={i}
              cx={((i * 67 + Math.sin(frame * 0.05 + i) * 18) % 1000 + 1000) % 1000}
              cy={(frame * 1.8 + i * 29) % 560}
              r="2"
              fill="#F1F5F9"
              fillOpacity="0.48"
            />
          ))}
      </svg>
    </AbsoluteFill>
  );
};

const SceneVisual: React.FC<{ scene: SceneData; sceneIndex: number }> = ({ scene, sceneIndex }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();

  // Scale UI cleanly for 1080p vs 4K UHD
  const resScale = Math.min(width, height) / 1080;
  const progress = Math.min(1, frame / scene.durationInFrames);
  const t = frame / Math.max(1, fps);
  const isVert = height > width;
  const effectiveAccent =
    scene.accentOverride && /^#[0-9A-Fa-f]{6}$/.test(scene.accentOverride)
      ? scene.accentOverride
      : ACCENT_COLOR;

  const fadeIn = interpolate(frame, [0, Math.round(fps * 0.6)], [0, 1], {
    extrapolateRight: 'clamp',
  });
  const fadeOut = interpolate(
    frame,
    [scene.durationInFrames - Math.round(fps * 0.4), scene.durationInFrames],
    [1, 0],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );
  const opacity = fadeIn * fadeOut;

  const camScale =
    scene.cameraZoom === 'in'
      ? interpolate(progress, [0, 1], [1, 1.07])
      : scene.cameraZoom === 'out'
      ? interpolate(progress, [0, 1], [1.07, 1])
      : 1;

  // Per-scene camera framing layout transform
  const layout = scene.layout || 'center_stage';
  const layoutShiftX =
    layout === 'rule_of_thirds_left'
      ? -width * (isVert ? 0.08 : 0.16)
      : layout === 'rule_of_thirds_right'
      ? width * (isVert ? 0.08 : 0.16)
      : 0;
  const layoutShiftY =
    layout === 'cinematic_closeup'
      ? height * 0.04
      : layout === 'wide_establishing'
      ? -height * 0.02
      : 0;
  const layoutZoom =
    layout === 'cinematic_closeup' ? 1.28 : layout === 'wide_establishing' ? 0.82 : 1;

  const slideY = spring({ frame, fps, config: { damping: 20 } });
  const words = scene.headline.split(' ').filter(Boolean);
  const highlightLower = scene.highlightWord.toLowerCase();
  const activeWordCursor =
    Math.min(1, Math.max(0, (progress - 0.04) / 0.74)) * Math.max(1, words.length);

  // Per-scene transition style
  const trans = scene.transition || 'dip_black';
  const dipFrames = Math.max(1, Math.round(fps * 0.32));
  const dissolveFrames = Math.max(1, Math.round(fps * 0.48));
  const flashFrames = Math.max(1, Math.round(fps * 0.28));
  const enterDark = 1 - Math.min(1, frame / dipFrames);
  const exitDark = 1 - Math.min(1, (scene.durationInFrames - frame) / dipFrames);
  const dipAlpha = trans === 'dip_black' ? Math.max(enterDark, exitDark) * 0.85 : 0;
  const dissolveAlpha =
    trans === 'cross_dissolve'
      ? Math.max(
          1 - Math.min(1, frame / dissolveFrames),
          1 - Math.min(1, (scene.durationInFrames - frame) / dissolveFrames)
        ) * 0.62
      : 0;
  const flashInAlpha = trans === 'light_flash' ? (1 - Math.min(1, frame / flashFrames)) * 0.35 : 0;
  const flashOutAlpha =
    trans === 'light_flash'
      ? (1 - Math.min(1, (scene.durationInFrames - frame) / Math.round(fps * 0.24))) * 0.82
      : 0;

  const isSplitRightText = !isVert && layout === 'rule_of_thirds_left';
  const isSplitLeftText = !isVert && layout === 'rule_of_thirds_right';
  const textCenterPct = isSplitRightText ? '63%' : isSplitLeftText ? '37%' : '50%';
  const textWidthPct = isVert ? '84%' : isSplitRightText || isSplitLeftText ? '48%' : '74%';
  const showEditorialRule = isSplitRightText || isSplitLeftText || layout === 'cinematic_closeup';

  const effectiveBg = resolveRemotionBg(scene.background, scene.archetype);
  const sceneCharStyle =
    scene.characterStyleOverride && scene.characterStyleOverride !== 'auto'
      ? scene.characterStyleOverride
      : CHARACTER_STYLE;
  const sceneVisualTheme =
    scene.visualThemeOverride && scene.visualThemeOverride !== 'auto'
      ? scene.visualThemeOverride
      : VISUAL_THEME;
  const sceneHeroImg = scene.characterImageUrl || HERO_IMAGE_URL;
  const shakeX = Math.sin(frame * 0.088 + sceneIndex * 1.7) * 1.6 * resScale;
  const shakeY = Math.cos(frame * 0.071 + sceneIndex * 2.3) * 1.5 * resScale;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: sceneVisualTheme === 'warm_paper' ? '#F3EFE6' : '#090A0D',
        justifyContent: 'center',
        alignItems: 'center',
        overflow: 'hidden',
      }}
    >
      <BackgroundBackdrop
        bg={effectiveBg}
        bgImage={scene.backgroundImageUrl}
        frame={frame + sceneIndex * 30}
        accent={effectiveAccent}
      />
      {sceneVisualTheme === 'warm_paper' && (
        <AbsoluteFill
          style={{
            backgroundColor: 'rgba(243, 239, 230, 0.14)',
            backgroundImage: 'repeating-linear-gradient(to bottom, transparent, transparent 36px, rgba(28, 25, 23, 0.045) 36px, rgba(28, 25, 23, 0.045) 37px)',
            pointerEvents: 'none',
          }}
        />
      )}
      {sceneVisualTheme === 'cyber_blueprint' && (
        <AbsoluteFill
          style={{
            backgroundColor: 'rgba(6, 22, 40, 0.34)',
            backgroundImage:
              'linear-gradient(to right, rgba(56,189,248,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(56,189,248,0.08) 1px, transparent 1px)',
            backgroundSize: '48px 48px',
            pointerEvents: 'none',
          }}
        />
      )}
      {/* Animated Character / Scene Layer */}
      {sceneCharStyle === 'image_card' ? (
        sceneHeroImg.includes('file_00000000c19481fa95ecdde8abaf6825') ||
        sceneHeroImg.includes('file_000000005e44823092150d115566ccf7') ? (
          <div
            style={{
              transform: \`translate(\${layoutShiftX + shakeX}px, \${layoutShiftY + shakeY}px) scale(\${camScale * layoutZoom * resScale * ${isVertical ? '1.35' : '1.45'}})\`,
              marginBottom: ${isVertical ? 340 : 190} * resScale,
              opacity,
            }}
          >
            <svg width="520" height="400" viewBox="0 0 520 400" style={{ pointerEvents: 'none' }}>
              <ComicSpriteOverlay
                frame={frame}
                fps={fps}
                accent={effectiveAccent}
                archetype={scene.archetype}
                spritePoseId={
                  scene.spritePoseId && scene.spritePoseId !== 'auto'
                    ? scene.spritePoseId
                    : sceneHeroImg.includes('file_000000005e44823092150d115566ccf7')
                    ? 's2_standing_pockets'
                    : 'standing_pockets'
                }
                pose={scene.characterPose}
                expression={scene.characterExpression}
                facing={scene.characterFacing}
                anchorX={260}
                anchorY={315}
                heroScale={1.08}
              />
            </svg>
          </div>
        ) : (
          <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', opacity }}>
            {/* Layer 1: Backdrop Sky & Ruins with Ken Burns Zoom + Parallax Pan */}
            <Img
              src={asset(sceneHeroImg)}
              alt="Hero scene backdrop"
              style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                transform: \`translate(\${shakeX + Math.sin(t * 0.55) * 14 * resScale}px, \${shakeY + Math.cos(t * 0.42) * 10 * resScale}px) scale(\${camScale * (1.05 + progress * 0.06)})\`,
              }}
            />
            {/* Layer 2: Foreground Ruins Depth Separation */}
            <Img
              src={asset(sceneHeroImg)}
              alt=""
              style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                clipPath: 'inset(60% 0 0 0)',
                transform: \`translate(\${shakeX + Math.sin(t * 0.55) * 20 * resScale}px, \${shakeY + Math.sin(t * 1.1) * 2 * resScale}px) scale(\${camScale * (1.05 + progress * 0.06)})\`,
              }}
            />
            {/* Layer 3: Articulated Center Character Silhouette Breathing & Sway */}
            <Img
              src={asset(sceneHeroImg)}
              alt=""
              style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                clipPath: 'ellipse(14% 25% at 50% 60%)',
                transformOrigin: '50% 78%',
                transform: \`translate(\${shakeX + Math.sin(t * 0.55) * 14 * resScale}px, \${shakeY + Math.cos(t * 0.42) * 10 * resScale}px) rotate(\${Math.sin(t * 1.35) * 1.05}deg) scale(\${camScale * (1.05 + progress * 0.06) * (1 - Math.sin(t * 2.1) * 0.008)}, \${camScale * (1.05 + progress * 0.06) * (1 + Math.sin(t * 2.1) * 0.022)})\`,
              }}
            />
            {/* Layer 4: Pulsing Moonlight Rim Halo */}
            <div
              style={{
                position: 'absolute',
                inset: 0,
                background: \`radial-gradient(circle at 50% 28%, \${effectiveAccent}33 0%, rgba(9,10,13,0) 48%)\`,
                opacity: 0.65 + Math.sin(t * 1.8) * 0.3,
                pointerEvents: 'none',
              }}
            />
          </div>
        )
      ) : (
        <div
          style={{
            transform: \`translate(\${layoutShiftX + shakeX}px, \${layoutShiftY + shakeY}px) scale(\${camScale * layoutZoom * resScale * ${isVertical ? '1.35' : '1.45'}})\`,
            marginBottom: ${isVertical ? 340 : 190} * resScale,
            opacity,
          }}
        >
          {scene.archetype === 'custom_svg' && scene.customSvg ? (
            <div
              style={{ width: 520, height: 400, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              dangerouslySetInnerHTML={{ __html: scene.customSvg }}
            />
          ) : scene.archetype === 'phone_glow' ? (
            <PhoneGlowSvg frame={frame} progress={progress} accent={effectiveAccent} charStyle={sceneCharStyle} />
          ) : scene.archetype === 'roots_underground' ? (
            <RootsUndergroundSvg progress={progress} accent={effectiveAccent} />
          ) : scene.archetype === 'overthinking_spiral' ? (
            <OverthinkingSpiralSvg frame={frame} progress={progress} accent={effectiveAccent} charStyle={sceneCharStyle} />
          ) : scene.archetype === 'lonely_horizon' ? (
            <LonelyHorizonSvg frame={frame} progress={progress} accent={effectiveAccent} charStyle={sceneCharStyle} />
          ) : scene.archetype === 'comparison_stairs' ? (
            <ComparisonStairsSvg frame={frame} progress={progress} accent={effectiveAccent} charStyle={sceneCharStyle} />
          ) : (
            <MinimalMonolithSvg frame={frame} progress={progress} accent={effectiveAccent} />
          )}
          {usesCharacterRigOrSprite(sceneCharStyle) && scene.archetype !== 'custom_svg' && (
            <svg
              width="520"
              height="400"
              viewBox="0 0 520 400"
              style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
            >
              {sceneCharStyle === 'comic_hoodie' ? (
                <ComicSpriteOverlay
                  frame={frame}
                  fps={fps}
                  accent={effectiveAccent}
                  archetype={scene.archetype}
                  spritePoseId={scene.spritePoseId}
                  pose={scene.characterPose}
                  expression={scene.characterExpression}
                  facing={scene.characterFacing}
                  anchorX={
                    scene.archetype === 'roots_underground'
                      ? 185
                      : scene.archetype === 'comparison_stairs'
                      ? 115 + progress * 1.3 * 52
                      : scene.archetype === 'phone_glow'
                      ? 245
                      : 260
                  }
                  anchorY={
                    scene.archetype === 'roots_underground'
                      ? 145
                      : scene.archetype === 'comparison_stairs'
                      ? 278 - progress * 1.3 * 28
                      : scene.archetype === 'lonely_horizon'
                      ? 250
                      : scene.archetype === 'phone_glow'
                      ? 320
                      : 312
                  }
                  heroScale={
                    scene.archetype === 'roots_underground'
                      ? 0.72
                      : scene.archetype === 'comparison_stairs'
                      ? 0.64
                      : scene.archetype === 'phone_glow'
                      ? 1.15
                      : 0.92
                  }
                />
              ) : (
                <HoodieHeroOverlay
                  frame={frame}
                  fps={fps}
                  accent={effectiveAccent}
                  charStyle={sceneCharStyle}
                  archetype={scene.archetype}
                  pose={scene.characterPose}
                  expression={scene.characterExpression}
                  facing={scene.characterFacing}
                  anchorX={
                    scene.archetype === 'roots_underground'
                      ? 185
                      : scene.archetype === 'comparison_stairs'
                      ? 115 + progress * 1.3 * 52
                      : scene.archetype === 'phone_glow'
                      ? 245
                      : 260
                  }
                  anchorY={
                    scene.archetype === 'roots_underground'
                      ? 145
                      : scene.archetype === 'comparison_stairs'
                      ? 278 - progress * 1.3 * 28
                      : scene.archetype === 'lonely_horizon'
                      ? 250
                      : scene.archetype === 'phone_glow'
                      ? 320
                      : 312
                  }
                  heroScale={
                    scene.archetype === 'roots_underground'
                      ? 0.72
                      : scene.archetype === 'comparison_stairs'
                      ? 0.64
                      : scene.archetype === 'phone_glow'
                      ? 1.15
                      : 0.85
                  }
                />
              )}
            </svg>
          )}
        </div>
      )}

      {/* Bottom Contrast Scrim */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background:
            sceneVisualTheme === 'warm_paper'
              ? 'linear-gradient(to top, rgba(243,239,230,0.95) 8%, rgba(243,239,230,0.45) 38%, rgba(243,239,230,0) 68%)'
              : 'linear-gradient(to top, rgba(9,10,13,0.95) 8%, rgba(9,10,13,0.45) 38%, rgba(9,10,13,0) 68%)',
          pointerEvents: 'none',
        }}
      />

      {/* Kinetic Typography */}
      <div
        style={{
          position: 'absolute',
          bottom: '${isVertical ? '16%' : '12%'}',
          left: textCenterPct,
          width: textWidthPct,
          textAlign: 'center',
          opacity,
          transform: \`translate(-50%, \${(1 - slideY) * 24 * resScale}px)\`,
        }}
      >
        {showEditorialRule && (
          <div
            style={{
              width: 68 * resScale,
              height: 3 * resScale,
              backgroundColor: effectiveAccent,
              opacity: 0.82,
              margin: \`0 auto \${18 * resScale}px\`,
            }}
          />
        )}
        <h1
          style={{
            fontFamily: resolveFontFamily(CAPTION_FONT),
            fontSize: ${isVertical ? 60 : 58} * resScale,
            fontWeight: 600,
            lineHeight: 1.24,
            color: sceneVisualTheme === 'warm_paper' ? '#1C1917' : sceneVisualTheme === 'vintage_sepia' ? '#FEF3C7' : '#F3F4F6',
            margin: 0,
            textShadow: sceneVisualTheme === 'warm_paper' ? '0 4px 12px rgba(243,239,230,0.6)' : '0 8px 28px rgba(0,0,0,0.85)',
          }}
        >
          {words.map((word, idx) => {
            const clean = word.toLowerCase().replace(/[.,!?;:'"]/g, '');
            const isMatch = highlightLower && highlightLower.split(' ').includes(clean);
            const isSpoken = idx <= activeWordCursor;
            const color = isMatch
              ? isSpoken
                ? effectiveAccent
                : sceneVisualTheme === 'warm_paper'
                ? 'rgba(28,25,23,0.35)'
                : 'rgba(255,255,255,0.45)'
              : isSpoken
              ? sceneVisualTheme === 'warm_paper'
                ? '#1C1917'
                : sceneVisualTheme === 'vintage_sepia'
                ? '#FEF3C7'
                : '#F8FAFC'
              : sceneVisualTheme === 'warm_paper'
              ? 'rgba(28,25,23,0.42)'
              : 'rgba(243,244,246,0.42)';
            return (
              <span
                key={idx}
                style={{
                  color,
                  textShadow: isMatch && isSpoken ? \`0 0 18px \${effectiveAccent}80\` : undefined,
                }}
              >
                {word}{' '}
              </span>
            );
          })}
        </h1>
        {scene.subtext && (
          <p
            style={{
              fontFamily: 'DM Sans, sans-serif',
              fontSize: ${isVertical ? 30 : 28} * resScale,
              color: sceneVisualTheme === 'warm_paper' ? '#57534E' : sceneVisualTheme === 'vintage_sepia' ? '#D6D3D1' : '#9CA3AF',
              marginTop: 22 * resScale,
            }}
          >
            {scene.subtext}
          </p>
        )}
      </div>

      {/* Vintage Sepia Warm Grade */}
      {sceneVisualTheme === 'vintage_sepia' && (
        <AbsoluteFill
          style={{
            backgroundColor: 'rgba(146, 84, 28, 0.16)',
            pointerEvents: 'none',
          }}
        />
      )}

      {/* Per-Scene Cinema Transitions */}
      {dipAlpha > 0.01 && (
        <AbsoluteFill
          style={{
            backgroundColor: \`rgba(\${sceneVisualTheme === 'warm_paper' ? '243, 239, 230' : '4, 5, 7'}, \${dipAlpha})\`,
            pointerEvents: 'none',
          }}
        />
      )}
      {dissolveAlpha > 0.01 && (
        <AbsoluteFill
          style={{
            backgroundColor: \`rgba(\${sceneVisualTheme === 'warm_paper' ? '243, 239, 230' : '8, 9, 13'}, \${dissolveAlpha})\`,
            pointerEvents: 'none',
          }}
        />
      )}
      {flashInAlpha > 0.01 && (
        <AbsoluteFill
          style={{
            backgroundColor: effectiveAccent,
            opacity: flashInAlpha,
            pointerEvents: 'none',
          }}
        />
      )}
      {flashOutAlpha > 0.01 && (
        <AbsoluteFill
          style={{
            backgroundColor: \`rgba(\${sceneVisualTheme === 'warm_paper' ? '243, 239, 230' : '4, 5, 7'}, \${flashOutAlpha})\`,
            pointerEvents: 'none',
          }}
        />
      )}

      {/* 35mm SVG Film Grain + Radial Vignette */}
      <svg
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          opacity: GRAIN_OPACITY,
          pointerEvents: 'none',
          mixBlendMode: 'overlay',
        }}
      >
        <filter id="cinemaGrain">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.8"
            numOctaves="3"
            seed={frame % 24}
          />
        </filter>
        <rect width="100%" height="100%" filter="url(#cinemaGrain)" />
      </svg>
      <AbsoluteFill
        style={{
          background:
            'radial-gradient(circle, rgba(0,0,0,0) 45%, rgba(0,0,0,0.68) 100%)',
          pointerEvents: 'none',
        }}
      />
    </AbsoluteFill>
  );
};

export const DayOneFilmComposition: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height, durationInFrames } = useVideoConfig();
  const isHorizontal = width > height;
  const barH = CINEMA_BARS && isHorizontal ? Math.round(height * 0.055) : 0;
  const overallPct = Math.min(1, Math.max(0, frame / Math.max(1, durationInFrames)));
  const resScale = Math.min(width, height) / 1080;

  React.useEffect(() => {
    const urls = Array.from(
      new Set([
        ...Object.values(COMIC_POSES).map((p) => p.sheetUrl),
        HERO_IMAGE_URL,
        ...SCENES.flatMap((sc) => [sc.characterImageUrl || '', sc.backgroundImageUrl || '']),
      ].filter(Boolean))
    );
    const handle = delayRender('Preloading images');
    Promise.all(
      urls.map(
        (u) =>
          new Promise<void>((resolve) => {
            const im = new window.Image();
            im.onload = () => resolve();
            im.onerror = () => resolve();
            im.src = asset(u);
          })
      )
    ).then(() => continueRender(handle));
  }, []);

  let offset = 0;
  return (
    <AbsoluteFill style={{ backgroundColor: '#090A0D' }}>
${withAudio ? `      <Audio src={staticFile('${audioFile}')} />\n` : ''}      {SCENES.map((scene, idx) => {
        const from = offset;
        offset += scene.durationInFrames;
        return (
          <Sequence key={idx} from={from} durationInFrames={scene.durationInFrames}>
            <SceneVisual scene={scene} sceneIndex={idx} />
          </Sequence>
        );
      })}

      {/* 2.39:1 Cinema Letterbox Bars */}
      {barH > 0 && (
        <>
          <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: barH, backgroundColor: '#040507', pointerEvents: 'none' }} />
          <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: barH, backgroundColor: '#040507', pointerEvents: 'none' }} />
        </>
      )}

      {/* Channel Watermark */}
      {WATERMARK_TEXT && (
        <div
          style={{
            position: 'absolute',
            top: (barH > 0 ? barH : 24 * resScale) + 18 * resScale,
            right: 36 * resScale,
            fontFamily: 'DM Sans, sans-serif',
            fontSize: 22 * resScale,
            fontWeight: 500,
            color: VISUAL_THEME === 'warm_paper' ? 'rgba(28, 25, 23, 0.48)' : 'rgba(248, 250, 252, 0.34)',
            pointerEvents: 'none',
          }}
        >
          {WATERMARK_TEXT}
        </div>
      )}

      {/* Hairline Film Progress Bar */}
      {SHOW_PROGRESS_BAR && (
        <div
          style={{
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
            height: 4 * resScale,
            backgroundColor: 'rgba(255,255,255,0.08)',
            pointerEvents: 'none',
          }}
        >
          <div
            style={{
              width: \`\${overallPct * 100}%\`,
              height: '100%',
              backgroundColor: ACCENT_COLOR,
            }}
          />
        </div>
      )}
    </AbsoluteFill>
  );
};

const totalFrames = SCENES.reduce((acc, s) => acc + s.durationInFrames, 0);

// Configured for ${is4k ? '4K UHD' : '1080p Full HD'} (${width}x${height} @ ${fps}fps)
export const RemotionRoot: React.FC = () => (
  <Composition
    id="DayOneFilm"
    component={DayOneFilmComposition}
    durationInFrames={totalFrames}
    fps={${fps}}
    width={${width}}
    height={${height}}
  />
);
`;
}

export function generateStandaloneHtmlCode(project: FilmProject): string {
  const width = project.aspectRatio === '9:16' ? 1080 : 1920;
  const height = project.aspectRatio === '9:16' ? 1920 : 1080;

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${project.title}</title>
  <style>
    body { margin: 0; background: #000; display: grid; place-items: center; height: 100vh; }
    canvas { max-width: 100vw; max-height: 100vh; background: #090a0d; }
  </style>
</head>
<body>
  <canvas id="stage" width="${width}" height="${height}"></canvas>
  <script>
    const PROJECT = ${JSON.stringify(project, null, 2)};
    const canvas = document.getElementById('stage');
    const ctx = canvas.getContext('2d');
    const start = performance.now();

    function getScene(t) {
      let elapsed = 0;
      for (const s of PROJECT.scenes) {
        if (t < elapsed + s.durationSec) return { s, p: (t - elapsed) / s.durationSec };
        elapsed += s.durationSec;
      }
      const last = PROJECT.scenes[PROJECT.scenes.length - 1];
      return { s: last, p: 1 };
    }

    function loop(now) {
      const total = PROJECT.scenes.reduce((a, b) => a + b.durationSec, 0);
      const t = ((now - start) / 1000) % total;
      const { s, p } = getScene(t);

      ctx.fillStyle = '#090a0d';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const grad = ctx.createRadialGradient(
        canvas.width / 2, canvas.height * 0.42, 10,
        canvas.width / 2, canvas.height * 0.42, canvas.width * 0.35
      );
      grad.addColorStop(0, PROJECT.accentColor + '44');
      grad.addColorStop(1, 'transparent');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.globalAlpha = Math.min(1, p * 6) * Math.min(1, (1 - p) * 8);
      ctx.fillStyle = '#F3F4F6';
      ctx.font = '600 54px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(s.headline, canvas.width / 2, canvas.height * 0.76, canvas.width * 0.82);

      ctx.fillStyle = '#9CA3AF';
      ctx.font = '400 28px sans-serif';
      ctx.fillText(s.subtext, canvas.width / 2, canvas.height * 0.83, canvas.width * 0.8);
      ctx.globalAlpha = 1;

      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
  </script>
</body>
</html>`;
}

export function generateGitHubWorkflowYaml(
  project: FilmProject,
  resolution: ExportResolution = '1080p'
): string {
  const safeSlug =
    project.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'current-film';

  return `name: Render ${project.title}

on:
  workflow_dispatch:
    inputs:
      film_file:
        description: 'Film JSON path'
        required: true
        default: 'films/${safeSlug}.json'
        type: string
      resolution:
        description: 'Output resolution'
        required: true
        default: '${resolution}'
        type: choice
        options:
          - '1080p'
          - '4k'
  push:
    paths:
      - 'films/*.json'

jobs:
  render-mp4:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '22'
          cache: 'npm'
      - run: npm ci
      - name: Prepare Remotion project
        run: >
          npx tsx scripts/ci-render.ts
          --film "\${{ inputs.film_file || 'films/${safeSlug}.json' }}"
          --resolution "\${{ inputs.resolution || '${resolution}' }}"
          --out "out/${safeSlug}.mp4"
          --prepare-only
      - name: Install Remotion & Chromium
        working-directory: .remotion-ci
        run: |
          npm install --no-audit --no-fund
          npx remotion browser ensure
      - name: Render MP4 Video
        working-directory: .remotion-ci
        run: npx remotion render src/index.ts DayOneFilm "../out/${safeSlug}.mp4"
      - uses: actions/upload-artifact@v4
        with:
          name: ${safeSlug}-mp4
          path: out/${safeSlug}.mp4
`;
}

