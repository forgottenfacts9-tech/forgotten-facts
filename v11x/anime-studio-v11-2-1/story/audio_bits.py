"""Sound made by code (no copyright): a mood-following music score and small sound effects."""
import wave

import numpy as np

SR = 44100
MIN_PENT = [0, 3, 5, 7, 10]
MAJ_PENT = [0, 2, 4, 7, 9]
ODD_SCALE = [0, 1, 3, 6, 7]

# mood -> (scale, root midi note, seconds per step, note density, pad level, drone, pulse)
MOODS = {
    "calm":   (MIN_PENT, 57, 0.90, 0.55, 0.50, False, False),
    "warm":   (MAJ_PENT, 60, 0.60, 0.70, 0.45, False, False),
    "sad":    (MIN_PENT, 52, 1.10, 0.40, 0.55, False, False),
    "tense":  (ODD_SCALE, 45, 0.50, 0.50, 0.50, True, True),
    "wonder": (MAJ_PENT, 67, 0.45, 0.80, 0.35, False, False),
    "action": (MIN_PENT, 50, 0.25, 0.90, 0.30, False, True),
}
MOOD_ALIASES = {"hopeful": "warm", "happy": "warm", "scared": "tense", "dark": "tense", "angry": "action",
                "excited": "action", "mystery": "tense", "peaceful": "calm"}


def _mood(name):
    name = MOOD_ALIASES.get(name, name)
    return MOODS.get(name, MOODS["calm"])


def _hz(midi):
    return 440.0 * 2 ** ((midi - 69) / 12)


def _write(path, sig, sr=SR, normalize=True):
    if normalize:
        sig = sig / max(1e-6, float(np.max(np.abs(sig)))) * 0.9
    sig = (np.clip(sig, -1, 1) * 32767).astype(np.int16)
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes(sig.tobytes())


def _pluck(freq, dur, sr=SR):
    """Music-box / kalimba note: a few harmonics, fast attack, exponential decay."""
    n = int(dur * sr)
    t = np.arange(n) / sr
    env = np.exp(-t * 3.2) * np.minimum(1, t / 0.004)
    return (np.sin(2 * np.pi * freq * t) + 0.35 * np.sin(2 * np.pi * freq * 2 * t) * np.exp(-t * 5)
            + 0.15 * np.sin(2 * np.pi * freq * 3.01 * t) * np.exp(-t * 8)) * env


def _echo(sig, sr=SR):
    out = sig.copy()
    for delay, gain in ((0.23, 0.32), (0.41, 0.20), (0.67, 0.12)):
        d = int(delay * sr)
        out[d:] += sig[:-d] * gain
    return out


def make_score(path, timeline, seed=0, sr=SR):
    """timeline = [(start_sec, dur_sec, mood), ...]. Every scene gets a pad + a melody that fits its mood;
    segments crossfade, tense/action scenes add a low heartbeat pulse."""
    total = max(1.0, timeline[-1][0] + timeline[-1][1]) + 1.0
    n = int(total * sr)
    rng = np.random.default_rng(seed)
    mix = np.zeros(n)
    prev_root = None
    for start, dur, mood in timeline:
        scale, root, step, dens, pad, drone, pulse = _mood(mood)
        a = int(start * sr)
        b = min(n, int((start + dur + 1.0) * sr))
        if a >= n:
            break
        tt = np.arange(b - a) / sr
        env = np.minimum(1, np.minimum(tt / 0.9, (tt[-1] - tt) / 0.9))
        # pad: root + fifth + octave, breathing slowly
        f0 = _hz(root - 12)
        padsig = sum(np.sin(2 * np.pi * f0 * m * tt + rng.uniform(0, 6.28)) * w
                     for m, w in ((1, 0.5), (1.5, 0.28), (2, 0.2), (3.0, 0.07)))
        padsig *= pad * (0.8 + 0.2 * np.sin(2 * np.pi * 0.13 * tt))
        seg = padsig * env
        if drone:                                              # low beating drone: two close frequencies
            seg += 0.35 * (np.sin(2 * np.pi * (f0 / 2) * tt) + np.sin(2 * np.pi * (f0 / 2 + 1.7) * tt)) * env
        # melody: random walk on the scale
        deg = int(rng.integers(0, len(scale)))
        oct_ = 0
        t_note = 0.0
        mel = np.zeros(b - a)
        while t_note < tt[-1] - 0.3:
            if rng.random() < dens:
                midi = root + scale[deg] + 12 * oct_ + 12
                nt = _pluck(_hz(midi), 2.2, sr)
                i0 = int(t_note * sr)
                m = min(len(nt), len(mel) - i0)
                mel[i0:i0 + m] += nt[:m] * (0.5 + 0.5 * rng.random())
                deg += int(rng.choice([-2, -1, 1, 1, 2]))
                if deg < 0:
                    deg, oct_ = deg + len(scale), max(-1, oct_ - 1)
                if deg >= len(scale):
                    deg, oct_ = deg - len(scale), min(1, oct_ + 1)
            t_note += step
        seg += _echo(mel, sr)[:len(mel)] * 0.55 * env
        if pulse:                                              # heartbeat: thump-thump every ~0.9 s
            beat = np.zeros(b - a)
            for tb in np.arange(0.2, tt[-1], 0.9 if mood in ("tense", "scared", "dark") else 0.55):
                for off, g in ((0.0, 1.0), (0.17, 0.7)):
                    i0 = int((tb + off) * sr)
                    k = min(int(0.16 * sr), len(beat) - i0)
                    if k > 0:
                        tk = np.arange(k) / sr
                        beat[i0:i0 + k] += np.sin(2 * np.pi * 52 * tk) * np.exp(-tk * 24) * g
            seg += beat * 0.9 * env
        mix[a:b] += seg
        prev_root = root
    mix = np.tanh(mix * 0.9)
    t = np.arange(n) / sr
    mix *= np.minimum(1, np.minimum(t / 2.0, (total - t) / 3.0))
    _write(path, mix, sr)
    return prev_root


def make_ambient(path, seconds, seed=0, sr=SR):
    """Kept for old callers: a single calm bed."""
    make_score(path, [(0.0, max(1.0, seconds - 1.0), "calm")], seed, sr)


# ------------------------------------------------------------------ sound effects
def _noise(n, rng):
    return rng.standard_normal(n)


def _lowpass(x, k):
    ker = np.ones(k) / k
    return np.convolve(x, ker, mode="same")


def _fades(sig, sr, fin=0.25, fout=0.4):
    n = len(sig)
    t = np.arange(n) / sr
    return sig * np.minimum(1, np.minimum(t / max(1e-3, fin), (n / sr - t) / max(1e-3, fout)))


def sfx(kind, dur, seed=0, sr=SR):
    """One sound effect of `dur` seconds, peak about 1.0. Kinds: wind, crickets, footsteps, crackle, sparkle,
    chime, whoosh, hum, rustle, heartbeat, thunder_rumble."""
    rng = np.random.default_rng(seed)
    n = max(1, int(dur * sr))
    t = np.arange(n) / sr
    if kind == "wind":
        x = _lowpass(_noise(n, rng), 60) - _lowpass(_noise(n, rng), 600)
        sig = x * (0.55 + 0.45 * np.sin(2 * np.pi * 0.17 * t + rng.uniform(0, 6)) * np.sin(2 * np.pi * 0.07 * t + 1))
    elif kind == "crickets":
        gate = (np.sin(2 * np.pi * 3.1 * t) > 0.2).astype(float) * (np.sin(2 * np.pi * 0.4 * t) > -0.4)
        sig = np.sin(2 * np.pi * 4300 * t) * gate * (0.5 + 0.5 * np.sin(2 * np.pi * 31 * t))
    elif kind == "footsteps":
        sig = np.zeros(n)
        pace = 0.30 if dur > 0 else 0.4
        for k, tb in enumerate(np.arange(0.05, dur, pace * (0.9 + 0.2 * rng.random()))):
            i0 = int(tb * sr)
            m = min(int(0.09 * sr), n - i0)
            if m > 0:
                tk = np.arange(m) / sr
                sig[i0:i0 + m] += (_lowpass(_noise(m, rng), 25) * 2.5 + np.sin(2 * np.pi * 85 * tk)) * np.exp(-tk * 45) * (0.8 + 0.2 * (k % 2))
    elif kind == "crackle":
        sig = _lowpass(_noise(n, rng), 8) * 0.15
        for _ in range(int(dur * 22)):
            i0 = int(rng.integers(0, n))
            m = min(int(rng.uniform(0.002, 0.012) * sr), n - i0)
            sig[i0:i0 + m] += rng.standard_normal(m) * rng.uniform(0.3, 1.0) * np.exp(-np.arange(m) / (0.003 * sr))
    elif kind == "sparkle":
        sig = np.zeros(n)
        for _ in range(int(dur * 7) + 3):
            f = rng.choice([1568.0, 1976.0, 2349.0, 2637.0, 3136.0])
            i0 = int(rng.integers(0, max(1, n - int(0.5 * sr))))
            m = min(int(0.5 * sr), n - i0)
            tk = np.arange(m) / sr
            sig[i0:i0 + m] += np.sin(2 * np.pi * f * tk) * np.exp(-tk * 9) * rng.uniform(0.3, 1.0)
    elif kind == "chime":
        sig = np.zeros(n)
        for k, f in enumerate([523.25, 659.25, 783.99, 1046.5]):
            i0 = int((0.12 * k) * sr)
            m = min(int(2.5 * sr), n - i0)
            if m > 0:
                tk = np.arange(m) / sr
                sig[i0:i0 + m] += (np.sin(2 * np.pi * f * tk) + 0.3 * np.sin(2 * np.pi * f * 2.76 * tk)) * np.exp(-tk * 2.2)
    elif kind == "whoosh":
        x = _noise(n, rng)
        sig = _lowpass(x, 40) * 6 - _lowpass(x, 400)
        sig *= np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 2
    elif kind == "hum":
        sig = (np.sin(2 * np.pi * 55 * t) + np.sin(2 * np.pi * 57.5 * t) + 0.5 * np.sin(2 * np.pi * 110.7 * t)) \
              * (0.7 + 0.3 * np.sin(2 * np.pi * 0.3 * t))
    elif kind == "rustle":
        x = _noise(n, rng) - _lowpass(_noise(n, rng), 12)
        sig = x * (0.4 + 0.6 * np.clip(np.sin(2 * np.pi * 1.3 * t + rng.uniform(0, 6)), 0, 1))
    elif kind == "heartbeat":
        sig = np.zeros(n)
        for tb in np.arange(0.1, dur, 0.85):
            for off, g in ((0, 1.0), (0.2, 0.7)):
                i0 = int((tb + off) * sr)
                m = min(int(0.2 * sr), n - i0)
                if m > 0:
                    tk = np.arange(m) / sr
                    sig[i0:i0 + m] += np.sin(2 * np.pi * 50 * tk) * np.exp(-tk * 20) * g
    elif kind == "thunder_rumble":
        sig = _lowpass(_noise(n, rng), 220) * np.exp(-t / max(1.0, dur / 2))
    else:
        raise ValueError("unknown sfx kind " + kind)
    sig = _fades(sig, sr)
    return sig / max(1e-6, float(np.max(np.abs(sig))))


# loudness of each effect when it is placed under the picture (voice is 1.0)
SFX_GAIN = {"wind": 0.20, "crickets": 0.07, "footsteps": 0.30, "crackle": 0.22, "sparkle": 0.16, "chime": 0.22,
            "whoosh": 0.28, "hum": 0.18, "rustle": 0.14, "heartbeat": 0.30, "thunder_rumble": 0.22}

AUTO_SFX = [  # (regex on the image prompt + motion, effects)
    (r"night|dark|dusk", ["crickets"]),
    (r"wind|storm|hill|mountain|sky|cloud|bridge", ["wind"]),
    (r"run|running|rush|chase", ["footsteps", "whoosh"]),
    (r"lantern|flame|fire|torch|candle", ["crackle"]),
    (r"firefly|sparkle|golden light|burst|magic", ["sparkle"]),
    (r"shadow|smoke|violet|ominous|banyan", ["hum"]),
    (r"leaves|forest|grass|lane|tree", ["rustle"]),
]


def build_sfx_track(path, scenes, timing_starts, durations, seed=0, sr=SR):
    """scenes: list of dicts with 'sfx' (list, or 'auto'/missing) and 'text' used by auto. Writes a mono wav."""
    import re
    total = max(1.0, timing_starts[-1] + durations[-1]) + 1.0
    n = int(total * sr)
    track = np.zeros(n)
    for k, (sc, t0, d) in enumerate(zip(scenes, timing_starts, durations)):
        kinds = sc.get("sfx")
        if kinds in (None, "auto"):
            kinds = []
            text = (sc.get("text") or "").lower()
            for pat, ks in AUTO_SFX:
                if re.search(pat, text):
                    kinds += [x for x in ks if x not in kinds]
            kinds = kinds[:3]                                     # never more than 3 layers at once
        for j, kind in enumerate(kinds):
            if kind not in SFX_GAIN:
                continue
            sound = sfx(kind, d, seed=seed + 31 * k + j, sr=sr) * SFX_GAIN[kind]
            a = int(t0 * sr)
            m = min(len(sound), n - a)
            if m > 0:
                track[a:a + m] += sound[:m]
    _write(path, track, sr, normalize=False)          # keep the gains: they are relative to the voice
