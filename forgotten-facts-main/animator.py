"""
Rig-free character animation, drawn frame by frame with Pillow and numpy.

What it does (no skeleton or rig needed):
  - finds the head circle in each pose automatically
  - swaps in a facial expression sprite (faces/) onto that head
  - blinks by painting the eyes closed, on a timer
  - walks by splitting the legs of front-facing poses and swinging them from the hip
  - breathes and sways gently (idle)
  - scale: char_h sets the head size (radius = 0.12 * char_h); max_h caps total pose height

It writes a transparent PNG sequence per scene, which make.py overlays on the background.
"""
import math
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).parent
ASSETS = ROOT / "assets"


def load_rgba(path):
    return np.array(Image.open(path).convert("RGBA"))


def find_pose_file(name):
    for folder in ("poses", "effects", "parts", "faces"):
        for ext in (".png", ".webp"):
            p = ASSETS / folder / f"{name}{ext}"
            if p.exists():
                return p
    raise FileNotFoundError(name)


def detect_head(img):
    """Returns (cx, cy, r) of the head. Looks for the top-most roughly round white region."""
    a = img[..., 3]
    gray = cv2.cvtColor(img[..., :3], cv2.COLOR_RGB2GRAY)
    white = ((gray > 200) & (a > 200)).astype(np.uint8) * 255
    # open to drop thin lines (eye whites, highlights) and keep the big disk
    white = cv2.morphologyEx(white, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    n, _, stats, cents = cv2.connectedComponentsWithStats(white)
    H = img.shape[0]
    cands = []
    for i in range(1, n):
        x, y, w, h, area = stats[i]
        if area < 0.002 * H * H:
            continue
        ratio = w / max(h, 1)
        if 0.75 < ratio < 1.33 and y < 0.4 * H:
            cands.append((y, -area, cents[i][0], cents[i][1], (w + h) / 4))
    if not cands:
        raise ValueError("head not found")
    cands.sort()  # top-most first
    _, _, cx, cy, r = cands[0]
    return float(cx), float(cy), float(r)


def paint_blink(img, head):
    """Closes the eyes by covering the eye band with skin tone and drawing a lid line."""
    cx, cy, r = head
    out = img.copy()
    H, W = out.shape[:2]
    yy, xx = np.mgrid[0:H, 0:W]
    in_head = (xx - cx) ** 2 + (yy - cy) ** 2 <= (0.9 * r) ** 2
    band = (yy >= cy - 0.34 * r) & (yy <= cy - 0.02 * r) & (np.abs(xx - cx) <= 0.78 * r)
    m = in_head & band
    # eyes are dark; replace the dark pixels in the band with the head's skin tone
    skin = np.array([245, 245, 245, 255], dtype=np.uint8)
    dark = (out[..., :3].sum(-1) < 240)
    out[m & dark] = skin
    # draw a closed-lid arc (a short dark line) under each eye position
    lid_y = int(cy - 0.18 * r)
    for sign in (-1, 1):
        x0 = int(cx + sign * 0.46 * r - 0.22 * r)
        x1 = int(cx + sign * 0.46 * r + 0.22 * r)
        cv2.line(out, (x0, lid_y), (x1, lid_y + int(0.02 * r)), (25, 25, 30, 255), max(2, int(0.06 * r)))
    return out


def replace_head(img, head, face_img, face_head):
    """Pastes the face sprite's head over the pose's head, scaled to match."""
    cx, cy, r = head
    fcx, fcy, fr = face_head
    s = r / fr
    face_pil = Image.fromarray(face_img).convert("RGBA")
    face_pil = face_pil.resize((max(1, int(face_pil.width * s)), max(1, int(face_pil.height * s))), Image.LANCZOS)
    ox = int(round(cx - fcx * s))
    oy = int(round(cy - fcy * s))
    base = Image.fromarray(img).convert("RGBA")
    layer = Image.new("RGBA", base.size, (0, 0, 0, 0))
    layer.paste(face_pil, (ox, oy), face_pil)
    base.alpha_composite(layer)
    return np.array(base)


def face_head_circle(face_img):
    return detect_head(face_img)


def split_legs(img):
    """For a front-facing pose: finds the gap between the legs and returns (upper, left_leg, right_leg, hip_y, pivots)."""
    a = img[..., 3]
    H, W = a.shape
    rows = np.where(a.max(axis=1) > 0)[0]
    top, bottom = rows.min(), rows.max()
    body_h = bottom - top
    hip_y = int(top + 0.55 * body_h)
    band = a[int(top + 0.62 * body_h):bottom, :] > 60
    col = band.sum(axis=0).astype(float)
    lo, hi = int(0.35 * W), int(0.65 * W)
    gap_x = lo + int(np.argmin(col[lo:hi]))
    if col[gap_x] > 0.25 * band.shape[0]:  # no clear gap: this pose can't be split
        return None
    upper = img.copy()
    left = np.zeros_like(img)
    right = np.zeros_like(img)
    yy, xx = np.mgrid[0:H, 0:W]
    lower = yy >= hip_y
    left[lower & (xx < gap_x)] = img[lower & (xx < gap_x)]
    right[lower & (xx >= gap_x)] = img[lower & (xx >= gap_x)]
    upper[lower] = 0
    lx = np.where(left[..., 3][hip_y:hip_y + 15] > 0)[1]
    rx = np.where(right[..., 3][hip_y:hip_y + 15] > 0)[1]
    if lx.size == 0 or rx.size == 0:
        return None
    piv_left = (float(lx.mean()), float(hip_y))
    piv_right = (float(rx.mean()), float(hip_y))
    return upper, left, right, hip_y, piv_left, piv_right


def rotate_about(layer, angle_deg, pivot):
    """Rotates an RGBA layer around pivot (x, y) with Pillow's affine transform."""
    if abs(angle_deg) < 0.01:
        return layer
    img = Image.fromarray(layer, "RGBA")
    px, py = pivot
    th = math.radians(angle_deg)
    cos, sin = math.cos(th), math.sin(th)
    # inverse map for PIL: output pixel -> source pixel
    a, b = cos, sin
    c, d = -sin, cos
    e = px - a * px - b * py
    f = py - c * px - d * py
    out = img.transform(img.size, Image.AFFINE, (a, b, e, c, d, f), resample=Image.BICUBIC)
    return np.array(out)


def composite(*layers):
    base = Image.fromarray(layers[0], "RGBA")
    for L in layers[1:]:
        base.alpha_composite(Image.fromarray(L, "RGBA"))
    return np.array(base)


def render_character_sequence(scene, out_dir, fps, sec, char_h, max_h=None):
    """Writes transparent PNG frames for one scene's character. Returns (frame_count, (w, h))."""
    out_dir.mkdir(parents=True, exist_ok=True)
    poses = scene.get("poses", [])
    frames = int(round(sec * fps))
    motion = scene.get("motion", "")
    idle = scene.get("idle", True)
    blink_on = scene.get("blink", True)
    walk_legs = scene.get("walk_legs", motion == "walk")
    face_name = scene.get("face")
    # Only poses with clearly visible, forward-facing eyes support face/blink overlays.
    frontal = {"pose_hands_pockets", "pose_arms_crossed", "pose_stand_front_full", "pose_run_punch", "pose_aura_angry"}
    frame_sec = float(scene.get("frame_sec", sec / max(len(poses), 1)))
    if frame_sec <= 0:
        raise ValueError("frame_sec must be positive")
    if face_name and not any(n in frontal for n in poses):
        print(f"Warning: face '{face_name}' ignored; none of {poses} is a frontal pose "
              f"({', '.join(sorted(frontal))}).", flush=True)

    # Load every pose at character height
    loaded = {}
    for name in dict.fromkeys(poses):
        raw = load_rgba(find_pose_file(name))
        # Normalize by head radius rather than source image height so sitting/short poses do not get oversized heads.
        raw_head = detect_head(raw)
        target_radius = char_h * 0.12
        scale = target_radius / max(raw_head[2], 1.0)
        if max_h:  # never let a tall pose outgrow the frame
            scale = min(scale, max_h / raw.shape[0])
        new_size = (max(1, int(raw.shape[1] * scale)), max(1, int(raw.shape[0] * scale)))
        loaded[name] = np.array(Image.fromarray(raw, "RGBA").resize(new_size, Image.LANCZOS))

    face_sprite = None
    if face_name:
        fraw = load_rgba(find_pose_file(face_name))
        face_sprite = (fraw, face_head_circle(fraw))

    # Pre-compute per-pose head circle, leg split, blink version
    prep = {}
    for name, img in loaded.items():
        head = detect_head(img)
        if face_sprite is not None and name in frontal:
            base = replace_head(img, head, *face_sprite)
        else:
            base = img
        blink_allowed = name in frontal
        # Limit automatic leg separation to known frontal poses; all others keep pose alternation.
        split = split_legs(base) if walk_legs and name in {"pose_hands_pockets", "pose_arms_crossed", "pose_stand_front_full"} else None
        blink = paint_blink(base, head) if blink_allowed else base
        blink_split = split_legs(blink) if split is not None and blink_allowed else split
        prep[name] = {"base": base, "head": head, "blink": blink, "split": split, "blink_split": blink_split}

    # One canvas for the whole scene so every frame has the same size
    canvas_w = max((img.shape[1] for img in loaded.values()), default=char_h) + 40
    canvas_h = max((img.shape[0] for img in loaded.values()), default=char_h) + 40

    blink_period, blink_len = 3.6, 0.14
    for k in range(frames):
        t = k / fps
        # Pick the pose for this moment (cycles if several); empty poses yield a transparent frame.
        blinking = blink_on and (t % blink_period) < blink_len
        if poses:
            name = poses[int(t // frame_sec) % len(poses)]
            p = prep[name]
            img = p["blink"] if blinking else p["base"]
        else:
            p = None
            img = np.zeros((char_h, canvas_w - 40, 4), dtype=np.uint8)

        layers = []
        # Walk legs (supported frontal poses only); use the blink frame's matching split.
        if p is not None and walk_legs and p["split"] is not None:
            split = p["blink_split"] if blinking and p["blink_split"] is not None else p["split"]
            upper, left, right, hip_y, piv_l, piv_r = split
            swing = 10.0 * math.sin(2 * math.pi * t / 0.9)
            layers.append(upper)
            layers.append(rotate_about(left, swing, piv_l))
            layers.append(rotate_about(right, -swing, piv_r))
        else:
            layers.append(img)
        frame = composite(*layers)

        # Idle: breathing (scale) and sway (rotation) of the whole body
        if idle:
            s = 1 + 0.012 * math.sin(2 * math.pi * t / 3.0)
            ang = 0.8 * math.sin(2 * math.pi * t / 2.5)
            h, w = frame.shape[:2]
            pil = Image.fromarray(frame, "RGBA")
            pil = pil.resize((w, max(1, int(h * s))), Image.LANCZOS)
            pil = pil.rotate(ang, resample=Image.BICUBIC, expand=False, center=(w / 2, h))
            frame = np.array(pil)

        fh, fw = frame.shape[:2]
        canvas = Image.new("RGBA", (canvas_w, canvas_h), (0, 0, 0, 0))
        canvas.paste(Image.fromarray(frame, "RGBA"), ((canvas_w - fw) // 2, canvas_h - fh - 20))
        canvas.save(out_dir / f"f_{k:05d}.png", compress_level=1)
    return frames, (canvas_w, canvas_h)
