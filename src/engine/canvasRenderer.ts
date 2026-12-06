import {
  type FilmProject,
  type FilmScene,
  type VisualTheme,
} from '../types/film';
import { renderKit, kitFocus, type KitSceneInput } from './storyKit';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - clamp(t, 0, 1), 3);
}

function easeInOutSine(t: number): number {
  return -(Math.cos(Math.PI * clamp(t, 0, 1)) - 1) / 2;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const num = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16);
  if (Number.isNaN(num)) return `rgba(249, 115, 22, ${alpha})`;
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function seeded(n: number): number {
  const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export function getTotalDuration(project: FilmProject): number {
  return Math.max(1, project.scenes.reduce((acc, s) => acc + s.durationSec, 0));
}

export function getSceneAtTime(
  project: FilmProject,
  timeSec: number
): { scene: FilmScene; index: number; clipIndex: number; localTime: number; progress: number } {
  const scenes = project.scenes;
  if (scenes.length === 0) {
    return {
      scene: {
        id: 'empty',
        kit: { set: 'void_spot', pose: 'stand' },
        headline: 'Add a scene to begin.',
        highlightWord: 'begin',
        subtext: '',
        durationSec: 5,
        sfxCue: 'none',
        cameraZoom: 'static',
      },
      index: 0,
      clipIndex: 0,
      localTime: 0,
      progress: 0,
    };
  }

  let elapsed = 0;
  for (let i = 0; i < scenes.length; i++) {
    const s = scenes[i];
    if (timeSec < elapsed + s.durationSec || i === scenes.length - 1) {
      const sceneLocal = clamp(timeSec - elapsed, 0, s.durationSec);
      const clips = Array.isArray(s.clips) ? s.clips.filter((c) => c && Number(c.durationSec) > 0) : [];
      if (clips.length) {
        const rawTotal = clips.reduce((sum, c) => sum + Math.max(0.1, Number(c.durationSec) || 0.1), 0);
        let clipElapsed = 0;
        for (let ci = 0; ci < clips.length; ci++) {
          const clip = clips[ci];
          const clipDuration = ci === clips.length - 1
            ? Math.max(0.1, s.durationSec - clipElapsed)
            : s.durationSec * Math.max(0.1, Number(clip.durationSec) || 0.1) / rawTotal;
          if (sceneLocal < clipElapsed + clipDuration || ci === clips.length - 1) {
            const local = clamp(sceneLocal - clipElapsed, 0, clipDuration);
            const clipScene: FilmScene = {
              ...s,
              kit: clip.kit || s.kit,
              layout: clip.layout || s.layout,
              accentOverride: clip.accentOverride || s.accentOverride,
              visualThemeOverride: clip.visualThemeOverride || s.visualThemeOverride,
              cameraZoom: clip.cameraZoom || s.cameraZoom,
              cameraAngle: clip.cameraAngle || s.cameraAngle,
              cameraMove: clip.cameraMove || s.cameraMove,
              shotType: clip.shotType,
              action: clip.action,
              composition: clip.composition,
              focus: clip.focus,
              lighting: clip.lighting || s.lighting,
              visualDescription: clip.visualDescription || s.visualDescription,
              audioEvents: ci === 0 ? [...(s.audioEvents || []), ...(clip.audioEvents || [])] : (clip.audioEvents || []),
              sfxCue: clip.sfxCue || (ci === 0 ? s.sfxCue : 'none'),
              transition: clip.transition || (ci === 0 ? s.transition : 'hard_cut'),
              durationSec: clipDuration,
              clips: undefined,
            };
            return { scene: clipScene, index: i, clipIndex: ci, localTime: local, progress: clamp(local / clipDuration, 0, 1) };
          }
          clipElapsed += clipDuration;
        }
      }
      return {
        scene: s,
        index: i,
        clipIndex: 0,
        localTime: sceneLocal,
        progress: clamp(sceneLocal / s.durationSec, 0, 1),
      };
    }
    elapsed += s.durationSec;
  }

  const last = scenes[scenes.length - 1];
  return {
    scene: last,
    index: scenes.length - 1,
    clipIndex: Math.max(0, (last.clips?.length || 1) - 1),
    localTime: last.durationSec,
    progress: 1,
  };
}

function resolveCaptionFont(font?: string): string {
  if (font === 'serif') return '"Playfair Display", Georgia, serif';
  if (font === 'mono') return '"JetBrains Mono", monospace';
  return '"Outfit", sans-serif';
}

function drawKineticTypography(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  scene: FilmScene,
  progress: number,
  accent: string,
  captionFont?: string,
  visualTheme: string = 'cinema_noir'
) {
  const isVertical = h > w;
  const scale = Math.min(w, h) / 720;
  const isWarmPaper = visualTheme === 'warm_paper';
  const isSepia = visualTheme === 'vintage_sepia';

  const fadeIn = easeOutCubic(clamp(progress / 0.14, 0, 1));
  const fadeOut = easeOutCubic(clamp((1 - progress) / 0.1, 0, 1));
  const alpha = fadeIn * fadeOut;

  const scrimTop = isVertical ? h * 0.54 : h * 0.56;
  const scrim = ctx.createLinearGradient(0, scrimTop, 0, h);
  if (isWarmPaper) {
    scrim.addColorStop(0, 'rgba(243, 239, 230, 0)');
    scrim.addColorStop(0.48, 'rgba(243, 239, 230, 0.38)');
    scrim.addColorStop(1, 'rgba(243, 239, 230, 0.58)');
  } else {
    scrim.addColorStop(0, 'rgba(9, 10, 13, 0)');
    scrim.addColorStop(0.48, 'rgba(9, 10, 13, 0.78)');
    scrim.addColorStop(1, 'rgba(9, 10, 13, 0.96)');
  }
  ctx.fillStyle = scrim;
  ctx.fillRect(0, scrimTop, w, h - scrimTop);

  ctx.save();
  ctx.globalAlpha = alpha;
  const slideY = (1 - fadeIn) * 14 * scale;

  const fontSize = (isVertical ? 34 : 38) * scale;
  const fontFamily = resolveCaptionFont(captionFont);
  ctx.font = `600 ${fontSize}px ${fontFamily}`;
  ctx.textBaseline = 'middle';

  const isSplitRightText = !isVertical && scene.layout === 'rule_of_thirds_left';
  const isSplitLeftText = !isVertical && scene.layout === 'rule_of_thirds_right';
  const textCenterX = isSplitRightText
    ? w * 0.63
    : isSplitLeftText
    ? w * 0.37
    : w / 2;
  const maxLineWidth = w * (isVertical ? 0.84 : isSplitRightText || isSplitLeftText ? 0.48 : 0.72);
  const words = scene.headline.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let currentLine = '';

  for (const word of words) {
    const testLine = currentLine ? `${currentLine} ${word}` : word;
    if (ctx.measureText(testLine).width > maxLineWidth && currentLine) {
      lines.push(currentLine);
      currentLine = word;
    } else {
      currentLine = testLine;
    }
  }
  if (currentLine) lines.push(currentLine);

  const lineHeight = fontSize * 1.26;
  const baseTextY = (isVertical ? h * 0.72 : h * 0.75) + slideY;
  const highlightLower = scene.highlightWord.trim().toLowerCase();

  // Editorial accent rule above headline on split/closeup compositions
  if (isSplitRightText || isSplitLeftText || scene.layout === 'cinematic_closeup') {
    ctx.fillStyle = hexToRgba(accent, 0.78);
    ctx.fillRect(
      textCenterX - 24 * scale,
      baseTextY - ((lines.length * lineHeight) / 2 + 16 * scale),
      48 * scale,
      2.2 * scale
    );
  }

  // Sequential word-by-word active illumination across first 78% of scene
  const totalWords = Math.max(1, words.length);
  const activeWordCursor = clamp((progress - 0.04) / 0.74, 0, 1) * totalWords;
  let globalWordIdx = 0;

  lines.forEach((line, lineIdx) => {
    const y = baseTextY + (lineIdx - (lines.length - 1) / 2) * lineHeight;
    const totalW = ctx.measureText(line).width;
    let cursorX = textCenterX - totalW / 2;

    const lineWords = line.split(' ');
    lineWords.forEach((word, wIdx) => {
      const clean = word.toLowerCase().replace(/[.,!?;:'"]/g, '');
      const isHighlight =
        highlightLower.length > 0 &&
        (clean === highlightLower || highlightLower.split(/\s+/).includes(clean));
      const isSpoken = globalWordIdx <= activeWordCursor;

      if (isHighlight) {
        ctx.fillStyle = isSpoken ? accent : hexToRgba(accent, 0.45);
      } else if (isWarmPaper) {
        ctx.fillStyle = isSpoken ? '#1C1917' : 'rgba(28, 25, 23, 0.42)';
      } else if (isSepia) {
        ctx.fillStyle = isSpoken ? '#FEF3C7' : 'rgba(254, 243, 199, 0.44)';
      } else {
        ctx.fillStyle = isSpoken ? '#F8FAFC' : 'rgba(243, 244, 246, 0.42)';
      }

      ctx.shadowColor = isHighlight && isSpoken
        ? hexToRgba(accent, isWarmPaper ? 0.28 : 0.5)
        : isWarmPaper
        ? 'rgba(243, 239, 230, 0.6)'
        : 'rgba(0,0,0,0.85)';
      ctx.shadowBlur = isHighlight && isSpoken ? 14 * scale : isWarmPaper ? 4 * scale : 8 * scale;
      ctx.fillText(word, cursorX, y);
      cursorX += ctx.measureText(word + (wIdx < lineWords.length - 1 ? ' ' : '')).width;
      globalWordIdx++;
    });
  });

  if (scene.subtext.trim()) {
    const subDelay = easeOutCubic(clamp((progress - 0.14) / 0.18, 0, 1));
    ctx.globalAlpha = alpha * subDelay * 0.84;
    const subSize = (isVertical ? 19 : 19) * scale;
    ctx.font = `400 ${subSize}px "DM Sans", sans-serif`;
    ctx.fillStyle = isWarmPaper ? '#57534E' : isSepia ? '#D6D3D1' : '#9CA3AF';
    ctx.shadowBlur = isWarmPaper ? 0 : 4 * scale;
    ctx.textAlign = 'center';
    const subY = baseTextY + ((lines.length + 0.75) * lineHeight) / 2 + 12 * scale;
    ctx.fillText(scene.subtext, textCenterX, subY, maxLineWidth * 1.15);
  }

  ctx.restore();
}

function drawFilmOverlays(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  time: number,
  project: FilmProject,
  scene: FilmScene,
  sceneLocalTime: number,
  sceneDuration: number,
  effectiveAccent: string,
  visualThemeOverride?: VisualTheme
) {
  const scale = Math.min(w, h) / 720;
  const totalDur = getTotalDuration(project);
  const visualTheme = visualThemeOverride || project.visualTheme || 'cinema_noir';
  const isWarmPaper = visualTheme === 'warm_paper';
  const isBlueprint = visualTheme === 'cyber_blueprint';
  const isSepia = visualTheme === 'vintage_sepia';

  // Vintage sepia color grade wash
  if (isSepia) {
    ctx.fillStyle = 'rgba(146, 84, 28, 0.16)';
    ctx.fillRect(0, 0, w, h);
  }

  // Cyber blueprint corner viewfinder crosshairs
  if (isBlueprint) {
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.34)';
    ctx.lineWidth = 1.5 * scale;
    const pad = 28 * scale;
    const arm = 18 * scale;
    // Top-left & Top-right
    ctx.beginPath();
    ctx.moveTo(pad, pad + arm);
    ctx.lineTo(pad, pad);
    ctx.lineTo(pad + arm, pad);
    ctx.moveTo(w - pad - arm, pad);
    ctx.lineTo(w - pad, pad);
    ctx.lineTo(w - pad, pad + arm);
    // Bottom-left & Bottom-right
    ctx.moveTo(pad, h - pad - arm);
    ctx.lineTo(pad, h - pad);
    ctx.lineTo(pad + arm, h - pad);
    ctx.moveTo(w - pad - arm, h - pad);
    ctx.lineTo(w - pad, h - pad);
    ctx.lineTo(w - pad, h - pad - arm);
    ctx.stroke();
    ctx.restore();
  }

  // Per-scene varied transition style
  const trans = scene.transition || 'dip_black';
  const veilRgb = isWarmPaper ? '243, 239, 230' : '4, 5, 7';
  if (trans === 'light_flash') {
    const flash = 1 - clamp(sceneLocalTime / 0.28, 0, 1);
    const exitFade = 1 - clamp((sceneDuration - sceneLocalTime) / 0.24, 0, 1);
    if (flash > 0.01) {
      ctx.fillStyle = hexToRgba(effectiveAccent, flash * 0.35);
      ctx.fillRect(0, 0, w, h);
    }
    if (exitFade > 0.01) {
      ctx.fillStyle = `rgba(${veilRgb}, ${exitFade * 0.82})`;
      ctx.fillRect(0, 0, w, h);
    }
  } else if (trans === 'cross_dissolve') {
    const enter = 1 - clamp(sceneLocalTime / 0.48, 0, 1);
    const exit = 1 - clamp((sceneDuration - sceneLocalTime) / 0.48, 0, 1);
    const veil = Math.max(enter, exit) * 0.62;
    if (veil > 0.01) {
      ctx.fillStyle = `rgba(${veilRgb}, ${veil})`;
      ctx.fillRect(0, 0, w, h);
    }
  } else if (trans === 'dip_black') {
    const fadeDur = 0.32;
    const enterDark = 1 - clamp(sceneLocalTime / fadeDur, 0, 1);
    const exitDark = 1 - clamp((sceneDuration - sceneLocalTime) / fadeDur, 0, 1);
    const dipAlpha = Math.max(enterDark, exitDark) * 0.85;
    if (dipAlpha > 0.01) {
      ctx.fillStyle = `rgba(${veilRgb}, ${dipAlpha})`;
      ctx.fillRect(0, 0, w, h);
    }
  }

  const shortFilm = project.style === 'short_film';
  // Optional 2.39:1 Cinema Letterbox Bars
  const showBars = !shortFilm && project.cinemaBars !== false;
  const barH = showBars && w > h ? Math.round(h * 0.055) : 0;
  if (barH > 0) {
    ctx.fillStyle = isWarmPaper ? '#1C1917' : '#040507';
    ctx.fillRect(0, 0, w, barH);
    ctx.fillRect(0, h - barH, w, barH);
  }

  // Radial Vignette (short films rely on the kit's own lighting)
  const vig = ctx.createRadialGradient(
    w / 2,
    h / 2,
    Math.min(w, h) * 0.24,
    w / 2,
    h / 2,
    Math.max(w, h) * 0.75
  );
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(
    1,
    isWarmPaper ? 'rgba(120, 95, 65, 0.26)' : isSepia ? 'rgba(24, 14, 6, 0.76)' : 'rgba(0,0,0,0.72)'
  );
  if (!shortFilm) {
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
  }

  // 35mm Film Grain
  if (!shortFilm && project.grainIntensity > 0.02) {
    const grainCount = Math.floor(280 * project.grainIntensity);
    const frameBucket = Math.floor(time * 24);
    for (let i = 0; i < grainCount; i++) {
      const gx = seeded(frameBucket * 13 + i * 3.7) * w;
      const gy = seeded(frameBucket * 29 + i * 5.3) * h;
      const alpha = (0.04 + seeded(i + frameBucket) * 0.075) * project.grainIntensity;
      ctx.fillStyle = i % 2 === 0 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha})`;
      ctx.fillRect(gx, gy, 2, 2);
    }
  }

  // Optional Channel Watermark
  const wm = shortFilm ? '' : project.watermarkText?.trim();
  if (wm) {
    ctx.save();
    ctx.font = `500 ${15 * scale}px "DM Sans", sans-serif`;
    ctx.fillStyle = isWarmPaper ? 'rgba(28, 25, 23, 0.48)' : 'rgba(248, 250, 252, 0.34)';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillText(wm, w - 26 * scale, (barH > 0 ? barH : 16 * scale) + 14 * scale);
    ctx.restore();
  }

  // Optional Subtle Hairline Film Progress Bar
  if (!shortFilm && project.showProgressBar !== false) {
    const overallPct = clamp(time / totalDur, 0, 1);
    const barY = h - 3;
    ctx.fillStyle = isWarmPaper ? 'rgba(28, 25, 23, 0.14)' : 'rgba(255, 255, 255, 0.08)';
    ctx.fillRect(0, barY, w, 3);
    ctx.fillStyle = effectiveAccent;
    ctx.fillRect(0, barY, w * overallPct, 3);
  }
}

// ---------------------------------------------------------------- storyKit frames
// renderKit() returns an SVG string for time t. Canvas can only draw SVG through an
// <img>, which decodes asynchronously, so frames are decoded in the background and the
// newest decoded frame of the scene is drawn until the exact one is ready.
const KIT_W = 960;
const KIT_H = 540;
const kitFrameCache = new Map<string, HTMLImageElement>();
const lastKitFrame = new Map<string, HTMLImageElement>();

export const KIT_FRAME_READY_EVENT = 'kit-frame-ready';

// Cache key includes the kit content, so editing a scene never shows stale frames.
function kitSceneKey(project: FilmProject, index: number, kit: KitSceneInput, dur: number): string {
  return `${project.id}:${index}:${dur}:${JSON.stringify(kit)}`;
}

export function resolveSceneKit(scene: FilmScene, project: FilmProject): KitSceneInput {
  const kit: KitSceneInput = scene.kit || { set: 'bedroom', pose: 'stand' };
  return { ...kit, character: kit.character || project.character || 'hero' };
}

function requestKitFrame(sceneKey: string, kit: KitSceneInput, frameIdx: number, dur: number, fps: number): HTMLImageElement {
  const key = `${sceneKey}|${frameIdx}`;
  const existing = kitFrameCache.get(key);
  if (existing) return existing;
  const svg = renderKit(kit, frameIdx / fps, dur).replace('width="100%" height="100%"', `width="${KIT_W}" height="${KIT_H}"`);
  const img = new Image();
  img.onload = () => {
    if (typeof window !== 'undefined') window.dispatchEvent(new Event(KIT_FRAME_READY_EVENT));
  };
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  kitFrameCache.set(key, img);
  if (kitFrameCache.size > 160) {
    const oldest = kitFrameCache.keys().next().value;
    if (oldest) kitFrameCache.delete(oldest);
  }
  return img;
}

let lastAnyKitFrame: HTMLImageElement | null = null;

function getKitFrame(sceneKey: string, kit: KitSceneInput, t: number, dur: number, fps: number): HTMLImageElement | null {
  const frameIdx = Math.round(t * fps);
  const img = requestKitFrame(sceneKey, kit, frameIdx, dur, fps);
  // decode a couple of frames ahead so playback/export never waits on the exact frame
  const lastIdx = Math.floor(dur * fps);
  for (let k = 1; k <= 2; k++) if (frameIdx + k <= lastIdx) requestKitFrame(sceneKey, kit, frameIdx + k, dur, fps);
  if (img.complete && img.naturalWidth > 0) {
    lastKitFrame.set(sceneKey, img);
    lastAnyKitFrame = img;
    return img;
  }
  return lastKitFrame.get(sceneKey) || lastAnyKitFrame;
}

function drawKitScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  project: FilmProject,
  scene: FilmScene,
  sceneKey: string,
  localTime: number
) {
  const portrait = h > w;
  const fullKit = resolveSceneKit(scene, project);
  // Portrait: the on-screen text is drawn below as large canvas text (the SVG's own text sits at the
  // far left/right of the 16:9 art and would be cropped away).
  const kit: KitSceneInput = portrait ? { ...fullKit, villain: undefined, caption: undefined, day: undefined } : fullKit;
  const img = getKitFrame(sceneKey + (portrait ? ':p' : ''), kit, localTime, scene.durationSec, project.fps);
  if (!img) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, w, h);
  ctx.clip();
  if (!portrait) {
    const fit = Math.min(w / KIT_W, h / KIT_H);
    const dw = KIT_W * fit;
    const dh = KIT_H * fit;
    ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
    ctx.restore();
    return;
  }
  // 1) blurred, darkened cover layer so the whole phone screen is filled
  const cover = h / KIT_H;
  try { (ctx as any).filter = `blur(${Math.round(w * 0.028)}px) brightness(0.6) saturate(1.2)`; } catch { /* filter unsupported */ }
  ctx.drawImage(img, (w - KIT_W * cover) / 2, 0, KIT_W * cover, h);
  try { (ctx as any).filter = 'none'; } catch { /* ignore */ }
  // 2) sharp stage: camera follows the main character (centred), widens when cast stand apart
  const focus = kitFocus(fullKit, localTime, scene.durationSec);
  const vis = Math.min(KIT_W, Math.max(340, focus.spread + 280));
  const unit = w / vis;
  const camX = Math.min(KIT_W - vis / 2, Math.max(vis / 2, focus.x));
  const dw = KIT_W * unit;
  const dh = KIT_H * unit;
  const dx = w / 2 - camX * unit;
  const dy = (h - dh) / 2;
  ctx.beginPath();
  ctx.rect(0, Math.max(0, dy), w, Math.min(h, dh));
  ctx.clip();
  ctx.drawImage(img, dx, dy, dw, dh);
  ctx.restore();
  drawPortraitKitText(ctx, w, h, fullKit, localTime, scene.durationSec);
}

function drawPortraitKitText(ctx: CanvasRenderingContext2D, w: number, h: number, kit: KitSceneInput, t: number, dur: number) {
  const k = w / 1080;
  const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
  const hand = "'Comic Sans MS','Chalkboard SE','Comic Neue',cursive";
  const sans = "system-ui,-apple-system,'Segoe UI',sans-serif";
  const fit = (text: string, size: number, font: string, weight = '400') => {
    let px = size * k;
    ctx.font = `${weight} ${px}px ${font}`;
    const maxW = w - 144 * k;
    const mw = ctx.measureText(text).width;
    if (mw > maxW) { px *= maxW / mw; ctx.font = `${weight} ${px}px ${font}`; }
    return px;
  };
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  if (kit.day) {
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#bdbab0';
    ctx.font = `400 ${36 * k}px ${sans}`;
    ctx.fillText(kit.day.split('').join('\u200A'), 64 * k, 150 * k);
    ctx.textAlign = 'center';
  }
  if (kit.villain) {
    ctx.globalAlpha = clamp01((t - dur * 0.35) / 0.5);
    ctx.fillStyle = '#ff4d4d';
    ctx.shadowColor = 'rgba(255,60,60,0.45)';
    ctx.shadowBlur = 30 * k;
    fit(kit.villain, 104, hand);
    ctx.fillText(kit.villain, w / 2, 290 * k);
    ctx.shadowBlur = 0;
  }
  if (kit.caption) {
    const [a, b] = kit.caption.split('|');
    ctx.globalAlpha = clamp01(t / 0.5);
    ctx.fillStyle = '#f1efe6';
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 24 * k;
    const pa = fit(a, 70, sans);
    const pb = b ? fit(b, 78, sans, '800') : 0;
    ctx.font = `400 ${pa}px ${sans}`;
    const total = pa * 1.25 + (b ? pb * 1.25 : 0);
    const top = kit.captionPos === 'bottom' ? h - 330 * k - total : (kit.villain ? 470 : 300) * k;
    ctx.fillText(a, w / 2, top);
    if (b) { ctx.font = `800 ${pb}px ${sans}`; ctx.fillText(b, w / 2, top + pa * 1.25); }
  }
  ctx.restore();
}

export function renderFilmFrame(
  ctx: CanvasRenderingContext2D,
  project: FilmProject,
  rawTimeSec: number
): void {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;

  const quantizedTime = Math.floor(rawTimeSec * project.fps) / project.fps;
  const { scene, index, localTime, progress } = getSceneAtTime(project, quantizedTime);
  const visualTheme: VisualTheme =
    scene.visualThemeOverride && scene.visualThemeOverride !== 'auto'
      ? scene.visualThemeOverride
      : project.visualTheme || 'cinema_noir';
  const effectiveAccent =
    scene.accentOverride && /^#[0-9A-Fa-f]{6}$/.test(scene.accentOverride)
      ? scene.accentOverride
      : project.accentColor;

  ctx.fillStyle = '#0a0a0d';
  ctx.fillRect(0, 0, w, h);

  let zoom = 1;
  // Locked-off camera: no zoom, pan, tracking, tilt or dutch rotation.
  zoom = 1;

  const isVertical = h > w;
  let layoutShiftX = 0;
  let layoutShiftY = 0;
  let layoutZoom = 1;
  const move = 'locked_off';
  const panProgress = clamp(progress, 0, 1);
  if (/pan[_ -]?left|track[_ -]?left|truck[_ -]?left/.test(move)) layoutShiftX += (0.5 - panProgress) * w * 0.07;
  else if (/pan[_ -]?right|track[_ -]?right|truck[_ -]?right/.test(move)) layoutShiftX += (panProgress - 0.5) * w * 0.07;
  if (/tilt[_ -]?up|crane[_ -]?up/.test(move)) layoutShiftY += (0.5 - panProgress) * h * 0.05;
  else if (/tilt[_ -]?down|crane[_ -]?down/.test(move)) layoutShiftY += (panProgress - 0.5) * h * 0.05;
  if (/push[_ -]?in|dolly[_ -]?in/.test(move)) zoom *= 1 + 0.09 * panProgress;
  else if (/pull[_ -]?out|dolly[_ -]?out/.test(move)) zoom *= 1.09 - 0.09 * panProgress;
  const angle = 'eye_level';
  let angleRotation = 0;
  if (/low[_ -]?angle/.test(angle)) { zoom *= 1.025; layoutShiftY += h * 0.018; }
  else if (/high[_ -]?angle|overhead/.test(angle)) { zoom *= 0.985; layoutShiftY -= h * 0.018; }
  if (/dutch/.test(angle)) angleRotation = 1.6 * Math.PI / 180;
  if (scene.layout === 'rule_of_thirds_left') layoutShiftX += -w * (isVertical ? 0.08 : 0.16);
  else if (scene.layout === 'rule_of_thirds_right') layoutShiftX += w * (isVertical ? 0.08 : 0.16);
  else if (scene.layout === 'cinematic_closeup') {
    layoutZoom = 1.28;
    layoutShiftY += h * 0.04;
  }

  ctx.save();
  ctx.translate(w / 2 + layoutShiftX, h / 2 + layoutShiftY);
  if (angleRotation) ctx.rotate(angleRotation);
  ctx.scale(zoom * layoutZoom, zoom * layoutZoom);
  ctx.translate(-w / 2, -h / 2);
  drawKitScene(ctx, w, h, project, scene, kitSceneKey(project, index, resolveSceneKit(scene, project), scene.durationSec), localTime);
  ctx.restore();

  if (scene.lighting && /warm|golden|sunset|amber/i.test(scene.lighting)) { ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = 'rgba(255,174,74,0.10)'; ctx.fillRect(0, 0, w, h); ctx.restore(); }
  if (scene.lighting && /cold|blue|moonlight|night/i.test(scene.lighting)) { ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = 'rgba(35,80,150,0.10)'; ctx.fillRect(0, 0, w, h); ctx.restore(); }
  if (scene.focus && /shallow|subject|foreground|center focus/i.test(scene.focus)) { ctx.save(); const gradient = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.22, w / 2, h / 2, Math.max(w, h) * 0.72); gradient.addColorStop(0, 'rgba(0,0,0,0)'); gradient.addColorStop(1, 'rgba(0,0,0,0.22)'); ctx.fillStyle = gradient; ctx.fillRect(0, 0, w, h); ctx.restore(); }

  const shortFilm = project.style === 'short_film';
  if (!shortFilm) drawKineticTypography(ctx, w, h, scene, progress, effectiveAccent, project.captionFont, visualTheme);
  drawFilmOverlays(
    ctx,
    w,
    h,
    quantizedTime,
    project,
    scene,
    localTime,
    scene.durationSec,
    effectiveAccent,
    visualTheme
  );
}

/** Decode the kit frame for `timeSec` so the next synchronous renderFilmFrame() paints it immediately. */
export async function prepareKitFrame(project: FilmProject, timeSec: number): Promise<void> {
  const quantized = Math.floor(timeSec * project.fps) / project.fps;
  const { scene, index, localTime } = getSceneAtTime(project, quantized);
  const kit = resolveSceneKit(scene, project);
  const sceneKey = kitSceneKey(project, index, kit, scene.durationSec);
  getKitFrame(sceneKey, kit, localTime, scene.durationSec, project.fps);
  const img = kitFrameCache.get(`${sceneKey}|${Math.round(localTime * project.fps)}`);
  if (img && !img.complete) {
    await new Promise<void>((resolve) => {
      img.addEventListener('load', () => resolve(), { once: true });
      img.addEventListener('error', () => resolve(), { once: true });
    });
  }
}

export async function generateThumbnail(project: FilmProject, sceneIndex = 0): Promise<string> {
  const safeIdx = Math.max(0, Math.min(sceneIndex, project.scenes.length - 1));
  let startTime = 0;
  for (let i = 0; i < safeIdx; i++) startTime += project.scenes[i].durationSec;
  await prepareKitFrame(project, startTime + project.scenes[safeIdx].durationSec * 0.62);
  return generateThumbnailDataUrl(project, sceneIndex);
}

export function generateThumbnailDataUrl(project: FilmProject, sceneIndex = 0): string {
  const thumbCanvas = document.createElement('canvas');
  thumbCanvas.width = 1280;
  thumbCanvas.height = 720;
  const ctx = thumbCanvas.getContext('2d');
  if (!ctx) return '';

  const safeIdx = Math.max(0, Math.min(sceneIndex, project.scenes.length - 1));
  let startTime = 0;
  for (let i = 0; i < safeIdx; i++) {
    startTime += project.scenes[i].durationSec;
  }
  const scene = project.scenes[safeIdx];
  const sampleTime = startTime + scene.durationSec * 0.62;

  const cleanProject: FilmProject = {
    ...project,
    cinemaBars: false,
    showProgressBar: false,
  };
  renderFilmFrame(ctx, cleanProject, sampleTime);

  return thumbCanvas.toDataURL('image/png');
}

