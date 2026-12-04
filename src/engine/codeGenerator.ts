import type { ExportResolution, FilmProject } from '../types/film';

export interface RemotionCodeOptions {
  /**
   * CI mode: loads Google Fonts through @remotion/google-fonts and plays the
   * pre-mixed soundtrack (background music + ambience + SFX) found at public/<audioFile>.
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
  const shortFilm = project.style === 'short_film';
  // Film look (grain + vignette) is on by default, also for short films. Set "filmLook": false to turn it off.
  const filmLook = project.filmLook !== false;
  const grainLevel = filmLook ? Math.max(Number(project.grainIntensity) || 0, shortFilm ? 0.35 : 0) : Number(project.grainIntensity) || 0;

  // Use the exact duration of each requested clip. A scene may contain 1, 2, 3 or
  // any number of shots; we never duplicate a shot to fill a fixed three-clip template.
  // If clips are present, their durations define the scene duration (scene.durationSec
  // remains a backwards-compatible fallback only when no clips are supplied).
  const renderShots = project.scenes.flatMap((s) => {
    const requested = Array.isArray(s.clips) ? s.clips.filter((c) => c && Number(c.durationSec) > 0) : [];
    const clips = requested.length ? requested : [{ durationSec: s.durationSec, kit: s.kit, cameraZoom: s.cameraZoom, transition: s.transition }];
    const durations = clips.map((c) => Math.max(0.25, Number(c.durationSec) || 0.25));
    return clips.map((clip, clipIndex) => ({
      kit: {
        ...(clip.kit || s.kit),
        character: (clip.kit || s.kit)?.character || project.character || 'hero',
        ...(!(clip.kit || s.kit)?.shot && /close|tight|intimate/.test(`${clip.layout || s.layout || ''} ${clip.shotType || s.shotType || ''}`) ? { shot: 'closeup' as const } : {}),
        ...((clip.kit || s.kit)?.blurBg === undefined && /close|tight|intimate|shallow|subject/.test(`${clip.layout || s.layout || ''} ${clip.shotType || s.shotType || ''} ${clip.focus || s.focus || ''}`) ? { blurBg: true } : {}),
      },
      layout: clip.layout || s.layout || 'center_stage',
      transition: clip.transition || (clipIndex === 0 ? (s.transition || 'cross_dissolve') : 'cross_dissolve'),
      transitionOverlapInFrames: Math.round(Math.min(Math.max(0, Number(clip.transitionOverlapSec ?? s.transitionOverlapSec ?? 0.7)), durations[clipIndex] * 0.45, 1.2) * fps),
      accentOverride: clip.accentOverride || s.accentOverride || '',
      headline: clipIndex === 0 ? s.headline : '',
      highlightWord: clipIndex === 0 ? s.highlightWord : '',
      subtext: clipIndex === 0 ? s.subtext : '',
      durationInFrames: Math.max(1, Math.round(durations[clipIndex] * fps)),
      cameraZoom: clip.cameraZoom || s.cameraZoom || 'static',
      cameraAngle: clip.cameraAngle || s.cameraAngle || 'eye_level',
      cameraMove: clip.cameraMove || s.cameraMove || 'locked_off',
      shotType: clip.shotType || 'medium_shot',
      visualDescription: clip.visualDescription || s.visualDescription || '',
      action: clip.action || '',
      lighting: clip.lighting || s.lighting || '',
      composition: clip.composition || '',
      focus: clip.focus || '',
      sfxCue: clip.sfxCue || (clipIndex === 0 ? s.sfxCue : 'none'),
      visualThemeOverride: clip.visualThemeOverride || s.visualThemeOverride || 'auto',
    }));
  });
  const scenesJson = JSON.stringify(renderShots, null, 2);

  return `import React from 'react';
import {
  AbsoluteFill,
  Composition,
  Sequence,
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
${shortFilm ? "import { loadFont as loadComicNeue } from '@remotion/google-fonts/ComicNeue';\n" : ''}
loadOutfit();
loadDMSans();
loadPlayfair();
loadJetBrainsMono();
${shortFilm ? 'loadComicNeue(); // handwritten look for kit text (day label, inner voice, captions)\n' : ''}` : ''}
import { renderKit, formatKitDay, type KitSceneInput } from './storyKit';

// Root-relative assets (/assets/...) live in Remotion's public/ folder.
const asset = (u: string): string =>
  !u || /^(https?:|data:|blob:)/.test(u) || !u.startsWith('/') ? u : staticFile(u.slice(1));

interface SceneData {
  // All visuals (set, character, pose, face, prop, fx, cast) come from storyKit.ts via renderKit().
  kit: KitSceneInput;
  layout?: 'center_stage' | 'rule_of_thirds_left' | 'rule_of_thirds_right' | 'cinematic_closeup' | 'wide_establishing';
  transition?: 'dip_black' | 'cross_dissolve' | 'hard_cut' | 'light_flash';
  transitionOverlapInFrames: number;
  accentOverride?: string;
  headline: string;
  highlightWord: string;
  subtext: string;
  durationInFrames: number;
  cameraZoom: 'in' | 'out' | 'static';
  cameraAngle?: string;
  cameraMove?: string;
  shotType?: string;
  visualDescription?: string;
  action?: string;
  lighting?: string;
  composition?: string;
  focus?: string;
  sfxCue: string;
  visualThemeOverride?: string;
}

const ACCENT_COLOR = '${project.accentColor}';
const VISUAL_THEME = '${project.visualTheme || 'cinema_noir'}';
const CAPTION_FONT = '${project.captionFont || 'outfit'}';
const SHORT_FILM = ${shortFilm};
const FILM_FONT = "Outfit, 'DM Sans', sans-serif";
const CINEMA_BARS = ${shortFilm ? project.cinemaBars === true : project.cinemaBars !== false};
const SHOW_PROGRESS_BAR = ${!shortFilm && project.showProgressBar !== false};
const WATERMARK_TEXT = ${JSON.stringify(shortFilm ? '' : project.watermarkText?.trim() || '')};
const GRAIN_OPACITY = ${(grainLevel * 0.14).toFixed(2)};
const SCENES: SceneData[] = ${scenesJson};
function resolveFontFamily(font: string): string {
  if (font === 'serif') return '"Playfair Display", Georgia, serif';
  if (font === 'mono') return '"JetBrains Mono", monospace';
  return 'Outfit, sans-serif';
}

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

  const fadeIn = interpolate(frame, [0, Math.round(fps * (SHORT_FILM ? 0.2 : 0.6))], [0, 1], {
    extrapolateRight: 'clamp',
  });
  const fadeOut = interpolate(
    frame,
    [scene.durationInFrames - Math.round(fps * (SHORT_FILM ? 0.2 : 0.4)), scene.durationInFrames],
    [1, 0],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );
  // Hard-cut shots stay fully visible: do not fade each cut to black. Other transitions keep their fades.
  const opacity = scene.transition === 'hard_cut' ? 1 : fadeIn * fadeOut;

  const camScale =
    scene.cameraZoom === 'in'
      ? interpolate(progress, [0, 1], [1, SHORT_FILM ? 1.035 : 1.07])
      : scene.cameraZoom === 'out'
      ? interpolate(progress, [0, 1], [SHORT_FILM ? 1.035 : 1.07, 1])
      : 1;
  const move = (scene.cameraMove || '').toLowerCase();
  const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
  const moveProgress = clamp01(progress);
  const panX = /pan[_ -]?left|track[_ -]?left|truck[_ -]?left/.test(move) ? interpolate(moveProgress, [0, 1], [width * 0.035, -width * 0.035])
    : /pan[_ -]?right|track[_ -]?right|truck[_ -]?right/.test(move) ? interpolate(moveProgress, [0, 1], [-width * 0.035, width * 0.035]) : 0;
  const panY = /tilt[_ -]?up|crane[_ -]?up/.test(move) ? interpolate(moveProgress, [0, 1], [height * 0.025, -height * 0.025])
    : /tilt[_ -]?down|crane[_ -]?down/.test(move) ? interpolate(moveProgress, [0, 1], [-height * 0.025, height * 0.025]) : 0;
  const moveZoom = /push[_ -]?in|dolly[_ -]?in/.test(move) ? interpolate(moveProgress, [0, 1], [1, 1.09])
    : /pull[_ -]?out|dolly[_ -]?out/.test(move) ? interpolate(moveProgress, [0, 1], [1.09, 1]) : 1;
  const angle = (scene.cameraAngle || '').toLowerCase();
  const angleZoomRaw = /low[_ -]?angle/.test(angle) ? 1.025 : /high[_ -]?angle|overhead/.test(angle) ? 0.985 : 1;
  const angleZoom = angleZoomRaw;
  const dutchRotate = /dutch/.test(angle) ? 1.2 : 0;

  // Per-scene camera framing layout transform
  const layout = scene.layout || 'center_stage';
  // Short films: keep the whole set + caption in frame (no thirds shift, no closeup crop, no wide inset box).
  const layoutShiftX = layout === 'rule_of_thirds_left'
    ? -width * (isVert ? 0.035 : (SHORT_FILM ? 0.055 : 0.16))
    : layout === 'rule_of_thirds_right'
    ? width * (isVert ? 0.035 : (SHORT_FILM ? 0.055 : 0.16))
    : 0;
  const layoutShiftY = layout === 'cinematic_closeup'
    ? height * (SHORT_FILM ? 0.015 : 0.04)
    : layout === 'wide_establishing' ? -height * 0.01 : 0;
  const kitHasShot = scene.kit?.shot === 'closeup' || scene.kit?.shot === 'medium';
  const layoutZoom = kitHasShot ? 1 : layout === 'cinematic_closeup' ? 1.22 : layout === 'wide_establishing' ? 0.86 : 1;
  const shot = (scene.shotType || '').toLowerCase();
  const shotZoom = kitHasShot ? 1 : /extreme|close/.test(shot) ? 1.08 : /wide|establish/.test(shot) ? 0.96 : 1;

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

  const sceneVisualTheme =
    scene.visualThemeOverride && scene.visualThemeOverride !== 'auto'
      ? scene.visualThemeOverride
      : VISUAL_THEME;
  // Vertical short film: zoom into the character and draw the on-screen text as big HTML overlays.
  const vertFilm = SHORT_FILM && isVert;
  const tSec = frame / fps;
  const durSec = scene.durationInFrames / fps;
  // Portrait framing: scale the story stage to the full 9:16 height. This is a
  // deliberate center crop of the 16:9 artwork so the character fills the phone screen.
  const zoomX = isVert ? (height * 16) / 9 / width : 1;
  const stageW = width * zoomX;
  const stageShiftX = 0;
  const kitScene = vertFilm ? { ...scene.kit, villain: undefined, caption: undefined, day: undefined } : scene.kit;
  const capParts = (scene.kit?.caption || '').split('|');
  const shakeX = SHORT_FILM ? 0 : Math.sin(frame * 0.088 + sceneIndex * 1.7) * 1.6 * resScale;
  const shakeY = SHORT_FILM ? 0 : Math.cos(frame * 0.071 + sceneIndex * 2.3) * 1.5 * resScale;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: sceneVisualTheme === 'warm_paper' ? '#F3EFE6' : '#090A0D',
        opacity: scene.transition === 'cross_dissolve' ? fadeIn * fadeOut : 1,
        justifyContent: 'center',
        alignItems: 'center',
        overflow: 'hidden',
      }}
    >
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
      {scene.lighting && /warm|golden|sunset|amber/i.test(scene.lighting) ? <AbsoluteFill style={{ background: 'linear-gradient(135deg, rgba(255,174,74,0.13), transparent 58%)', mixBlendMode: 'screen', pointerEvents: 'none' }} /> : null}
      {scene.lighting && /cold|blue|moonlight|night/i.test(scene.lighting) ? <AbsoluteFill style={{ background: 'rgba(35,80,150,0.10)', mixBlendMode: 'multiply', pointerEvents: 'none' }} /> : null}
      {scene.lighting && /backlight|silhouette|rim light/i.test(scene.lighting) ? <AbsoluteFill style={{ boxShadow: 'inset 0 0 100px rgba(255,220,150,0.18)', pointerEvents: 'none' }} /> : null}
      {scene.focus && /shallow|subject|foreground|center focus/i.test(scene.focus) ? <AbsoluteFill style={{ background: 'radial-gradient(ellipse at center, transparent 48%, rgba(0,0,0,0.22) 100%)', pointerEvents: 'none' }} /> : null}
      {/* Portrait 9:16: extend every scene to the full frame with a blurred, darkened cover layer. The sharp 16:9 story stage remains centered so important props are not cropped. */}
      {isVert && (
        <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', opacity, pointerEvents: 'none' }}>
          <div
            style={{
              position: 'absolute',
              left: '50%',
              top: '50%',
              height,
              aspectRatio: '16 / 9',
              transform: 'translate(-50%, -50%)',
              filter: 'blur(30px) brightness(0.6) saturate(1.2)',
            }}
            dangerouslySetInnerHTML={{ __html: renderKit(kitScene, frame / fps, scene.durationInFrames / fps) }}
          />
        </div>
      )}
      {/* storyKit stage: set + character + pose + face + prop + fx, animated by renderKit() */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          paddingTop: 0,
          opacity,
          transform: \`translate(\${layoutShiftX + shakeX + panX}px, \${layoutShiftY + shakeY + panY}px) rotate(\${dutchRotate}deg) scale(\${camScale * moveZoom * layoutZoom * angleZoom * shotZoom})\`,
          pointerEvents: 'none',
        }}
      >
        <div
          style={{ aspectRatio: '16 / 9', flexShrink: 0, width: isVert ? stageW : undefined, height: isVert ? height : '100%', transform: stageShiftX ? 'translateX(' + stageShiftX + 'px)' : undefined }}
          dangerouslySetInnerHTML={{ __html: renderKit(kitScene, frame / fps, scene.durationInFrames / fps) }}
        />
      </div>

      {vertFilm && (
        <div style={{ position: 'absolute', inset: 0, opacity, pointerEvents: 'none', fontFamily: FILM_FONT }}>
          {scene.kit?.day ? (
            <div style={{ position: 'absolute', left: 64, top: 150, color: '#bdbab0', fontSize: 36, letterSpacing: 7 }}>{formatKitDay(scene.kit.day, scene.kit.dayUnit)}</div>
          ) : null}
          {scene.kit?.villain ? (
            <div
              style={{
                position: 'absolute', left: 0, right: 0, top: 290, textAlign: 'center', color: '#ff4d4d', fontSize: 104,
                opacity: clamp01((tSec - durSec * 0.35) / 0.5), textShadow: '0 0 30px rgba(255,60,60,0.45)',
              }}
            >
              {scene.kit.villain}
            </div>
          ) : null}
          {scene.kit?.caption ? (
            <div
              style={{
                position: 'absolute', left: 0, right: 0, padding: '0 72px', textAlign: 'center', color: '#f1efe6',
                fontSize: 70, lineHeight: 1.25, opacity: clamp01(tSec / 0.5), textShadow: '0 4px 24px rgba(0,0,0,0.6)',
                ...(scene.kit.captionPos === 'bottom' ? { bottom: 330 } : { top: scene.kit?.villain ? 470 : 300 }),
              }}
            >
              {capParts[0]}
              {capParts[1] ? <div style={{ fontWeight: 800, fontSize: 78 }}>{capParts[1]}</div> : null}
            </div>
          ) : null}
        </div>
      )}

      {!SHORT_FILM && (<>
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

      </>)}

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

      {(<>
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
      </>)}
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

  let offset = 0;
  return (
    <AbsoluteFill style={{ backgroundColor: '#090A0D' }}>
${withAudio ? `      <Audio src={staticFile('${audioFile}')} />\n` : ''}      {SCENES.map((scene, idx) => {
        const from = offset;
        const overlap = idx > 0 && scene.transition === 'cross_dissolve' ? Math.min(scene.transitionOverlapInFrames, scene.durationInFrames - 1) : 0;
        const actualFrom = Math.max(0, from - overlap);
        offset += scene.durationInFrames - overlap;
        return (
          <Sequence key={idx} from={actualFrom} durationInFrames={scene.durationInFrames}>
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

const totalFrames = SCENES.reduce((acc, s, i) => acc + s.durationInFrames - (i > 0 && s.transition === 'cross_dissolve' ? Math.min(s.transitionOverlapInFrames, s.durationInFrames - 1) : 0), 0);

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

