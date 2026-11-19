"""Voice per character (edge-tts, free). Falls back to silent timing if the network/TTS is unavailable."""
from __future__ import annotations
import asyncio, os, subprocess, wave
from pathlib import Path
import numpy as np

# language -> default (male, female) voices
VOICES = {
    "hi": ("hi-IN-MadhurNeural", "hi-IN-SwaraNeural"),
    "bn": ("bn-IN-BashkarNeural", "bn-IN-TanishaaNeural"),
    "bn-BD": ("bn-BD-PradeepNeural", "bn-BD-NabanitaNeural"),
    "en": ("en-US-GuyNeural", "en-US-JennyNeural"),
}


def _pct(s) -> int:
    try:
        return int(str(s).strip().replace("%", "").replace("+", ""))
    except ValueError:
        return 0


def _boost(rate: str) -> str:
    """Per-character rate + a global speed-up (STICK_VOICE_BOOST, default +12%: Edge's Hindi/Bengali default is slow)."""
    total = max(-50, min(60, _pct(rate) + _pct(os.getenv("STICK_VOICE_BOOST", "+12%"))))
    return f"{total:+d}%"


def pick_voice(spec: dict, lang: str) -> tuple[str, str, str]:
    male, female = VOICES.get(lang, VOICES["hi"])
    v = spec.get("voice") or (female if spec.get("gender") == "female" else male)
    return v, _boost(spec.get("rate", "+0%")), spec.get("pitch", "+0Hz")


async def _edge(text, voice, rate, pitch, out):
    import edge_tts
    await edge_tts.Communicate(text, voice, rate=rate, pitch=pitch).save(str(out))


def synth(text: str, spec: dict, lang: str, out: Path, retries: int = 3) -> bool:
    voice, rate, pitch = pick_voice(spec, lang)
    for _ in range(retries):
        try:
            asyncio.run(_edge(text, voice, rate, pitch, out))
            if out.exists() and out.stat().st_size > 1000:
                return True
        except Exception as e:  # network / package missing
            err = e
    print(f"[tts] WARNING: voice failed for {text[:30]!r}: {err if 'err' in dir() else '?'} -> silent timing used", flush=True)
    return False


def duration(path: Path) -> float:
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)],
                       capture_output=True, text=True)
    try:
        return float(r.stdout.strip())
    except ValueError:
        return 0.0


def to_wav(src: Path, dst: Path, sr: int = 22050):
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(src), "-ac", "1", "-ar", str(sr), str(dst)], check=True)


def envelope(wav_path: Path, fps: int) -> np.ndarray:
    """Mouth-open amount 0..1 per video frame from the loudness of the voice (real lip-flap)."""
    with wave.open(str(wav_path), "rb") as w:
        sr = w.getframerate(); x = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768
    hop = max(1, int(sr / fps))
    n = len(x) // hop
    if n == 0:
        return np.zeros(1)
    rms = np.sqrt((x[: n * hop].reshape(n, hop) ** 2).mean(axis=1))
    e = np.clip(rms / max(1e-4, np.percentile(rms, 95)), 0, 1)
    k = np.array([0.25, 0.5, 0.25])
    return np.convolve(e, k, mode="same") ** 0.8


def silent_wav(path: Path, seconds: float, sr: int = 22050):
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes(b"\x00\x00" * int(seconds * sr))


def estimate_seconds(text: str) -> float:
    return max(1.8, len(text.split()) * 0.42 + 0.4)
