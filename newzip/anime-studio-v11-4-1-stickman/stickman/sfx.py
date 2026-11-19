"""Tiny cartoon sound effects made by code (no copyright). Falls back to story/audio_bits for the rest."""
from __future__ import annotations
import sys
from pathlib import Path
import numpy as np

SR = 44100
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "story"))


def make(kind: str, seed: int = 0) -> np.ndarray:
    t = lambda d: np.arange(int(d * SR)) / SR
    rng = np.random.default_rng(seed)
    if kind == "pop":
        x = t(.14); return np.sin(2 * np.pi * (900 - 5000 * x) * x) * np.exp(-x * 35)
    if kind == "boing":
        x = t(.6); f = 300 + 250 * np.sin(2 * np.pi * 9 * x) * np.exp(-x * 4); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-x * 4)
    if kind == "ding":
        x = t(.9); return (np.sin(2 * np.pi * 1318 * x) + .4 * np.sin(2 * np.pi * 2637 * x)) * np.exp(-x * 5)
    if kind == "thud":
        x = t(.35); return np.sin(2 * np.pi * 70 * np.exp(-x * 6) * x) * np.exp(-x * 12)
    if kind == "fail":
        x = t(1.1); f = np.interp(x, [0, .25, .5, .75, 1.1], [392, 370, 349, 330, 262]); return np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * .35 * np.exp(-x * 1.6)
    if kind == "win":
        out = np.zeros(int(1.0 * SR))
        for i, f in enumerate((523, 659, 784, 1047)):
            x = t(.25); n = np.sin(2 * np.pi * f * x) * np.exp(-x * 6); a = int(i * .12 * SR); out[a:a + len(n)] += n[: len(out) - a]
        return out
    if kind == "laugh_track":
        x = t(1.2); return (rng.standard_normal(len(x)) * .25 * (np.sin(2 * np.pi * 7 * x) > 0)) * np.sin(np.pi * x / 1.2)
    try:
        import audio_bits
        d = {"whoosh": .8, "punch_impact": .5, "ground_slam": .8, "wind": 3, "footsteps": 2.5, "sparkle": 1.5, "thunder_rumble": 3, "rustle": 2, "energy_blast": 1.5, "hum": 3}.get(kind)
        if d:
            return audio_bits.sfx(kind, d, seed) * audio_bits.SFX_GAIN.get(kind, .3) * 2
    except Exception:
        pass
    return np.zeros(int(.1 * SR))


KINDS = ["pop", "boing", "ding", "thud", "fail", "win", "laugh_track", "whoosh", "punch_impact", "ground_slam",
         "wind", "footsteps", "sparkle", "thunder_rumble", "rustle", "energy_blast", "hum"]
