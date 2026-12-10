#!/usr/bin/env python3
"""
LoopFactory - হাজার হাজার আলাদা seamless-loop "মুখওয়ালা ব্লক" ভিডিও বানানোর টুল।
প্রতিটি seed = একটি আলাদা ভিডিও (আকৃতি, রঙ, মুখ, গতি, ছন্দ সব বদলায়)।

ব্যবহার:
  python loopfactory.py --count 20                 # ২০টা ভিডিও -> out/
  python loopfactory.py --count 1000 --workers 8   # ১০০০টা, ৮ core
  python loopfactory.py --seed 42                  # একটা নির্দিষ্ট ভিডিও আবার বানানো
  python loopfactory.py --count 5 --res 720 --fps 30 --watermark "@mychannel"
দরকার: Python 3.9+, pip install pillow, এবং ffmpeg (PATH-এ)।
"""
import argparse, colorsys, csv, math, os, random, subprocess, sys
from multiprocessing import Pool
from PIL import Image, ImageDraw, ImageFilter, ImageFont

KINDS = ["angry", "scared", "x", "cyclops", "smirk", "tongue", "triple"]
SHAPES = ["hex", "square", "round"]
THEMES = ["Satisfying", "Oddly satisfying", "Weird", "Hypnotic", "Chaotic", "Cursed but cute"]

def shade(c, k): return tuple(max(0, min(255, int(v * k))) for v in c)
def hsv(h, s, v): return tuple(int(x * 255) for x in colorsys.hsv_to_rgb(h % 1, s, v))

def make_recipe(seed, dur_range=(4, 6)):
    r = random.Random(seed)
    h0 = r.random()
    scheme = r.choice(["rainbow", "triadic", "analogous", "complement", "neon"])
    n = r.randint(4, 8)
    if scheme == "rainbow": hs = [h0 + i / n for i in range(n)]
    elif scheme == "triadic": hs = [h0 + (i % 3) / 3 + r.uniform(-.03, .03) for i in range(n)]
    elif scheme == "analogous": hs = [h0 + r.uniform(-.12, .12) for _ in range(n)]
    elif scheme == "complement": hs = [h0 + (0.5 if i % 2 else 0) + r.uniform(-.04, .04) for i in range(n)]
    else: hs = [h0 + r.random() for _ in range(n)]
    sat = (r.uniform(.5, .75) if scheme == "neon" else r.uniform(.7, .95))
    pal = [hsv(h, sat, r.uniform(.85, 1.0)) for h in hs]
    kinds = r.sample(KINDS, r.randint(3, len(KINDS)))
    return dict(
        seed=seed, shape=r.choice(SHAPES), pal=pal, scheme=scheme, kinds=kinds,
        bg_h=h0 + r.uniform(.4, .6), dur=r.randint(*dur_range),
        cols=r.choice([3, 4, 5]), wob=r.uniform(2, 7), bob=r.uniform(.03, .08),
        bob_c=r.choice([1, 2]), chat=r.choice([2, 3, 4]), orbit=r.choice([1, -1]),
        mode=r.choice(["random", "wave", "radial"]), spread=r.uniform(.5, 1.6),
        gloss=r.uniform(.3, .55), angry_brow=r.random() < .8, teeth=r.randint(4, 6),
        title=f"{r.choice(THEMES)} {r.choice(['faces','blocks','monsters','grumps'])} loop #{seed}")

def draw_face(d, cx, cy, r, col, kind, s, ph, rc):
    er = r * .24; ey = cy - r * .12
    def eye(ex, ey_=None, pr=.5, wide=1.0):
        ey_ = ey if ey_ is None else ey_
        e = er * wide
        d.ellipse((ex-e, ey_-e, ex+e, ey_+e), fill=(250,250,244), outline=(25,15,15), width=2)
        a = rc["orbit"] * s + ph
        px = ex + e*.35*math.cos(a); py = ey_ + e*.3*math.sin(a)
        d.ellipse((px-e*pr, py-e*pr, px+e*pr, py+e*pr), fill=(12,8,8))
        d.ellipse((px-e*pr*.6, py-e*pr*.7, px-e*pr*.15, py-e*pr*.25), fill=(255,255,255))
    def xeye(ex):
        k = er*.7; w = max(2, int(er*.4))
        d.line((ex-k,ey-k,ex+k,ey+k), fill=(20,10,10), width=w); d.line((ex-k,ey+k,ex+k,ey-k), fill=(20,10,10), width=w)
    o = .5 + .5*math.sin(rc["chat"]*s + ph)
    if kind == "cyclops": eye(cx, pr=.45, wide=1.7)
    elif kind == "x": xeye(cx-r*.34); xeye(cx+r*.34)
    elif kind == "scared": eye(cx-r*.34, pr=.28, wide=1.15); eye(cx+r*.34, pr=.28, wide=1.15)
    elif kind == "triple":
        eye(cx-r*.38, ey+er*.2, wide=.85); eye(cx+r*.38, ey+er*.2, wide=.85); eye(cx, ey-er*1.3, wide=.8)
    else: eye(cx-r*.34); eye(cx+r*.34)
    if kind in ("angry", "smirk") and rc["angry_brow"]:
        for sg in (-1, 1):
            d.polygon([(cx+sg*r*.6, ey-er*1.9), (cx+sg*r*.05, ey-er*1.0), (cx+sg*r*.05, ey-er*1.4), (cx+sg*r*.6, ey-er*2.5)], fill=shade(col, .55))
    mw = r*.9*(.8 if kind == "smirk" else 1)
    mh = r*(.30+.15*o) if kind == "scared" else r*(.12+.2*o)
    my = cy + r*.42
    d.rounded_rectangle((cx-mw/2, my-mh/2, cx+mw/2, my+mh/2), mh*.4, fill=(38,6,10))
    if kind == "tongue":
        tl = r*(.12+.22*o)
        d.rounded_rectangle((cx-mw*.16, my, cx+mw*.16, my+mh/2+tl), mw*.14, fill=(235,90,130))
    nt = 4 if kind == "scared" else rc["teeth"]; tw = mw/nt
    for t in range(nt):
        tx = cx-mw/2+t*tw+tw*.08
        d.rounded_rectangle((tx, my-mh/2+1, tx+tw*.8, my-mh/2+1+mh*.42), tw*.12, fill=(248,245,230))
        if kind != "scared" and kind != "tongue":
            d.rounded_rectangle((tx, my+mh/2-1-mh*.4, tx+tw*.8, my+mh/2-1), tw*.12, fill=(238,234,218))

def cell_mask(shape, size, R, wob):
    m = Image.new("L", size, 0); d = ImageDraw.Draw(m); cx, cy = size[0]/2, size[1]/2
    if shape == "hex":
        d.polygon([(cx+R*math.cos(wob+math.pi/6+i*math.pi/3), cy+R*math.sin(wob+math.pi/6+i*math.pi/3)) for i in range(6)], fill=255)
    elif shape == "square":
        c, sn = math.cos(wob), math.sin(wob); a = R*.9
        pts = [(cx+x*c-y*sn, cy+x*sn+y*c) for x, y in ((-a,-a),(a,-a),(a,a),(-a,a))]
        d.polygon(pts, fill=255); m = m.filter(ImageFilter.GaussianBlur(R*.06)).point(lambda v: 255 if v > 128 else 0)
    else:
        d.ellipse((cx-R, cy-R, cx+R, cy+R), fill=255)
    return m

def layout(rc, w, h):
    cols, shape = rc["cols"], rc["shape"]
    cells = []
    if shape == "hex":
        R = w / (cols * 1.74); 
        rows = int(h / (R*1.5)) + 3
        for r_ in range(-1, rows):
            for c in range(-1, cols+1):
                cells.append((c*R*1.74 + (R*.87 if r_ % 2 else 0), r_*R*1.5 + R*.5, R))
    elif shape == "square":
        R = w / (cols*2)*1.06
        rows = int(h/(R*2)) + 3
        for r_ in range(-1, rows):
            for c in range(-1, cols+1):
                cells.append((c*R*2 + R, r_*R*2 + R*.6, R))
    else:
        R = w / (cols*2)*1.08
        rows = int(h/(R*1.8)) + 3
        for r_ in range(-1, rows):
            for c in range(-1, cols+1):
                cells.append((c*R*2 + (R if r_ % 2 else 0) + R*.5, r_*R*1.75 + R*.6, R))
    return cells

def render_frames(rc, W, H, fps, ss, watermark):
    w, h = W*ss, H*ss
    N = rc["dur"]*fps
    bg = Image.new("RGB", (w, h)); bd = ImageDraw.Draw(bg)
    for j in range(h):
        t = j/h; bd.line((0, j, w, j), fill=hsv(rc["bg_h"], .75, .16+.22*t))
    cells = layout(rc, w, h)
    r = random.Random(rc["seed"]*7+1)
    meta = []
    for i, (x, y, R) in enumerate(cells):
        col = r.choice(rc["pal"]); kind = r.choice(rc["kinds"])
        if rc["mode"] == "random": ph = r.uniform(0, 2*math.pi)
        elif rc["mode"] == "wave": ph = (x/w + y/h)*2*math.pi*rc["spread"]
        else: ph = math.hypot(x-w/2, y-h/2)/w*2*math.pi*rc["spread"]*1.5
        meta.append((x, y, R, col, kind, ph))
    font = None
    if watermark:
        try: font = ImageFont.load_default(size=int(18*ss))
        except Exception: font = ImageFont.load_default()
    for f in range(N):
        s = 2*math.pi*f/N
        img = bg.copy()
        for (x, y, R, col, kind, ph) in meta:
            wob = math.radians(rc["wob"])*math.sin(s+ph)
            cx = x + R*.03*math.sin(s+ph*.7); cy = y + R*rc["bob"]*math.sin(rc["bob_c"]*s+ph)
            P = int(R*2.5); size = (P, P)
            m = cell_mask(rc["shape"], size, R*.97, wob)
            off = int(R*.11)
            # extruded side
            side = Image.new("RGB", size, shade(col, .45))
            sm = Image.new("L", size, 0); sm.paste(m, (off, off))
            ox, oy = int(cx-P/2), int(cy-P/2)
            img.paste(side, (ox, oy), sm)
            # gradient face
            g = Image.new("RGB", size); gd = ImageDraw.Draw(g)
            for j in range(P): gd.line((0, j, P, j), fill=shade(col, 1.15-.45*j/P))
            img.paste(g, (ox, oy), m)
            # gloss
            gl = Image.new("L", size, 0)
            ImageDraw.Draw(gl).ellipse((P*.2, P*.1, P*.62, P*.28), fill=int(255*rc["gloss"]))
            gl = Image.composite(gl.filter(ImageFilter.GaussianBlur(R*.08)), Image.new("L", size, 0), m)
            img.paste((255,255,255), (ox, oy), gl)
            # face
            patch = img.crop((ox, oy, ox+P, oy+P)); pd = ImageDraw.Draw(patch)
            draw_face(pd, P/2, P/2, R*.95, col, kind, s, ph, rc)
            img.paste(patch, (ox, oy))
        out = img.resize((W, H), Image.LANCZOS) if ss > 1 else img
        if watermark and font:
            od = ImageDraw.Draw(out); od.text((W//2, H-int(28*(W/540))), watermark, fill=(255,255,255), font=font, anchor="mm", stroke_width=2, stroke_fill=(0,0,0))
        yield out

def build(args_tuple):
    seed, a = args_tuple
    rc = make_recipe(seed, (a.min_dur, a.max_dur))
    H = a.res*16//9; W = a.res
    path = os.path.join(a.out, f"loop_{seed:06d}.mp4")
    if os.path.exists(path) and not a.overwrite: return rc, path
    cmd = ["ffmpeg","-y","-loglevel","error","-f","rawvideo","-pix_fmt","rgb24","-s",f"{W}x{H}","-r",str(a.fps),"-i","-"]
    if a.repeat > 1:  # loop file by re-encoding repeated frames list
        pass
    cmd += ["-c:v","libx264","-pix_fmt","yuv420p","-crf",str(a.crf),"-preset","medium","-movflags","+faststart",path]
    p = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    frames = [f.tobytes() for f in render_frames(rc, W, H, a.fps, a.ss, a.watermark)]
    for _ in range(a.repeat):
        for fb in frames: p.stdin.write(fb)
    p.stdin.close(); p.wait()
    return rc, path

def main():
    ap = argparse.ArgumentParser(description="Seamless loop video factory")
    ap.add_argument("--count", type=int, default=10); ap.add_argument("--start", type=int, default=1, help="প্রথম seed")
    ap.add_argument("--seed", type=int, help="শুধু এই seed-এর ভিডিও")
    ap.add_argument("--out", default="out"); ap.add_argument("--res", type=int, default=720, help="প্রস্থ px (উচ্চতা 16:9 অনুপাতে)")
    ap.add_argument("--fps", type=int, default=30); ap.add_argument("--ss", type=int, default=2, help="anti-alias (1 = দ্রুত, 2 = সুন্দর)")
    ap.add_argument("--min-dur", type=int, default=4); ap.add_argument("--max-dur", type=int, default=6)
    ap.add_argument("--repeat", type=int, default=5, help="loop কতবার পুনরাবৃত্তি হবে ফাইলে (৪-৬ সেকেন্ড × এটা)")
    ap.add_argument("--crf", type=int, default=20); ap.add_argument("--workers", type=int, default=max(1, (os.cpu_count() or 2)-1))
    ap.add_argument("--watermark", default=""); ap.add_argument("--overwrite", action="store_true")
    a = ap.parse_args(); os.makedirs(a.out, exist_ok=True)
    seeds = [a.seed] if a.seed else list(range(a.start, a.start+a.count))
    mf = os.path.join(a.out, "manifest.csv"); new = not os.path.exists(mf)
    with open(mf, "a", newline="", encoding="utf-8") as fh, Pool(a.workers) as pool:
        wr = csv.writer(fh)
        if new: wr.writerow(["file","seed","shape","palette","seconds","mode","suggested_title"])
        for n, (rc, path) in enumerate(pool.imap_unordered(build, [(s, a) for s in seeds]), 1):
            wr.writerow([os.path.basename(path), rc["seed"], rc["shape"], rc["scheme"], rc["dur"], rc["mode"], rc["title"]]); fh.flush()
            print(f"[{n}/{len(seeds)}] {path}  ({rc['shape']}, {rc['scheme']}, {rc['dur']}s)")
if __name__ == "__main__": main()
