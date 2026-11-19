"""Livelier movement for the stickman engine (V11.4): enter/exit + squash-stretch, punchline zoom,
foreground parallax layer, emoji / sticker pop-ups. Pure Pillow, no GPU, no copyrighted assets."""
from __future__ import annotations
import math, os, random
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

ENTER_KINDS = ("left", "right", "drop", "pop")
EXIT_KINDS = ("left", "right", "up", "pop")


def clamp01(k):
    return max(0.0, min(1.0, k))


def ease(k):
    k = clamp01(k); return k * k * (3 - 2 * k)


def spring(k):
    """0 -> 1 with an overshoot and a quick settle (cartoon pop)."""
    k = clamp01(k)
    return 1.0 if k >= 1 else 1 - math.exp(-6.5 * k) * math.cos(13.0 * k)


# ------------------------------------------------------------------ enter / exit / squash-stretch
def presence(c: dict, t: float, scene_dur: float) -> dict:
    """What an enter/exit does to one character at scene-time t.
    Returns dict(visible, dx, dy, sx, sy, action, flip) - dx/dy are screen fractions (of W / H), sx/sy scale factors."""
    out = dict(visible=True, dx=0.0, dy=0.0, sx=1.0, sy=1.0, action=None, flip=None)
    en, ex = c.get("enter"), c.get("exit")
    if en:
        at, d = float(c.get("enter_at", 0.0)), max(0.15, float(c.get("enter_dur", 0.7)))
        p = (t - at) / d
        if p < 0:
            out["visible"] = False
        elif p < 1:
            if en in ("left", "right"):
                out["dx"] = (-1 if en == "left" else 1) * (1 - ease(p)) * 0.75   # starts off-screen, slides to its mark
                out["action"] = c.get("enter_action", "walk"); out["flip"] = (en == "right")
            elif en == "drop":
                out["dy"] = -(1 - p * p) * 1.3; out["sy"], out["sx"] = 1.18, 0.88
            elif en == "pop":
                s = spring(p); q = (s - 1) * 0.55
                out["sx"] = max(0.01, s * (1 + q)); out["sy"] = max(0.01, s * (1 - q))
        else:   # landing / arrival squash (damped), ~0.35 s
            lp = (t - at - d) / 0.35
            if 0 <= lp < 1 and en in ("drop", "left", "right"):
                w = math.exp(-5 * lp) * math.cos(14 * lp) * (0.26 if en == "drop" else 0.10)
                out["sy"], out["sx"] = 1 - w, 1 + w
    if ex:
        d = max(0.15, float(c.get("exit_dur", 0.7)))
        at = float(c.get("exit_at", max(0.0, scene_dur - d)))
        p = (t - at) / d
        if p >= 1:
            out["visible"] = False
        elif p > 0:
            if ex in ("left", "right"):
                out["dx"] = (-1 if ex == "left" else 1) * ease(p) * 0.75
                out["action"] = c.get("exit_action", "run"); out["flip"] = (ex == "left")
            elif ex == "up":
                out["dy"] = -ease(p) * 1.4; out["sy"], out["sx"] = 1 + 0.3 * p, 1 - 0.18 * p
            elif ex == "pop":
                s = 1 + 0.18 * math.sin(min(1, p * 2.2) * math.pi) - ease(max(0, (p - 0.45) / 0.55))
                out["sx"] = out["sy"] = max(0.01, s)
    return out


def body_squash(action: str, t: float, amp: float, strength: float = 1.0) -> tuple[float, float]:
    """Automatic squash & stretch from the action (jump, shock start, talking emphasis)."""
    if strength <= 0:
        return 1.0, 1.0
    sx = sy = 1.0
    if action == "jump":
        j = abs(math.sin(t * 4.2)); sy, sx = 1 + 0.12 * j, 1 - 0.08 * j
        if j < 0.16:
            sq = (0.16 - j) / 0.16; sy, sx = 1 - 0.16 * sq, 1 + 0.13 * sq
    elif action == "shock" and t < 0.28:
        k = 1 - t / 0.28; sy, sx = 1 + 0.2 * k, 1 - 0.12 * k
    elif action == "dance":
        b = abs(math.sin(t * 8)); sy, sx = 1 - 0.05 * b, 1 + 0.04 * b
    elif action == "laugh":
        b = math.sin(t * 15); sy, sx = 1 + 0.03 * b, 1 - 0.03 * b
    if amp > 0:
        sy -= 0.035 * amp; sx += 0.02 * amp
    return 1 + (sx - 1) * strength, 1 + (sy - 1) * strength


def squash_sprite(im: Image.Image, ox: int, oy: int, sx: float, sy: float):
    """Scale a sprite about its foot origin (ox, oy). Returns (sprite, new_ox, new_oy)."""
    if abs(sx - 1) < 0.004 and abs(sy - 1) < 0.004:
        return im, ox, oy
    w, h = max(1, int(im.width * sx)), max(1, int(im.height * sy))
    return im.resize((w, h), Image.BILINEAR), int(ox * sx), int(oy * sy)


# ------------------------------------------------------------------ punchline zoom
def punch_spec(sc: dict, plan_lines: list, scene_dur: float) -> dict | None:
    """Resolve scene['punch_zoom'] (true / number / dict / false). A scene with a popup gets a gentle one automatically."""
    spec = sc.get("punch_zoom", None)
    if spec is False:
        return None
    if spec is None:
        if not sc.get("popup"):
            return None
        spec = {}
    if spec is True:
        spec = {}
    elif isinstance(spec, (int, float)):
        spec = {"zoom": float(spec)}
    at = spec.get("at", "popup" if sc.get("popup") else "last_line")
    if at == "popup":
        at = float(sc.get("popup_at", 0.2))
    elif at == "last_line":
        at = plan_lines[-1]["start"] if plan_lines else max(0.0, scene_dur * 0.6)
    focus = spec.get("focus")
    return dict(at=float(at), zoom=float(spec.get("zoom", 1.16 if not spec else 1.25)), hold=float(spec.get("hold", 0.9)),
                focus=focus, shake=bool(spec.get("shake", True)))


def punch_factor(sp: dict, t: float) -> tuple[float, float, float]:
    """(zoom multiplier, shake_x px-ish factor, shake_y) at scene time t."""
    dt = t - sp["at"]
    if dt < 0:
        return 1.0, 0.0, 0.0
    snap = 0.12
    if dt < snap:
        k = 1 - (1 - dt / snap) ** 3
    elif dt < snap + sp["hold"]:
        k = 1.0
    else:
        k = 1 - ease((dt - snap - sp["hold"]) / 0.35)
    z = 1 + (sp["zoom"] - 1) * k
    shk = 0.0
    if sp["shake"] and dt < 0.35:
        shk = math.exp(-dt * 10) * 1.0
    return z, math.sin(dt * 95) * shk, math.cos(dt * 120) * shk


def zoom_frame(img: Image.Image, z: float, fx: float, fy: float, shake: tuple[float, float] = (0, 0)) -> Image.Image:
    """Zoom the whole composed frame (characters included) about focus (fx, fy) in 0..1."""
    if z <= 1.002 and not any(shake):
        return img
    W, H = img.size; cw, ch = W / z, H / z
    cx = min(max(fx * W, cw / 2), W - cw / 2) + shake[0] * 5; cy = min(max(fy * H, ch / 2), H - ch / 2) + shake[1] * 5
    l = min(max(cx - cw / 2, 0), W - cw); t = min(max(cy - ch / 2, 0), H - ch)
    return img.crop((int(l), int(t), int(l + cw), int(t + ch))).resize((W, H), Image.BILINEAR)


# ------------------------------------------------------------------ parallax foreground
_FG_CACHE: dict = {}
_NATURE = {"field", "forest", "village", "prehistoric", "jungle", "castle", "mountain", "beach", "snow"}
_FG_TIME = {"day": 1.0, "sunset": 0.85, "dawn": 0.9, "gloomy": 0.8, "night": 0.45}


def fg_layer(kind: str, time: str, W: int, H: int, base_rgb: tuple, seed: int = 1) -> Image.Image:
    """Dark foreground silhouettes (grass / rocks / leaves) 1.8x wider than the frame, tinted from the background's own ground colour,
    so it matches procedural and AI backgrounds alike. Sits in the bottom ~14 % so it never hides the characters."""
    tint = tuple(int(c * 0.45 * _FG_TIME.get(time, 1.0)) for c in base_rgb)
    key = (kind, time, W, H, tint, seed)
    if key in _FG_CACHE:
        return _FG_CACHE[key]
    S = 2; fw = int(W * 1.8); rnd = random.Random(seed * 7 + len(kind))
    img = Image.new("RGBA", (fw * S, H * S), (0, 0, 0, 0)); d = ImageDraw.Draw(img)
    rim = tuple(min(255, int(c * 1.5) + 20) for c in tint) + (255,)
    col = tint + (255,)
    base = H * S
    if kind in _NATURE or kind in ("desert", "egypt"):
        d.rectangle((0, int(base * 0.965), fw * S, base), fill=col)
        x = 0
        while x < fw * S:
            h = rnd.uniform(0.04, 0.12) * H * S; w = rnd.uniform(0.012, 0.03) * W * S
            if kind in ("desert", "egypt") and rnd.random() < 0.3:   # tiny rocks
                d.ellipse((x, base - h * 0.7, x + w * 3, base + h * 0.3), fill=col, outline=rim, width=2 * S)
            else:                                                     # grass tuft
                for j in range(rnd.randint(3, 6)):
                    bx = x + j * w * 0.5; tip = bx + rnd.uniform(-1.2, 1.2) * w
                    d.polygon([(bx - w * 0.35, base), (tip, base - h * rnd.uniform(0.6, 1.0)), (bx + w * 0.35, base)], fill=col)
            x += rnd.uniform(0.05, 0.16) * W * S
    elif kind in ("cave", "space"):
        x = 0
        while x < fw * S:
            w = rnd.uniform(0.04, 0.12) * W * S; h = rnd.uniform(0.04, 0.11) * H * S
            d.polygon([(x, base), (x + w * 0.3, base - h), (x + w * 0.7, base - h * 0.6), (x + w, base)], fill=col, outline=rim)
            x += rnd.uniform(0.12, 0.3) * W * S
    else:   # room / city: a couple of leafy plant clumps + floor edge
        d.rectangle((0, int(base * 0.975), fw * S, base), fill=col)
        for px in (0.05, 0.38, 0.72, 0.95):
            cx = px * fw * S
            for j in range(7):
                a = math.radians(-70 + j * 23); L = rnd.uniform(0.07, 0.12) * H * S
                d.polygon([(cx, base), (cx + math.sin(a) * L * 0.5 - 18 * S, base - math.cos(a) * L), (cx + math.sin(a) * L, base - math.cos(a) * L * 0.8)], fill=col)
    img = img.resize((fw, H), Image.LANCZOS).filter(ImageFilter.GaussianBlur(0.6))
    _FG_CACHE[key] = img
    return img


def avg_ground_color(bg: Image.Image) -> tuple:
    w, h = bg.size
    strip = bg.convert("RGB").crop((0, int(h * 0.80), w, h)).resize((1, 1), Image.BOX)
    return strip.getpixel((0, 0))


def paste_fg(frame: Image.Image, fg: Image.Image, shift_px: float):
    """Place the wide fg layer centered, shifted by shift_px (positive = content moves right)."""
    x = int(-(fg.width - frame.width) / 2 + shift_px)
    frame.paste(fg, (x, 0), fg)
    return frame


# ------------------------------------------------------------------ stickers
GLYPHS = ["exclaim", "question", "heart", "sweat", "anger", "idea", "zzz", "star", "music", "laugh", "cry", "fire", "coin", "check", "cross", "sparkle"]
EMOJI_MAP = {"😂": "laugh", "🤣": "laugh", "😭": "cry", "😢": "cry", "😡": "anger", "🤬": "anger", "❗": "exclaim", "‼": "exclaim", "😱": "exclaim", "❓": "question",
             "🤔": "question", "❤": "heart", "💕": "heart", "😍": "heart", "💡": "idea", "💤": "zzz", "😴": "zzz", "⭐": "star", "🌟": "star", "🎵": "music",
             "🎶": "music", "🔥": "fire", "💰": "coin", "🪙": "coin", "✅": "check", "❌": "cross", "💦": "sweat", "😅": "sweat", "✨": "sparkle"}
_GLYPH_CACHE: dict = {}
_EMOJI_FONTS = [os.getenv("EMOJI_FONT", ""), "/usr/share/fonts/truetype/noto/NotoColorEmoji.ttf", "/usr/share/fonts/noto/NotoColorEmoji.ttf",
                "/usr/share/fonts/google-noto-emoji/NotoColorEmoji.ttf", "/System/Library/Fonts/Apple Color Emoji.ttc"]
N = 256


def _emoji_font():
    from PIL import ImageFont
    for p in _EMOJI_FONTS:
        if p and Path(p).exists():
            try:
                return ImageFont.truetype(p, 109)
            except Exception:
                continue
    return None


def has_emoji_font() -> bool:
    return _emoji_font() is not None


def _glyph(kind: str) -> Image.Image:
    """Draw one cartoon sticker on a 256x256 transparent canvas (white sticker outline added after)."""
    S = 2; im = Image.new("RGBA", (N * S, N * S), (0, 0, 0, 0)); d = ImageDraw.Draw(im); k = S
    ink = (30, 24, 30, 255); c = N * S // 2
    if kind == "exclaim":
        d.rounded_rectangle((c - 26 * k, 28 * k, c + 26 * k, 160 * k), 22 * k, fill=(235, 40, 40, 255), outline=ink, width=5 * k)
        d.ellipse((c - 24 * k, 180 * k, c + 24 * k, 228 * k), fill=(235, 40, 40, 255), outline=ink, width=5 * k)
    elif kind == "question":
        blue = (60, 140, 250, 255); pts = [(c + 29 * k, 134 * k), (c + 4 * k, 156 * k), (c, 172 * k)]
        for col, w, g in ((ink, 42 * k, 0), (blue, 28 * k, 7 * k)):      # PIL draws arc width inward, so the colour pass is inset
            d.arc((c - 58 * k + g, 26 * k + g, c + 58 * k - g, 142 * k - g), 170, 60, fill=col, width=w); d.line(pts, fill=col, width=w, joint="curve")
        d.ellipse((c - 25 * k, 192 * k, c + 25 * k, 240 * k), fill=blue, outline=ink, width=5 * k)
    elif kind == "heart":
        def _heart(col, g):
            d.ellipse((30 * k - g, 36 * k - g, 136 * k + g, 142 * k + g), fill=col); d.ellipse((120 * k - g, 36 * k - g, 226 * k + g, 142 * k + g), fill=col)
            d.polygon([(36 * k - g, 108 * k), (220 * k + g, 108 * k), (c, 232 * k + g)], fill=col)
        _heart(ink, 6 * k); _heart((240, 60, 100, 255), 0); d.ellipse((58 * k, 56 * k, 92 * k, 86 * k), fill=(255, 255, 255, 150))
    elif kind == "sweat":
        d.polygon([(c, 24 * k), (c + 62 * k, 150 * k), (c - 62 * k, 150 * k)], fill=(110, 190, 255, 255), outline=ink)
        d.ellipse((c - 66 * k, 110 * k, c + 66 * k, 232 * k), fill=(110, 190, 255, 255), outline=ink, width=5 * k)
        d.polygon([(c, 30 * k), (c + 56 * k, 150 * k), (c - 56 * k, 150 * k)], fill=(110, 190, 255, 255)); d.ellipse((c - 36 * k, 150 * k, c - 14 * k, 190 * k), fill=(255, 255, 255, 170))
    elif kind == "anger":
        col = (230, 30, 30, 255)
        for sx in (-1, 1):
            for sy in (-1, 1):
                bx, by = c + sx * 62 * k, c + sy * 62 * k
                a0 = {(-1, -1): 0, (1, -1): 90, (-1, 1): 270, (1, 1): 180}[(sx, sy)]
                for fc, w, g in ((ink, 28 * k, 0), (col, 16 * k, 6 * k)):
                    d.arc((bx - 50 * k + g, by - 50 * k + g, bx + 50 * k - g, by + 50 * k - g), a0, a0 + 90, fill=fc, width=w)
    elif kind == "idea":
        d.ellipse((c - 70 * k, 24 * k, c + 70 * k, 164 * k), fill=(255, 226, 70, 255), outline=ink, width=5 * k)
        d.rectangle((c - 34 * k, 150 * k, c + 34 * k, 210 * k), fill=(190, 190, 200, 255), outline=ink, width=5 * k)
        d.line([(c - 34 * k, 175 * k), (c + 34 * k, 175 * k)], fill=ink, width=4 * k); d.ellipse((c - 18 * k, 200 * k, c + 18 * k, 232 * k), fill=ink)
        d.ellipse((c - 44 * k, 50 * k, c - 18 * k, 82 * k), fill=(255, 255, 255, 170))
    elif kind == "zzz":
        for i, (x, y, s) in enumerate(((40, 120, 64), (96, 70, 80), (152, 18, 96))):
            pts = [(x * k, y * k), ((x + s) * k, y * k), (x * k, (y + s) * k), ((x + s) * k, (y + s) * k)]
            d.line(pts, fill=ink, width=22 * k, joint="curve"); d.line(pts, fill=(120, 170, 255, 255), width=12 * k, joint="curve")
    elif kind in ("star", "sparkle"):
        pts = []
        pr = (100, 42) if kind == "star" else (110, 20)
        n = 5 if kind == "star" else 4
        for i in range(n * 2):
            a = math.pi / n * i - math.pi / 2; r = pr[0] if i % 2 == 0 else pr[1]
            pts.append((c + math.cos(a) * r * k, c + math.sin(a) * r * k))
        d.polygon(pts, fill=(255, 215, 40, 255) if kind == "star" else (255, 250, 170, 255), outline=ink)
        d.line(pts + [pts[0]], fill=ink, width=5 * k)
    elif kind == "music":
        d.ellipse((50 * k, 160 * k, 120 * k, 220 * k), fill=ink); d.rectangle((108 * k, 40 * k, 124 * k, 196 * k), fill=ink)
        d.polygon([(124 * k, 40 * k), (196 * k, 74 * k), (196 * k, 112 * k), (124 * k, 80 * k)], fill=ink)
        d.ellipse((56 * k, 166 * k, 112 * k, 210 * k), fill=(90, 200, 150, 255))
    elif kind in ("laugh", "cry"):
        d.ellipse((24 * k, 24 * k, 232 * k, 232 * k), fill=(255, 205, 50, 255), outline=ink, width=6 * k)
        if kind == "laugh":
            for sx in (-1, 1):
                d.arc((c + sx * 46 * k - 28 * k, 80 * k, c + sx * 46 * k + 28 * k, 130 * k), 200, 340, fill=ink, width=8 * k)
            d.chord((c - 66 * k, 120 * k, c + 66 * k, 214 * k), 0, 180, fill=(120, 30, 30, 255), outline=ink, width=5 * k)
            d.chord((c - 40 * k, 160 * k, c + 40 * k, 214 * k), 0, 180, fill=(255, 130, 140, 255))
        else:
            for sx in (-1, 1):
                d.arc((c + sx * 46 * k - 26 * k, 92 * k, c + sx * 46 * k + 26 * k, 140 * k), 200, 340, fill=ink, width=8 * k)
                d.polygon([(c + sx * 56 * k, 130 * k), (c + sx * 80 * k, 190 * k), (c + sx * 40 * k, 190 * k)], fill=(100, 180, 255, 255), outline=ink)
            d.arc((c - 50 * k, 160 * k, c + 50 * k, 230 * k), 200, 340, fill=ink, width=8 * k)
    elif kind == "fire":
        d.polygon([(c, 14 * k), (c + 70 * k, 120 * k), (c + 84 * k, 180 * k), (c + 40 * k, 238 * k), (c - 40 * k, 238 * k), (c - 84 * k, 180 * k), (c - 70 * k, 120 * k), (c - 24 * k, 150 * k)],
                  fill=(255, 110, 30, 255), outline=ink)
        d.polygon([(c, 110 * k), (c + 40 * k, 180 * k), (c + 24 * k, 228 * k), (c - 24 * k, 228 * k), (c - 40 * k, 180 * k)], fill=(255, 220, 70, 255))
    elif kind == "coin":
        d.ellipse((28 * k, 28 * k, 228 * k, 228 * k), fill=(255, 205, 40, 255), outline=ink, width=6 * k); d.ellipse((58 * k, 58 * k, 198 * k, 198 * k), outline=(200, 140, 20, 255), width=6 * k)
        d.line([(c, 78 * k), (c, 178 * k)], fill=ink, width=12 * k)
        d.arc((c - 34 * k, 82 * k, c + 34 * k, c), 90, 330, fill=ink, width=12 * k); d.arc((c - 34 * k, c, c + 34 * k, 174 * k), 270, 150, fill=ink, width=12 * k)
    elif kind == "check":
        d.line([(40 * k, 140 * k), (100 * k, 200 * k), (220 * k, 50 * k)], fill=ink, width=48 * k, joint="curve"); d.line([(40 * k, 140 * k), (100 * k, 200 * k), (220 * k, 50 * k)], fill=(60, 200, 90, 255), width=34 * k, joint="curve")
    elif kind == "cross":
        for p in (((48, 48), (208, 208)), ((208, 48), (48, 208))):
            d.line([(p[0][0] * k, p[0][1] * k), (p[1][0] * k, p[1][1] * k)], fill=ink, width=48 * k); 
        for p in (((48, 48), (208, 208)), ((208, 48), (48, 208))):
            d.line([(p[0][0] * k, p[0][1] * k), (p[1][0] * k, p[1][1] * k)], fill=(235, 50, 50, 255), width=34 * k)
    im = im.resize((N, N), Image.LANCZOS)
    # sticker outline (white halo) so it pops on any background
    halo = im.split()[3].filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(1.2))
    out = Image.new("RGBA", im.size, (255, 255, 255, 0)); out.putalpha(halo.point(lambda v: 255 if v > 60 else 0)); out.alpha_composite(im)
    return out


def sticker_image(spec: dict) -> Image.Image | None:
    """Return the 256px sticker for spec {'kind':...} or {'emoji':...}, or None if it cannot be drawn."""
    kind, emo = spec.get("kind"), spec.get("emoji")
    key = ("k", kind) if kind else ("e", emo)
    if key in _GLYPH_CACHE:
        return _GLYPH_CACHE[key]
    img = None
    if kind in GLYPHS:
        img = _glyph(kind)
    elif emo:
        f = _emoji_font()
        if f is not None:
            try:
                tmp = Image.new("RGBA", (160, 160), (0, 0, 0, 0)); ImageDraw.Draw(tmp).text((10, 10), emo, font=f, embedded_color=True)
                bb = tmp.getbbox()
                if bb:
                    e = tmp.crop(bb).resize((N - 24, N - 24), Image.LANCZOS) if abs(bb[2] - bb[0] - (bb[3] - bb[1])) < 6 else tmp.crop(bb)
                    img = Image.new("RGBA", (N, N), (0, 0, 0, 0)); img.alpha_composite(e, ((N - e.width) // 2, (N - e.height) // 2))
            except Exception:
                img = None
        if img is None and emo.strip("\ufe0f") in EMOJI_MAP:
            img = _glyph(EMOJI_MAP[emo.strip("\ufe0f")])
    _GLYPH_CACHE[key] = img
    return img


def draw_stickers(frame: Image.Image, stickers: list, t: float, W: int, H: int, anchors: dict):
    """anchors: character name -> (screen_x, head_top_y, height_px). Draws every sticker alive at scene-time t."""
    for s in stickers or []:
        at = float(s.get("at", 0.3)); dur = float(s.get("dur", 1.5)); dt = t - at
        if dt < 0 or dt > dur:
            continue
        img = sticker_image(s)
        if img is None:
            continue
        size = float(s.get("size", 0.15)) * min(W, H) * (1.3 if W < H else 1.0)
        if s.get("over") in anchors:
            ax, ay, hh = anchors[s["over"]]; x = ax + float(s.get("dx", 0.0)) * W; y = ay - size * 0.55 + float(s.get("dy", 0.0)) * H
        else:
            x, y = float(s.get("x", 0.5)) * W, float(s.get("y", 0.25)) * H
        anim = s.get("anim", "pop"); k = 1.0; rot = 0.0
        if anim in ("pop", "bounce", "shake", "float"):
            k = spring(dt / 0.32)
        out_k = clamp01((dt - (dur - 0.2)) / 0.2)
        k *= 1 - ease(out_k)
        if anim == "bounce":
            y -= abs(math.sin(dt * 7)) * size * 0.28
        elif anim == "shake":
            x += math.sin(dt * 55) * size * 0.07; rot = math.sin(dt * 40) * 6
        elif anim == "float":
            y -= dt * size * 0.55
        elif anim == "pop":
            rot = math.sin(dt * 5) * 4
        px = max(2, int(size * max(0.01, k)))
        sp = img.resize((px, px), Image.LANCZOS)
        if abs(rot) > 0.2:
            sp = sp.rotate(rot, resample=Image.BICUBIC, expand=True)
        frame.paste(sp, (int(x - sp.width / 2), int(y - sp.height / 2)), sp)
    return frame
