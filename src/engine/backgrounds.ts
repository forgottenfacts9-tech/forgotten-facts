import type { SceneArchetype, SceneBackground } from '../types/film';

function seeded(n: number): number {
  const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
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

export function resolveEffectiveBackground(
  requested: SceneBackground | undefined,
  archetype: SceneArchetype
): Exclude<SceneBackground, 'auto'> {
  if (requested && requested !== 'auto') return requested;
  switch (archetype) {
    case 'phone_glow':
      return 'moonlit_bedroom';
    case 'roots_underground':
      return 'misty_pine_forest';
    case 'overthinking_spiral':
      return 'starry_cosmos';
    case 'lonely_horizon':
      return 'crimson_sunset';
    case 'comparison_stairs':
      return 'cyber_city_rain';
    case 'minimal_monolith':
    default:
      return 'midnight_void';
  }
}

export function drawSceneBackground(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  progress: number,
  time: number,
  accent: string,
  requestedBg: SceneBackground | undefined,
  archetype: SceneArchetype,
  customBgImg: HTMLImageElement | null
): Exclude<SceneBackground, 'auto'> {
  const bg = resolveEffectiveBackground(requestedBg, archetype);
  const scale = Math.min(w, h) / 720;

  if (bg === 'custom_image' && customBgImg) {
    const imgRatio = customBgImg.naturalWidth / customBgImg.naturalHeight;
    const canvasRatio = w / h;
    let drawW = w;
    let drawH = h;
    if (imgRatio > canvasRatio) {
      drawH = h;
      drawW = h * imgRatio;
    } else {
      drawW = w;
      drawH = w / imgRatio;
    }
    ctx.save();
    ctx.globalAlpha = 0.62;
    ctx.drawImage(customBgImg, (w - drawW) / 2, (h - drawH) / 2, drawW, drawH);
    ctx.restore();
    const darkTint = ctx.createLinearGradient(0, 0, 0, h);
    darkTint.addColorStop(0, 'rgba(8, 9, 12, 0.42)');
    darkTint.addColorStop(1, 'rgba(8, 9, 12, 0.78)');
    ctx.fillStyle = darkTint;
    ctx.fillRect(0, 0, w, h);
    return bg;
  }

  switch (bg) {
    case 'moonlit_bedroom': {
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#070A12');
      sky.addColorStop(0.65, '#0B0F1A');
      sky.addColorStop(1, '#06070A');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      const winX = w * 0.14;
      const winY = h * 0.1;
      const winW = 104 * scale;
      const winH = 140 * scale;

      const beam = ctx.createLinearGradient(winX, winY, w * 0.52, h * 0.72);
      beam.addColorStop(0, 'rgba(186, 210, 255, 0.16)');
      beam.addColorStop(1, 'rgba(9, 10, 13, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(winX, winY);
      ctx.lineTo(winX + winW, winY);
      ctx.lineTo(w * 0.56, h * 0.74);
      ctx.lineTo(winX - 45 * scale, h * 0.74);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#0D1528';
      ctx.fillRect(winX, winY, winW, winH);
      ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
      ctx.beginPath();
      ctx.arc(winX + winW * 0.7, winY + winH * 0.28, 12 * scale, 0, Math.PI * 2);
      ctx.fill();

      // Window frame & blinds
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
      ctx.lineWidth = 2.5 * scale;
      ctx.strokeRect(winX, winY, winW, winH);
      ctx.beginPath();
      ctx.moveTo(winX + winW / 2, winY);
      ctx.lineTo(winX + winW / 2, winY + winH);
      ctx.moveTo(winX, winY + winH / 2);
      ctx.lineTo(winX + winW, winY + winH / 2);
      ctx.stroke();
      break;
    }

    case 'cyber_city_rain': {
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#070914');
      sky.addColorStop(0.55, '#101426');
      sky.addColorStop(1, '#07080C');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // Atmospheric neon horizon glow
      const glow = ctx.createRadialGradient(w * 0.5, h * 0.58, 20, w * 0.5, h * 0.58, w * 0.55);
      glow.addColorStop(0, hexToRgba(accent, 0.22));
      glow.addColorStop(0.6, 'rgba(56, 189, 248, 0.08)');
      glow.addColorStop(1, 'rgba(7, 9, 20, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);

      // Skyline silhouettes & lit windows
      const bldgCount = 16;
      const bw = w / bldgCount;
      for (let i = 0; i < bldgCount; i++) {
        const bh = (95 + seeded(i * 4.3) * 180) * scale;
        const bx = i * bw;
        const by = h * 0.62 - bh;
        ctx.fillStyle = i % 2 === 0 ? '#0B0E18' : '#0E1220';
        ctx.fillRect(bx, by, bw + 1, bh + h * 0.4);

        const cols = Math.max(2, Math.floor(bw / (14 * scale)));
        const rows = Math.max(3, Math.floor(bh / (18 * scale)));
        for (let r = 1; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const seed = seeded(i * 31 + r * 7 + c * 13);
            if (seed > 0.62) {
              const flicker = 0.35 + 0.3 * Math.sin(time * 2.5 + seed * 10);
              ctx.fillStyle =
                seed > 0.88 ? hexToRgba(accent, flicker) : `rgba(186, 230, 253, ${flicker * 0.6})`;
              ctx.fillRect(
                bx + (c + 0.3) * (bw / cols),
                by + r * 16 * scale,
                4.5 * scale,
                6.5 * scale
              );
            }
          }
        }
      }

      // Falling diagonal rain
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.16)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      for (let i = 0; i < 55; i++) {
        const rx = (seeded(i * 3.1) * w - time * 95 + w * 4) % w;
        const ry = (seeded(i * 7.9) * h + time * (420 + seeded(i) * 200)) % h;
        const len = 18 * scale;
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - len * 0.25, ry + len);
      }
      ctx.stroke();
      break;
    }

    case 'crimson_sunset': {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#0D0814');
      grad.addColorStop(0.45, '#3B111E');
      grad.addColorStop(0.7, '#7C2D12');
      grad.addColorStop(1, '#08070A');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      const sunY = h * (0.48 + progress * 0.05);
      const sunRad = ctx.createRadialGradient(w * 0.5, sunY, 10, w * 0.5, sunY, 210 * scale);
      sunRad.addColorStop(0, 'rgba(251, 146, 60, 0.62)');
      sunRad.addColorStop(0.5, 'rgba(239, 68, 68, 0.2)');
      sunRad.addColorStop(1, 'rgba(13, 8, 20, 0)');
      ctx.fillStyle = sunRad;
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = 'rgba(253, 186, 116, 0.72)';
      ctx.beginPath();
      ctx.arc(w * 0.5, sunY, 54 * scale, 0, Math.PI * 2);
      ctx.fill();

      // Distant mountain silhouettes
      ctx.fillStyle = '#120A10';
      ctx.beginPath();
      ctx.moveTo(0, h * 0.58);
      ctx.lineTo(w * 0.22, h * 0.49);
      ctx.lineTo(w * 0.48, h * 0.56);
      ctx.lineTo(w * 0.76, h * 0.47);
      ctx.lineTo(w, h * 0.55);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'dawn_sunrise': {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#0B1324');
      grad.addColorStop(0.42, '#1E293B');
      grad.addColorStop(0.68, '#854D0E');
      grad.addColorStop(1, '#090A0D');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      const sunY = h * (0.56 - progress * 0.08);
      const halo = ctx.createRadialGradient(w * 0.5, sunY, 12, w * 0.5, sunY, 260 * scale);
      halo.addColorStop(0, 'rgba(254, 240, 138, 0.55)');
      halo.addColorStop(0.4, 'rgba(251, 191, 36, 0.18)');
      halo.addColorStop(1, 'rgba(11, 19, 36, 0)');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, w, h);

      // Soft sunbeams
      ctx.save();
      ctx.translate(w * 0.5, sunY);
      for (let i = -3; i <= 3; i++) {
        ctx.fillStyle = 'rgba(254, 243, 199, 0.04)';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(i * 0.28 - 1.57) * w, Math.sin(i * 0.28 - 1.57) * w);
        ctx.lineTo(Math.cos(i * 0.28 - 1.45) * w, Math.sin(i * 0.28 - 1.45) * w);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      break;
    }

    case 'deep_ocean_abyss': {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#092436');
      grad.addColorStop(0.5, '#061523');
      grad.addColorStop(1, '#030810');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Surface light shafts
      for (let i = 0; i < 4; i++) {
        const sx = w * (0.18 + i * 0.22) + Math.sin(time * 0.7 + i) * 20 * scale;
        const shaft = ctx.createLinearGradient(sx, 0, sx - 60 * scale, h * 0.8);
        shaft.addColorStop(0, 'rgba(125, 211, 252, 0.14)');
        shaft.addColorStop(1, 'rgba(3, 8, 16, 0)');
        ctx.fillStyle = shaft;
        ctx.beginPath();
        ctx.moveTo(sx - 22 * scale, 0);
        ctx.lineTo(sx + 22 * scale, 0);
        ctx.lineTo(sx - 40 * scale, h * 0.82);
        ctx.lineTo(sx - 120 * scale, h * 0.82);
        ctx.closePath();
        ctx.fill();
      }

      // Rising bubbles
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.26)';
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 28; i++) {
        const bx = seeded(i * 5.2) * w + Math.sin(time * 1.4 + i) * 12 * scale;
        const by = ((seeded(i * 9.7) * h - time * (32 + seeded(i) * 35)) % h + h) % h;
        const br = (2 + seeded(i * 3.8) * 5) * scale;
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }

    case 'starry_cosmos': {
      const space = ctx.createLinearGradient(0, 0, w, h);
      space.addColorStop(0, '#05060F');
      space.addColorStop(0.5, '#0B0D1F');
      space.addColorStop(1, '#070510');
      ctx.fillStyle = space;
      ctx.fillRect(0, 0, w, h);

      // Nebula clouds
      const neb1 = ctx.createRadialGradient(w * 0.35, h * 0.32, 10, w * 0.35, h * 0.32, w * 0.4);
      neb1.addColorStop(0, 'rgba(139, 92, 246, 0.16)');
      neb1.addColorStop(1, 'rgba(5, 6, 15, 0)');
      ctx.fillStyle = neb1;
      ctx.fillRect(0, 0, w, h);

      const neb2 = ctx.createRadialGradient(w * 0.68, h * 0.45, 10, w * 0.68, h * 0.45, w * 0.35);
      neb2.addColorStop(0, hexToRgba(accent, 0.14));
      neb2.addColorStop(1, 'rgba(5, 6, 15, 0)');
      ctx.fillStyle = neb2;
      ctx.fillRect(0, 0, w, h);

      // Twinkling stars
      for (let i = 0; i < 95; i++) {
        const sx = seeded(i * 3.7) * w;
        const sy = seeded(i * 6.3) * h * 0.85;
        const twinkle = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(time * (1.8 + seeded(i) * 2) + i));
        const r = (0.6 + seeded(i * 11.1) * 1.6) * scale;
        ctx.fillStyle = `rgba(241, 245, 249, ${twinkle * 0.85})`;
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'rainy_streetlamp': {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#07090F');
      grad.addColorStop(1, '#050608');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      const lampX = w * 0.24;
      const lampY = h * 0.16;

      // Lamp post
      ctx.strokeStyle = '#1E2430';
      ctx.lineWidth = 4 * scale;
      ctx.beginPath();
      ctx.moveTo(lampX, h * 0.72);
      ctx.lineTo(lampX, lampY);
      ctx.lineTo(lampX + 36 * scale, lampY);
      ctx.stroke();

      // Warm cone of light
      const headX = lampX + 36 * scale;
      const cone = ctx.createRadialGradient(headX, lampY + 10 * scale, 6, headX, h * 0.48, 250 * scale);
      cone.addColorStop(0, 'rgba(253, 186, 116, 0.42)');
      cone.addColorStop(0.5, 'rgba(245, 158, 11, 0.12)');
      cone.addColorStop(1, 'rgba(7, 9, 15, 0)');
      ctx.fillStyle = cone;
      ctx.beginPath();
      ctx.moveTo(headX - 8 * scale, lampY);
      ctx.lineTo(headX + 8 * scale, lampY);
      ctx.lineTo(headX + 160 * scale, h * 0.72);
      ctx.lineTo(headX - 160 * scale, h * 0.72);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#FEF3C7';
      ctx.beginPath();
      ctx.arc(headX, lampY + 4 * scale, 5 * scale, 0, Math.PI * 2);
      ctx.fill();

      // Rain
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.17)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i < 42; i++) {
        const rx = (seeded(i * 4.7) * w - time * 65 + w * 4) % w;
        const ry = (seeded(i * 8.3) * h + time * 440) % h;
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 4 * scale, ry + 16 * scale);
      }
      ctx.stroke();
      break;
    }

    case 'misty_pine_forest': {
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#071113');
      sky.addColorStop(0.6, '#0F1F22');
      sky.addColorStop(1, '#050809');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // Layered pine silhouettes
      for (let layer = 0; layer < 2; layer++) {
        ctx.fillStyle = layer === 0 ? '#0B1618' : '#070E10';
        const step = (layer === 0 ? 44 : 62) * scale;
        const baseY = h * (layer === 0 ? 0.54 : 0.62);
        for (let tx = -step; tx < w + step; tx += step) {
          const th = (95 + seeded(tx + layer * 99) * 85) * scale;
          const sway = Math.sin(time * 1.1 + tx * 0.02) * 3 * scale;
          ctx.beginPath();
          ctx.moveTo(tx + sway, baseY - th);
          ctx.lineTo(tx - step * 0.52, baseY);
          ctx.lineTo(tx + step * 0.52, baseY);
          ctx.closePath();
          ctx.fill();
        }
      }

      // Drifting mist ribbon
      const mist = ctx.createLinearGradient(0, h * 0.42, 0, h * 0.68);
      mist.addColorStop(0, 'rgba(204, 251, 241, 0)');
      mist.addColorStop(0.5, 'rgba(153, 246, 228, 0.08)');
      mist.addColorStop(1, 'rgba(5, 8, 9, 0)');
      ctx.fillStyle = mist;
      ctx.fillRect(0, h * 0.42, w, h * 0.26);

      // Fireflies
      for (let i = 0; i < 18; i++) {
        const fx = (seeded(i * 4.1) * w + Math.sin(time * 0.8 + i) * 30 * scale + w) % w;
        const fy = h * 0.25 + seeded(i * 8.9) * h * 0.35 + Math.cos(time * 1.2 + i) * 14 * scale;
        const glow = 0.25 + 0.65 * (0.5 + 0.5 * Math.sin(time * 2.4 + i * 2));
        ctx.fillStyle = hexToRgba(accent, glow);
        ctx.beginPath();
        ctx.arc(fx, fy, 2 * scale, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'minimal_desk_lamp': {
      ctx.fillStyle = '#090A0E';
      ctx.fillRect(0, 0, w, h);

      const lampX = w * 0.72;
      const lampY = h * 0.18;
      const cone = ctx.createRadialGradient(lampX - 40 * scale, lampY + 40 * scale, 10, w * 0.5, h * 0.52, 280 * scale);
      cone.addColorStop(0, hexToRgba(accent, 0.28));
      cone.addColorStop(0.5, 'rgba(251, 191, 36, 0.08)');
      cone.addColorStop(1, 'rgba(9, 10, 14, 0)');
      ctx.fillStyle = cone;
      ctx.fillRect(0, 0, w, h);

      // Architectural desk lamp arm
      ctx.strokeStyle = '#272B36';
      ctx.lineWidth = 4 * scale;
      ctx.beginPath();
      ctx.moveTo(lampX + 45 * scale, h * 0.66);
      ctx.lineTo(lampX + 25 * scale, lampY + 35 * scale);
      ctx.lineTo(lampX - 24 * scale, lampY);
      ctx.stroke();

      ctx.fillStyle = '#181B24';
      ctx.beginPath();
      ctx.moveTo(lampX - 44 * scale, lampY + 18 * scale);
      ctx.lineTo(lampX - 8 * scale, lampY - 4 * scale);
      ctx.lineTo(lampX + 4 * scale, lampY + 12 * scale);
      ctx.closePath();
      ctx.fill();

      // Subtle desk surface line
      ctx.fillStyle = '#0D0F15';
      ctx.fillRect(0, h * 0.64, w, h * 0.36);
      ctx.strokeStyle = 'rgba(255,255,255,0.09)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.64);
      ctx.lineTo(w, h * 0.64);
      ctx.stroke();
      break;
    }

    case 'aurora_night': {
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#040914');
      sky.addColorStop(0.65, '#071422');
      sky.addColorStop(1, '#050609');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // Flowing aurora ribbons
      for (let band = 0; band < 3; band++) {
        ctx.beginPath();
        const baseY = h * (0.18 + band * 0.08);
        ctx.moveTo(0, baseY);
        for (let px = 0; px <= w; px += 24) {
          const py =
            baseY +
            Math.sin(px * 0.008 + time * (0.6 + band * 0.2) + band) * 28 * scale +
            Math.cos(px * 0.015 - time * 0.4) * 14 * scale;
          ctx.lineTo(px, py);
        }
        ctx.lineTo(w, baseY + 110 * scale);
        ctx.lineTo(0, baseY + 110 * scale);
        ctx.closePath();
        const g = ctx.createLinearGradient(0, baseY - 20 * scale, 0, baseY + 100 * scale);
        g.addColorStop(0, band === 1 ? 'rgba(139, 92, 246, 0.16)' : 'rgba(52, 211, 153, 0.18)');
        g.addColorStop(1, 'rgba(4, 9, 20, 0)');
        ctx.fillStyle = g;
        ctx.fill();
      }

      // Snow-tipped ridge
      ctx.fillStyle = '#070A10';
      ctx.beginPath();
      ctx.moveTo(0, h * 0.62);
      ctx.lineTo(w * 0.25, h * 0.5);
      ctx.lineTo(w * 0.55, h * 0.58);
      ctx.lineTo(w * 0.82, h * 0.48);
      ctx.lineTo(w, h * 0.6);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'subway_tunnel': {
      ctx.fillStyle = '#06070B';
      ctx.fillRect(0, 0, w, h);

      // Passing vertical tunnel lights streaking past
      for (let i = 0; i < 9; i++) {
        const lx = ((i * (w / 4.5) - time * 520) % (w * 1.4) + w * 1.4) % (w * 1.4) - w * 0.2;
        const glow = ctx.createLinearGradient(lx - 45 * scale, 0, lx + 45 * scale, 0);
        glow.addColorStop(0, 'rgba(0,0,0,0)');
        glow.addColorStop(0.5, i % 3 === 0 ? hexToRgba(accent, 0.22) : 'rgba(226, 232, 240, 0.14)');
        glow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(lx - 45 * scale, h * 0.08, 90 * scale, h * 0.5);

        ctx.fillStyle = i % 3 === 0 ? hexToRgba(accent, 0.55) : 'rgba(241, 245, 249, 0.35)';
        ctx.fillRect(lx - 3 * scale, h * 0.16, 6 * scale, h * 0.3);
      }

      // Metro window frame bar
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
      ctx.lineWidth = 3 * scale;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.58);
      ctx.lineTo(w, h * 0.58);
      ctx.stroke();
      break;
    }

    case 'snowfall_winter': {
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#0B1220');
      sky.addColorStop(0.65, '#152033');
      sky.addColorStop(1, '#080B12');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // Gentle falling snow
      for (let i = 0; i < 65; i++) {
        const sx = (seeded(i * 5.1) * w + Math.sin(time * 0.9 + i) * 24 * scale + w) % w;
        const sy = (seeded(i * 9.3) * h + time * (42 + seeded(i) * 45)) % h;
        const sr = (1 + seeded(i * 13.7) * 2.2) * scale;
        ctx.fillStyle = `rgba(241, 245, 249, ${0.25 + seeded(i) * 0.5})`;
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'desert_dunes': {
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#120C18');
      sky.addColorStop(0.55, '#3E2018');
      sky.addColorStop(1, '#0A0708');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // Rolling dune waves
      ctx.fillStyle = '#1E110E';
      ctx.beginPath();
      ctx.moveTo(0, h * 0.52);
      ctx.quadraticCurveTo(w * 0.28, h * 0.44, w * 0.55, h * 0.53);
      ctx.quadraticCurveTo(w * 0.8, h * 0.6, w, h * 0.48);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#120A09';
      ctx.beginPath();
      ctx.moveTo(0, h * 0.58);
      ctx.quadraticCurveTo(w * 0.36, h * 0.64, w * 0.68, h * 0.54);
      ctx.quadraticCurveTo(w * 0.88, h * 0.49, w, h * 0.57);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'storm_lightning': {
      const flashCycle = (time * 0.45) % 1;
      const flash = flashCycle > 0.94 ? Math.sin(((flashCycle - 0.94) / 0.06) * Math.PI) * 0.35 : 0;
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#07090F');
      sky.addColorStop(0.6, '#121826');
      sky.addColorStop(1, '#06070A');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      if (flash > 0.02) {
        ctx.fillStyle = `rgba(186, 230, 253, ${flash})`;
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = `rgba(224, 242, 254, ${flash * 2.4})`;
        ctx.lineWidth = 2.4 * scale;
        ctx.beginPath();
        const lx = w * 0.72;
        ctx.moveTo(lx, 0);
        ctx.lineTo(lx - 18 * scale, h * 0.18);
        ctx.lineTo(lx + 10 * scale, h * 0.22);
        ctx.lineTo(lx - 22 * scale, h * 0.46);
        ctx.stroke();
      }

      // Heavy rain
      ctx.strokeStyle = 'rgba(203, 213, 225, 0.2)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let i = 0; i < 65; i++) {
        const rx = (seeded(i * 3.3) * w - time * 120 + w * 4) % w;
        const ry = (seeded(i * 7.1) * h + time * 520) % h;
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 6 * scale, ry + 20 * scale);
      }
      ctx.stroke();
      break;
    }

    case 'library_archive': {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#0F0B09');
      grad.addColorStop(1, '#070606');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Warm candlelit glow center
      const warm = ctx.createRadialGradient(w * 0.5, h * 0.42, 10, w * 0.5, h * 0.42, 280 * scale);
      warm.addColorStop(0, 'rgba(245, 158, 11, 0.16)');
      warm.addColorStop(1, 'rgba(7, 6, 6, 0)');
      ctx.fillStyle = warm;
      ctx.fillRect(0, 0, w, h);

      // Bookshelf columns on left & right edges
      [w * 0.04, w * 0.82].forEach((sx, side) => {
        ctx.fillStyle = '#14100D';
        ctx.fillRect(sx, h * 0.08, w * 0.14, h * 0.58);
        ctx.strokeStyle = 'rgba(217, 119, 6, 0.14)';
        ctx.lineWidth = 1.5;
        for (let row = 1; row <= 5; row++) {
          const ry = h * 0.08 + row * (h * 0.095);
          ctx.beginPath();
          ctx.moveTo(sx, ry);
          ctx.lineTo(sx + w * 0.14, ry);
          ctx.stroke();
          for (let b = 0; b < 7; b++) {
            const bh = (16 + seeded(side * 20 + row * 7 + b) * 18) * scale;
            ctx.fillStyle = 'rgba(120, 53, 15, 0.25)';
            ctx.fillRect(sx + 6 * scale + b * 12 * scale, ry - bh, 8 * scale, bh);
          }
        }
      });
      break;
    }

    case 'zen_temple_mist': {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#0A0D12');
      grad.addColorStop(0.6, '#141923');
      grad.addColorStop(1, '#07080B');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Minimalist moon halo behind courtyard frame
      ctx.strokeStyle = hexToRgba(accent, 0.26);
      ctx.lineWidth = 2 * scale;
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.34, 112 * scale, 0, Math.PI * 2);
      ctx.stroke();

      // Architectural pillars
      ctx.fillStyle = '#0B0D13';
      ctx.fillRect(w * 0.22, h * 0.12, 12 * scale, h * 0.54);
      ctx.fillRect(w * 0.78 - 12 * scale, h * 0.12, 12 * scale, h * 0.54);
      ctx.fillRect(w * 0.18, h * 0.12, w * 0.64, 10 * scale);
      break;
    }

    case 'rooftop_overlook': {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#060812');
      grad.addColorStop(0.65, '#11162B');
      grad.addColorStop(1, '#06070A');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Distant city lights bokeh
      for (let i = 0; i < 40; i++) {
        const bx = seeded(i * 4.3) * w;
        const by = h * 0.42 + seeded(i * 9.1) * h * 0.24;
        const r = (1.5 + seeded(i * 2.7) * 3.5) * scale;
        const alpha = 0.12 + 0.2 * Math.sin(time * 1.5 + i);
        ctx.fillStyle = i % 3 === 0 ? hexToRgba(accent, alpha) : `rgba(253, 224, 71, ${alpha})`;
        ctx.beginPath();
        ctx.arc(bx, by, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Rooftop railing silhouette
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
      ctx.lineWidth = 2.5 * scale;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.56);
      ctx.lineTo(w, h * 0.56);
      ctx.stroke();
      for (let rx = w * 0.08; rx < w; rx += w * 0.14) {
        ctx.beginPath();
        ctx.moveTo(rx, h * 0.56);
        ctx.lineTo(rx, h * 0.68);
        ctx.stroke();
      }
      break;
    }

    case 'volcanic_embers': {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#090608');
      grad.addColorStop(0.6, '#1B0B0A');
      grad.addColorStop(1, '#070505');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      const core = ctx.createRadialGradient(w * 0.5, h * 0.85, 10, w * 0.5, h * 0.85, 320 * scale);
      core.addColorStop(0, 'rgba(239, 68, 68, 0.3)');
      core.addColorStop(1, 'rgba(9, 6, 8, 0)');
      ctx.fillStyle = core;
      ctx.fillRect(0, 0, w, h);

      // Rising glowing embers
      for (let i = 0; i < 45; i++) {
        const ex = (seeded(i * 6.7) * w + Math.sin(time * 1.6 + i) * 28 * scale + w) % w;
        const ey = ((seeded(i * 4.3) * h - time * (55 + seeded(i) * 50)) % h + h) % h;
        const er = (1 + seeded(i * 2.9) * 2.2) * scale;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(251, 146, 60, 0.72)' : hexToRgba(accent, 0.75);
        ctx.beginPath();
        ctx.arc(ex, ey, er, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'midnight_void':
    default: {
      const grad = ctx.createRadialGradient(w * 0.5, h * 0.44, 20, w * 0.5, h * 0.44, w * 0.7);
      grad.addColorStop(0, '#10131A');
      grad.addColorStop(1, '#07080B');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      break;
    }
  }

  return bg;
}
