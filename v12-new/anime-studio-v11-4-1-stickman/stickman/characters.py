"""Procedural stickman characters (Pillow). One sprite per frame, drawn 2x supersampled.

Character spec (series.json -> "characters"):
  hair: bald|spiky|messy|tuft|long|bun|cap|crown|tophat|helmet   hair_color: "#5a3a22"
  head_color: "#ffffff"   outfit: none|tunic|fur|suit|dress|robe|armor   outfit_color: "#8b5a2b"
  beard: "#4a3020" (optional)   glasses: true   limb_style: stick|skin   skin: "#f2c9a0"
"""
from __future__ import annotations
import math, random
from PIL import Image, ImageDraw, ImageOps

INK = (20, 20, 24, 255)
SS = 2  # supersample


def _hex(c, a=255):
    c = c.lstrip("#")
    return (int(c[0:2], 16), int(c[2:4], 16), int(c[4:6], 16), a)


def _lerp(a, b, k):
    return a + (b - a) * k


def _dir(deg):
    """0deg = straight down, +deg swings toward the facing direction (right)."""
    r = math.radians(deg)
    return math.sin(r), math.cos(r)


# ----------------------------------------------------------------- poses
ACTIONS = ["idle", "talk", "walk", "run", "wave", "point", "think", "shock", "jump", "sit", "laugh",
           "cry", "sleep", "punch", "dance", "work", "eat", "faint", "shrug", "clap"]


def pose(action: str, t: float, amp: float = 0.0) -> dict:
    s = math.sin
    p = dict(lean=0, tilt=0, bob=0.0, jump=0.0, rot=0.0, shake=0.0, hip=3.2,
             armR=(14, 8), armL=(-14, -8), legR=(6, 0), legL=(-6, 0), mouth=amp, tears=False, closed=False)
    p["bob"] = s(t * 2.2) * 0.05
    if action == "talk":
        p["armR"] = (48 + 26 * s(t * 4.6), 40 + 22 * s(t * 3.1))
        p["armL"] = (-16 + 6 * s(t * 2.0), -10)
        p["tilt"] = 3 * s(t * 3.0); p["bob"] = s(t * 5.0) * 0.06
    elif action in ("walk", "run"):
        f, a, b = (7.0, 28, 0.12) if action == "walk" else (11.5, 50, 0.22)
        w = s(t * f)
        p["legR"] = (a * w, max(0, -a * 0.9 * s(t * f + 1.2)))
        p["legL"] = (-a * w, max(0, a * 0.9 * s(t * f + 1.2)))
        p["armR"] = (-a * 0.9 * w, 20 if action == "run" else 6)
        p["armL"] = (a * 0.9 * w, -20 if action == "run" else -6)
        p["bob"] = abs(s(t * f)) * b; p["lean"] = 5 if action == "walk" else 14
    elif action == "wave":
        p["armR"] = (155 + 8 * s(t * 3), 38 * s(t * 9)); p["tilt"] = 4 * s(t * 2)
    elif action == "point":
        p["armR"] = (88, 2 + 3 * s(t * 3)); p["lean"] = 4
    elif action == "think":
        p["armR"] = (35, 128); p["tilt"] = 8 + 3 * s(t * 1.5); p["armL"] = (-30, -90)
    elif action == "shock":
        p["armR"] = (140, 10); p["armL"] = (-140, -10); p["jump"] = max(0, s(t * 14)) * 0.15 if t < 0.8 else 0
        p["legR"] = (14, 0); p["legL"] = (-14, 0); p["shake"] = 0.05 * s(t * 40)
    elif action == "jump":
        p["jump"] = abs(s(t * 4.2)) * 1.6; p["armR"] = (150, 10); p["armL"] = (-150, -10)
        p["legR"] = (18, 18); p["legL"] = (-18, -18)
    elif action == "sit":
        p["hip"] = 1.15; p["legR"] = (86, -88); p["legL"] = (74, -76); p["armR"] = (20, 30); p["armL"] = (-6, 40)
    elif action == "laugh":
        p["bob"] = s(t * 15) * 0.12; p["tilt"] = -9; p["armR"] = (24, 100); p["armL"] = (-24, -100)
        p["mouth"] = max(amp, 0.8 + 0.2 * s(t * 15))
    elif action == "cry":
        p["tilt"] = 12; p["bob"] = s(t * 10) * 0.08; p["armR"] = (30, 135); p["armL"] = (-30, -135); p["tears"] = True
    elif action == "sleep":
        p["hip"] = 1.15; p["legR"] = (84, -86); p["legL"] = (76, -78); p["tilt"] = 26; p["lean"] = 8
        p["armR"] = (10, 20); p["armL"] = (-4, 30); p["closed"] = True; p["bob"] = s(t * 1.4) * 0.07
    elif action == "punch":
        k = max(0.0, s(t * 6))
        p["armR"] = (35 + 55 * k, 90 * (1 - k)); p["lean"] = 8 + 6 * k; p["legR"] = (24, 0); p["legL"] = (-24, 0)
        p["armL"] = (-60, -100)
    elif action == "dance":
        p["armR"] = (110 + 50 * s(t * 8), 20); p["armL"] = (-110 - 50 * s(t * 8 + 3), -20)
        p["bob"] = abs(s(t * 8)) * 0.2; p["lean"] = 8 * s(t * 4); p["legR"] = (14 * s(t * 8), 10)
        p["legL"] = (-14 * s(t * 8), 10)
    elif action == "work":
        k = s(t * 6)
        p["armR"] = (95 + 60 * k, 30 - 25 * k); p["armL"] = (60 + 40 * k, 20); p["lean"] = 8 + 4 * k
    elif action == "eat":
        k = max(0.0, s(t * 3))
        p["armR"] = (28 + 8 * k, 125 - 10 * k); p["mouth"] = 0.5 * (1 if s(t * 12) > 0 else 0.2) if k > 0.5 else 0
    elif action == "faint":
        k = min(1.0, t / 0.6); p["rot"] = 88 * k; p["armR"] = (60, 20); p["armL"] = (-60, -20); p["closed"] = True
    elif action == "shrug":
        p["armR"] = (62, 95 - 8 * s(t * 3)); p["armL"] = (-62, -95 + 8 * s(t * 3)); p["tilt"] = 6
    elif action == "clap":
        k = s(t * 9)
        p["armR"] = (58 + 10 * k, 70); p["armL"] = (-58 - 10 * k + 40, -70)
    return p


# ----------------------------------------------------------------- drawing
def _limb(d, pts, w, col, ink_w=0):
    if ink_w:
        _stroke(d, pts, w + ink_w, INK)
    _stroke(d, pts, w, col)


def _stroke(d, pts, w, col):
    d.line(pts, fill=col, width=int(w), joint="curve")
    for x, y in (pts[0], pts[-1]):
        d.ellipse((x - w / 2, y - w / 2, x + w / 2, y + w / 2), fill=col)


def _spikes(d, cx, cy, r, color, seed, count=9, lo=1.18, hi=1.55, a0=190, a1=350):
    rnd = random.Random(seed)
    pts = []
    for i in range(count * 2 + 1):
        ang = math.radians(_lerp(a0, a1, i / (count * 2)))
        rr = r * (rnd.uniform(lo, hi) if i % 2 else 0.98)
        pts.append((cx + math.cos(ang) * rr, cy + math.sin(ang) * rr))
    d.polygon(pts, fill=color, outline=INK)
    d.line(pts, fill=INK, width=max(2, int(r * 0.07)))


def draw_character(spec: dict, action: str = "idle", emotion: str = "neutral", t: float = 0.0,
                   amp: float = 0.0, height: int = 300, prop: str | None = None, flip: bool = False, seed: int = 1):
    """Return (RGBA sprite, origin_x, origin_y); origin = point between the feet."""
    P = pose(action, t, amp)
    u = height / 10.4 * SS
    r = 2.0 * u
    W, H = int(height * 2.6 * SS), int(height * 1.9 * SS)
    ox, oy = W // 2, int(H * 0.86)
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    lw = max(3, int(0.34 * u))
    skin = _hex(spec.get("skin", "#f2c9a0"))
    limb_col = skin if spec.get("limb_style") == "skin" else INK
    ink_w = max(3, int(0.2 * u)) if limb_col != INK else 0
    sh = P["shake"] * u * math.sin(t * 40)

    hipx, hipy = ox + sh, oy - P["hip"] * u - P["bob"] * u - P["jump"] * u
    lean = P["lean"]
    tl = 3.0 * u
    lx, ly = math.sin(math.radians(lean)), -math.cos(math.radians(lean))
    shx, shy = hipx + lx * tl, hipy + ly * tl
    headx, heady = shx + lx * (r + 0.3 * u), shy + ly * (r + 0.3 * u)

    # legs
    def leg(h, k, side):
        x0, y0 = hipx + side * 0.45 * u, hipy
        dx, dy = _dir(h); x1, y1 = x0 + dx * 1.7 * u, y0 + dy * 1.7 * u
        dx, dy = _dir(h + k); x2, y2 = x1 + dx * 1.7 * u, y1 + dy * 1.7 * u
        _limb(d, [(x0, y0), (x1, y1), (x2, y2)], lw, limb_col, ink_w)
        d.ellipse((x2 - 0.2 * u, y2 - 0.15 * u, x2 + 0.95 * u, y2 + 0.28 * u), fill=INK)  # shoe
    leg(*P["legL"], -1); leg(*P["legR"], 1)

    # torso + outfit
    _limb(d, [(hipx, hipy), (shx, shy)], lw, INK)
    outfit = spec.get("outfit", "none")
    oc = _hex(spec.get("outfit_color", "#8b5a2b"))
    if outfit != "none":
        wtop, wbot = 0.95 * u, 0.85 * u
        ytop = shy + 0.15 * u
        if outfit == "dress": wbot = 1.6 * u
        if outfit == "robe": wbot = 1.4 * u
        ybot = hipy + (1.4 * u if outfit in ("dress", "robe") else 0.2 * u)
        poly = [(shx - wtop, ytop), (shx + wtop, ytop), (hipx + wbot, ybot), (hipx - wbot, ybot)]
        d.polygon(poly, fill=oc, outline=INK)
        d.line(poly + [poly[0]], fill=INK, width=max(2, int(0.14 * u)))
        if outfit == "fur":
            zz = [(hipx - wbot + i * (2 * wbot / 6), ybot + (0.35 * u if i % 2 else 0)) for i in range(7)]
            d.polygon(zz + [(hipx + wbot, ybot - 0.1 * u), (hipx - wbot, ybot - 0.1 * u)], fill=oc, outline=INK)
            d.line([(shx - wtop, ytop), (hipx + wbot * 0.6, ybot)], fill=INK, width=max(2, int(0.12 * u)))
        if outfit == "suit":
            d.polygon([(shx - 0.25 * u, ytop), (shx + 0.25 * u, ytop), (shx, ytop + 1.3 * u)], fill=(200, 40, 40, 255), outline=INK)
        if outfit == "armor":
            d.rectangle((shx - wtop, ytop, shx + wtop, ytop + 0.5 * u), fill=(190, 190, 200, 255), outline=INK)

    # arms
    def arm(a1, a2, side, front):
        x0, y0 = shx + side * 0.8 * u * (1 if front else 1), shy + 0.35 * u
        dx, dy = _dir(a1); x1, y1 = x0 + dx * 1.45 * u, y0 + dy * 1.45 * u
        dx, dy = _dir(a1 + a2); x2, y2 = x1 + dx * 1.45 * u, y1 + dy * 1.45 * u
        _limb(d, [(x0, y0), (x1, y1), (x2, y2)], lw, limb_col, ink_w)
        d.ellipse((x2 - 0.28 * u, y2 - 0.28 * u, x2 + 0.28 * u, y2 + 0.28 * u), fill=limb_col if limb_col != INK else INK)
        return x2, y2, math.degrees(math.atan2(dx, dy))
    arm(*P["armL"], -1, False)
    hx, hy, hang = arm(*P["armR"], 1, True)
    if prop:
        _prop(d, prop, hx, hy, hang, u)

    # head
    head_col = _hex(spec.get("head_color", "#ffffff"))
    tilt = math.radians(P["tilt"])
    hair = spec.get("hair", "messy"); hc = _hex(spec.get("hair_color", "#5a3a22"))
    back = hair in ("long",)
    if back:
        d.rectangle((headx - r * 1.05, heady - r * 0.2, headx + r * 1.05, heady + r * 1.7), fill=hc, outline=INK)
    if spec.get("beard"):
        bc = _hex(spec["beard"])
        d.pieslice((headx - r * 0.98, heady - r * 0.55, headx + r * 0.98, heady + r * 1.55), 0, 180, fill=bc, outline=INK)
    d.ellipse((headx - r, heady - r, headx + r, heady + r), fill=head_col, outline=INK, width=max(3, int(0.17 * u)))
    if spec.get("beard"):
        d.pieslice((headx - r * 0.95, heady - r * 0.1, headx + r * 0.95, heady + r * 1.25), 15, 165, fill=_hex(spec["beard"]), outline=INK)
    if hair in ("messy", "spiky"):
        _spikes(d, headx, heady - 0.05 * r, r, hc, seed, count=11 if hair == "messy" else 6, lo=1.15 if hair == "messy" else 1.35,
                hi=1.45 if hair == "messy" else 1.8, a0=185, a1=355)
    elif hair == "tuft":
        d.arc((headx - r * 0.25, heady - r * 1.7, headx + r * 0.45, heady - r * 0.95), 200, 20, fill=INK, width=max(3, int(0.17 * u)))
    elif hair == "long":
        d.pieslice((headx - r * 1.03, heady - r * 1.03, headx + r * 1.03, heady + r * 1.03), 180, 360, fill=hc, outline=INK)
    elif hair == "bun":
        d.pieslice((headx - r * 1.03, heady - r * 1.03, headx + r * 1.03, heady + r * 1.03), 180, 360, fill=hc, outline=INK)
        d.ellipse((headx - r * 0.35, heady - r * 1.5, headx + r * 0.35, heady - r * 0.85), fill=hc, outline=INK)
    elif hair in ("cap", "helmet"):
        col = hc if hair == "cap" else (170, 170, 185, 255)
        d.pieslice((headx - r * 1.05, heady - r * 1.05, headx + r * 1.05, heady + r * 1.05), 180, 360, fill=col, outline=INK)
        if hair == "cap": d.rectangle((headx, heady - r * 0.12, headx + r * 1.35, heady + r * 0.1), fill=col, outline=INK)
    elif hair == "crown":
        pts = [(headx - r * 0.8, heady - r * 0.85)]
        for i in range(5):
            pts += [(headx - r * 0.8 + i * r * 0.4 + r * 0.2, heady - r * 1.55), (headx - r * 0.8 + (i + 1) * r * 0.4, heady - r * 0.85)]
        d.polygon(pts, fill=(250, 200, 40, 255), outline=INK)
    elif hair == "tophat":
        d.rectangle((headx - r * 1.2, heady - r * 1.0, headx + r * 1.2, heady - r * 0.82), fill=(30, 30, 35, 255), outline=INK)
        d.rectangle((headx - r * 0.7, heady - r * 1.9, headx + r * 0.7, heady - r * 0.9), fill=(30, 30, 35, 255), outline=INK)

    _face(d, spec, headx, heady, r, u, emotion, P, t)
    if P["tears"]:
        for k in range(2):
            ty = heady + r * 0.2 + ((t * 2 + k * 0.5) % 1.0) * r * 1.4
            for sx in (-0.5, 0.5):
                d.ellipse((headx + sx * r - 0.15 * u, ty, headx + sx * r + 0.15 * u, ty + 0.4 * u), fill=(90, 170, 255, 255))

    if abs(P["rot"]) > 0.1:
        img = img.rotate(-P["rot"], center=(ox, oy), resample=Image.BICUBIC)
    if flip:
        img = ImageOps.mirror(img)
    img = img.resize((W // SS, H // SS), Image.LANCZOS)
    return img, ox // SS, oy // SS


def _face(d, spec, cx, cy, r, u, emo, P, t):
    lw = max(3, int(0.15 * u))
    ex, ey = r * 0.42, cy - r * 0.05
    blink = (t % 3.4) < 0.12 or P["closed"]
    eye_r = r * 0.12
    mouth_open = max(0.0, min(1.0, P["mouth"]))
    def eye(x, big=False, smile=False, lid=False):
        if blink and not big:
            d.line((x - eye_r * 1.3, ey, x + eye_r * 1.3, ey), fill=INK, width=lw); return
        if smile:
            d.arc((x - eye_r * 1.6, ey - eye_r * 1.2, x + eye_r * 1.6, ey + eye_r * 1.6), 200, 340, fill=INK, width=lw); return
        rr = eye_r * (2.0 if big else 1.0)
        if big:
            d.ellipse((x - rr, ey - rr, x + rr, ey + rr), fill=(255, 255, 255, 255), outline=INK, width=lw)
            d.ellipse((x - rr * 0.35, ey - rr * 0.35, x + rr * 0.35, ey + rr * 0.35), fill=INK)
        else:
            d.ellipse((x - rr, ey - rr, x + rr, ey + rr), fill=INK)
            if lid: d.line((x - rr * 1.5, ey - rr * 0.35, x + rr * 1.5, ey - rr * 0.35), fill=INK, width=lw)
    x1, x2 = cx - ex + r * 0.18, cx + ex + r * 0.18  # face looks slightly forward
    if emo == "happy":
        eye(x1, smile=True); eye(x2, smile=True)
    elif emo == "surprised":
        eye(x1, big=True); eye(x2, big=True)
    elif emo == "smug":
        eye(x1, lid=True); eye(x2, lid=True)
    else:
        eye(x1); eye(x2)
    by = ey - eye_r * 3.2
    if emo == "sad":
        d.line((x1 - eye_r * 1.6, by + eye_r, x1 + eye_r * 1.4, by - eye_r * 0.6), fill=INK, width=lw)
        d.line((x2 - eye_r * 1.4, by - eye_r * 0.6, x2 + eye_r * 1.6, by + eye_r), fill=INK, width=lw)
    elif emo == "angry":
        d.line((x1 - eye_r * 1.6, by - eye_r * 0.8, x1 + eye_r * 1.6, by + eye_r * 0.9), fill=INK, width=lw + 1)
        d.line((x2 - eye_r * 1.6, by + eye_r * 0.9, x2 + eye_r * 1.6, by - eye_r * 0.8), fill=INK, width=lw + 1)
    mx, my = cx + r * 0.3, cy + r * 0.52
    if mouth_open > 0.12 or emo == "surprised":
        o = max(mouth_open, 0.7 if emo == "surprised" else 0)
        w, h = r * 0.34, r * (0.1 + 0.3 * o)
        d.ellipse((mx - w, my - h * 0.4, mx + w, my + h), fill=(150, 40, 50, 255), outline=INK, width=lw)
    elif emo == "happy":
        d.arc((mx - r * 0.38, my - r * 0.3, mx + r * 0.38, my + r * 0.22), 15, 165, fill=INK, width=lw)
    elif emo == "sad":
        d.arc((mx - r * 0.3, my, mx + r * 0.3, my + r * 0.4), 200, 340, fill=INK, width=lw)
    elif emo == "smug":
        d.arc((mx - r * 0.1, my - r * 0.25, mx + r * 0.55, my + r * 0.12), 20, 150, fill=INK, width=lw)
    elif emo == "angry":
        d.line((mx - r * 0.3, my + r * 0.05, mx + r * 0.35, my - r * 0.02), fill=INK, width=lw + 1)
    else:
        d.line((mx - r * 0.22, my, mx + r * 0.3, my), fill=INK, width=lw)
    if spec.get("glasses"):
        for x in (x1, x2):
            d.ellipse((x - r * 0.3, ey - r * 0.3, x + r * 0.3, ey + r * 0.3), outline=INK, width=lw)
        d.line((x1 + r * 0.3, ey, x2 - r * 0.3, ey), fill=INK, width=lw)


def _prop(d, prop, x, y, ang, u):
    a = math.radians(ang)
    dx, dy = math.sin(a), math.cos(a)
    brown, grey = (120, 80, 40, 255), (190, 190, 200, 255)
    if prop == "club":
        x2, y2 = x + dx * 2.6 * u, y + dy * 2.6 * u
        d.line((x, y, x2, y2), fill=brown, width=int(0.45 * u)); d.ellipse((x2 - 0.6 * u, y2 - 0.6 * u, x2 + 0.6 * u, y2 + 0.6 * u), fill=brown, outline=INK)
    elif prop in ("spear", "sword"):
        L = 4.2 * u if prop == "spear" else 2.4 * u
        x2, y2 = x + dx * L, y + dy * L
        d.line((x - dx * 0.8 * u, y - dy * 0.8 * u, x2, y2), fill=brown if prop == "spear" else grey, width=int(0.28 * u))
        d.ellipse((x2 - 0.3 * u, y2 - 0.3 * u, x2 + 0.3 * u, y2 + 0.3 * u), fill=grey, outline=INK)
    elif prop == "apple":
        d.ellipse((x - 0.35 * u, y - 0.4 * u, x + 0.35 * u, y + 0.3 * u), fill=(210, 40, 40, 255), outline=INK)
    elif prop == "bag":
        d.rectangle((x - 0.6 * u, y, x + 0.6 * u, y + 1.2 * u), fill=(150, 100, 50, 255), outline=INK)
    elif prop == "phone":
        d.rectangle((x - 0.25 * u, y - 0.5 * u, x + 0.25 * u, y + 0.3 * u), fill=(30, 30, 40, 255), outline=INK)
    elif prop == "book":
        d.rectangle((x - 0.5 * u, y - 0.4 * u, x + 0.5 * u, y + 0.4 * u), fill=(60, 90, 190, 255), outline=INK)
    elif prop == "torch":
        x2, y2 = x + dx * 1.6 * u, y + dy * 1.6 * u
        d.line((x, y, x2, y2), fill=brown, width=int(0.28 * u))
        d.polygon([(x2 - 0.35 * u, y2), (x2, y2 - 1.1 * u), (x2 + 0.35 * u, y2)], fill=(255, 150, 30, 255), outline=INK)
    elif prop == "hammer":
        x2, y2 = x + dx * 1.8 * u, y + dy * 1.8 * u
        d.line((x, y, x2, y2), fill=brown, width=int(0.3 * u)); d.rectangle((x2 - 0.55 * u, y2 - 0.3 * u, x2 + 0.55 * u, y2 + 0.3 * u), fill=grey, outline=INK)
