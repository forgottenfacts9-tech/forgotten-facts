"""Cinematic anime motion engine: layered 2.5D parallax, facial rigs, and Sakuga action fx."""
import math, os, re, subprocess, tempfile, cv2, numpy as np
from PIL import Image

_DEPTH_PIPE = None
_DEPTH_FAILED = False

def _ai_depth(pil_img):
    global _DEPTH_PIPE
    if _DEPTH_PIPE is None:
        from transformers import pipeline
        _DEPTH_PIPE = pipeline("depth-estimation", model="depth-anything/Depth-Anything-V2-Small-hf", device=-1)
    return np.asarray(_DEPTH_PIPE(pil_img)["depth"]).astype(np.float32)

def _fallback_depth(rgb):
    g = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY).astype(np.float32) / 255.0
    h, w = g.shape
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    centre = 1.0 - np.clip(np.hypot((xx - w / 2) / (w / 2), (yy - h * 0.55) / (h / 2)), 0, 1)
    return 0.55 * centre + 0.25 * cv2.GaussianBlur(g, (0, 0), 25) + 0.2 * (yy / h)

def load_cover(path, W, H, margin):
    img = Image.open(path).convert("RGB")
    w0, h0 = img.size; target = W / H
    if w0 / h0 > target:
        nw = int(h0 * target); img = img.crop(((w0 - nw) // 2, 0, (w0 + nw) // 2, h0))
    else:
        nh = int(w0 / target); img = img.crop((0, (h0 - nh) // 2, w0, (h0 + nh) // 2))
    return img.resize((int(W * margin), int(H * margin)), Image.LANCZOS)

def get_depth(big, use_ai=True):
    global _DEPTH_FAILED
    rgb = np.asarray(big); d = None
    if use_ai and not _DEPTH_FAILED:
        try: d = cv2.resize(_ai_depth(big), (big.width, big.height), interpolation=cv2.INTER_CUBIC)
        except Exception: _DEPTH_FAILED = True
    if d is None: d = _fallback_depth(rgb)
    d = (d - d.min()) / max(1e-6, d.max() - d.min())
    return cv2.GaussianBlur(d, (0, 0), 3).astype(np.float32)

def find_characters(depth, max_chars=3):
    H, W = depth.shape
    m = (cv2.GaussianBlur(depth, (0, 0), 4) > max(0.52, float(np.percentile(depth, 55)))).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((9, 9), np.uint8))
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((25, 25), np.uint8))
    n, lab, st, cen = cv2.connectedComponentsWithStats(m, 8)
    blobs = []
    for i in range(1, n):
        x, y, w, h, a = st[i]
        if a < 0.035 * W * H or h < 0.18 * H: continue
        blobs.append(dict(cx=float(x + w / 2), top=float(y), h=float(h), w=float(w), area=int(a)))
    blobs = sorted(blobs, key=lambda b: -b["area"])[:max_chars]
    if not blobs: blobs = [dict(cx=W / 2, top=H * 0.22, h=H * 0.6, w=W * 0.5, area=0)]
    return sorted(blobs, key=lambda b: b["cx"])

def _gauss(xx, yy, cx, cy, sx, sy):
    return np.exp(-(((xx - cx) / sx) ** 2 + ((yy - cy) / sy) ** 2) / 2).astype(np.float32)

def build_rigs(blobs, xx, yy, W, H):
    rigs = []
    for b in blobs:
        head_h = min(b["h"] * 0.42, H * 0.34); head_w = min(b["w"], head_h * 0.95); hy = b["top"] + head_h * 0.5
        rigs.append(dict(
            head=_gauss(xx, yy, b["cx"], hy, head_w * 0.55, head_h * 0.55),
            mouth=_gauss(xx, yy, b["cx"], b["top"] + head_h * 0.74, head_w * 0.17, head_h * 0.10),
            jaw=_gauss(xx, yy, b["cx"], b["top"] + head_h * 0.88, head_w * 0.30, head_h * 0.14),
            eyes=_gauss(xx, yy, b["cx"], b["top"] + head_h * 0.46, head_w * 0.34, head_h * 0.055),
            body=_gauss(xx, yy, b["cx"], b["top"] + b["h"] * 0.6, b["w"] * 0.6, b["h"] * 0.42),
            hair=np.clip(_gauss(xx, yy, b["cx"], hy, head_w * 0.95, head_h * 0.80) - 0.95 * _gauss(xx, yy, b["cx"], hy + head_h * 0.08, head_w * 0.36, head_h * 0.42), 0, 1),
            cloth=np.clip(_gauss(xx, yy, b["cx"], b["top"] + b["h"] * 0.74, b["w"] * 0.78, b["h"] * 0.30) - 0.9 * _gauss(xx, yy, b["cx"], b["top"] + b["h"] * 0.72, b["w"] * 0.30, b["h"] * 0.34), 0, 1),
            head_h=head_h, cx=b["cx"], cy=hy, ey=b["top"] + head_h * 0.46
        ))
    return rigs

def character_offsets(rigs, speaker_idx, t, env, xx, yy, wind=1.0):
    dx = np.zeros_like(xx); dy = np.zeros_like(xx)
    for k, r in enumerate(rigs):
        ph = k * 1.7; speaking = (k == speaker_idx); hh = r["head_h"]
        dy -= r["body"] * hh * 0.020 * math.sin(2 * math.pi * 0.28 * t + ph)
        sw = (0.016 if speaking else 0.008) * hh
        dx += r["head"] * sw * math.sin(2 * math.pi * 0.35 * t + ph)
        dy += r["head"] * 0.5 * sw * math.sin(2 * math.pi * 0.7 * t + ph)
        if wind > 0:
            dx += r["hair"] * hh * 0.045 * wind * np.sin(2 * math.pi * 0.55 * t + ph + yy / 45.0)
            dx += r["cloth"] * hh * 0.032 * wind * np.sin(2 * math.pi * 0.40 * t + ph * 0.7 + yy / 70.0)
        bt = (t + ph) % 3.4
        if bt < 0.14:
            sq = math.sin(math.pi * bt / 0.14); dy += (yy - r["ey"]) * r["eyes"] * 1.1 * sq
        if speaking:
            dy -= r["jaw"] * hh * 0.07 * env; dy -= r["mouth"] * hh * 0.045 * env; dy += r["head"] * hh * 0.012 * env
    return dx, dy

def voice_envelope(audio_path, fps, lead, n_frames):
    try:
        raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(audio_path), "-ac", "1", "-ar", "16000", "-f", "s16le", "-"], capture_output=True, check=True).stdout
        a = np.frombuffer(raw, np.int16).astype(np.float32) / 32768.0
    except Exception: return np.zeros(n_frames, np.float32)
    hop = 16000 // fps; nb = len(a) // hop
    rms = np.sqrt(np.mean(a[:nb * hop].reshape(nb, hop) ** 2, axis=1)) if nb else np.zeros(1)
    rms = rms / max(1e-6, np.percentile(rms, 95)); rms = np.clip(rms, 0, 1) ** 0.8
    rms = np.convolve(rms, [0.25, 0.5, 0.25], mode="same")
    out = np.zeros(n_frames, np.float32); s = int(round(lead * fps)); seg = rms[:max(0, n_frames - s)]
    out[s:s + len(seg)] = seg
    return out

def _smoothstep(x, a, b):
    t = np.clip((x - a) / max(1e-6, b - a), 0, 1)
    return (t * t * (3 - 2 * t)).astype(np.float32)

def split_layers(src, depth):
    BH, BW = src.shape[:2]; thr = max(0.52, float(np.percentile(depth, 55)))
    alpha = cv2.GaussianBlur(_smoothstep(depth, thr - 0.04, thr + 0.10), (0, 0), 2)
    hole = cv2.dilate((alpha > 0.15).astype(np.uint8), np.ones((17, 17), np.uint8))
    cover = float(hole.mean())
    if cover < 0.02 or cover > 0.80: return None, None
    sw, sh = max(8, BW // 4), max(8, BH // 4)
    small = cv2.resize(src, (sw, sh), interpolation=cv2.INTER_AREA)
    hs = cv2.resize(hole, (sw, sh), interpolation=cv2.INTER_NEAREST)
    fill = cv2.inpaint(small, hs, 5, cv2.INPAINT_TELEA)
    fill = cv2.GaussianBlur(cv2.resize(fill, (BW, BH), interpolation=cv2.INTER_CUBIC), (0, 0), 2)
    m = cv2.GaussianBlur(hole.astype(np.float32), (0, 0), 4)[..., None]
    bg = (src.astype(np.float32) * (1 - m) + fill.astype(np.float32) * m).astype(np.uint8)
    return alpha.astype(np.float32), bg

def draw_speed_lines(W, H, num_lines=42, seed=0):
    rng = np.random.default_rng(seed); overlay = np.zeros((H, W), np.float32)
    cx, cy = W / 2, H * 0.48; angles = rng.uniform(0, 2 * math.pi, num_lines)
    for ang in angles:
        r_inner = rng.uniform(W * 0.22, W * 0.38)
        r_outer = r_inner + rng.uniform(W * 0.45, W * 0.75)
        x1 = int(cx + math.cos(ang) * r_inner); y1 = int(cy + math.sin(ang) * r_inner)
        x2 = int(cx + math.cos(ang) * r_outer); y2 = int(cy + math.sin(ang) * r_outer)
        cv2.line(overlay, (x1, y1), (x2, y2), 1.0, int(rng.integers(2, 6)), cv2.LINE_AA)
    return cv2.GaussianBlur(overlay, (3, 3), 0)

def default_fx(prompt, has_chars):
    p = (prompt or "").lower(); fx = ["clouds"]
    if any(k in p for k in ("punch", "kick", "fight", "blast", "attack", "action", "clash", "speed", "strike")):
        fx.extend(["speedlines", "shake", "impact"])
    if any(k in p for k in ("light", "glow", "sun", "energy", "lantern", "aura", "spark")):
        fx.append("rays")
    if has_chars and "speedlines" not in fx: fx.append("hair")
    return fx

def animate(image_path, out_path, seconds, fps=24, W=720, H=1280, seed=0, use_ai_depth=True, particles=36,
            env=None, speaker_idx=None, character_motion=True, camera=None, fx=None, layered=True):
    fx = list(fx) if fx is not None else ["clouds", "hair"]
    big = load_cover(image_path, W, H, 1.18)
    src = np.asarray(big).astype(np.uint8)
    BH, BW = src.shape[:2]; depth = get_depth(big, use_ai_depth)
    ox, oy = (BW - W) / 2.0, (BH - H) / 2.0
    d_win = depth[int(oy):int(oy) + H, int(ox):int(ox) + W]
    near = d_win - 0.5; yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)

    alpha, bg = split_layers(src, depth) if layered else (None, None)
    use_layers = alpha is not None
    rigs = build_rigs(find_characters(d_win), xx, yy, W, H) if character_motion else []
    wind = 1.0 if "hair" in fx else 0.0
    is_action = any(k in fx for k in ("speedlines", "shake", "impact"))

    N = max(2, int(round(seconds * fps)))
    cmd = ["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24",
           "-s", f"{W}x{H}", "-r", str(fps), "-i", "-", "-c:v", "libx264", "-crf", "17",
           "-preset", "veryfast", "-pix_fmt", "yuv420p", str(out_path)]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)

    for i in range(N):
        t = i / (N - 1); ts_ = i / fps
        zoom = (1.0 + 0.28 * t) if is_action else (1.0 + 0.12 * (0.5 - 0.5 * math.cos(math.pi * t)))
        pan = 0.0; tilt = 0.0
        if "shake" in fx and 0.30 < t < 0.85:
            pan += math.sin(i * 3.4) * 8.0 * (1.0 - t)
            tilt += math.cos(i * 4.1) * 6.0 * (1.0 - t)

        base_x = (xx - W / 2) / zoom + W / 2 + ox + pan
        base_y = (yy - H / 2) / zoom + H / 2 + oy + tilt
        mx = base_x - 0.03 * W * near; my = base_y
        if rigs and env is not None:
            ev = float(env[min(i, len(env) - 1)]) if len(env) else 0.0
            cdx, cdy = character_offsets(rigs, speaker_idx, ts_, ev, xx, yy, wind)
            mx += cdx; my += cdy

        if use_layers and not is_action:
            frame_fg = cv2.remap(src, mx, my, cv2.INTER_LINEAR).astype(np.float32)
            a_w = cv2.remap(alpha, mx, my, cv2.INTER_LINEAR)[..., None]
            frame_bg = cv2.remap(bg, base_x, base_y, cv2.INTER_LINEAR).astype(np.float32)
            frame = frame_fg * a_w + frame_bg * (1 - a_w)
        else:
            frame = cv2.remap(src, mx, my, cv2.INTER_LINEAR).astype(np.float32)

        if "impact" in fx and (N // 3 <= i <= N // 3 + 2):
            frame = 255.0 - frame
        if "speedlines" in fx and t > 0.20:
            lines = draw_speed_lines(W, H, num_lines=36, seed=seed + i)
            lines = lines[..., None] * (0.8 + 0.2 * math.sin(i * 1.5))
            frame = frame * (1.0 - lines * 0.75) + 255.0 * (lines * 0.75)

        proc.stdin.write(np.clip(frame, 0, 255).astype(np.uint8).tobytes())

    proc.stdin.close(); proc.wait()

def _probe_seconds(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=duration:format=duration",
                          "-of", "default=nw=1:nk=1", str(path)], capture_output=True, text=True).stdout.split()
    vals = []
    for x in out:
        try:
            vals.append(float(x))
        except ValueError:
            pass
    return max(vals) if vals else 0.0


def clip_to_scene(clip_path, out_path, seconds, fps=24, W=1280, H=720, keep_end=False):
    """Fit an AI clip to exactly `seconds`. V11.2.3: a clip shorter than the scene used to give a SHORT video
    (xfade then truncated the whole film, e.g. 7.8 s instead of 98 s). Now a short clip is slowed down (at most 2x)
    and its last frame is held for the rest, so the result is always `seconds` long."""
    n = max(2, int(round(seconds * fps)))
    src = _probe_seconds(clip_path)
    chain = [f"scale={W}:{H}:force_original_aspect_ratio=increase:flags=lanczos", f"crop={W}:{H}",
             "unsharp=5:5:0.6:5:5:0.0"]
    if 0 < src < seconds - 0.05:
        stretch = min(2.0, seconds / src)
        if stretch > 1.01:
            chain.insert(0, f"setpts={stretch:.4f}*PTS")
        chain.append(f"fps={fps}")
        chain.append(f"tpad=stop_mode=clone:stop_duration={seconds:.2f}")
    vf = ",".join(chain)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(clip_path), "-vf", vf,
                    "-frames:v", str(n), "-c:v", "libx264", "-crf", "17", "-preset", "veryfast",
                    "-pix_fmt", "yuv420p", str(out_path)], check=True)
    return True
