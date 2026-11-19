"""Procedural flat-cartoon backgrounds + animated overlays. Or use your own AI image via scene["bg_image"]."""
from __future__ import annotations
import math, random
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

SS = 2
SKY = {  # top, bottom
    "day": ((96, 190, 240), (214, 240, 255)), "sunset": ((96, 76, 160), (255, 170, 100)),
    "night": ((8, 12, 40), (40, 56, 110)), "dawn": ((240, 160, 190), (255, 228, 176)),
    "gloomy": ((110, 120, 135), (190, 196, 205)),
}
GROUND = {  # ground color by kind
    "field": (110, 190, 90), "forest": (80, 160, 70), "village": (120, 190, 90), "prehistoric": (120, 170, 80),
    "desert": (235, 200, 125), "egypt": (235, 200, 125), "city": (90, 92, 100), "castle": (110, 170, 90),
    "snow": (240, 246, 255), "beach": (240, 220, 160), "mountain": (110, 150, 90), "room": (170, 120, 80),
    "cave": (96, 74, 58), "space": (150, 150, 160), "jungle": (60, 140, 60),
}
KINDS = sorted(GROUND)
GROUND_Y = {"room": 0.80, "cave": 0.82, "city": 0.80}


def ground_y(kind):
    return GROUND_Y.get(kind, 0.78)


def _grad(w, h, top, bot, horizon):
    img = Image.new("RGB", (w, h))
    d = ImageDraw.Draw(img)
    for y in range(h):
        k = min(1.0, y / max(1, horizon))
        d.line((0, y, w, y), fill=tuple(int(top[i] + (bot[i] - top[i]) * k) for i in range(3)))
    return img


def _tree(d, x, base, s, leaf, trunk=(110, 70, 40), pine=False, snow=False):
    d.rectangle((x - 0.07 * s, base - 0.5 * s, x + 0.07 * s, base), fill=trunk, outline=(30, 20, 20))
    if pine:
        for i in range(3):
            y = base - 0.35 * s - i * 0.38 * s; w = (0.62 - i * 0.14) * s
            d.polygon([(x - w, y), (x + w, y), (x, y - 0.62 * s)], fill=leaf, outline=(30, 40, 30))
            if snow: d.polygon([(x - w * 0.5, y - 0.3 * s), (x + w * 0.5, y - 0.3 * s), (x, y - 0.62 * s)], fill=(250, 252, 255))
    else:
        d.ellipse((x - 0.5 * s, base - 1.25 * s, x + 0.5 * s, base - 0.35 * s), fill=leaf, outline=(30, 50, 30), width=2)


def _hills(d, W, gy, col, seed, amp, y0):
    rnd = random.Random(seed)
    pts = [(0, gy)]
    ph = [rnd.uniform(0, 6) for _ in range(3)]
    for x in range(0, W + 20, 20):
        y = y0 - amp * (0.6 * math.sin(x / W * 5 + ph[0]) + 0.4 * math.sin(x / W * 11 + ph[1]))
        pts.append((x, y))
    pts.append((W, gy))
    d.polygon(pts, fill=col)


def make_background(kind: str, time: str, W: int, H: int, seed: int = 1) -> Image.Image:
    """Returns an RGB image of W x H (render it bigger than the frame to allow camera moves)."""
    kind = kind if kind in GROUND else "field"
    w, h = W * SS, H * SS
    gy = int(h * ground_y(kind))
    top, bot = SKY.get(time, SKY["day"])
    img = _grad(w, h, top, bot, gy)
    d = ImageDraw.Draw(img, "RGBA")
    rnd = random.Random(seed)
    night = time == "night"
    gcol = GROUND[kind]
    if night: gcol = tuple(int(c * 0.35) for c in gcol)
    elif time == "sunset": gcol = tuple(int(c * 0.8) for c in gcol)
    dark = lambda c, f: tuple(int(v * f) for v in c)

    if kind != "room" and kind != "cave":
        if night:
            for _ in range(int(w / 12)):
                x, y = rnd.randrange(w), rnd.randrange(int(gy * 0.9)); r = rnd.choice((2, 2, 3, 4))
                d.ellipse((x - r, y - r, x + r, y + r), fill=(255, 255, 230, 220))
            d.ellipse((w * 0.78, h * 0.08, w * 0.78 + h * 0.13, h * 0.08 + h * 0.13), fill=(250, 248, 220))
        else:
            sx, sy = (w * 0.8, h * 0.22) if time != "sunset" else (w * 0.7, gy - h * 0.12)
            sr = h * (0.07 if time != "sunset" else 0.11)
            d.ellipse((sx - sr * 1.5, sy - sr * 1.5, sx + sr * 1.5, sy + sr * 1.5), fill=(255, 245, 190, 70))
            d.ellipse((sx - sr, sy - sr, sx + sr, sy + sr), fill=(255, 236, 130) if time != "sunset" else (255, 210, 120))
            for _ in range(5):
                cx, cy = rnd.uniform(0, w), rnd.uniform(h * 0.06, h * 0.32); cs = rnd.uniform(0.6, 1.2) * h * 0.06
                for dx, dy, k in ((0, 0, 1), (-1.1, 0.3, .8), (1.1, 0.3, .85), (0.4, -0.4, .9)):
                    d.ellipse((cx + dx * cs - cs * k, cy + dy * cs - cs * k * .7, cx + dx * cs + cs * k, cy + dy * cs + cs * k * .7), fill=(255, 255, 255, 235 if not night else 60))

    if kind in ("field", "forest", "village", "prehistoric", "jungle", "castle", "mountain"):
        _hills(d, w, gy, dark(gcol, 0.82), seed + 1, h * 0.07, gy - h * 0.06)
    if kind == "mountain":
        for i, (cx, s) in enumerate(((0.25, 0.55), (0.55, 0.75), (0.85, 0.5))):
            x = w * cx; top_y = gy - h * s * 0.7
            d.polygon([(x - h * s * 0.55, gy), (x, top_y), (x + h * s * 0.55, gy)], fill=(110, 120, 150), outline=(50, 55, 70))
            d.polygon([(x - h * s * 0.13, top_y + h * s * 0.2), (x, top_y), (x + h * s * 0.13, top_y + h * s * 0.2)], fill=(250, 252, 255))
    if kind == "prehistoric":
        vx = w * 0.18
        d.polygon([(vx - h * 0.28, gy), (vx - h * 0.04, gy - h * 0.38), (vx + h * 0.04, gy - h * 0.38), (vx + h * 0.28, gy)], fill=(95, 70, 70), outline=(40, 30, 30))
        d.polygon([(vx - h * 0.05, gy - h * 0.38), (vx, gy - h * 0.46), (vx + h * 0.05, gy - h * 0.38)], fill=(255, 110, 40))
    if kind in ("desert", "egypt"):
        for i in range(3):
            _hills(d, w, gy, dark(gcol, 0.93 - i * 0.05), seed + i, h * 0.05, gy - h * (0.07 - i * 0.02))
        if kind == "egypt":
            for cx, s in ((0.3, .38), (0.58, .55)):
                x = w * cx
                d.polygon([(x - h * s * .7, gy - h * .03), (x, gy - h * s - h * .03), (x + h * s * .7, gy - h * .03)], fill=(222, 178, 100), outline=(120, 80, 40))
                d.polygon([(x, gy - h * s - h * .03), (x + h * s * .7, gy - h * .03), (x + h * s * .2, gy - h * .03)], fill=(190, 145, 80))
        for _ in range(4):
            x = rnd.uniform(0.05, 0.95) * w; b = gy + h * 0.02; s = h * 0.1
            d.rounded_rectangle((x - s * .08, b - s, x + s * .08, b), 6, fill=(60, 140, 70), outline=(20, 70, 30))
            d.rounded_rectangle((x - s * .35, b - s * .6, x - s * .2, b - s * .35), 6, fill=(60, 140, 70), outline=(20, 70, 30))
    if kind == "city":
        x = 0
        while x < w:
            bw = rnd.randint(int(w * .06), int(w * .12)); bh = rnd.randint(int(h * .25), int(h * .6))
            col = rnd.choice([(120, 130, 150), (150, 140, 160), (110, 120, 130), (170, 150, 140)])
            if night: col = dark(col, .4)
            d.rectangle((x, gy - bh, x + bw, gy), fill=col, outline=(30, 30, 40))
            for wy in range(int(gy - bh + h * .03), int(gy - h * .04), int(h * .055)):
                for wx in range(int(x + bw * .12), int(x + bw * .85), int(bw * .28)):
                    lit = rnd.random() < (.6 if night else .25)
                    d.rectangle((wx, wy, wx + bw * .14, wy + h * .03), fill=(255, 230, 120) if lit else (170, 205, 235))
            x += bw + rnd.randint(0, int(w * .01))
        d.rectangle((0, gy, w, gy + h * .02), fill=(150, 150, 155))
        for i in range(0, w, int(w / 7)):
            d.rectangle((i, gy + h * .1, i + w / 14, gy + h * .115), fill=(240, 220, 90))
    if kind == "castle":
        cx = w * 0.62
        d.rectangle((cx - h * .3, gy - h * .32, cx + h * .3, gy), fill=(170, 170, 180), outline=(60, 60, 70), width=3)
        for tx in (cx - h * .3, cx + h * .3 - h * .12):
            d.rectangle((tx, gy - h * .5, tx + h * .12, gy), fill=(150, 150, 165), outline=(60, 60, 70), width=3)
            d.polygon([(tx - h * .02, gy - h * .5), (tx + h * .06, gy - h * .64), (tx + h * .14, gy - h * .5)], fill=(190, 60, 60), outline=(60, 30, 30))
        d.rounded_rectangle((cx - h * .06, gy - h * .17, cx + h * .06, gy), 20, fill=(90, 60, 40), outline=(40, 30, 20))
    if kind in ("village", "prehistoric"):
        for cx in (0.58, 0.82):
            x = w * cx; s = h * 0.14
            d.rectangle((x - s, gy - s * 1.1, x + s, gy), fill=(205, 170, 120) if kind == "village" else (150, 110, 80), outline=(60, 40, 30), width=3)
            d.polygon([(x - s * 1.3, gy - s * 1.1), (x, gy - s * 2.2), (x + s * 1.3, gy - s * 1.1)], fill=(170, 80, 60) if kind == "village" else (120, 90, 50), outline=(60, 40, 30))
    if kind in ("forest", "jungle", "field", "village", "snow", "prehistoric"):
        n = {"forest": 9, "jungle": 11, "field": 3, "village": 4, "snow": 7, "prehistoric": 5}[kind]
        leaf = (55, 130, 60) if kind != "jungle" else (30, 110, 50)
        if night: leaf = dark(leaf, .45)
        for i in range(n):
            x = (i + rnd.uniform(.1, .9)) / n * w; s = rnd.uniform(.6, 1.1) * h * 0.28
            _tree(d, x, gy + h * 0.015, s, leaf, pine=(kind == "snow"), snow=(kind == "snow"))
    if kind == "snow":
        _hills(d, w, gy, (225, 235, 250), seed + 2, h * .06, gy - h * .05)
    if kind == "beach":
        d.rectangle((0, gy - h * .18, w, gy - h * .02), fill=(60, 160, 220))
        for i in range(0, w, int(w / 9)):
            d.arc((i, gy - h * .09, i + w / 9, gy - h * .02), 200, 340, fill=(255, 255, 255), width=4)
        x = w * .85; d.line((x, gy + h * .02, x - h * .03, gy - h * .32), fill=(110, 80, 50), width=int(h * .018))
        for a in (-60, -20, 20, 60, 100, 140):
            ex, ey = x - h * .03 + math.cos(math.radians(a - 90)) * h * .18, gy - h * .32 + math.sin(math.radians(a - 90)) * h * .1 + h * .04
            d.line((x - h * .03, gy - h * .32, ex, ey), fill=(50, 150, 70), width=int(h * .02))
    if kind == "space":
        d.rectangle((0, 0, w, h), fill=(6, 8, 24))
        for _ in range(int(w / 6)):
            x, y = rnd.randrange(w), rnd.randrange(h); r = rnd.choice((1, 2, 2, 3))
            d.ellipse((x - r, y - r, x + r, y + r), fill=(255, 255, 240, 230))
        d.ellipse((w * .15, h * .12, w * .15 + h * .3, h * .12 + h * .3), fill=(70, 120, 220), outline=(180, 220, 255), width=4)
        d.ellipse((w * .15 + h * .06, h * .12 + h * .08, w * .15 + h * .16, h * .12 + h * .16), fill=(80, 190, 110))
        d.ellipse((w * .72, h * .2, w * .72 + h * .12, h * .2 + h * .12), fill=(210, 150, 90), outline=(120, 70, 40), width=3)
    if kind == "room":
        d.rectangle((0, 0, w, gy), fill=(236, 214, 178))
        d.rectangle((0, gy - h * .03, w, gy), fill=(200, 170, 130))
        d.rectangle((w * .1, h * .15, w * .1 + h * .32, h * .15 + h * .3), fill=(170, 215, 245), outline=(90, 60, 40), width=8)
        d.line((w * .1 + h * .16, h * .15, w * .1 + h * .16, h * .45), fill=(90, 60, 40), width=6)
        d.rectangle((w * .62, h * .18, w * .62 + h * .26, h * .18 + h * .18), fill=(250, 240, 200), outline=(90, 60, 40), width=6)
        d.polygon([(w * .62 + h * .02, h * .18 + h * .16), (w * .62 + h * .1, h * .18 + h * .06), (w * .62 + h * .16, h * .18 + h * .12), (w * .62 + h * .2, h * .18 + h * .08), (w * .62 + h * .24, h * .18 + h * .16)], fill=(100, 170, 100))
    if kind == "cave":
        d.rectangle((0, 0, w, h), fill=(70, 55, 48))
        for _ in range(60):
            x, y = rnd.randrange(w), rnd.randrange(int(gy)); r = rnd.randint(int(h * .02), int(h * .08))
            d.ellipse((x - r, y - r * .7, x + r, y + r * .7), fill=(rnd.randint(60, 90), rnd.randint(46, 66), rnd.randint(38, 58), 150))
        d.ellipse((w * .55, h * .08, w * .95, gy + h * .05), fill=(130, 200, 235) if time != "night" else (20, 30, 70), outline=(40, 30, 25), width=10)
        d.ellipse((w * .6, h * .14, w * .9, gy), fill=(120, 190, 100) if time != "night" else (20, 40, 40))
    # ground
    d.rectangle((0, gy, w, h), fill=gcol)
    d.line((0, gy, w, gy), fill=dark(gcol, .55), width=4)
    for _ in range(int(w / 40)):
        x, y = rnd.randrange(w), rnd.randint(gy + 8, h); d.ellipse((x, y, x + rnd.randint(8, 26), y + rnd.randint(3, 7)), fill=dark(gcol, .88))
    if kind in ("field", "forest", "village", "prehistoric", "jungle", "castle", "mountain"):
        for _ in range(int(w / 70)):
            x, y = rnd.randrange(w), rnd.randint(gy + 10, h - 8)
            d.line((x, y, x - 4, y - 12), fill=dark(gcol, .7), width=3); d.line((x, y, x + 5, y - 14), fill=dark(gcol, .7), width=3)
    if time in ("night",): d.rectangle((0, 0, w, h), fill=(5, 10, 40, 70))
    return img.resize((W, H), Image.LANCZOS)


def draw_objects(frame: Image.Image, objects: list, t: float, W: int, H: int, gy: float):
    """Animated/static props on the ground: campfire, rock, tree, bush, house, sign, bone, treasure."""
    layer = Image.new("RGBA", frame.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    for o in objects or []:
        typ = o.get("type"); x = o.get("x", .5) * W; y = gy * H + o.get("dy", 0.02) * H; s = o.get("size", 1.0) * H * 0.1
        if typ == "campfire":
            d.ellipse((x - s * 2.2, y - s * 1.4, x + s * 2.2, y + s * .6), fill=(255, 170, 60, 36))
            for dx, a in ((-.9, 20), (.9, -20)):
                d.line((x + dx * s, y + s * .3, x - dx * s, y - s * .1), fill=(90, 56, 30, 255), width=int(s * .45))
            for k, rgb in enumerate(((255, 120, 30), (255, 190, 50), (255, 240, 150))):
                f = 1 - k * .28
                sway = math.sin(t * 9 + k) * s * .12
                h = s * (1.9 + .35 * math.sin(t * 13 + k * 2)) * f
                d.polygon([(x - s * .75 * f, y), (x - s * .3 * f + sway, y - h * .55), (x + sway * 1.5, y - h),
                           (x + s * .3 * f + sway, y - h * .55), (x + s * .75 * f, y)], fill=rgb + (255,))
        elif typ == "rock":
            d.polygon([(x - s * 1.4, y), (x - s * .9, y - s * 1.1), (x + s * .2, y - s * 1.5), (x + s * 1.3, y - s * .6), (x + s * 1.5, y)], fill=(130, 130, 140, 255), outline=(40, 40, 50, 255))
        elif typ == "bush":
            for dx in (-.8, 0, .8):
                d.ellipse((x + dx * s - s * .8, y - s * 1.2, x + dx * s + s * .8, y), fill=(60, 150, 70, 255), outline=(25, 70, 35, 255))
        elif typ == "tree":
            _tree(d, x, y, s * 3, (55, 135, 60))
        elif typ == "house":
            d.rectangle((x - s * 1.5, y - s * 2, x + s * 1.5, y), fill=(230, 200, 150, 255), outline=(60, 40, 30, 255), width=3)
            d.polygon([(x - s * 1.9, y - s * 2), (x, y - s * 3.4), (x + s * 1.9, y - s * 2)], fill=(180, 70, 60, 255), outline=(60, 30, 30, 255))
            d.rectangle((x - s * .35, y - s * 1.1, x + s * .35, y), fill=(110, 70, 40, 255))
        elif typ == "sign":
            d.rectangle((x - s * .08, y - s * 1.6, x + s * .08, y), fill=(110, 70, 40, 255))
            d.rectangle((x - s * .9, y - s * 2.2, x + s * .9, y - s * 1.4), fill=(200, 160, 100, 255), outline=(60, 40, 30, 255), width=3)
        elif typ == "bone":
            d.line((x - s, y, x + s, y), fill=(245, 240, 225, 255), width=int(s * .3))
            for dx in (-1, 1):
                for dy in (-.15, .15): d.ellipse((x + dx * s - s * .2, y + dy * s - s * .2, x + dx * s + s * .2, y + dy * s + s * .2), fill=(245, 240, 225, 255))
        elif typ == "treasure":
            d.rectangle((x - s, y - s * .9, x + s, y), fill=(140, 90, 40, 255), outline=(40, 25, 15, 255), width=3)
            d.pieslice((x - s, y - s * 1.5, x + s, y - s * .3), 180, 360, fill=(170, 110, 50, 255), outline=(40, 25, 15, 255))
            d.rectangle((x - s * .12, y - s * .9, x + s * .12, y - s * .5), fill=(250, 200, 40, 255))
    frame.alpha_composite(layer)
    return frame


def draw_fx(frame: Image.Image, fx: str | None, t: float, W: int, H: int, seed: int = 1):
    if not fx: return frame
    layer = Image.new("RGBA", frame.size, (0, 0, 0, 0)); d = ImageDraw.Draw(layer); rnd = random.Random(seed)
    if fx == "rain":
        d.rectangle((0, 0, W, H), fill=(20, 30, 60, 50))
        for i in range(140):
            x = (rnd.random() * W + t * 90) % W; y = (rnd.random() * H + t * 900 * (0.7 + rnd.random() * .6)) % H
            d.line((x, y, x - 8, y + 26), fill=(200, 220, 255, 170), width=2)
    elif fx == "snow":
        for i in range(110):
            x = (rnd.random() * W + math.sin(t + i) * 20) % W; y = (rnd.random() * H + t * (50 + 60 * rnd.random())) % H; r = 2 + rnd.random() * 3
            d.ellipse((x - r, y - r, x + r, y + r), fill=(255, 255, 255, 230))
    elif fx == "sparkle":
        for i in range(26):
            x, y = rnd.random() * W, rnd.random() * H; k = (math.sin(t * 4 + i) + 1) / 2; r = 3 + 8 * k
            d.polygon([(x, y - r), (x + r * .3, y), (x, y + r), (x - r * .3, y)], fill=(255, 245, 160, int(230 * k)))
    elif fx == "dark":
        d.rectangle((0, 0, W, H), fill=(0, 0, 20, 110))
    elif fx == "flash":
        a = int(max(0, 1 - t / 0.35) * 230); d.rectangle((0, 0, W, H), fill=(255, 255, 255, a))
    frame.alpha_composite(layer)
    return frame


def vignette(W, H, strength=0.35):
    import numpy as np
    y, x = np.ogrid[:H, :W]
    r = np.sqrt(((x - W / 2) / (W / 2)) ** 2 + ((y - H / 2) / (H / 2)) ** 2)
    a = np.clip((r - 0.65) / 0.9, 0, 1) * strength * 255
    v = Image.new("RGBA", (W, H), (0, 0, 0, 0)); v.putalpha(Image.fromarray(a.astype("uint8")))
    return v
