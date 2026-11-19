"""One still image -> short cinematic clip (2.5D parallax + camera move + glow + floating lights)."""
import math
import subprocess

import cv2
import numpy as np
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
    """Open image, crop to W:H aspect (cover), resize to (W,H)*margin."""
    img = Image.open(path).convert("RGB")
    w0, h0 = img.size
    target = W / H
    if w0 / h0 > target:
        nw = int(h0 * target)
        img = img.crop(((w0 - nw) // 2, 0, (w0 + nw) // 2, h0))
    else:
        nh = int(w0 / target)
        img = img.crop((0, (h0 - nh) // 2, w0, (h0 + nh) // 2))
    return img.resize((int(W * margin), int(H * margin)), Image.LANCZOS)


def get_depth(big, use_ai=True):
    global _DEPTH_FAILED
    rgb = np.asarray(big)
    d = None
    if use_ai and not _DEPTH_FAILED:
        try:
            d = cv2.resize(_ai_depth(big), (big.width, big.height), interpolation=cv2.INTER_CUBIC)
        except Exception as e:                                   # noqa: BLE001
            _DEPTH_FAILED = True
            print("AI depth unavailable, using fallback:", type(e).__name__, str(e)[:100], flush=True)
    if d is None:
        d = _fallback_depth(rgb)
    d = (d - d.min()) / max(1e-6, d.max() - d.min())
    d = cv2.GaussianBlur(d, (0, 0), 3)
    return d.astype(np.float32)


def find_characters(depth, max_chars=3):
    """Find the character blobs: the near (foreground) connected regions, sorted left to right.
    Returns list of dicts {cx, top, h, w} in pixel coords of `depth` (the visible window)."""
    H, W = depth.shape
    m = (cv2.GaussianBlur(depth, (0, 0), 4) > max(0.52, float(np.percentile(depth, 55)))).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((9, 9), np.uint8))
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((25, 25), np.uint8))
    n, lab, st, cen = cv2.connectedComponentsWithStats(m, 8)
    blobs = []
    for i in range(1, n):
        x, y, w, h, a = st[i]
        if a < 0.035 * W * H or h < 0.18 * H:
            continue
        blobs.append(dict(cx=float(x + w / 2), top=float(y), h=float(h), w=float(w), area=int(a)))
    blobs = sorted(blobs, key=lambda b: -b["area"])[:max_chars]
    if not blobs:                                    # no clear foreground: assume one figure in the middle
        blobs = [dict(cx=W / 2, top=H * 0.22, h=H * 0.6, w=W * 0.5, area=0)]
    return sorted(blobs, key=lambda b: b["cx"])


def _gauss(xx, yy, cx, cy, sx, sy):
    return np.exp(-(((xx - cx) / sx) ** 2 + ((yy - cy) / sy) ** 2) / 2).astype(np.float32)


def build_rigs(blobs, xx, yy, W, H):
    """Per-character soft masks: head (sway/jaw), mouth (open/close), eyes (blink), body (breathing)."""
    rigs = []
    for b in blobs:
        head_h = min(b["h"] * 0.42, H * 0.34)               # head = upper part of the figure
        head_w = min(b["w"], head_h * 0.95)
        hy = b["top"] + head_h * 0.5
        rigs.append(dict(
            head=_gauss(xx, yy, b["cx"], hy, head_w * 0.55, head_h * 0.55),
            mouth=_gauss(xx, yy, b["cx"], b["top"] + head_h * 0.74, head_w * 0.17, head_h * 0.10),
            jaw=_gauss(xx, yy, b["cx"], b["top"] + head_h * 0.88, head_w * 0.30, head_h * 0.14),
            eyes=_gauss(xx, yy, b["cx"], b["top"] + head_h * 0.46, head_w * 0.34, head_h * 0.055),
            body=_gauss(xx, yy, b["cx"], b["top"] + b["h"] * 0.6, b["w"] * 0.6, b["h"] * 0.42),
            # hair = a wide halo around the head minus the face itself, so only the outline strands move
            hair=np.clip(_gauss(xx, yy, b["cx"], hy, head_w * 0.95, head_h * 0.80)
                         - 0.95 * _gauss(xx, yy, b["cx"], hy + head_h * 0.08, head_w * 0.36, head_h * 0.42), 0, 1),
            # cloth/shawl = the lower body edges minus the torso core
            cloth=np.clip(_gauss(xx, yy, b["cx"], b["top"] + b["h"] * 0.74, b["w"] * 0.78, b["h"] * 0.30)
                          - 0.9 * _gauss(xx, yy, b["cx"], b["top"] + b["h"] * 0.72, b["w"] * 0.30, b["h"] * 0.34), 0, 1),
            head_h=head_h, cx=b["cx"], cy=hy, ey=b["top"] + head_h * 0.46,
        ))
    return rigs


def character_offsets(rigs, speaker_idx, t, env, xx, yy, wind=1.0):
    """Sum of small displacement fields (dx, dy) for time t (seconds). env in 0..1 = speech loudness."""
    dx = np.zeros_like(xx)
    dy = np.zeros_like(xx)
    for k, r in enumerate(rigs):
        ph = k * 1.7
        speaking = (k == speaker_idx)
        hh = r["head_h"]
        # breathing: chest rises and falls
        dy -= r["body"] * hh * 0.020 * math.sin(2 * math.pi * 0.28 * t + ph)
        # head sway (turns a little, more when speaking)
        sw = (0.016 if speaking else 0.008) * hh
        dx += r["head"] * sw * math.sin(2 * math.pi * 0.35 * t + ph)
        dy += r["head"] * 0.5 * sw * math.sin(2 * math.pi * 0.7 * t + ph)
        # wind: hair strands and shawl swing, a travelling wave going down the figure
        if wind > 0:
            dx += r["hair"] * hh * 0.045 * wind * np.sin(2 * math.pi * 0.55 * t + ph + yy / 45.0)
            dx += r["cloth"] * hh * 0.032 * wind * np.sin(2 * math.pi * 0.40 * t + ph * 0.7 + yy / 70.0)
            dy += r["hair"] * hh * 0.008 * wind * math.sin(2 * math.pi * 0.9 * t + ph)
        # blink: eyes squash for ~0.14 s every ~3.4 s
        bt = (t + ph) % 3.4
        if bt < 0.14:
            sq = math.sin(math.pi * bt / 0.14)
            dy += (yy - r["ey"]) * r["eyes"] * 1.1 * sq          # squash the eye band = lids close
        if speaking:
            # mouth + jaw follow the loudness of the voice; head nods on strong syllables
            dy -= r["jaw"] * hh * 0.07 * env
            dy -= r["mouth"] * hh * 0.045 * env
            dy += r["head"] * hh * 0.012 * env
    return dx, dy


def voice_envelope(audio_path, fps, lead, n_frames):
    """Loudness (0..1) per video frame from a voice file; empty file -> zeros."""
    try:
        raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(audio_path), "-ac", "1", "-ar", "16000",
                              "-f", "s16le", "-"], capture_output=True, check=True).stdout
        a = np.frombuffer(raw, np.int16).astype(np.float32) / 32768.0
    except Exception:                                        # noqa: BLE001
        return np.zeros(n_frames, np.float32)
    hop = 16000 // fps
    nb = len(a) // hop
    rms = np.sqrt(np.mean(a[:nb * hop].reshape(nb, hop) ** 2, axis=1)) if nb else np.zeros(1)
    rms = rms / max(1e-6, np.percentile(rms, 95))
    rms = np.clip(rms, 0, 1) ** 0.8
    rms = np.convolve(rms, [0.25, 0.5, 0.25], mode="same")
    out = np.zeros(n_frames, np.float32)
    s = int(round(lead * fps))
    seg = rms[:max(0, n_frames - s)]
    out[s:s + len(seg)] = seg
    return out


import os
import re
import tempfile


# ================================================================== layered animation
def default_fx(prompt, has_chars):
    """Pick background effects from the scene's image prompt when the episode file doesn't say."""
    p = (prompt or "").lower()
    fx = ["clouds"]
    if re.search(r"light|glow|sun|golden|lantern|dawn|dusk|flame|fire|torch", p):
        fx.append("rays")
    if re.search(r"tree|leaf|leaves|wind|banyan|forest|petal|lane|path|grass|village", p):
        fx.append("leaves")
    if has_chars:
        fx.append("hair")
    return fx


def _smoothstep(x, a, b):
    t = np.clip((x - a) / max(1e-6, b - a), 0, 1)
    return (t * t * (3 - 2 * t)).astype(np.float32)


def split_layers(src, depth):
    """Split the picture into a near layer (alpha mask from depth) and a far layer whose hidden parts
    are filled in. Moving the two at different speeds avoids the stretched edges of a single warped image.
    Returns (alpha, background) or (None, None) if the picture has no useful near/far split."""
    BH, BW = src.shape[:2]
    thr = max(0.52, float(np.percentile(depth, 55)))
    alpha = cv2.GaussianBlur(_smoothstep(depth, thr - 0.04, thr + 0.10), (0, 0), 2)
    hole = cv2.dilate((alpha > 0.15).astype(np.uint8), np.ones((17, 17), np.uint8))
    cover = float(hole.mean())
    if cover < 0.02 or cover > 0.80:
        return None, None
    sw, sh = max(8, BW // 4), max(8, BH // 4)
    small = cv2.resize(src, (sw, sh), interpolation=cv2.INTER_AREA)
    hs = cv2.resize(hole, (sw, sh), interpolation=cv2.INTER_NEAREST)
    fill = cv2.inpaint(small, hs, 5, cv2.INPAINT_TELEA)
    fill = cv2.GaussianBlur(cv2.resize(fill, (BW, BH), interpolation=cv2.INTER_CUBIC), (0, 0), 2)
    m = cv2.GaussianBlur(hole.astype(np.float32), (0, 0), 4)[..., None]
    bg = (src.astype(np.float32) * (1 - m) + fill.astype(np.float32) * m).astype(np.uint8)
    return alpha.astype(np.float32), bg


def _camera(kind, t, e, W):
    """Camera move for progress t (0..1), eased e. Returns zoom, pan_x, tilt_y, parallax."""
    # Smooth cinematic moves. All motion is eased to avoid robotic starts/stops.
    wave = math.sin(math.pi * t)
    zoom = {
        "push_in": 1.0 + 0.14 * e, "pull_out": 1.14 - 0.14 * e,
        "tilt_up": 1.07, "tilt_down": 1.07, "hold": 1.025,
        "dolly_in": 1.0 + 0.18 * e, "dolly_out": 1.18 - 0.18 * e,
        "handheld": 1.035 + 0.008 * math.sin(2 * math.pi * 2.2 * t),
        "orbit_left": 1.06 + 0.025 * wave, "orbit_right": 1.06 + 0.025 * wave,
        "crane_up": 1.08, "crane_down": 1.08, "reveal": 1.12 - 0.08 * e,
        "dolly_zoom": 1.08 + 0.035 * math.sin(2 * math.pi * t),
    }.get(kind, 1.04 + 0.02 * wave)
    pan_dir = {"pan_left": -1, "pan_right": 1, "orbit_left": -1, "orbit_right": 1,
               "crane_up": 0, "crane_down": 0, "reveal": 1}.get(kind, 0.25)
    pan = pan_dir * (42 if kind.startswith("orbit") else 34) * (e - 0.5) * 2
    if kind == "handheld":
        pan += 3.0 * math.sin(2 * math.pi * 2.7 * t)
    par = 0.038 * W * (e - 0.5) * 2 * (1 if pan_dir >= 0 else -1)
    if kind == "hold":
        pan, par = 0.0, 0.002 * W * (e - 0.5) * 2
    tilt_dir = {"tilt_up": -1, "tilt_down": 1, "crane_up": -1, "crane_down": 1}.get(kind, 0)
    tilt = tilt_dir * (58 if kind.startswith("crane") else 42) * (e - 0.5) * 2
    return zoom, pan, tilt, par


def animate(image_path, out_path, seconds, fps=24, W=720, H=1280, seed=0, use_ai_depth=True, particles=36,
            env=None, speaker_idx=None, character_motion=True, camera=None, fx=None, layered=True):
    """One still -> clip. Layers: far (clouds drift) / near (characters, parallax) + light rays, leaves, hair & shawl wind."""
    fx = list(fx) if fx is not None else ["clouds", "hair"]
    if "no_particles" in fx:
        particles = 0
    M = 1.16
    big = load_cover(image_path, W, H, M)
    src = np.asarray(big).astype(np.uint8)
    BH, BW = src.shape[:2]
    depth = get_depth(big, use_ai_depth)
    ox, oy = (BW - W) / 2.0, (BH - H) / 2.0
    d_win = depth[int(oy):int(oy) + H, int(ox):int(ox) + W]
    near = d_win - 0.5
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)

    alpha, bg = split_layers(src, depth) if layered else (None, None)
    use_layers = alpha is not None
    rigs = build_rigs(find_characters(d_win), xx, yy, W, H) if character_motion else []
    wind = 1.0 if "hair" in fx else 0.0
    rng = np.random.default_rng(seed)
    kind = camera if camera in ("push_in", "pull_out", "pan_left", "pan_right", "drift", "tilt_up", "tilt_down", "hold",
                                  "dolly_in", "dolly_out", "handheld", "orbit_left", "orbit_right",
                                  "crane_up", "crane_down", "reveal", "dolly_zoom") \
        else ["push_in", "pull_out", "pan_left", "pan_right", "drift"][seed % 5]

    px = rng.uniform(0, W, particles)
    py = rng.uniform(0, H, particles)
    ps = rng.uniform(0.15, 0.6, particles)          # speed
    pr = rng.uniform(1.5, 4.0, particles)           # radius
    pph = rng.uniform(0, 6.28, particles)

    sky = None
    if "clouds" in fx:                              # high, far-away pixels: the sky
        sky = (1 - _smoothstep(d_win, 0.18, 0.38)) * (1 - _smoothstep(yy / H, 0.45, 0.70))
        sky = cv2.GaussianBlur(sky, (0, 0), 25)
    sky_dir = 1 if seed % 2 == 0 else -1

    if "rays" in fx:
        sx = W * (0.85 if seed % 2 == 0 else 0.15)
        sy = -0.15 * H
        ang = np.arctan2(yy - sy, xx - sx).astype(np.float32)
        fall = np.exp(-np.hypot(xx - sx, yy - sy) / (0.95 * H)).astype(np.float32)
    ray_col = np.array([255, 226, 170], np.float32) / 255.0

    leaves = None
    if "leaves" in fx:
        nl = 16
        leaves = dict(x=rng.uniform(0, W + 80, nl), y=rng.uniform(0, H + 80, nl), vx=rng.uniform(25, 70, nl) * (W / 720),
                      vy=rng.uniform(18, 55, nl) * (H / 1280), a=rng.uniform(0, 360, nl), spin=rng.uniform(-90, 90, nl),
                      la=rng.uniform(6, 13, nl) * (W / 720), lb=rng.uniform(2.5, 5.5, nl) * (W / 720),
                      ph=rng.uniform(0, 6.28, nl), ci=rng.integers(0, 3, nl))
        palette = np.array([(110, 150, 70), (190, 140, 60), (150, 90, 55)], np.float32)
        lum_k = float(np.clip(src.mean() / 130.0, 0.3, 1.0))

    N = max(2, int(round(seconds * fps)))
    cmd = ["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24",
           "-s", f"{W}x{H}", "-r", str(fps), "-i", "-", "-c:v", "libx264", "-crf", "17",
           "-preset", "veryfast", "-pix_fmt", "yuv420p", str(out_path)]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    for i in range(N):
        t = i / (N - 1)
        ts_ = i / fps
        e = 0.5 - 0.5 * math.cos(math.pi * t)           # ease in/out 0..1
        zoom, pan, tilt, par = _camera(kind, t, e, W)
        base_x = (xx - W / 2) / zoom + W / 2 + ox + pan
        base_y = (yy - H / 2) / zoom + H / 2 + oy + tilt
        wob = 1.6 * np.sin(yy / 60.0 + t * 6.0)         # gentle living wobble
        mx = base_x - par * near * 2.0 + wob * (0.4 + near)
        my = base_y - 0.4 * par * near * 2.0
        if rigs:
            ev = float(env[min(i, len(env) - 1)]) if env is not None and len(env) else 0.0
            cdx, cdy = character_offsets(rigs, speaker_idx, ts_, ev, xx, yy, wind)
            mx += cdx
            my += cdy
        if use_layers:
            frame_fg = cv2.remap(src, mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT).astype(np.float32)
            a_w = cv2.remap(alpha, mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)[..., None]
            nb = 0.35 * near - 0.18                      # far layer: moves less and the other way round
            mxb = base_x - par * nb * 2.0 + wob * 0.4
            myb = base_y - 0.4 * par * nb * 2.0
            if sky is not None:
                mxb = mxb + sky * (sky_dir * 36.0 * (W / 720) * (t - 0.5))
            frame_bg = cv2.remap(bg, mxb, myb, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT).astype(np.float32)
            frame = frame_fg * a_w + frame_bg * (1 - a_w)
        else:
            if sky is not None:
                mx = mx + sky * (sky_dir * 36.0 * (W / 720) * (t - 0.5))
            frame = cv2.remap(src, mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT).astype(np.float32)

        if "rays" in fx:
            r = (0.5 + 0.5 * np.sin(ang * 31 + 0.55 * ts_)) * (0.5 + 0.5 * np.sin(ang * 13 - 0.35 * ts_ + 1.3))
            r = (r ** 1.6) * fall * (26.0 * (0.75 + 0.25 * math.sin(0.5 * ts_ + seed)))
            frame += r[..., None] * ray_col

        glow_layer = np.clip(frame - 150, 0, 255)
        if particles:
            for k in range(particles):
                x = (px[k] + 14 * math.sin(t * 5 + pph[k])) % W
                y = (py[k] - ps[k] * 60 * t * 10) % H
                cv2.circle(glow_layer, (int(x), int(y)), int(pr[k]), (255, 220, 140), -1)
        glow = cv2.GaussianBlur(glow_layer, (0, 0), 12)
        frame = frame + glow * 0.5

        if leaves is not None:
            lm = np.zeros((H, W), np.float32)
            lc = np.zeros((H, W, 3), np.float32)
            for k in range(len(leaves["x"])):
                x = (leaves["x"][k] + leaves["vx"][k] * ts_ + 12 * math.sin(ts_ * 1.7 + leaves["ph"][k])) % (W + 80) - 40
                y = (leaves["y"][k] + leaves["vy"][k] * ts_) % (H + 80) - 40
                ang_k = leaves["a"][k] + leaves["spin"][k] * ts_
                squash = 0.35 + 0.65 * abs(math.cos(ts_ * 2.2 + leaves["ph"][k]))   # leaf turning in the air
                axes = (max(1, int(leaves["la"][k])), max(1, int(leaves["lb"][k] * squash + 1)))
                col = tuple(float(c) for c in palette[leaves["ci"][k]] * lum_k)
                cv2.ellipse(lc, (int(x), int(y)), axes, ang_k, 0, 360, col, -1, cv2.LINE_AA)
                cv2.ellipse(lm, (int(x), int(y)), axes, ang_k, 0, 360, 0.85, -1, cv2.LINE_AA)
            frame = frame * (1 - lm[..., None]) + lc * 0.85          # lc already holds colour x coverage
        proc.stdin.write(np.clip(frame, 0, 255).astype(np.uint8).tobytes())
    proc.stdin.close()
    proc.wait()
    if proc.returncode != 0:
        raise RuntimeError("ffmpeg failed for " + str(out_path))


# ================================================================== AI clip -> scene
def _probe_duration(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)],
                         capture_output=True, text=True).stdout.strip()
    return float(out)


def clip_to_scene(clip_path, out_path, seconds, fps=24, W=1280, H=720, keep_end=False):
    """Use a real AI-animated clip for a scene of `seconds`.
    - clip long enough: play it forward from the start (no reversed motion)
    - clip a bit short: slow it down (up to 1.3x); still short: ping-pong the rest
    - keep_end=True (the next scene continues from this clip's last frame): the WHOLE clip is retimed to fit
      (0.6x-1.7x) and the last frame is held if needed, so the next scene starts where this one ends.
    Then FFmpeg polish (denoise, deflicker, sharpen) + a slow push-in. Returns True on success."""
    tmp = tempfile.mkdtemp()
    try:
        L = _probe_duration(clip_path)
        n = max(2, int(round(seconds * fps)))
        if keep_end:
            f = min(1.7, max(0.6, seconds / L))
        else:
            f = 1.0 if L >= seconds else min(1.3, seconds / L)
        played = L * f
        retime = f"setpts={f:.4f}*PTS,fps={fps}"
        pre = [retime]
        src, loop = str(clip_path), []
        if played < seconds - 0.05:
            if keep_end:
                pre.append(f"tpad=stop_mode=clone:stop_duration={seconds - played + 0.5:.2f}")
            else:                                             # ping-pong the (already slowed) clip
                boom = os.path.join(tmp, "boom.mp4")
                subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(clip_path), "-filter_complex",
                                f"[0:v]{retime},split[a][b];[b]reverse[r];[a][r]concat=n=2:v=1:a=0,format=yuv420p[v]",
                                "-map", "[v]", "-c:v", "libx264", "-crf", "14", boom], check=True)
                src, loop, pre = boom, ["-stream_loop", "-1"], []
        zoom_amt = 0.03 if keep_end else 0.06              # chained scenes: keep the push-in gentle
        polish = (f"hqdn3d=1.5:1.5:4:4,deflicker=size=5,"
                  f"scale={int(W * 1.1)}:{int(H * 1.1)}:force_original_aspect_ratio=increase:flags=lanczos,"
                  f"crop={int(W * 1.1)}:{int(H * 1.1)},unsharp=5:5:0.6:5:5:0.0,"
                  f"zoompan=z='1+{zoom_amt}*on/{n}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s={W}x{H}:fps={fps}")
        vf = ",".join(pre + [polish])
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *loop, "-i", src, "-vf", vf,
                        "-frames:v", str(n), "-c:v", "libx264", "-crf", "17", "-preset", "veryfast",
                        "-pix_fmt", "yuv420p", str(out_path)], check=True)
        return True
    except Exception as e:                                   # noqa: BLE001
        print("clip_to_scene failed, using camera-move fallback:", type(e).__name__, str(e)[:100], flush=True)
        return False
