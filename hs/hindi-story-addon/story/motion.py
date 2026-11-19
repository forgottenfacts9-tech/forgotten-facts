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


def animate(image_path, out_path, seconds, fps=24, W=720, H=1280, seed=0, use_ai_depth=True, particles=36):
    M = 1.16
    big = load_cover(image_path, W, H, M)
    src = np.asarray(big).astype(np.uint8)
    BH, BW = src.shape[:2]
    depth = get_depth(big, use_ai_depth)
    ox, oy = (BW - W) / 2.0, (BH - H) / 2.0
    d_win = depth[int(oy):int(oy) + H, int(ox):int(ox) + W]
    near = d_win - 0.5
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)

    rng = np.random.default_rng(seed)
    kind = ["push_in", "pull_out", "pan_left", "pan_right", "drift"][seed % 5]
    px = rng.uniform(0, W, particles)
    py = rng.uniform(0, H, particles)
    ps = rng.uniform(0.15, 0.6, particles)          # speed
    pr = rng.uniform(1.5, 4.0, particles)           # radius
    pph = rng.uniform(0, 6.28, particles)

    N = max(2, int(round(seconds * fps)))
    cmd = ["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24",
           "-s", f"{W}x{H}", "-r", str(fps), "-i", "-", "-c:v", "libx264", "-crf", "17",
           "-preset", "veryfast", "-pix_fmt", "yuv420p", str(out_path)]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    for i in range(N):
        t = i / (N - 1)
        e = 0.5 - 0.5 * math.cos(math.pi * t)           # ease in/out 0..1
        zoom = {"push_in": 1.0 + 0.10 * e, "pull_out": 1.10 - 0.10 * e}.get(kind, 1.04 + 0.02 * math.sin(math.pi * t))
        pan = {"pan_left": -1, "pan_right": 1}.get(kind, 0.25) * 30 * (e - 0.5) * 2
        par = 0.028 * W * (e - 0.5) * 2 * (1 if kind != "pan_left" else -1)
        mx = (xx - W / 2) / zoom + W / 2 + ox + pan - par * near * 2.0
        my = (yy - H / 2) / zoom + H / 2 + oy - 0.4 * par * near * 2.0
        mx += 1.6 * np.sin(yy / 60.0 + t * 6.0) * (0.4 + near)       # gentle living wobble
        frame = cv2.remap(src, mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT).astype(np.float32)

        glow_layer = np.clip(frame - 150, 0, 255)
        if particles:
            for k in range(particles):
                x = (px[k] + 14 * math.sin(t * 5 + pph[k])) % W
                y = (py[k] - ps[k] * 60 * t * 10) % H
                cv2.circle(glow_layer, (int(x), int(y)), int(pr[k]), (255, 220, 140), -1)
        glow = cv2.GaussianBlur(glow_layer, (0, 0), 12)
        frame = frame + glow * 0.5
        proc.stdin.write(np.clip(frame, 0, 255).astype(np.uint8).tobytes())
    proc.stdin.close()
    proc.wait()
    if proc.returncode != 0:
        raise RuntimeError("ffmpeg failed for " + str(out_path))
