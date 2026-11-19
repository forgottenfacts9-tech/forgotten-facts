#!/usr/bin/env python3
"""Stickman story video builder.   python stickman/build_video.py --episode story/stickman/ep01.json

JSON -> per-character voices -> lip-sync from audio -> procedural animation -> captions (libass) -> final.mp4
V11.4: AI backgrounds (auto-found in story/stickman/<id>/bg/), enter/exit + squash-stretch, punchline zoom, parallax, stickers.
Env: STICK_W/STICK_H (render size), STICK_FPS (default 24), OUT_W/OUT_H (final size), WORK_DIR (default work),
     CAPTION_FONT, UPLOAD_VIDEO=true (+CLIENT_ID/CLIENT_SECRET/REFRESH_TOKEN), PRIVACY, FAST=1 (preview mode).
"""
from __future__ import annotations
import argparse, json, math, os, re, subprocess, sys, wave
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT)); sys.path.insert(0, str(ROOT / "story"))
from stickman import characters as CH, scenes as SC, tts, sfx as SFX, motion_fx as MX  # noqa: E402

SR = 44100
LANG_FONT = {"hi": "Noto Sans Devanagari", "bn": "Noto Sans Bengali", "bn-BD": "Noto Sans Bengali", "en": "Noto Sans"}


def ease(k):
    k = max(0.0, min(1.0, k)); return k * k * (3 - 2 * k)


def read_wav(p: Path) -> np.ndarray:
    with wave.open(str(p), "rb") as w:
        return np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768


def write_wav(p: Path, x: np.ndarray):
    x = np.clip(x, -1, 1)
    with wave.open(str(p), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype(np.int16).tobytes())


def ts(t):
    h, rem = divmod(t, 3600); m, s = divmod(rem, 60); return f"{int(h)}:{int(m):02d}:{s:05.2f}"


def chunks(text, n):
    words = text.split(); out = []
    for i in range(0, len(words), n): out.append(" ".join(words[i:i + n]))
    return out or [text]


def scene_lines(sc):
    if sc.get("lines"): return [{"speaker": l.get("speaker", "narrator"), "text": l["text"]} for l in sc["lines"]]
    if sc.get("narration"): return [{"speaker": sc.get("speaker", "narrator"), "text": sc["narration"]}]
    return []


def prepare_audio(ep, work: Path, fps: int):
    """Synthesise every line. Returns plan: per scene dict(start, dur, lines=[dict(speaker,text,start,dur,env)])."""
    lang = ep.get("language", "hi"); cast = ep.get("characters", {}); adir = work / "audio"; adir.mkdir(parents=True, exist_ok=True)
    narrator = ep.get("narrator", {"gender": "male", "rate": "-3%"})
    plan, t0, chunks_audio = [], 0.0, []
    for i, sc in enumerate(ep["scenes"], 1):
        lines, cur = [], 0.0
        for j, ln in enumerate(scene_lines(sc)):
            spec = narrator if ln["speaker"] == "narrator" else cast.get(ln["speaker"], {})
            mp3, wav = adir / f"s{i:02d}_{j}.mp3", adir / f"s{i:02d}_{j}.wav"
            if os.getenv("TTS_OFF") == "1" or not tts.synth(ln["text"], spec, lang, mp3):
                tts.silent_wav(wav, tts.estimate_seconds(ln["text"]), SR); env = np.zeros(1)
                d = tts.estimate_seconds(ln["text"])
                env = (np.abs(np.sin(np.arange(int(d * fps)) * 0.9)) * 0.9)
            else:
                tts.to_wav(mp3, wav, SR); d = tts.duration(mp3) or len(read_wav(wav)) / SR; env = tts.envelope(wav, fps)
            lines.append(dict(speaker=ln["speaker"], text=ln["text"], start=cur, dur=d, env=env, wav=wav))
            cur += d + sc.get("line_gap", 0.18)
        talk = max(0.0, cur - 0.18) if lines else 0.0
        dur = max(talk + sc.get("pad", 0.45), float(sc.get("duration", 0)) or (2.2 if not lines else 0))
        plan.append(dict(start=t0, dur=dur, lines=lines))
        t0 += dur
    return plan, t0


def mix_audio(ep, plan, total, work: Path) -> Path:
    n = int((total + 1.0) * SR); voice = np.zeros(n, dtype=np.float32)
    for sp in plan:
        for ln in sp["lines"]:
            x = read_wav(ln["wav"]); a = int((sp["start"] + ln["start"]) * SR); voice[a:a + len(x)] += x[: n - a]
    pk = float(np.max(np.abs(voice))) or 1.0
    voice = voice / pk * 0.92 if pk > 0.92 else voice
    mix = voice.copy()
    if ep.get("music", True):
        try:
            import audio_bits
            tl = [(sp["start"], sp["dur"], ep["scenes"][i].get("mood", "calm")) for i, sp in enumerate(plan)]
            mp = work / "music.wav"; audio_bits.make_score(mp, tl, seed=int(ep.get("seed", 1)))
            m = read_wav(mp)[:n]; mix[: len(m)] += m * float(ep.get("music_volume", 0.13))
        except Exception as e:
            print("[audio] music skipped:", e, flush=True)
    for i, (sp, sc) in enumerate(zip(plan, ep["scenes"])):
        ev = sc.get("sfx") or []
        ev = [ev] if isinstance(ev, (str, dict)) else ev
        for e in ev:
            e = {"kind": e} if isinstance(e, str) else e
            x = SFX.make(e["kind"], seed=i) * float(e.get("gain", 0.5)); a = int((sp["start"] + float(e.get("at", 0.0))) * SR)
            mix[a:a + len(x)] += x[: max(0, n - a)]
    for i, (sp, sc) in enumerate(zip(plan, ep["scenes"])):          # sticker pop-ups + punchline-zoom impact
        for st in sc.get("stickers") or []:
            if st.get("sfx", True) is not False:
                x = SFX.make("pop", seed=i) * 0.45; a = int((sp["start"] + float(st.get("at", 0.3))) * SR); mix[a:a + len(x)] += x[: max(0, n - a)]
        if sc.get("punch_zoom") and sc.get("punch_sfx", True) is not False:
            pz = MX.punch_spec(sc, sp["lines"], sp["dur"])
            if pz:
                x = SFX.make("thud", seed=i) * 0.55; a = int((sp["start"] + pz["at"]) * SR); mix[a:a + len(x)] += x[: max(0, n - a)]
    mix = np.tanh(mix * 1.1) * 0.95
    out = work / "mix.wav"; write_wav(out, mix); return out


def build_ass(ep, plan, path: Path, OW, OH, vertical):
    lang = ep.get("language", "hi"); font = os.getenv("CAPTION_FONT", LANG_FONT.get(lang, "Noto Sans"))
    fs = int(OH * (0.036 if vertical else 0.062)); pfs = int(OH * (0.07 if vertical else 0.13)); mv = int(OH * (0.13 if vertical else 0.085))
    head = (f"[Script Info]\nScriptType: v4.00+\nPlayResX: {OW}\nPlayResY: {OH}\nWrapStyle: 0\n\n[V4+ Styles]\n"
            "Format: Name,Fontname,Fontsize,PrimaryColour,SecondaryColour,OutlineColour,BackColour,Bold,Italic,Underline,StrikeOut,ScaleX,ScaleY,Spacing,Angle,BorderStyle,Outline,Shadow,Alignment,MarginL,MarginR,MarginV,Encoding\n"
            f"Style: Default,{font},{fs},&H00FFFFFF,&H000000FF,&H00000000,&H64000000,1,0,0,0,100,100,0,0,1,{max(3, fs // 10)},2,2,{int(OW * .06)},{int(OW * .06)},{mv},1\n"
            f"Style: Popup,Impact,{pfs},&H0000E6FF,&H000000FF,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,{max(4, pfs // 12)},4,8,40,40,{int(OH * .06)},1\n\n"
            "[Events]\nFormat: Layer,Start,End,Style,Name,MarginL,MarginR,MarginV,Effect,Text\n")
    out = [head]; per = 5 if vertical else 9
    for sc, sp in zip(ep["scenes"], plan):
        for ln in sp["lines"]:
            if ep.get("captions", True) is False: break
            parts = chunks(ln["text"].replace("{", "(").replace("}", ")"), per); tot = sum(len(p) for p in parts); t = sp["start"] + ln["start"]
            for p in parts:
                d = ln["dur"] * len(p) / tot; out.append(f"Dialogue: 0,{ts(t)},{ts(t + d)},Default,,0,0,0,,{p}\n"); t += d
        if sc.get("popup"):
            pt = sp["start"] + float(sc.get("popup_at", 0.2)); pd = min(float(sc.get("popup_dur", 2.2)), sp["dur"])
            out.append(f"Dialogue: 1,{ts(pt)},{ts(pt + pd)},Popup,,0,0,0,,{{\\fad(120,200)\\fscx40\\fscy40\\t(0,180,\\fscx100\\fscy100)}}{sc['popup']}\n")
    path.write_text("".join(out), encoding="utf-8")


class Renderer:
    def __init__(self, ep, W, H, fps, ep_id=None):
        self.ep, self.W, self.H, self.fps = ep, W, H, fps
        self.ep_id = ep_id or ep.get("id") or "episode"
        self.vertical = H > W; self.bgs = {}; self.ground_rgb = {}
        self.base_h = min(H * 0.46, W * (0.55 if self.vertical else 0.4))
        self.cast = ep.get("characters", {})
        self.bw, self.bh = int(W * 1.15), int(H * 1.15)

    def bg_source(self, sc, idx):
        """Explicit scene['bg_image'] wins; `false` forces the procedural background; otherwise an AI-made
        story/stickman/<id>/bg/scene_NN.png (see tools/prepare_stickman_bgs.py) is picked up automatically."""
        bi = sc.get("bg_image")
        if bi is False or self.ep.get("ai_bg") is False:
            return None
        if bi:
            p = Path(bi); return p if p.is_absolute() else ROOT / p
        d = Path(os.getenv("BG_DIR") or ROOT / "story" / "stickman" / self.ep_id / "bg")
        p = d / f"scene_{idx + 1:02d}.png"
        return p if p.exists() else None

    def background(self, sc, idx):
        p = self.bg_source(sc, idx)
        key = (sc.get("bg", "field"), sc.get("time", "day"), str(p) if p else None)
        if key in self.bgs: return self.bgs[key]
        img = None
        if p is not None:
            if p.exists():
                im = Image.open(p).convert("RGB"); r = max(self.bw / im.width, self.bh / im.height)
                im = im.resize((int(im.width * r) + 1, int(im.height * r) + 1), Image.LANCZOS)
                l, t = (im.width - self.bw) // 2, (im.height - self.bh) // 2; img = im.crop((l, t, l + self.bw, t + self.bh))
            else:
                print(f"[bg] missing {p}; using procedural background", flush=True)
        if img is None: img = SC.make_background(sc.get("bg", "field"), sc.get("time", "day"), self.bw, self.bh, seed=int(self.ep.get("seed", 1)) + idx)
        self.bgs[key] = img.convert("RGBA"); self.ground_rgb[key] = MX.avg_ground_color(self.bgs[key]); return self.bgs[key]

    def camera(self, bg, mode, k, pan_extra=0.0):
        """Returns (cropped bg, (top, height) of the crop, pan) - pan in -1..1 also drives the parallax layers."""
        z, pan = 1.0, pan_extra
        if mode == "zoom_in": z = 1.0 + 0.10 * k
        elif mode == "zoom_out": z = 1.10 - 0.10 * k
        elif mode == "pan_left": pan += 1 - 2 * k
        elif mode == "pan_right": pan += -1 + 2 * k
        cw = self.bw / 1.15 / z; ch = cw * self.H / self.W
        cx = self.bw / 2 + max(-1.0, min(1.0, pan)) * (self.bw - cw) / 2; cy = self.bh / 2
        sx = sy = 0.0
        if mode == "shake": sx, sy = math.sin(k * 140) * 7, math.cos(k * 170) * 7
        box = (cx - cw / 2 + sx, cy - ch / 2 + sy, cx + cw / 2 + sx, cy + ch / 2 + sy)
        # V11.4.2: sub-pixel crop (float box) + bicubic -> smooth slow pans; the old int() crop moved the picture in 1-px jumps (judder)
        return bg.resize((self.W, self.H), Image.BICUBIC, box=tuple(float(v) for v in box)), (cy - ch / 2 + sy, ch), pan

    def frame(self, sc, sp, idx, t):
        dur = sp["dur"]; k = t / dur; W, H = self.W, self.H
        bg = self.background(sc, idx); bkey = (sc.get("bg", "field"), sc.get("time", "day"), (lambda q: str(q) if q else None)(self.bg_source(sc, idx)))
        mode = sc.get("camera", "static")
        par = sc.get("parallax", self.ep.get("parallax", 0.35)); par_s = 0.0 if par in (False, None, 0) else (1.0 if par is True else float(par))
        drift = par_s * (-0.6 + 1.2 * k) * float(sc.get("parallax_dir", 1)) if mode in ("static", "zoom_in", "zoom_out", "shake") else 0.0
        img, (top, chh), pan = self.camera(bg, mode, k, drift)
        mid_shift = -pan * 0.15 * W * par_s; fg_shift = -pan * 0.27 * W * par_s      # bg moves least, objects more, foreground most
        kind = sc.get("bg", "field"); gy_out = ((SC.ground_y(kind) * self.bh - top) / chh) * H
        objs = [dict(o, x=o.get("x", 0.5) + mid_shift / W) for o in (sc.get("objects") or [])]
        SC.draw_objects(img, objs, t, W, H, gy_out / H)
        cur = next((ln for ln in sp["lines"] if ln["start"] <= t < ln["start"] + ln["dur"] + 0.05), None)
        speaker = cur["speaker"] if cur else None
        amp = 0.0
        if cur:
            fi = int((t - cur["start"]) * self.fps); e = cur["env"]; amp = float(e[min(fi, len(e) - 1)])
        sprites, anchors, shadows = [], {}, []
        for n, c in enumerate(sc.get("chars", [])):
            spec = self.cast.get(c["name"], {})
            pr = MX.presence(c, t, dur)
            if not pr["visible"]: continue
            x0 = c.get("x", 0.5); x1 = c.get("to_x", x0); e = ease(k / max(0.05, c.get("move_until", 1.0)))
            x = x0 + (x1 - x0) * e + pr["dx"]
            moving = abs(x1 - x0) > 1e-3 and k < c.get("move_until", 1.0)
            act = c.get("action") or ("walk" if moving else "idle")
            speaking = (speaker == c["name"])
            if speaking and act == "idle": act = "talk"
            if pr["action"]: act = pr["action"]
            flip = c.get("flip", (x1 < x0) if moving else (c.get("face") == "left"))
            if pr["flip"] is not None: flip = pr["flip"]
            h = int(self.base_h * c.get("scale", 1.0)); tc = t + n * 0.37; a_ = amp if speaking else 0.0
            im, ox, oy = CH.draw_character(spec, act, c.get("emotion", "neutral"), tc, a_, h, c.get("prop"), bool(flip), seed=n + 3)
            bs = MX.body_squash(act, tc, a_, float(c.get("squash", 1.0)))
            im, ox, oy = MX.squash_sprite(im, ox, oy, bs[0] * pr["sx"], bs[1] * pr["sy"])
            depth = c.get("depth", 0.0); foot_y = gy_out + (0.035 + 0.05 * depth) * H + pr["dy"] * H
            sprites.append((depth, im, int(x * W - ox), int(foot_y - oy))); shadows.append((x * W, foot_y, h))
            anchors[c["name"]] = (x * W, foot_y - h * 0.98 * bs[1] * pr["sy"], h)
        for sx_, sy_, sh_ in shadows:                                  # V11.4.2: soft contact shadow so feet sit on the ground
            sw, shh = max(8, int(sh_ * 0.55)), max(4, int(sh_ * 0.09)); key = (sw, shh)
            if not hasattr(self, "_shadow"): self._shadow = {}
            if key not in self._shadow:
                m = Image.new("L", (sw, shh), 0); ImageDraw.Draw(m).ellipse((0, 0, sw - 1, shh - 1), fill=95)
                self._shadow[key] = (m.filter(ImageFilter.GaussianBlur(max(1.0, shh * 0.25))), Image.new("RGBA", (sw, shh), (0, 0, 0, 255)))
            m, dark = self._shadow[key]; img.paste(dark, (int(sx_ - sw / 2), int(sy_ - shh * 0.55)), m)
        for _, im, px, py in sorted(sprites, key=lambda s: s[0]):
            img.paste(im, (px, py), im)
        if par_s > 0:
            MX.paste_fg(img, MX.fg_layer(kind, sc.get("time", "day"), W, H, self.ground_rgb.get(bkey, (90, 150, 80)), seed=int(self.ep.get("seed", 1))), fg_shift)
        MX.draw_stickers(img, sc.get("stickers"), t, W, H, anchors)
        SC.draw_fx(img, sc.get("fx"), t, W, H, seed=idx)
        pz = MX.punch_spec(sc, sp["lines"], dur)
        if pz:
            z, shx, shy = MX.punch_factor(pz, t); f = pz["focus"]
            if isinstance(f, str) and f in anchors: fx, fy = anchors[f][0] / W, (anchors[f][1] + anchors[f][2] * 0.15) / H
            elif isinstance(f, (int, float)): fx, fy = float(f), 0.5
            elif isinstance(f, (list, tuple)) and len(f) == 2: fx, fy = float(f[0]), float(f[1])
            elif speaker in anchors: fx, fy = anchors[speaker][0] / W, (anchors[speaker][1] + anchors[speaker][2] * 0.15) / H
            elif anchors: a0 = next(iter(anchors.values())); fx, fy = a0[0] / W, (a0[1] + a0[2] * 0.15) / H
            else: fx, fy = 0.5, 0.5
            img = MX.zoom_frame(img, z, fx, fy, (shx, shy))
        tr = sc.get("transition")
        if tr == "fade" and t < 0.3: img = Image.blend(Image.new("RGBA", img.size, (0, 0, 0, 255)), img, t / 0.3)
        elif tr == "flash": SC.draw_fx(img, "flash", t, W, H)
        return img


def render(ep, plan, total, mix: Path, ass: Path, out: Path, W, H, fps, OW, OH, ep_id=None):
    R = Renderer(ep, W, H, fps, ep_id); vig = SC.vignette(W, H, 0.28)
    vf = f"scale={OW}:{OH}:flags=lanczos,ass={ass.as_posix()}" + (":fontsdir=/usr/share/fonts" if Path("/usr/share/fonts").exists() else "")
    cmd = ["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(fps), "-i", "-",
           "-i", str(mix), "-vf", vf, "-c:v", "libx264", "-preset", os.getenv("X264_PRESET", "veryfast"), "-crf", "18", "-pix_fmt", "yuv420p",
           "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", str(out)]
    p = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    nframes_total = int(math.ceil(total * fps)); done = 0
    for i, (sc, sp) in enumerate(zip(ep["scenes"], plan)):
        nf = int(round(sp["dur"] * fps))
        for f in range(nf):
            img = R.frame(sc, sp, i, f / fps); img.alpha_composite(vig)
            p.stdin.write(img.convert("RGB").tobytes()); done += 1
        print(f"[render] scene {i + 1}/{len(ep['scenes'])}  {done}/{nframes_total} frames", flush=True)
    p.stdin.close()
    if p.wait() != 0: raise SystemExit("ffmpeg failed")


def make_thumbnail(ep, plan, video: Path, out: Path, OW, OH, vertical):
    text = ep.get("thumb_text") or ep.get("title_en") or ep.get("title", "")
    t = float(ep.get("thumb_time", plan[min(1, len(plan) - 1)]["start"] + 1.0)); fs = int(OH * (0.1 if vertical else 0.16))
    a = out.with_suffix(".ass")
    a.write_text(f"[Script Info]\nScriptType: v4.00+\nPlayResX: {OW}\nPlayResY: {OH}\n\n[V4+ Styles]\n"
                 "Format: Name,Fontname,Fontsize,PrimaryColour,SecondaryColour,OutlineColour,BackColour,Bold,Italic,Underline,StrikeOut,ScaleX,ScaleY,Spacing,Angle,BorderStyle,Outline,Shadow,Alignment,MarginL,MarginR,MarginV,Encoding\n"
                 f"Style: T,Impact,{fs},&H0000E6FF,&H000000FF,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,{fs // 9},4,8,40,40,{int(OH * .05)},1\n\n"
                 "[Events]\nFormat: Layer,Start,End,Style,Name,MarginL,MarginR,MarginV,Effect,Text\n"
                 f"Dialogue: 0,0:00:00.00,0:00:10.00,T,,0,0,0,,{text.upper() if text.isascii() else text}\n", encoding="utf-8")
    vf = f"ass={a.as_posix()}" + (":fontsdir=/usr/share/fonts" if Path("/usr/share/fonts").exists() else "")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-ss", f"{t:.2f}", "-i", str(video), "-frames:v", "1", "-vf", vf, "-q:v", "3", str(out)], check=True)


def validate(ep):
    errs = []
    if not ep.get("scenes"): return ["no scenes"]
    cast = ep.get("characters", {})
    for i, sc in enumerate(ep["scenes"], 1):
        if sc.get("bg", "field") not in SC.KINDS and not sc.get("bg_image"): errs.append(f"scene {i}: unknown bg {sc.get('bg')!r} (use one of {SC.KINDS})")
        for c in sc.get("chars", []):
            if c.get("name") not in cast: errs.append(f"scene {i}: character {c.get('name')!r} not in 'characters'")
            if c.get("action") and c["action"] not in CH.ACTIONS: errs.append(f"scene {i}: unknown action {c['action']!r} (use {CH.ACTIONS})")
            if c.get("enter") and c["enter"] not in MX.ENTER_KINDS: errs.append(f"scene {i}: unknown enter {c['enter']!r} (use {MX.ENTER_KINDS})")
            if c.get("exit") and c["exit"] not in MX.EXIT_KINDS: errs.append(f"scene {i}: unknown exit {c['exit']!r} (use {MX.EXIT_KINDS})")
        for st in sc.get("stickers") or []:
            if not (st.get("kind") in MX.GLYPHS or st.get("emoji")): errs.append(f"scene {i}: sticker needs 'kind' ({MX.GLYPHS}) or 'emoji'")
            if st.get("over") and st["over"] not in cast: errs.append(f"scene {i}: sticker over {st['over']!r} is not in 'characters'")
        for ln in scene_lines(sc):
            if ln["speaker"] != "narrator" and ln["speaker"] not in cast: errs.append(f"scene {i}: speaker {ln['speaker']!r} not in 'characters'")
    return errs


def warnings(ep):
    """Non-fatal hints shown before rendering."""
    out = []
    for i, sc in enumerate(ep.get("scenes", []), 1):
        for st in sc.get("stickers") or []:
            if st.get("emoji") and not st.get("kind") and not MX.has_emoji_font() and st["emoji"].strip("\ufe0f") not in MX.EMOJI_MAP:
                out.append(f"scene {i}: emoji {st['emoji']!r} needs the Noto Color Emoji font (apt install fonts-noto-color-emoji) - sticker skipped")
    return out


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--episode", required=True); ap.add_argument("--validate-only", action="store_true")
    a = ap.parse_args()
    ep = json.loads(Path(a.episode).read_text(encoding="utf-8"))
    errs = validate(ep)
    if errs:
        print("\n".join("ERROR: " + e for e in errs)); raise SystemExit(2)
    for w in warnings(ep): print("WARNING: " + w, flush=True)
    if a.validate_only: print(f"OK: {len(ep['scenes'])} scenes"); return
    vertical = ep.get("format", "long") == "short"
    W = int(os.getenv("STICK_W", 720 if vertical else 1280)); H = int(os.getenv("STICK_H", 1280 if vertical else 720))
    if os.getenv("FAST") == "1": W, H = (int(W * .5) // 2 * 2, int(H * .5) // 2 * 2)
    OW = int(os.getenv("OUT_W", 1080 if vertical else 1920)); OH = int(os.getenv("OUT_H", 1920 if vertical else 1080)); fps = int(os.getenv("STICK_FPS", 24))
    work = Path(os.getenv("WORK_DIR", "work")); work.mkdir(parents=True, exist_ok=True)
    plan, total = prepare_audio(ep, work, fps); print(f"[plan] {len(plan)} scenes, {total:.1f}s", flush=True)
    mix = mix_audio(ep, plan, total, work); ass = work / "captions.ass"; build_ass(ep, plan, ass, OW, OH, vertical)
    final = work / "final.mp4"; render(ep, plan, total, mix, ass, final, W, H, fps, OW, OH, Path(a.episode).stem)
    make_thumbnail(ep, plan, final, work / "thumbnail.jpg", OW, OH, vertical)
    print(f"DONE {final} ({final.stat().st_size / 1e6:.1f} MB, {total:.1f}s)")
    if os.getenv("UPLOAD_VIDEO", "false").lower() == "true":
        from upload import upload
        upload(final, ep.get("title_en") or ep["title"], ep.get("description", ""), ep.get("tags", []), os.getenv("PRIVACY", "private"), ep.get("language", "hi")[:2])


if __name__ == "__main__":
    main()
