#!/usr/bin/env python3
"""
scripts/ci-procedural-music.py

Procedural background music from the film JSON (no AI service, no API key).
  1. numpy synthesises each scene from maths: sine pads (chords), harmonics,
     arpeggios, sub-bass, beat/pulse, and a pitch-sweep riser on hard transitions.
  2. FFmpeg joins the scene segments with acrossfade, then applies
     lowpass, aecho (space/reverb) and loudnorm (volume balance).
  3. Output: <public-dir>/audio/music.mp3, which ci-audio.ts mixes under the SFX.

Variation: --seed (or env MUSIC_SEED) fixes the result. Leave it empty for a new
variation on every run. The seed actually used is written to out/music-plan.json.

Usage:
  python3 scripts/ci-procedural-music.py --film out/film.json --public-dir .remotion-ci/public [--seed 42]
"""
import argparse, json, math, os, random, subprocess, sys, wave
import numpy as np

SR = 44100
XFADE = 0.8  # seconds of overlap between scene segments

# Mood profiles chosen from scene text (lighting, action, description, sfxCue, headline).
# Each: mode, root MIDI, bpm range, beat on/off, brightness (lowpass-ish harmonic weight).
PROFILES = {
    "dark":      dict(mode="minor", root=45, bpm=(64, 72),  beat=False, bright=0.15),  # A2
    "sad":       dict(mode="minor", root=48, bpm=(66, 76),  beat=False, bright=0.25),  # C3
    "tense":     dict(mode="minor", root=43, bpm=(78, 88),  beat=True,  bright=0.35),  # G2
    "determined":dict(mode="minor", root=50, bpm=(94, 100), beat=True,  bright=0.5),   # D3
    "hopeful":   dict(mode="major", root=48, bpm=(98, 106), beat=True,  bright=0.6),   # C3
    "triumph":   dict(mode="major", root=53, bpm=(106, 114), beat=True, bright=0.8),   # F3
    "calm":      dict(mode="major", root=52, bpm=(84, 92),  beat=False, bright=0.4),   # E3
}
KEYWORDS = [
    ("triumph",    ["victory", "celebrat", "trophy", "podium", "raises both arms", "winner", "breakthrough", "golden", "sunrise", "summit", "mountain"]),
    ("hopeful",    ["dawn", "sunlight", "warm", "hope", "forward", "confidence", "start", "first step", "godray", "morning"]),
    ("determined", ["gym", "dumbbell", "lift", "climb", "walk", "march", "determin", "focus", "discipline", "work"]),
    ("tense",      ["heartbeat", "impact", "mirror", "threat", "alarm", "rooftop", "tick", "clock", "time"]),
    ("sad",        ["rain", "sad", "tired", "alone", "empty", "lonely", "worried", "cry", "head down", "exhaust"]),
    ("dark",       ["dark", "night", "cold", "shadow", "low light", "overhead"]),
    ("calm",       ["calm", "peaceful", "forest", "park", "birds", "soft"]),
]
DEFAULT_PROFILE = "tense"

def pick_profile(scene):
    text = " ".join(str(scene.get(k, "")) for k in ("lighting", "action", "visualDescription", "sfxCue", "headline", "subtext")).lower()
    best, best_hits = DEFAULT_PROFILE, 0
    for name, words in KEYWORDS:
        hits = sum(1 for w in words if w in text)
        if hits > best_hits:
            best, best_hits = name, hits
    return best

def midi_f(m):
    return 440.0 * 2 ** ((m - 69) / 12)

def scene_seconds(scene):
    clips = scene.get("clips") or []
    if clips:
        return sum(float(c.get("durationSec") or 0) for c in clips) or float(scene.get("durationSec") or 5)
    return float(scene.get("durationSec") or 5)

def chords(mode):
    # (root offset, quality) progressions
    if mode == "minor":
        return [(0, "m"), (8, "M"), (3, "M"), (10, "M")]  # i VI III VII
    return [(0, "M"), (7, "M"), (9, "m"), (5, "M")]       # I V vi IV

def triad(root_midi, quality, inversion, rng):
    third = 3 if quality == "m" else 4
    notes = [root_midi, root_midi + third, root_midi + 7]
    for _ in range(inversion):
        notes = notes[1:] + [notes[0] + 12]
    # octave spread and a little random voicing jitter
    return [n + (12 if rng.random() < 0.3 else 0) for n in notes]

def env_adsr(n, a, d, s, r):
    t = np.arange(n) / SR
    e = np.ones(n)
    na = max(1, int(a * SR)); e[:na] = np.linspace(0, 1, na)
    nr = max(1, int(r * SR)); e[-nr:] *= np.linspace(1, 0, nr)
    return e

def synth_scene(scene, idx, base_seed, profile_name, bpm_jitter_note=None):
    rng = random.Random(base_seed * 1009 + idx)
    nrng = np.random.default_rng(base_seed * 7919 + idx)
    P = PROFILES[profile_name]
    dur = scene_seconds(scene)
    bpm = rng.uniform(*P["bpm"])
    beat = 60.0 / bpm
    bar = 4 * beat
    total = int((dur + XFADE) * SR)
    out = np.zeros(total)
    t_all = np.arange(total) / SR

    # ---- pad + chords (one bar per chord, progression rotated by the seed)
    prog = chords(P["mode"])
    shift = rng.randrange(len(prog))
    prog = prog[shift:] + prog[:shift]
    bar_idx = 0
    t = 0.0
    while t < dur + XFADE:
        root_off, quality = prog[bar_idx % len(prog)]
        root = P["root"] + root_off
        notes = triad(root, quality, rng.randrange(3), rng)
        n = int(bar * SR)
        s0 = int(t * SR)
        seg = np.zeros(min(n, total - s0))
        if len(seg):
            tt = np.arange(len(seg)) / SR
            for m in notes:
                f = midi_f(m) * (1 + rng.uniform(-0.002, 0.002))
                seg += 0.10 * np.sin(2 * np.pi * f * tt)
                seg += 0.10 * P["bright"] * np.sin(2 * np.pi * 2 * f * tt)
                seg += 0.04 * P["bright"] * np.sin(2 * np.pi * 3 * f * tt)
            e = np.ones(len(seg))
            na = min(len(seg), int(0.6 * SR)); e[:na] = np.linspace(0, 1, na)
            nr = min(len(seg), int(0.8 * SR)); e[-nr:] *= np.linspace(1, 0.3, nr)
            out[s0:s0 + len(seg)] += seg * e
            # sub-bass on the root
            sub = 0.18 * np.sin(2 * np.pi * midi_f(root - 12) * tt) * e
            out[s0:s0 + len(seg)] += sub
        t += bar
        bar_idx += 1

    # ---- arpeggio (8th notes) with decaying plucks
    if profile_name not in ("dark",):
        patterns = [[0, 1, 2, 1], [0, 2, 1, 2], [0, 1, 2, 3], [2, 1, 0, 1]]
        pat = rng.choice(patterns)
        step = beat / 2
        t = 0.0
        bar_idx = 0
        while t < dur:
            root_off, quality = prog[bar_idx % len(prog)]
            root = P["root"] + root_off + 12
            tones = triad(root, quality, 0, rng) + [root + 12]
            k = 0
            while k < 8 and t < dur:
                m = tones[pat[k % len(pat)] % len(tones)]
                f = midi_f(m)
                L = int(step * 1.6 * SR)
                s0 = int(t * SR)
                if s0 + L <= total:
                    tt = np.arange(L) / SR
                    env = np.exp(-tt * 6.0)
                    pluck = (np.sin(2 * np.pi * f * tt) + 0.4 * np.sin(4 * np.pi * f * tt) * P["bright"]) * env
                    out[s0:s0 + L] += 0.07 * pluck
                t += step
                k += 1
            bar_idx += 1

    # ---- beat / pulse (kick on each beat, soft offbeat tick)
    if P["beat"]:
        t = 0.0
        while t < dur:
            s0 = int(t * SR)
            L = int(0.25 * SR)
            if s0 + L <= total:
                tt = np.arange(L) / SR
                freq = 120 * np.exp(-tt * 14) + 45
                phase = 2 * np.pi * np.cumsum(freq) / SR
                kick = np.sin(phase) * np.exp(-tt * 12)
                out[s0:s0 + L] += 0.35 * kick
            t += beat
        t = beat / 2
        while t < dur:
            s0 = int(t * SR)
            L = int(0.05 * SR)
            if s0 + L <= total:
                tick = nrng.standard_normal(L) * np.exp(-np.arange(L) / (0.008 * SR))
                out[s0:s0 + L] += 0.03 * tick
            t += beat

    # ---- pitch-sweep riser on hard transitions (or at scene start if dip/flash)
    trans = scene.get("transition", "")
    if trans in ("dip_black", "light_flash", "hard_cut"):
        L = int(1.0 * SR)
        tt = np.arange(L) / SR
        f = 200 * (1200 / 200) ** (tt / 1.0)
        riser = np.sin(2 * np.pi * np.cumsum(f) / SR) * (tt / 1.0) ** 2
        out[: L] += 0.05 * riser
    out = out[:total]
    peak = np.max(np.abs(out)) or 1.0
    out = out / peak * 0.6
    return out, {"profile": profile_name, "bpm": round(bpm, 1), "mode": P["mode"], "seconds": round(dur, 2)}

def write_wav(path, x):
    pcm = (np.clip(x, -1, 1) * 32767).astype("<i2").tobytes()
    with wave.open(path, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--film", required=True)
    ap.add_argument("--public-dir", default=".remotion-ci/public")
    ap.add_argument("--seed", default=os.environ.get("MUSIC_SEED", ""))
    ap.add_argument("--plan", default="out/music-plan.json")
    a = ap.parse_args()

    film = json.load(open(a.film, encoding="utf-8"))
    scenes = film.get("scenes") or []
    if not scenes:
        print("::warning::No scenes; skipping procedural music."); return 0
    seed = int(a.seed) if str(a.seed).strip() else random.SystemRandom().randrange(1, 10**9)
    print(f"Procedural music seed: {seed} (set --seed {seed} to reproduce)")

    tmp = os.path.join("out", "music_parts"); os.makedirs(tmp, exist_ok=True)
    parts, plan = [], []
    for i, sc in enumerate(scenes):
        prof = pick_profile(sc)
        x, info = synth_scene(sc, i, seed, prof)
        p = os.path.join(tmp, f"s{i:03d}.wav"); write_wav(p, x)
        parts.append(p); info["scene"] = i + 1; plan.append(info)

    # FFmpeg: acrossfade chain -> lowpass -> aecho (space) -> loudnorm
    cmd = ["ffmpeg", "-v", "error", "-y"]
    for p in parts: cmd += ["-i", p]
    chain, last = [], "0:a"
    if len(parts) == 1:
        chain.append(f"[0:a]anull[x0]"); last = "x0"
    else:
        for i in range(1, len(parts)):
            out_label = f"x{i}"
            left = last if i > 1 else "0:a"
            chain.append(f"[{left}][{i}:a]acrossfade=d={XFADE}:c1=tri:c2=tri[{out_label}]")
            last = out_label
    chain.append(f"[{last}]lowpass=f=9000,aecho=0.6:0.35:60|120:0.25|0.15,loudnorm=I=-18:TP=-2:LRA=7[mus]")
    total_sec = sum(scene_seconds(s) for s in scenes)
    os.makedirs(os.path.join(a.public_dir, "audio"), exist_ok=True)
    out_mp3 = os.path.join(a.public_dir, "audio", "music.mp3")
    cmd += ["-filter_complex", ";".join(chain), "-map", "[mus]", "-t", f"{total_sec:.3f}",
            "-ar", str(SR), "-ac", "1", "-b:a", "192k", out_mp3]
    subprocess.run(cmd, check=True)

    os.makedirs(os.path.dirname(a.plan), exist_ok=True)
    json.dump({"seed": seed, "totalSec": round(total_sec, 2), "scenes": plan}, open(a.plan, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
    print(f"Procedural music written: {out_mp3} ({total_sec:.1f}s, {len(scenes)} scenes)")
    return 0

if __name__ == "__main__":
    sys.exit(main())
