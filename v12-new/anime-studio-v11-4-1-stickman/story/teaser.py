"""Teaser / trailer helpers: black text cards with drifting fireflies, and on-screen text lines (ASS overlays)."""
import math
import subprocess

import numpy as np


def _glow_sprite(r):
    n = int(r * 6) | 1
    y, x = np.mgrid[:n, :n] - n // 2
    d2 = (x * x + y * y) / float(r * r)
    return np.exp(-d2 * 1.6).astype(np.float32)


def make_card_clip(out_path, seconds, W, H, fps=24, seed=0, count=16, tint=(255, 200, 90)):
    """Near-black frame with slowly drifting, flickering fireflies. Written as an H.264 mp4 (no audio)."""
    rng = np.random.default_rng(seed)
    n = max(2, int(round(seconds * fps)))
    px = rng.uniform(0.05, 0.95, count) * W
    py = rng.uniform(0.15, 0.95, count) * H
    vx = rng.uniform(-9, 9, count)
    vy = rng.uniform(-14, -2, count)
    ph = rng.uniform(0, 6.28, count)
    fr = rng.uniform(0.25, 0.9, count)
    rad = rng.choice([5, 7, 10, 14], count)
    sprites = {int(r): _glow_sprite(int(r)) for r in set(rad.tolist())}
    base = np.zeros((H, W, 3), np.float32)
    yy, xx = np.mgrid[:H, :W]
    base += (7.0 + 5.0 * (1 - np.hypot((xx - W / 2) / (W / 2), (yy - H / 2) / (H / 2)))).clip(0, 12)[..., None] * np.array([0.8, 0.85, 1.0], np.float32)
    proc = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}",
                             "-r", str(fps), "-i", "-", "-c:v", "libx264", "-crf", "17", "-preset", "veryfast",
                             "-pix_fmt", "yuv420p", str(out_path)], stdin=subprocess.PIPE)
    col = np.array(tint, np.float32) / 255.0
    for i in range(n):
        t = i / fps
        img = base.copy()
        for k in range(count):
            x = px[k] + vx[k] * t + 22 * math.sin(0.7 * t + ph[k])
            y = py[k] + vy[k] * t + 10 * math.sin(0.5 * t + 2 * ph[k])
            if not (-40 < x < W + 40 and -40 < y < H + 40):
                continue
            a = 0.35 + 0.65 * (0.5 + 0.5 * math.sin(2 * math.pi * fr[k] * t + ph[k])) ** 2
            s = sprites[int(rad[k])]
            h, w = s.shape
            x0, y0 = int(x) - w // 2, int(y) - h // 2
            xa, ya = max(0, x0), max(0, y0)
            xb, yb = min(W, x0 + w), min(H, y0 + h)
            if xb <= xa or yb <= ya:
                continue
            sub = s[ya - y0:yb - y0, xa - x0:xb - x0]
            img[ya:yb, xa:xb] += sub[..., None] * col * 255.0 * a
        proc.stdin.write(np.clip(img, 0, 255).astype(np.uint8).tobytes())
    proc.stdin.close()
    proc.wait()
    return proc.returncode == 0


def lines_of(sc):
    """The on-screen text of a scene as a list of lines ('text' may be a string or a list)."""
    t = sc.get("text")
    if not t:
        return []
    return [str(x) for x in t] if isinstance(t, list) else [str(t)]
