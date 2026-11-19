"""Seed-based FFmpeg visual variation: colour grade, vignette, slow zoom/pan,
VHS look and short glitch bursts.

Every render gets its own look from the seed (same seed -> same look, so a run
is reproducible). All camera motion is periodic over the loop length, so the
last frame still flows into the first one.

    FX_LEVEL=off | light | medium | heavy   (default: medium)
"""
import json
import math
import random

LEVELS = {
    #          zoom   pan   vhs  glitch bursts  noise  vignette
    "light":  dict(zoom=0.02, pan=0.35, vhs=0.35, bursts=(0, 1), noise=5, vig=(4.8, 6.0)),
    "medium": dict(zoom=0.04, pan=0.60, vhs=0.65, bursts=(1, 2), noise=8, vig=(3.8, 5.0)),
    "heavy":  dict(zoom=0.07, pan=0.90, vhs=1.00, bursts=(2, 4), noise=13, vig=(3.0, 4.0)),
}

# Colour-grade families. Ranges are picked inside the family by the seed.
GRADES = {
    "cold_dread":  dict(rs=(-0.10, -0.03), bs=(0.03, 0.10), hue=(-12, 0), sat=(0.95, 1.15), con=(1.05, 1.15)),
    "toxic_green": dict(gs=(0.04, 0.10), rs=(-0.06, 0.0), hue=(-8, 8), sat=(1.05, 1.25), con=(1.05, 1.15)),
    "blood_warm":  dict(rs=(0.04, 0.10), bs=(-0.08, -0.02), hue=(0, 10), sat=(1.00, 1.20), con=(1.08, 1.18)),
    "candy_pop":   dict(rs=(0.00, 0.05), bs=(0.02, 0.07), hue=(-6, 6), sat=(1.15, 1.35), con=(1.00, 1.08)),
    "faded_tape":  dict(rs=(0.02, 0.06), bs=(-0.04, 0.0), hue=(-5, 5), sat=(0.80, 0.95), con=(0.95, 1.05)),
}


def _u(rng, pair):
    return rng.uniform(*pair)


def build_fx(seed, loop_sec, level="medium", width=1080, height=1920):
    """Return (video_filter_string, plan_dict). level='off' -> plain scale only."""
    base = f"scale={width}:{height}:flags=lanczos"
    level = (level or "medium").strip().lower()
    if level == "off" or level not in LEVELS:
        return base, {"level": "off"}

    cfg = LEVELS[level]
    rng = random.Random(seed * 7919 + 13)
    T = round(float(loop_sec), 4)
    plan = {"level": level, "seed": seed}

    # ---- slow zoom + pan (periodic: one full cycle per loop) ------------
    z = cfg["zoom"] * rng.uniform(0.6, 1.0)
    px, py = cfg["pan"] * rng.uniform(0.4, 1.0), cfg["pan"] * rng.uniform(0.4, 1.0)
    ph = rng.uniform(0, 2 * math.pi)
    w = f"trunc({width}*(1+{z:.4f}*(1-cos(2*PI*t/{T}))/2)/2)*2"
    h = f"trunc({height}*(1+{z:.4f}*(1-cos(2*PI*t/{T}))/2)/2)*2"
    zoompan = (f"scale=w='{w}':h='{h}':eval=frame:flags=bicubic,"
               f"crop={width}:{height}"
               f":x='(iw-{width})/2*(1+{px:.3f}*sin(2*PI*t/{T}+{ph:.3f}))'"
               f":y='(ih-{height})/2*(1+{py:.3f}*sin(2*PI*t/{T}+{ph * 0.7:.3f}))'")
    plan["zoom"] = round(z, 4)

    # ---- colour grade ----------------------------------------------------
    gname = rng.choice(list(GRADES))
    g = GRADES[gname]
    rs, gs, bs = (_u(rng, g.get(k, (0, 0))) for k in ("rs", "gs", "bs"))
    hue = _u(rng, g["hue"])
    sat, con = _u(rng, g["sat"]), _u(rng, g["con"])
    gamma = rng.uniform(0.92, 1.08)
    grade = (f"eq=saturation={sat:.3f}:contrast={con:.3f}:gamma={gamma:.3f},"
             f"colorbalance=rs={rs:.3f}:gs={gs:.3f}:bs={bs:.3f}:rm={rs / 2:.3f}:bm={bs / 2:.3f},"
             f"hue=h={hue:.2f}")
    plan["grade"] = gname

    # ---- vignette ---------------------------------------------------------
    vig_div = _u(rng, cfg["vig"])
    vignette = f"vignette=angle=PI/{vig_div:.2f}:eval=init"

    # ---- VHS look ---------------------------------------------------------
    v = cfg["vhs"]
    shift = max(1, round(2 + 5 * v * rng.uniform(0.6, 1.0)))
    vhs_parts = [f"rgbashift=rh={-shift}:bh={shift}:rv=0:bv=0:edge=smear",
                 f"drawgrid=w=0:h=4:t=1:c=black@{0.10 + 0.10 * v:.2f}",
                 f"noise=alls={cfg['noise']}:allf=t"]
    if v >= 0.6:
        vhs_parts.insert(1, "gblur=sigma=0.7:steps=1")
    vhs = ",".join(vhs_parts)
    plan["vhs_shift_px"] = shift

    # ---- glitch bursts (short, timed) -------------------------------------
    n_bursts = rng.randint(*cfg["bursts"])
    glitch_parts, bursts = [], []
    slot = 0.75 * T / max(1, n_bursts)       # one burst per time slot -> no overlap
    for i in range(n_bursts):
        t0 = 0.15 * T + i * slot + rng.uniform(0, max(0.01, slot - 0.3))
        dur = rng.uniform(0.08, 0.22)
        t1 = min(t0 + dur, T - 0.05)
        amt = rng.randint(14, 34)
        en = f"between(t,{t0:.3f},{t1:.3f})"
        y0 = rng.randint(int(height * 0.1), int(height * 0.7))
        y1 = y0 + rng.randint(int(height * 0.03), int(height * 0.14))
        bursts.append({"t": [round(t0, 3), round(t1, 3)], "shift": amt})
        glitch_parts.append(f"rgbashift=rh={amt}:bh={-amt}:enable='{en}'")
        glitch_parts.append(f"noise=alls=45:allf=t:enable='{en}'")
        sgn = rng.choice([-1, 1])
        glitch_parts.append(
            f"geq=r='r(mod(X+{sgn * amt * 3}*gte(Y,{y0})*lt(Y,{y1})+W,W),Y)'"
            f":g='g(mod(X+{sgn * amt * 3}*gte(Y,{y0})*lt(Y,{y1})+W,W),Y)'"
            f":b='b(mod(X+{sgn * amt * 3}*gte(Y,{y0})*lt(Y,{y1})+W,W),Y)':enable='{en}'")
    plan["bursts"] = bursts

    chain = [base, zoompan, grade, vignette, vhs]
    if glitch_parts:
        chain.append("format=gbrp")          # geq needs RGB planes
        chain.extend(glitch_parts)
    chain.append("format=yuv420p")
    return ",".join(chain), plan


def dump_plan(plan, path):
    with open(path, "w", encoding="utf-8") as f:
        json.dump(plan, f, ensure_ascii=False, indent=2)
