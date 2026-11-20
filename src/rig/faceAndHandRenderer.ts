import {
  CharacterVariant,
  FaceState,
  HandGesture,
  MouthViseme,
  PartnerOverlayState,
  PropOverlayState,
} from './types';

const INK = '#12121A';
const SKIN = '#FAF9FE';
const SKIN_SHADE = '#E2DEEE';

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function drawEye(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  open: number,
  gazeX: number,
  gazeY: number,
  isLeft: boolean,
  special: FaceState['irisHeartOrStar']
) {
  ctx.save();
  ctx.translate(cx, cy);

  if (special === 'dizzy') {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let a = 0; a < Math.PI * 5.2; a += 0.25) {
      const r = (a / (Math.PI * 5.2)) * rx * 0.92;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (a === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (open < 0.16) {
    // Closed or happy curved eyelid
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-rx * 0.9, 2);
    ctx.quadraticCurveTo(0, -ry * 0.45, rx * 0.9, 2);
    ctx.stroke();
    ctx.restore();
    return;
  }

  const effH = ry * clamp(open, 0.2, 1.38);

  // Sclera
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, effH, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.clip();

  // Pupil + iris
  const ix = clamp(gazeX, -1, 1) * rx * 0.34;
  const iy = clamp(gazeY, -1, 1) * effH * 0.32;
  const irisR = Math.min(rx, ry) * 0.62;

  ctx.beginPath();
  ctx.arc(ix, iy, irisR, 0, Math.PI * 2);
  ctx.fillStyle = INK;
  ctx.fill();

  // Catchlight
  ctx.beginPath();
  ctx.arc(
    ix + (isLeft ? -irisR * 0.28 : -irisR * 0.24),
    iy - irisR * 0.3,
    irisR * 0.28,
    0,
    Math.PI * 2
  );
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();

  if (special === 'sparkle') {
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    const sr = irisR * 0.36;
    ctx.moveTo(ix, iy - sr);
    ctx.lineTo(ix + sr * 0.28, iy - sr * 0.28);
    ctx.lineTo(ix + sr, iy);
    ctx.lineTo(ix + sr * 0.28, iy + sr * 0.28);
    ctx.lineTo(ix, iy + sr);
    ctx.lineTo(ix - sr * 0.28, iy + sr * 0.28);
    ctx.lineTo(ix - sr, iy);
    ctx.lineTo(ix - sr * 0.28, iy - sr * 0.28);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();

  // Upper bold anime lash + outer rim
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, effH, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 5.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, effH, 0, Math.PI * 1.06, Math.PI * 1.94);
  ctx.stroke();

  ctx.restore();
}

function drawBrow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  browAngle: number,
  browLift: number,
  isLeft: boolean
) {
  ctx.save();
  const dir = isLeft ? 1 : -1;
  ctx.translate(cx, cy - browLift * 12);
  ctx.rotate(dir * (-browAngle * 0.44));
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-w * 0.55, 2);
  ctx.quadraticCurveTo(0, -4, w * 0.55, 2);
  ctx.stroke();
  ctx.restore();
}

function drawMouth(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  mouth: MouthViseme
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = INK;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (mouth) {
    case 'closed': {
      ctx.lineWidth = 3.6;
      ctx.beginPath();
      ctx.moveTo(-14, 0);
      ctx.quadraticCurveTo(0, 2, 14, 0);
      ctx.stroke();
      break;
    }
    case 'M': {
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(-15, 0);
      ctx.lineTo(15, 0);
      ctx.stroke();
      break;
    }
    case 'frown': {
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      ctx.moveTo(-16, 4);
      ctx.quadraticCurveTo(0, -8, 16, 4);
      ctx.stroke();
      break;
    }
    case 'wavy': {
      ctx.lineWidth = 3.6;
      ctx.beginPath();
      ctx.moveTo(-18, 2);
      ctx.bezierCurveTo(-8, -6, -2, 6, 4, 0);
      ctx.bezierCurveTo(10, -5, 14, 5, 19, 0);
      ctx.stroke();
      break;
    }
    case 'smile': {
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-18, -3);
      ctx.quadraticCurveTo(0, 14, 18, -3);
      ctx.stroke();
      break;
    }
    case 'grin': {
      ctx.beginPath();
      ctx.moveTo(-22, -4);
      ctx.quadraticCurveTo(0, 2, 22, -4);
      ctx.quadraticCurveTo(18, 20, 0, 20);
      ctx.quadraticCurveTo(-18, 20, -22, -4);
      ctx.closePath();
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.lineWidth = 3.4;
      ctx.stroke();
      break;
    }
    case 'O':
    case 'U': {
      const rx = mouth === 'U' ? 9 : 13;
      const ry = mouth === 'U' ? 11 : 15;
      ctx.beginPath();
      ctx.ellipse(0, 4, rx, ry, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#7F1D2E';
      ctx.fill();
      ctx.lineWidth = 3.4;
      ctx.stroke();
      break;
    }
    case 'open':
    case 'A':
    case 'shout': {
      const w = mouth === 'shout' ? 24 : 18;
      const h = mouth === 'shout' ? 24 : 17;
      ctx.beginPath();
      ctx.moveTo(-w, -3);
      ctx.quadraticCurveTo(0, -6, w, -3);
      ctx.quadraticCurveTo(w * 0.9, h, 0, h);
      ctx.quadraticCurveTo(-w * 0.9, h, -w, -3);
      ctx.closePath();
      ctx.fillStyle = '#7F1D2E';
      ctx.fill();
      // Tongue
      ctx.save();
      ctx.clip();
      ctx.beginPath();
      ctx.ellipse(0, h * 0.85, w * 0.65, h * 0.45, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#EF4468';
      ctx.fill();
      ctx.restore();
      ctx.lineWidth = 3.5;
      ctx.stroke();
      break;
    }
    case 'E':
    case 'disgust': {
      ctx.beginPath();
      ctx.roundRect(-20, -5, 40, 15, 6);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.lineWidth = 3.4;
      ctx.stroke();
      if (mouth === 'disgust') {
        ctx.beginPath();
        ctx.moveTo(-18, 2);
        ctx.lineTo(18, 2);
        ctx.lineWidth = 2.2;
        ctx.stroke();
      }
      break;
    }
    case 'F': {
      ctx.beginPath();
      ctx.roundRect(-16, -3, 32, 9, 4);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.lineWidth = 3.2;
      ctx.stroke();
      break;
    }
    case 'L': {
      ctx.beginPath();
      ctx.ellipse(0, 3, 15, 11, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#7F1D2E';
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(0, 3, 7, 5, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#FB7185';
      ctx.fill();
      ctx.lineWidth = 3.3;
      ctx.stroke();
      break;
    }
  }
  ctx.restore();
}

export function renderFacePatchCanvas(
  canvas: HTMLCanvasElement,
  face: FaceState,
  variant: CharacterVariant
): void {
  const size = 256;
  if (canvas.width !== size || canvas.height !== size) {
    canvas.width = size;
    canvas.height = size;
  }
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const isSide = variant === 'side';
  const cx = size * 0.5;
  const cy = size * 0.5;

  // Soft circular face mask inside the existing head ink ring so it covers the baked eyes/mouth cleanly
  const maskCx = isSide ? cx + 22 : cx;
  const maskCy = cy + (isSide ? 2 : 4);
  const maskR = isSide ? size * 0.36 : size * 0.41;
  const grad = ctx.createRadialGradient(maskCx, maskCy, size * 0.18, maskCx, maskCy, maskR);
  grad.addColorStop(0, SKIN);
  grad.addColorStop(0.84, SKIN);
  grad.addColorStop(1, 'rgba(250, 249, 254, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(maskCx, maskCy, maskR, 0, Math.PI * 2);
  ctx.fill();

  const eyeY = cy + (isSide ? -4 : 4);
  const browY = eyeY - 30;
  const mouthY = cy + (isSide ? 42 : 46);

  // Blush
  if ((face.blush ?? 0) > 0.04) {
    ctx.save();
    ctx.globalAlpha = clamp(face.blush ?? 0, 0, 1) * 0.52;
    ctx.fillStyle = '#FB7185';
    if (isSide) {
      ctx.beginPath();
      ctx.ellipse(cx + 46, eyeY + 22, 15, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.ellipse(cx - 48, eyeY + 24, 17, 8, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 48, eyeY + 24, 17, 8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Tears
  if ((face.tears ?? 0) > 0.05) {
    ctx.save();
    ctx.globalAlpha = clamp(face.tears ?? 0, 0, 1) * 0.88;
    ctx.fillStyle = '#38BDF8';
    const drawTear = (tx: number) => {
      ctx.beginPath();
      ctx.moveTo(tx - 6, eyeY + 8);
      ctx.quadraticCurveTo(tx - 10, eyeY + 34, tx - 5, eyeY + 50);
      ctx.lineTo(tx + 7, eyeY + 50);
      ctx.quadraticCurveTo(tx + 9, eyeY + 30, tx + 6, eyeY + 8);
      ctx.closePath();
      ctx.fill();
    };
    if (isSide) {
      drawTear(cx + 56);
    } else {
      drawTear(cx - 34);
      drawTear(cx + 34);
    }
    ctx.restore();
  }

  // Eyes + Brows
  if (isSide) {
    const sx = cx + 58;
    drawEye(
      ctx,
      sx,
      eyeY,
      14.5,
      17.5,
      face.eyeOpenR,
      face.gazeX,
      face.gazeY,
      false,
      face.irisHeartOrStar
    );
    drawBrow(ctx, sx - 2, browY, 26, face.browAngle, face.browLift, false);
  } else {
    drawEye(
      ctx,
      cx - 34,
      eyeY,
      18,
      19,
      face.eyeOpenL,
      face.gazeX,
      face.gazeY,
      true,
      face.irisHeartOrStar
    );
    drawEye(
      ctx,
      cx + 34,
      eyeY,
      18,
      19,
      face.eyeOpenR,
      face.gazeX,
      face.gazeY,
      false,
      face.irisHeartOrStar
    );
    drawBrow(ctx, cx - 35, browY, 32, face.browAngle, face.browLift, true);
    drawBrow(ctx, cx + 35, browY, 32, face.browAngle, face.browLift, false);
  }

  // Subtle nose dot
  ctx.fillStyle = '#94A3B8';
  ctx.beginPath();
  ctx.arc(isSide ? cx + 80 : cx, eyeY + 18, 2.2, 0, Math.PI * 2);
  ctx.fill();

  // Mouth
  drawMouth(ctx, isSide ? cx + 62 : cx, mouthY, face.mouth);

  // Sweat drop
  if ((face.sweat ?? 0) > 0.08) {
    ctx.save();
    ctx.globalAlpha = clamp(face.sweat ?? 0, 0, 1);
    const dx = isSide ? cx - 22 : cx + 68;
    const dy = cy - 48;
    ctx.beginPath();
    ctx.moveTo(dx, dy - 14);
    ctx.quadraticCurveTo(dx + 10, dy + 4, dx, dy + 12);
    ctx.quadraticCurveTo(dx - 10, dy + 4, dx, dy - 14);
    ctx.closePath();
    ctx.fillStyle = '#60A5FA';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.restore();
  }
}

export function renderHandGestureCanvas(
  canvas: HTMLCanvasElement,
  gesture: HandGesture
): void {
  const size = 144;
  if (canvas.width !== size || canvas.height !== size) {
    canvas.width = size;
    canvas.height = size;
  }
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  if (gesture === 'default') return;

  // Hand bone points along +X axis from wrist (left) toward fingertips (right)
  ctx.save();
  ctx.translate(size * 0.5, size * 0.5);

  ctx.strokeStyle = INK;
  ctx.fillStyle = SKIN;
  ctx.lineWidth = 4.2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const drawFinger = (x: number, y: number, len: number, thick: number, angle: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.roundRect(0, -thick * 0.5, len, thick, thick * 0.48);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  };

  // Palm base
  ctx.beginPath();
  ctx.roundRect(-24, -22, 34, 44, 14);
  ctx.fill();
  ctx.stroke();

  switch (gesture) {
    case 'open':
    case 'count_5': {
      drawFinger(2, -19, 28, 10, -0.25);
      drawFinger(6, -10, 34, 10.5, -0.08);
      drawFinger(7, 0, 36, 10.5, 0.04);
      drawFinger(5, 10, 32, 10, 0.18);
      drawFinger(-8, -22, 24, 10.5, -0.82);
      break;
    }
    case 'fist':
    case 'grab': {
      // Curled fingers
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.roundRect(-4, -20 + i * 10.5, 22, 11, 5);
        ctx.fillStyle = i % 2 === 0 ? SKIN : SKIN_SHADE;
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = SKIN;
      drawFinger(-8, -16, 22, 10.5, 0.45);
      break;
    }
    case 'point':
    case 'count_1': {
      drawFinger(6, -12, 38, 10.5, -0.05);
      for (let i = 1; i < 4; i++) {
        ctx.beginPath();
        ctx.roundRect(-2, -16 + i * 10, 18, 10, 4.5);
        ctx.fillStyle = SKIN_SHADE;
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = SKIN;
      drawFinger(-8, -18, 20, 10, 0.35);
      break;
    }
    case 'thumb_up': {
      drawFinger(-8, -22, 34, 12, -1.35);
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.roundRect(-2, -18 + i * 10, 20, 10.5, 4.5);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }
    case 'peace':
    case 'count_2': {
      drawFinger(6, -12, 37, 10.5, -0.24);
      drawFinger(6, -2, 37, 10.5, 0.18);
      for (let i = 2; i < 4; i++) {
        ctx.beginPath();
        ctx.roundRect(-2, -14 + i * 10, 18, 10, 4.5);
        ctx.fillStyle = SKIN_SHADE;
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = SKIN;
      drawFinger(-8, -16, 18, 10, 0.4);
      break;
    }
    case 'count_3': {
      drawFinger(6, -13, 35, 10, -0.22);
      drawFinger(7, -2, 36, 10, 0.02);
      drawFinger(6, 9, 33, 10, 0.22);
      ctx.beginPath();
      ctx.roundRect(-2, 12, 16, 9.5, 4.5);
      ctx.fill();
      ctx.stroke();
      drawFinger(-8, -16, 18, 10, 0.45);
      break;
    }
    case 'count_4': {
      drawFinger(5, -16, 33, 9.5, -0.18);
      drawFinger(7, -6, 36, 10, -0.02);
      drawFinger(7, 4, 34, 10, 0.1);
      drawFinger(4, 14, 29, 9.5, 0.22);
      drawFinger(-8, -14, 18, 10, 0.45);
      break;
    }
  }

  ctx.restore();
}

export function renderPropCanvas(
  canvas: HTMLCanvasElement,
  prop: PropOverlayState
): void {
  const size = 160;
  if (canvas.width !== size || canvas.height !== size) {
    canvas.width = size;
    canvas.height = size;
  }
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);
  if (prop.kind === 'none') return;

  ctx.save();
  ctx.translate(size * 0.5, size * 0.5);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.5;
  ctx.lineJoin = 'round';

  if (prop.kind === 'box') {
    ctx.fillStyle = '#D97706';
    ctx.beginPath();
    ctx.roundRect(-42, -34, 84, 68, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.roundRect(-42, -34, 84, 22, 6);
    ctx.fill();
    ctx.stroke();
    // Tape strip
    ctx.fillStyle = '#FDE68A';
    ctx.fillRect(-10, -34, 20, 38);
    ctx.strokeRect(-10, -34, 20, 38);
  } else if (prop.kind === 'ball') {
    const grad = ctx.createRadialGradient(-12, -12, 6, 0, 0, 42);
    grad.addColorStop(0, '#38BDF8');
    grad.addColorStop(1, '#0284C7');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, 40, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(-10, -10, 18, Math.PI * 1.05, Math.PI * 1.6);
    ctx.stroke();
  } else if (prop.kind === 'phone') {
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.roundRect(-24, -42, 48, 84, 9);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.roundRect(-18, -32, 36, 60, 4);
    ctx.fill();
  }

  ctx.restore();
}

export function renderPartnerCanvas(
  canvas: HTMLCanvasElement,
  partner: PartnerOverlayState
): void {
  const w = 360;
  const h = 720;
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);
  if (partner.kind === 'none') return;

  ctx.save();
  ctx.translate(w * 0.56, h * 0.5);
  ctx.rotate((partner.lean ?? 0) * 0.25);

  const ink = '#0F172A';
  const hoodie = '#334155';
  const pants = '#1E293B';
  const shoe = '#E2E8F0';

  ctx.strokeStyle = ink;
  ctx.lineWidth = 6;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Legs
  ctx.fillStyle = pants;
  ctx.beginPath();
  ctx.roundRect(-34, 48, 28, 178, 12);
  ctx.roundRect(4, 48, 28, 178, 12);
  ctx.fill();
  ctx.stroke();

  // Shoes
  ctx.fillStyle = shoe;
  ctx.beginPath();
  ctx.roundRect(-48, 218, 46, 24, 10);
  ctx.roundRect(-6, 220, 46, 24, 10);
  ctx.fill();
  ctx.stroke();

  // Torso hoodie
  ctx.fillStyle = hoodie;
  ctx.beginPath();
  ctx.roundRect(-46, -110, 92, 166, 26);
  ctx.fill();
  ctx.stroke();

  // Head
  ctx.fillStyle = SKIN;
  ctx.beginPath();
  ctx.arc(-4, -184, 68, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Partner face looking left toward main character
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.ellipse(-34, -184, 7, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-48, -206);
  ctx.lineTo(-20, -200);
  ctx.stroke();

  // Mouth
  ctx.beginPath();
  if (partner.kind === 'talk') {
    ctx.ellipse(-36, -152, 9, 7, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#7F1D2E';
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.moveTo(-44, -152);
    ctx.quadraticCurveTo(-30, -145, -22, -152);
    ctx.stroke();
  }

  // Extended left arm reaching toward main character
  const reach = partner.armReach ?? 0.25;
  ctx.save();
  ctx.translate(-34, -84);
  ctx.rotate(0.45 + reach * 0.95);
  ctx.fillStyle = hoodie;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(-14, 0, 28, 118, 12);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = SKIN;
  ctx.beginPath();
  ctx.arc(0, 126, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}
