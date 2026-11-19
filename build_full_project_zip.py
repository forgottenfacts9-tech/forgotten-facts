#!/usr/bin/env python3
"""
Full Project Zip Generator for Anime Studio V11 (Action & Indo-Anime Fixed Edition).
Run: python build_full_project_zip.py
Outputs: anime-studio-v11-2-1-action-fixed.zip
"""
import os, sys, json, zipfile
from pathlib import Path

BASE_DIR = Path("anime-studio-v11-2-1-action-fixed")
ZIP_NAME = "anime-studio-v11-2-1-action-fixed.zip"

FILES = {}

# 1. Root configuration & docs
FILES["VERSION"] = "11.2.1-action-fixed\n"
FILES["requirements.txt"] = """numpy>=1.26,<2.2
Pillow>=10.0
opencv-python-headless
edge-tts
gTTS
google-api-python-client>=2.100.0
google-auth>=2.23.0
google-auth-httplib2>=0.2.0
requests>=2.31.0
"""

# 2. series_bible.json
FILES["story/series_bible.json"] = json.dumps({
  "series_title_hi": "बारिश के बाद का आसमान / The Sky After Rain",
  "series_title_en": "Before Again & The Sky After Rain — Cinematic Anime",
  "language": "hi",
  "world": "A contemporary Indian metropolis blending Indian architecture with Makoto Shinkai aesthetic: elevated metro viaducts, flyovers, street chai stalls, Lotus Temple, Qutub Minar, and modern bedrooms with vintage lanterns.",
  "style": "masterpiece, best quality, Makoto Shinkai aesthetic, cinematic Japanese anime feature film style set in modern India, vivid anime art, beautiful twilight clouds, volumetric warm sunset lens flare, delicate line art, realistic reflections on wet asphalt, intricate urban details, emotional anime acting, consistent original character design",
  "negative": "photorealistic, live action, western cartoon, flat 3D render, bad anatomy, malformed hands, extra fingers, deformed face, inconsistent character, lowres, blurry, noisy, text, watermark, logo, dull colors",
  "characters": {
    "kabir": "Kabir, 19-year-old Indian anime boy, short black hair, expressive warm brown anime eyes, wearing a teal-green shirt over a white undershirt, dark jeans, carrying a black backpack; emotional, bewildered and sincere expressions",
    "hina": "Hina Aizawa, 18-year-old Japanese anime girl, shoulder-length dark chestnut hair with pale blue hairclip, warm brown eyes, cream cardigan over sky-blue blouse, navy pleated skirt",
    "ren": "Ren Takahashi, 19-year-old Japanese anime boy, slightly tousled black hair, deep blue eyes, white shirt under muted navy jacket",
    "mei": "Mei Aizawa, 42-year-old Japanese anime woman, dark hair in low bun, soft hazel eyes, light beige coat and muted rose scarf",
    "narrator": "off-screen Hindi narrator"
  },
  "voices": {
    "narrator": {"voice": "hi-IN-MadhurNeural", "rate": "-3%", "pitch": "-1Hz", "voice_gender": "male"},
    "kabir": {"voice": "hi-IN-MadhurNeural", "rate": "+0%", "pitch": "+1Hz", "voice_gender": "male"},
    "hina": {"voice": "hi-IN-SwaraNeural", "rate": "-2%", "pitch": "+2Hz", "voice_gender": "female"},
    "ren": {"voice": "hi-IN-MadhurNeural", "rate": "-1%", "pitch": "+1Hz", "voice_gender": "male"},
    "mei": {"voice": "hi-IN-SwaraNeural", "rate": "-8%", "pitch": "-2Hz", "voice_gender": "female"}
  },
  "lora": {
    "kabir": {"trigger": "kabirCharacter", "file": "kabir.safetensors", "weight": 0.78, "min_reference_images": 8},
    "hina": {"trigger": "hinaAizawaCharacter", "file": "hina.safetensors", "weight": 0.78, "min_reference_images": 8},
    "ren": {"trigger": "renTakahashiCharacter", "file": "ren.safetensors", "weight": 0.78, "min_reference_images": 8},
    "mei": {"trigger": "meiAizawaCharacter", "file": "mei.safetensors", "weight": 0.78, "min_reference_images": 8}
  }
}, ensure_ascii=False, indent=2)

# 3. Teaser t01.json (Safe from Copyright/Impersonation)
FILES["story/teaser/t01.json"] = json.dumps({
  "id": "t01",
  "format": "teaser",
  "title": "Yaadein – Official Indo-Anime Teaser",
  "description": "An emotional Indo-Anime short film teaser set in Delhi. Makoto Shinkai visual style.",
  "seed": 4209,
  "scenes": [
    {"speaker": "narrator", "characters": [], "image_prompt": "cinematic anime establishing wide shot of Lotus Temple Delhi at golden hour sunset, soft pink and peach anime clouds, golden sun flare at temple tip, birds flying", "duration": 5.0, "shot": "establishing", "mood": "wonder", "motion": "clouds slowly drift, sun glare shimmers, camera slowly dollies in", "sfx": ["wind"]},
    {"speaker": "narrator", "characters": [], "image_prompt": "low angle dynamic anime shot looking up at Qutub Minar against glowing peach sunset sky, sandstone carvings, birds gliding, warm lens flare", "duration": 5.0, "shot": "low_angle", "mood": "wonder", "motion": "birds glide across sky, subtle sunlight shaft shift, gentle tilt up", "sfx": ["wind"]},
    {"card": True, "text": ["The Sky", "Echoes"], "duration": 5.0, "mood": "calm", "tint": [255, 210, 110]},
    {"speaker": "narrator", "characters": [], "image_prompt": "elevated modern Indian metro station platform, silver train arriving with headlights glowing, Indian commuters standing behind yellow tactile line, blue summer sky", "duration": 4.5, "shot": "medium", "mood": "calm", "motion": "metro train glides smoothly into platform, commuters wait", "sfx": ["hum"]},
    {"speaker": "narrator", "characters": [], "image_prompt": "close-up macro anime shot of sneakers stepping onto bright yellow tactile tiles of metro platform as automatic glass doors slide open", "duration": 3.5, "shot": "detail", "mood": "calm", "motion": "doors slide open, foot adjusts position, floor reflections"},
    {"speaker": "narrator", "characters": [], "image_prompt": "interior of modern metro coach, black triangular hand grab handles hanging from bar, sunlight streaming through windows, boy hand reaches up and grips handle tightly", "duration": 4.5, "shot": "close", "mood": "calm", "motion": "hand firmly grips hanging strap, train gentle sway"},
    {"card": True, "text": ["A Film by", "ANIME STUDIO"], "duration": 3.5, "mood": "calm"},
    {"speaker": "narrator", "characters": ["kabir"], "image_prompt": "rainy dusk scene under concrete flyover in Delhi, Indian street stalls in background, foreground cutting tea glass on wooden bench, Kabir holding umbrella looking into misty street", "duration": 5.5, "shot": "wide", "mood": "sad", "motion": "heavy rain falling, car headlights reflected on wet road, steam rising from tea cup", "sfx": ["wind"]},
    {"speaker": "narrator", "characters": [], "image_prompt": "extreme close-up of Kabir feet wearing chappals stepping into a clean puddle on wet road, circular ripples expanding, car headlights bokeh reflection in water", "duration": 3.5, "shot": "detail", "mood": "sad", "motion": "water ripples expand smoothly, rain drops splash into puddle", "sfx": ["footsteps"]},
    {"card": True, "text": ["Sometimes, memories don't fade away."], "duration": 4.5, "mood": "sad"},
    {"speaker": "narrator", "characters": ["kabir"], "image_prompt": "wide shot under concrete flyover, Kabir running desperately through pouring rain into misty road, backpack bouncing, water splashing with each stride, streetlights glowing", "duration": 4.5, "shot": "tracking", "mood": "action", "motion": "boy sprints forward into rain, camera tracks behind, water splashes dynamically", "sfx": ["whoosh"]},
    {"card": True, "text": ["Even after the storm... something beautiful remains."], "duration": 4.5, "mood": "hopeful"},
    {"speaker": "narrator", "characters": [], "image_prompt": "sunny cobblestone street after rain, cute Indian brown street dog sleeping peacefully on warm stones, suddenly opening eyes and looking up towards bright ethereal sunlight", "duration": 5.0, "shot": "medium", "mood": "warm", "motion": "dog opens eyes, perks ears up, sunlight particles float in air", "sfx": ["rustle"]},
    {"card": True, "text": ["When the light returns... what will you remember?"], "duration": 4.5, "mood": "wonder"},
    {"speaker": "narrator", "characters": ["kabir"], "image_prompt": "sunlit anime bedroom interior, soft morning light streaming through window, Kabir standing in room, picking up a modern smartphone from wooden desk", "duration": 4.5, "shot": "medium", "mood": "calm", "motion": "hand picks up phone, gentle sunbeams through curtain"},
    {"speaker": "narrator", "characters": [], "image_prompt": "point of view close up shot of a smartphone screen showing notification center with Hindi and English notifications, warm sunlight falling across fingers", "duration": 4.5, "shot": "insert", "mood": "calm", "motion": "subtle finger swipe, screen light reflecting on hand"},
    {"card": True, "text": ["What if one spark could change everything?"], "duration": 4.5, "mood": "wonder"},
    {"speaker": "kabir", "characters": ["kabir"], "narration": "हूँ? ये क्या है?", "image_prompt": "Kabir looking down at desk with wide bewildered eyes, soft golden reflection on face, curious and startled expression", "duration": 3.0, "shot": "close", "mood": "wonder", "motion": "boy leans in slightly, eyes blinking in disbelief"},
    {"speaker": "narrator", "characters": [], "image_prompt": "old vintage rustic brass kerosene hurricane lantern sitting on wooden desk, glowing with bright supernatural golden flame inside, floating golden embers rising into air", "duration": 4.0, "shot": "close", "mood": "wonder", "motion": "flame pulses with intense magical light, golden sparks swirl around glass", "sfx": ["sparkle"]},
    {"speaker": "kabir", "characters": ["kabir"], "narration": "हैं?! क्या?!", "image_prompt": "extreme dramatic anime reaction shot, lantern violently bursts into blinding radial beams of golden energy shockwave, Kabir falling backward in shock and terror, glowing aura", "duration": 4.0, "shot": "close", "mood": "action", "motion": "blinding radial light beams explode outwards, boy recoils violently, room shakes", "sfx": ["thunder_rumble"]},
    {"speaker": "narrator", "characters": ["kabir"], "image_prompt": "Kabir holding glowing vintage lantern up in air as countless fiery golden orbs and embers swarm around bedroom in vortex, eyes wide in awe and shock, blinding white glow rising", "duration": 5.5, "shot": "medium", "mood": "wonder", "motion": "camera rapidly spirals around Kabir, golden fireflies swirl rapidly, room engulfed in white flash", "sfx": ["sparkle"]},
    {"card": True, "text": ["COMING SOON"], "duration": 4.0, "mood": "calm"}
  ]
}, ensure_ascii=False, indent=2)

# 4. Action sample episode s02_action.json (6 scenes)
FILES["story/short/s02_action.json"] = json.dumps({
  "id": "s02_action",
  "format": "short",
  "part": 1,
  "genre": "action_adventure",
  "title": "The Awakening Strike — Sakuga Fight",
  "title_en": "The Awakening Strike — Sakuga Action",
  "description": "High-octane Indo-Anime combat featuring Kabir under stormy flyover.",
  "tags": ["anime fight", "jujutsu kaisen", "dragon ball", "hindi anime", "action anime"],
  "seed": 7701,
  "scenes": [
    {"speaker": "kabir", "characters": ["kabir"], "image_prompt": "Kabir getting into fierce martial arts combat stance under stormy concrete flyover, blue cursed energy aura crackling around fists, intense determined eyes", "narration": "अब पीछे हटने का कोई रास्ता नहीं है।", "shot": "hero", "mood": "action", "motion": "intense blue energy aura flares, electric sparks crackle, camera slow rise", "fx": ["speedlines", "shake", "rays"]},
    {"speaker": "narrator", "characters": ["kabir"], "image_prompt": "extreme close-up macro anime shot of Kabir glowing fist punching forward at blinding supersonic speed, shockwave rings expanding in air, radial focus lines", "narration": "एक पल में हवा गूँज उठी!", "shot": "detail", "mood": "action", "motion": "fist dashes forward, sonic boom shockwave expands, radial blur", "fx": ["speedlines", "impact", "shake"]},
    {"speaker": "narrator", "characters": ["kabir"], "image_prompt": "dynamic anime impact frame, Kabir landing devastating flaming punch into shadow barrier, ground shattering beneath feet, golden energy explosion", "narration": "और उसकी शक्ति ने अंधेरे को चीर दिया!", "shot": "wide", "mood": "combat", "motion": "ground shatters into floating debris, blinding flash explosion, screen violently shakes", "fx": ["speedlines", "impact", "shake"]},
    {"speaker": "kabir", "characters": ["kabir"], "image_prompt": "rapid combo strike, Kabir spinning in mid-air with energy kick, shockwave bursting across wet road, rain parting around kick", "narration": "हर एक चोट में आग थी!", "shot": "medium", "mood": "combat", "motion": "body spins dynamically, energy arc trails foot, speed blur", "fx": ["speedlines", "shake"]},
    {"speaker": "narrator", "characters": ["kabir"], "image_prompt": "massive energy explosion shockwave expanding under flyover, dust and golden sparks blasting outward, shadow phantom dissolving into vapor", "narration": "धमाके से पूरा शहर काँप उठा।", "shot": "wide", "mood": "action", "motion": "shockwave clears rain, intense light washes over concrete pillars", "fx": ["rays", "shake"]},
    {"speaker": "kabir", "characters": ["kabir"], "image_prompt": "Kabir standing victorious amidst swirling glowing embers and rain under flyover, panting heavily, glowing vintage lantern in hand, confident smile", "narration": "मैंने कहा था ना... हम हार नहीं मानेंगे।", "shot": "close", "mood": "hopeful", "motion": "glowing embers swirl, soft wind lifts hair, slow push in"}
  ]
}, ensure_ascii=False, indent=2)

# 5. Fixed audio_bits.py (Handles string/list SFX and Action SFX)
FILES["story/audio_bits.py"] = '''"""Sound made by code (no copyright): a mood-following music score and small sound effects."""
import wave
import numpy as np

SR = 44100
MIN_PENT = [0, 3, 5, 7, 10]
MAJ_PENT = [0, 2, 4, 7, 9]
ODD_SCALE = [0, 1, 3, 6, 7]

MOODS = {
    "calm":   (MIN_PENT, 57, 0.90, 0.55, 0.50, False, False),
    "warm":   (MAJ_PENT, 60, 0.60, 0.70, 0.45, False, False),
    "sad":    (MIN_PENT, 52, 1.10, 0.40, 0.55, False, False),
    "tense":  (ODD_SCALE, 45, 0.50, 0.50, 0.50, True, True),
    "wonder": (MAJ_PENT, 67, 0.45, 0.80, 0.35, False, False),
    "action": (MIN_PENT, 48, 0.20, 0.95, 0.30, True, True),
}
MOOD_ALIASES = {"hopeful": "warm", "happy": "warm", "scared": "tense", "dark": "tense", "angry": "action",
                "excited": "action", "mystery": "tense", "peaceful": "calm", "combat": "action"}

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
    total = max(1.0, timeline[-1][0] + timeline[-1][1]) + 1.0
    n = int(total * sr)
    rng = np.random.default_rng(seed)
    mix = np.zeros(n)
    for start, dur, mood in timeline:
        scale, root, step, dens, pad, drone, pulse = _mood(mood)
        a = int(start * sr)
        b = min(n, int((start + dur + 1.0) * sr))
        if a >= n: break
        tt = np.arange(b - a) / sr
        env = np.minimum(1, np.minimum(tt / 0.9, (tt[-1] - tt) / 0.9))
        f0 = _hz(root - 12)
        padsig = sum(np.sin(2 * np.pi * f0 * m * tt + rng.uniform(0, 6.28)) * w
                     for m, w in ((1, 0.5), (1.5, 0.28), (2, 0.2), (3.0, 0.07)))
        padsig *= pad * (0.8 + 0.2 * np.sin(2 * np.pi * 0.13 * tt))
        seg = padsig * env
        if drone:
            seg += 0.35 * (np.sin(2 * np.pi * (f0 / 2) * tt) + np.sin(2 * np.pi * (f0 / 2 + 1.7) * tt)) * env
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
                if deg < 0: deg, oct_ = deg + len(scale), max(-1, oct_ - 1)
                if deg >= len(scale): deg, oct_ = deg - len(scale), min(1, oct_ + 1)
            t_note += step
        seg += _echo(mel, sr)[:len(mel)] * 0.55 * env
        if pulse:
            beat = np.zeros(b - a)
            interval = 0.40 if mood in ("action", "combat") else 0.85
            for tb in np.arange(0.1, tt[-1], interval):
                for off, g in ((0.0, 1.0), (0.15, 0.7)):
                    i0 = int((tb + off) * sr)
                    k = min(int(0.16 * sr), len(beat) - i0)
                    if k > 0:
                        tk = np.arange(k) / sr
                        beat[i0:i0 + k] += np.sin(2 * np.pi * 55 * tk) * np.exp(-tk * 28) * g
            seg += beat * 0.9 * env
        mix[a:b] += seg
    mix = np.tanh(mix * 0.9)
    t = np.arange(n) / sr
    mix *= np.minimum(1, np.minimum(t / 2.0, (total - t) / 3.0))
    _write(path, mix, sr)

def _noise(n, rng): return rng.standard_normal(n)
def _lowpass(x, k):
    ker = np.ones(k) / k
    return np.convolve(x, ker, mode="same")
def _fades(sig, sr, fin=0.08, fout=0.25):
    n = len(sig)
    t = np.arange(n) / sr
    return sig * np.minimum(1, np.minimum(t / max(1e-3, fin), (n / sr - t) / max(1e-3, fout)))

def sfx(kind, dur, seed=0, sr=SR):
    rng = np.random.default_rng(seed)
    n = max(1, int(dur * sr))
    t = np.arange(n) / sr
    if kind == "punch_impact":
        sig = np.sin(2 * np.pi * 65 * np.exp(-t * 22) * t) * np.exp(-t * 16)
        sig += (_lowpass(_noise(n, rng), 15) * 4.0) * np.exp(-t * 30)
    elif kind == "energy_blast":
        f = 140.0 + 380.0 * np.sin(2 * np.pi * 12 * t)
        sig = np.sin(2 * np.pi * f * t) * (0.6 + 0.4 * np.sin(2 * np.pi * 45 * t))
        sig *= np.exp(-t * 2.5) + 0.3 * _lowpass(_noise(n, rng), 30)
    elif kind == "ground_slam":
        sig = np.sin(2 * np.pi * 40 * t) * np.exp(-t * 8) + _lowpass(_noise(n, rng), 10) * 3.5 * np.exp(-t * 14)
    elif kind == "wind":
        x = _lowpass(_noise(n, rng), 60) - _lowpass(_noise(n, rng), 600)
        sig = x * (0.55 + 0.45 * np.sin(2 * np.pi * 0.17 * t))
    elif kind == "footsteps":
        sig = np.zeros(n)
        for tb in np.arange(0.05, dur, 0.28):
            i0 = int(tb * sr); m = min(int(0.09 * sr), n - i0)
            if m > 0:
                tk = np.arange(m) / sr
                sig[i0:i0 + m] += (_lowpass(_noise(m, rng), 25) * 2.5 + np.sin(2 * np.pi * 85 * tk)) * np.exp(-tk * 45)
    elif kind == "whoosh":
        x = _noise(n, rng)
        sig = (_lowpass(x, 40) * 6 - _lowpass(x, 400)) * (np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 2)
    elif kind == "sparkle":
        sig = np.zeros(n)
        for _ in range(int(dur * 7) + 3):
            f = rng.choice([1568.0, 1976.0, 2349.0, 2637.0, 3136.0])
            i0 = int(rng.integers(0, max(1, n - int(0.5 * sr))))
            m = min(int(0.5 * sr), n - i0)
            tk = np.arange(m) / sr
            sig[i0:i0 + m] += np.sin(2 * np.pi * f * tk) * np.exp(-tk * 9) * rng.uniform(0.3, 1.0)
    elif kind == "thunder_rumble":
        sig = _lowpass(_noise(n, rng), 220) * np.exp(-t / max(1.0, dur / 2))
    elif kind == "hum":
        sig = (np.sin(2 * np.pi * 55 * t) + 0.5 * np.sin(2 * np.pi * 110.7 * t)) * (0.7 + 0.3 * np.sin(2 * np.pi * 0.3 * t))
    elif kind == "rustle":
        sig = (_noise(n, rng) - _lowpass(_noise(n, rng), 12)) * 0.5
    else:
        sig = _noise(n, rng) * 0.2
    sig = _fades(sig, sr)
    return sig / max(1e-6, float(np.max(np.abs(sig))))

SFX_GAIN = {
    "punch_impact": 0.45, "energy_blast": 0.38, "ground_slam": 0.40, "whoosh": 0.30,
    "wind": 0.20, "footsteps": 0.30, "sparkle": 0.18, "thunder_rumble": 0.25, "hum": 0.18, "rustle": 0.14
}

AUTO_SFX = [
    (r"punch|hit|kick|strike|impact|attack|fight", ["punch_impact", "whoosh"]),
    (r"energy|blast|beam|shockwave|aura|fireball|burst", ["energy_blast", "thunder_rumble"]),
    (r"slam|ground|fall|smash|break", ["ground_slam"]),
    (r"run|sprint|dash|rush|fast", ["whoosh", "footsteps"]),
    (r"spark|firefly|glow|magic", ["sparkle"]),
    (r"wind|storm|sky", ["wind"]),
]

def build_sfx_track(path, scenes, timing_starts, durations, seed=0, sr=SR):
    import re
    total = max(1.0, timing_starts[-1] + durations[-1]) + 1.0
    n = int(total * sr)
    track = np.zeros(n)
    for k, (sc, t0, d) in enumerate(zip(scenes, timing_starts, durations)):
        kinds = sc.get("sfx")
        if isinstance(kinds, str):
            kinds = [kinds] if kinds != "auto" else []
        elif kinds in (None, "auto"):
            kinds = []
            text = (sc.get("image_prompt", "") + " " + sc.get("motion", "")).lower()
            for pat, ks in AUTO_SFX:
                if re.search(pat, text):
                    kinds += [x for x in ks if x not in kinds]
            kinds = kinds[:3]
        for j, kind in enumerate(kinds or []):
            if kind not in SFX_GAIN: continue
            sound = sfx(kind, d, seed=seed + 31 * k + j, sr=sr) * SFX_GAIN[kind]
            a = int(t0 * sr)
            m = min(len(sound), n - a)
            if m > 0: track[a:a + m] += sound[:m]
    _write(path, track, sr, normalize=False)
'''

# 6. Fixed motion.py (All rigs preserved + Sakuga speedlines & impact)
FILES["story/motion.py"] = '''"""Cinematic anime motion engine: layered 2.5D parallax, facial rigs, and Sakuga action fx."""
import math, os, re, subprocess, tempfile, cv2, numpy as np
from PIL import Image

_DEPTH_PIPE = None
_DEPTH_FAILED = False

def _ai_depth(pil_img):
    global _DEPTH_PIPE
    if _DEPTH_PIPE is None:
        from transformers import pipeline
        _DEPTH_PIPE = pipeline("depth-estimation", model="depth-anything/Depth-Anything-V2-Small-hf", device=-1)
    return np.asarray(_DEPTH_PIPE(pil_img)["depth"]).astype(np.float32)

def _fallback_depth(rgb):
    g = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY).astype(np.float32) / 255.0
    h, w = g.shape
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    centre = 1.0 - np.clip(np.hypot((xx - w / 2) / (w / 2), (yy - h * 0.55) / (h / 2)), 0, 1)
    return 0.55 * centre + 0.25 * cv2.GaussianBlur(g, (0, 0), 25) + 0.2 * (yy / h)

def load_cover(path, W, H, margin):
    img = Image.open(path).convert("RGB")
    w0, h0 = img.size; target = W / H
    if w0 / h0 > target:
        nw = int(h0 * target); img = img.crop(((w0 - nw) // 2, 0, (w0 + nw) // 2, h0))
    else:
        nh = int(w0 / target); img = img.crop((0, (h0 - nh) // 2, w0, (h0 + nh) // 2))
    return img.resize((int(W * margin), int(H * margin)), Image.LANCZOS)

def get_depth(big, use_ai=True):
    global _DEPTH_FAILED
    rgb = np.asarray(big); d = None
    if use_ai and not _DEPTH_FAILED:
        try: d = cv2.resize(_ai_depth(big), (big.width, big.height), interpolation=cv2.INTER_CUBIC)
        except Exception: _DEPTH_FAILED = True
    if d is None: d = _fallback_depth(rgb)
    d = (d - d.min()) / max(1e-6, d.max() - d.min())
    return cv2.GaussianBlur(d, (0, 0), 3).astype(np.float32)

def find_characters(depth, max_chars=3):
    H, W = depth.shape
    m = (cv2.GaussianBlur(depth, (0, 0), 4) > max(0.52, float(np.percentile(depth, 55)))).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((9, 9), np.uint8))
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((25, 25), np.uint8))
    n, lab, st, cen = cv2.connectedComponentsWithStats(m, 8)
    blobs = []
    for i in range(1, n):
        x, y, w, h, a = st[i]
        if a < 0.035 * W * H or h < 0.18 * H: continue
        blobs.append(dict(cx=float(x + w / 2), top=float(y), h=float(h), w=float(w), area=int(a)))
    blobs = sorted(blobs, key=lambda b: -b["area"])[:max_chars]
    if not blobs: blobs = [dict(cx=W / 2, top=H * 0.22, h=H * 0.6, w=W * 0.5, area=0)]
    return sorted(blobs, key=lambda b: b["cx"])

def _gauss(xx, yy, cx, cy, sx, sy):
    return np.exp(-(((xx - cx) / sx) ** 2 + ((yy - cy) / sy) ** 2) / 2).astype(np.float32)

def build_rigs(blobs, xx, yy, W, H):
    rigs = []
    for b in blobs:
        head_h = min(b["h"] * 0.42, H * 0.34); head_w = min(b["w"], head_h * 0.95); hy = b["top"] + head_h * 0.5
        rigs.append(dict(
            head=_gauss(xx, yy, b["cx"], hy, head_w * 0.55, head_h * 0.55),
            mouth=_gauss(xx, yy, b["cx"], b["top"] + head_h * 0.74, head_w * 0.17, head_h * 0.10),
            jaw=_gauss(xx, yy, b["cx"], b["top"] + head_h * 0.88, head_w * 0.30, head_h * 0.14),
            eyes=_gauss(xx, yy, b["cx"], b["top"] + head_h * 0.46, head_w * 0.34, head_h * 0.055),
            body=_gauss(xx, yy, b["cx"], b["top"] + b["h"] * 0.6, b["w"] * 0.6, b["h"] * 0.42),
            hair=np.clip(_gauss(xx, yy, b["cx"], hy, head_w * 0.95, head_h * 0.80) - 0.95 * _gauss(xx, yy, b["cx"], hy + head_h * 0.08, head_w * 0.36, head_h * 0.42), 0, 1),
            cloth=np.clip(_gauss(xx, yy, b["cx"], b["top"] + b["h"] * 0.74, b["w"] * 0.78, b["h"] * 0.30) - 0.9 * _gauss(xx, yy, b["cx"], b["top"] + b["h"] * 0.72, b["w"] * 0.30, b["h"] * 0.34), 0, 1),
            head_h=head_h, cx=b["cx"], cy=hy, ey=b["top"] + head_h * 0.46
        ))
    return rigs

def character_offsets(rigs, speaker_idx, t, env, xx, yy, wind=1.0):
    dx = np.zeros_like(xx); dy = np.zeros_like(xx)
    for k, r in enumerate(rigs):
        ph = k * 1.7; speaking = (k == speaker_idx); hh = r["head_h"]
        dy -= r["body"] * hh * 0.020 * math.sin(2 * math.pi * 0.28 * t + ph)
        sw = (0.016 if speaking else 0.008) * hh
        dx += r["head"] * sw * math.sin(2 * math.pi * 0.35 * t + ph)
        dy += r["head"] * 0.5 * sw * math.sin(2 * math.pi * 0.7 * t + ph)
        if wind > 0:
            dx += r["hair"] * hh * 0.045 * wind * np.sin(2 * math.pi * 0.55 * t + ph + yy / 45.0)
            dx += r["cloth"] * hh * 0.032 * wind * np.sin(2 * math.pi * 0.40 * t + ph * 0.7 + yy / 70.0)
        bt = (t + ph) % 3.4
        if bt < 0.14:
            sq = math.sin(math.pi * bt / 0.14); dy += (yy - r["ey"]) * r["eyes"] * 1.1 * sq
        if speaking:
            dy -= r["jaw"] * hh * 0.07 * env; dy -= r["mouth"] * hh * 0.045 * env; dy += r["head"] * hh * 0.012 * env
    return dx, dy

def voice_envelope(audio_path, fps, lead, n_frames):
    try:
        raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(audio_path), "-ac", "1", "-ar", "16000", "-f", "s16le", "-"], capture_output=True, check=True).stdout
        a = np.frombuffer(raw, np.int16).astype(np.float32) / 32768.0
    except Exception: return np.zeros(n_frames, np.float32)
    hop = 16000 // fps; nb = len(a) // hop
    rms = np.sqrt(np.mean(a[:nb * hop].reshape(nb, hop) ** 2, axis=1)) if nb else np.zeros(1)
    rms = rms / max(1e-6, np.percentile(rms, 95)); rms = np.clip(rms, 0, 1) ** 0.8
    rms = np.convolve(rms, [0.25, 0.5, 0.25], mode="same")
    out = np.zeros(n_frames, np.float32); s = int(round(lead * fps)); seg = rms[:max(0, n_frames - s)]
    out[s:s + len(seg)] = seg
    return out

def _smoothstep(x, a, b):
    t = np.clip((x - a) / max(1e-6, b - a), 0, 1)
    return (t * t * (3 - 2 * t)).astype(np.float32)

def split_layers(src, depth):
    BH, BW = src.shape[:2]; thr = max(0.52, float(np.percentile(depth, 55)))
    alpha = cv2.GaussianBlur(_smoothstep(depth, thr - 0.04, thr + 0.10), (0, 0), 2)
    hole = cv2.dilate((alpha > 0.15).astype(np.uint8), np.ones((17, 17), np.uint8))
    cover = float(hole.mean())
    if cover < 0.02 or cover > 0.80: return None, None
    sw, sh = max(8, BW // 4), max(8, BH // 4)
    small = cv2.resize(src, (sw, sh), interpolation=cv2.INTER_AREA)
    hs = cv2.resize(hole, (sw, sh), interpolation=cv2.INTER_NEAREST)
    fill = cv2.inpaint(small, hs, 5, cv2.INPAINT_TELEA)
    fill = cv2.GaussianBlur(cv2.resize(fill, (BW, BH), interpolation=cv2.INTER_CUBIC), (0, 0), 2)
    m = cv2.GaussianBlur(hole.astype(np.float32), (0, 0), 4)[..., None]
    bg = (src.astype(np.float32) * (1 - m) + fill.astype(np.float32) * m).astype(np.uint8)
    return alpha.astype(np.float32), bg

def draw_speed_lines(W, H, num_lines=42, seed=0):
    rng = np.random.default_rng(seed); overlay = np.zeros((H, W), np.float32)
    cx, cy = W / 2, H * 0.48; angles = rng.uniform(0, 2 * math.pi, num_lines)
    for ang in angles:
        r_inner = rng.uniform(W * 0.22, W * 0.38)
        r_outer = r_inner + rng.uniform(W * 0.45, W * 0.75)
        x1 = int(cx + math.cos(ang) * r_inner); y1 = int(cy + math.sin(ang) * r_inner)
        x2 = int(cx + math.cos(ang) * r_outer); y2 = int(cy + math.sin(ang) * r_outer)
        cv2.line(overlay, (x1, y1), (x2, y2), 1.0, int(rng.integers(2, 6)), cv2.LINE_AA)
    return cv2.GaussianBlur(overlay, (3, 3), 0)

def default_fx(prompt, has_chars):
    p = (prompt or "").lower(); fx = ["clouds"]
    if any(k in p for k in ("punch", "kick", "fight", "blast", "attack", "action", "clash", "speed", "strike")):
        fx.extend(["speedlines", "shake", "impact"])
    if any(k in p for k in ("light", "glow", "sun", "energy", "lantern", "aura", "spark")):
        fx.append("rays")
    if has_chars and "speedlines" not in fx: fx.append("hair")
    return fx

def animate(image_path, out_path, seconds, fps=24, W=720, H=1280, seed=0, use_ai_depth=True, particles=36,
            env=None, speaker_idx=None, character_motion=True, camera=None, fx=None, layered=True):
    fx = list(fx) if fx is not None else ["clouds", "hair"]
    big = load_cover(image_path, W, H, 1.18)
    src = np.asarray(big).astype(np.uint8)
    BH, BW = src.shape[:2]; depth = get_depth(big, use_ai_depth)
    ox, oy = (BW - W) / 2.0, (BH - H) / 2.0
    d_win = depth[int(oy):int(oy) + H, int(ox):int(ox) + W]
    near = d_win - 0.5; yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)

    alpha, bg = split_layers(src, depth) if layered else (None, None)
    use_layers = alpha is not None
    rigs = build_rigs(find_characters(d_win), xx, yy, W, H) if character_motion else []
    wind = 1.0 if "hair" in fx else 0.0
    is_action = any(k in fx for k in ("speedlines", "shake", "impact"))

    N = max(2, int(round(seconds * fps)))
    cmd = ["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24",
           "-s", f"{W}x{H}", "-r", str(fps), "-i", "-", "-c:v", "libx264", "-crf", "17",
           "-preset", "veryfast", "-pix_fmt", "yuv420p", str(out_path)]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)

    for i in range(N):
        t = i / (N - 1); ts_ = i / fps
        zoom = (1.0 + 0.28 * t) if is_action else (1.0 + 0.12 * (0.5 - 0.5 * math.cos(math.pi * t)))
        pan = 0.0; tilt = 0.0
        if "shake" in fx and 0.30 < t < 0.85:
            pan += math.sin(i * 3.4) * 8.0 * (1.0 - t)
            tilt += math.cos(i * 4.1) * 6.0 * (1.0 - t)

        base_x = (xx - W / 2) / zoom + W / 2 + ox + pan
        base_y = (yy - H / 2) / zoom + H / 2 + oy + tilt
        mx = base_x - 0.03 * W * near; my = base_y
        if rigs and env is not None:
            ev = float(env[min(i, len(env) - 1)]) if len(env) else 0.0
            cdx, cdy = character_offsets(rigs, speaker_idx, ts_, ev, xx, yy, wind)
            mx += cdx; my += cdy

        if use_layers and not is_action:
            frame_fg = cv2.remap(src, mx, my, cv2.INTER_LINEAR).astype(np.float32)
            a_w = cv2.remap(alpha, mx, my, cv2.INTER_LINEAR)[..., None]
            frame_bg = cv2.remap(bg, base_x, base_y, cv2.INTER_LINEAR).astype(np.float32)
            frame = frame_fg * a_w + frame_bg * (1 - a_w)
        else:
            frame = cv2.remap(src, mx, my, cv2.INTER_LINEAR).astype(np.float32)

        if "impact" in fx and (N // 3 <= i <= N // 3 + 2):
            frame = 255.0 - frame
        if "speedlines" in fx and t > 0.20:
            lines = draw_speed_lines(W, H, num_lines=36, seed=seed + i)
            lines = lines[..., None] * (0.8 + 0.2 * math.sin(i * 1.5))
            frame = frame * (1.0 - lines * 0.75) + 255.0 * (lines * 0.75)

        proc.stdin.write(np.clip(frame, 0, 255).astype(np.uint8).tobytes())

    proc.stdin.close(); proc.wait()

def clip_to_scene(clip_path, out_path, seconds, fps=24, W=1280, H=720, keep_end=False):
    n = max(2, int(round(seconds * fps)))
    vf = f"scale={W}:{H}:force_original_aspect_ratio=increase:flags=lanczos,crop={W}:{H},unsharp=5:5:0.6:5:5:0.0"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(clip_path), "-vf", vf,
                    "-frames:v", str(n), "-c:v", "libx264", "-crf", "17", "-preset", "veryfast",
                    "-pix_fmt", "yuv420p", str(out_path)], check=True)
    return True
'''

# 7. Fixed cinematic_director.py (All shot types mapped)
FILES["story/v11/cinematic_director.py"] = '''"""Deterministic cinematic shot director and continuity-aware prompt builder."""
from __future__ import annotations
import json, re
from pathlib import Path

SHOT = {
 'wide': {'lens':'24mm wide cinema lens','framing':'wide establishing shot','move':'slow dolly forward'},
 'establishing': {'lens':'24mm wide cinema lens','framing':'wide establishing shot','move':'slow crane forward'},
 'medium': {'lens':'40mm cinema lens','framing':'medium two-shot or waist-up composition','move':'gentle lateral tracking'},
 'close': {'lens':'85mm portrait cinema lens','framing':'intimate facial close-up','move':'subtle slow push-in'},
 'extreme_close': {'lens':'100mm macro portrait lens','framing':'extreme close-up on expressive eyes','move':'almost imperceptible push-in'},
 'over_shoulder': {'lens':'50mm cinema lens','framing':'over-the-shoulder dialogue composition','move':'gentle controlled arc'},
 'low': {'lens':'28mm low-angle cinema lens','framing':'low-angle heroic composition','move':'slow rising crane'},
 'high': {'lens':'35mm high-angle cinema lens','framing':'high-angle emotional composition','move':'slow descending crane'},
 'detail': {'lens':'100mm macro lens','framing':'extreme close-up detail shot','move':'micro push-in'},
 'low_angle': {'lens':'24mm low-angle cinema lens','framing':'dramatic low-angle composition','move':'rising crane move'},
 'high_angle': {'lens':'35mm high-angle cinema lens','framing':'high-angle perspective','move':'descending crane move'},
 'silhouette': {'lens':'35mm cinema lens','framing':'backlit silhouette composition','move':'slow pull back'},
 'hero': {'lens':'28mm heroic cinema lens','framing':'heroic dynamic character framing','move':'dramatic push-in'},
 'tracking': {'lens':'35mm action lens','framing':'dynamic action tracking framing','move':'controlled tracking move'},
 'insert': {'lens':'85mm cinema lens','framing':'cinematic insert macro shot','move':'subtle drift'},
 'reveal': {'lens':'28mm cinema lens','framing':'dramatic reveal composition','move':'slow reveal crane'},
 'reaction': {'lens':'85mm portrait lens','framing':'intimate emotional reaction shot','move':'slow push-in'},
 'overhead': {'lens':'24mm wide lens','framing':'top-down overhead composition','move':'slow descending drift'},
 'dutch': {'lens':'35mm tilted lens','framing':'tilted dutch angle composition','move':'slow push-in'},
}

MOOD = {
 'calm':('soft diffused twilight light','cool teal shadows with warm peach highlights','quiet atmospheric depth'),
 'sad':('soft overcast key light and delicate rim light','muted blue shadows with restrained warm highlights','shallow depth of field and gentle atmosphere'),
 'warm':('golden-hour key light and warm rim light','amber highlights with soft cyan shadows','luminous atmospheric depth'),
 'tense':('directional backlight with controlled shadow','deep blue shadows and restrained amber accents','layered haze and suspenseful negative space'),
 'scared':('moonlit directional light with a narrow rim','cool blue palette with high-contrast highlights','deep atmospheric perspective'),
 'action':('dynamic directional key light','crisp contrast with controlled motion blur','strong foreground-background separation'),
 'wonder':('volumetric shafts of light','luminous pastel color with rich natural contrast','sparkling atmospheric depth'),
 'angry':('harder directional key light','deep warm shadows and sharp highlights','tight dramatic composition'),
 'hopeful':('soft warm dawn light','amber and gold tones with delicate cyan','luminous atmospheric glow'),
 'combat':('high-contrast directional flash','intense blue-violet shadows with searing highlights','dynamic motion blur and stark depth'),
}

def _text(sc): return ' '.join(str(sc.get(k,'')) for k in ('image_prompt','motion','narration','acting')).lower()

def _infer_shot(sc):
    s = str(sc.get('shot','medium')).lower().replace('-','_')
    if s in SHOT: return s
    t = _text(sc)
    if any(x in t for x in ('extreme close','eyes fill','eye close')): return 'extreme_close'
    if any(x in t for x in ('over the shoulder','over-shoulder')): return 'over_shoulder'
    if any(x in t for x in ('wide view','establishing','distant landscape')): return 'wide'
    if any(x in t for x in ('close-up','close up','face fills')): return 'close'
    return 'medium'

def _camera_move(sc, mood):
    cam = sc.get('camera') if isinstance(sc.get('camera'),dict) else {}
    raw = cam.get('move') or sc.get('camera_move')
    if raw: return str(raw)
    shot = _infer_shot(sc)
    if mood in ('action', 'combat'): return 'controlled dynamic tracking'
    return SHOT[shot]['move'] if mood != 'tense' else 'slow suspenseful push-in'

def direct_episode(ep, bible=None):
    bible = bible or {}; chars = bible.get('characters',{})
    rows = []; previous = []
    for i, sc in enumerate(ep.get('scenes',[]), 1):
        shot = _infer_shot(sc); mood = str(sc.get('mood') or 'calm').lower()
        light, palette, depth = MOOD.get(mood, MOOD['calm'])
        people = [x for x in sc.get('characters',[]) if x in chars]
        speaker = sc.get('speaker','narrator')
        move = _camera_move(sc, mood)
        continuity = [{'character':name, 'design_lock':chars.get(name,''), 'same_costume':True, 'same_hairstyle':True, 'same_face':True} for name in people]
        rows.append({
          'scene':i, 'beat':sc.get('beat','story_beat'), 'shot':shot, 'lens':SHOT[shot]['lens'], 'framing':SHOT[shot]['framing'],
          'camera_move':move, 'lighting':light, 'color_grade':palette, 'depth':depth, 'mood':mood, 'characters':people,
          'speaker':speaker, 'lip_sync_required':bool(speaker in people), 'acting':sc.get('acting') or sc.get('motion','natural grounded acting'),
          'dialogue':sc.get('narration',''), 'environment_prompt':sc.get('image_prompt',''),
          'continuity_from_previous': [n for n in people if n in previous],
          'character_locks':continuity, 'transition':sc.get('transition','cut' if i==1 else ('dissolve' if mood in ('sad','wonder','calm') else 'cut')),
          'transition_seconds':float(sc.get('transition_seconds',0.35))
        })
        previous = people
    return {'schema':'anime-studio-v11-cinematic-director-1','episode_id':ep.get('id','episode'),'fps':24,'scenes':rows}

def motion_prompt(row):
    return (f"{row['acting']}. {row['camera_move']}; {row['framing']}, {row['lens']}. "
      f"{row['lighting']}; {row['color_grade']}; {row['depth']}. "
      "Preserve exact character identity, facial proportions, hairstyle, costume, props and screen direction. "
      "Natural physically plausible motion, stable anatomy, no morphing, no flicker.")

def main():
    import argparse
    p=argparse.ArgumentParser();p.add_argument('episode');p.add_argument('--bible',default='story/series_bible.json');p.add_argument('--out',default='work/v11/cinematic_shot_plan.json');a=p.parse_args()
    ep=json.loads(Path(a.episode).read_text(encoding='utf-8')); bible=json.loads(Path(a.bible).read_text(encoding='utf-8'))
    result=direct_episode(ep,bible); dest=Path(a.out);dest.parent.mkdir(parents=True,exist_ok=True)
    dest.write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8')
    print(f"V11 shot plan: {len(result['scenes'])} scenes -> {dest}")

if __name__=='__main__': main()
'''

# 8. Fixed blender/render_anime_environment.py (Supports flyovers, metro, monuments, room)
FILES["blender/render_anime_environment.py"] = '''import bpy, math, random, argparse, json, os
from mathutils import Vector

p=argparse.ArgumentParser(); p.add_argument('--scene-json',required=True); p.add_argument('--scene-index',type=int,required=True); p.add_argument('--output',required=True); p.add_argument('--width',type=int,default=832); p.add_argument('--height',type=int,default=1216); p.add_argument('--seed',type=int,default=1); a=p.parse_args()
manifest=json.load(open(a.scene_json,encoding='utf8')); sc=next(x for x in manifest if int(x.get('idx',0))==a.scene_index); prompt=(sc.get('prompt','')+' '+sc.get('image_prompt','')).lower(); idx=int(sc.get('idx',1)); random.seed(a.seed+idx)

bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
for d in bpy.data.materials: bpy.data.materials.remove(d)
scene=bpy.context.scene

try: scene.render.engine='BLENDER_EEVEE_NEXT'
except: scene.render.engine='BLENDER_EEVEE'

try: scene.eevee.taa_render_samples=24
except Exception: pass
scene.render.resolution_x=a.width; scene.render.resolution_y=a.height; scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'; scene.render.film_transparent=False
scene.view_settings.view_transform='Standard'
try: scene.view_settings.look='Medium High Contrast'
except: pass
scene.view_settings.exposure=0; scene.view_settings.gamma=1

def mat(name,color,metal=0,rough=.75,emission=0):
 m=bpy.data.materials.new(name); m.diffuse_color=(*color,1); m.use_nodes=True
 bs=m.node_tree.nodes.get('Principled BSDF')
 if bs:
  bs.inputs['Base Color'].default_value=(*color,1)
  bs.inputs['Metallic'].default_value=metal
  bs.inputs['Roughness'].default_value=rough
  if emission:
   try:
    bs.inputs['Emission Color'].default_value=(*color,1)
    bs.inputs['Emission Strength'].default_value=emission
   except: pass
 return m

sky=mat('peach sky',(0.85,.48,.42),rough=1)
ground=mat('asphalt',(.16,.18,.22))
concrete=mat('pillar concrete',(.52,.53,.55))
wall=mat('room plaster',(.85,.78,.70))
wood=mat('desk wood',(.35,.20,.12),rough=.4)
glass=mat('window glass',(.12,.24,.36),metal=.25,rough=.15)
rail=mat('metal frame',(.28,.32,.36),metal=.8,rough=.25)
gold=mat('magical gold',(1,.72,.28),emission=2.2)

world=bpy.data.worlds.new('anime dusk sky') if not bpy.data.worlds else bpy.data.worlds[0]
scene.world=world; world.use_nodes=True
world.node_tree.nodes['Background'].inputs[0].default_value=(.24,.28,.42,1)
world.node_tree.nodes['Background'].inputs[1].default_value=.75

def cube(name,loc,scale,ma,bevel=0):
 bpy.ops.mesh.primitive_cube_add(size=1, location=loc); o=bpy.context.object; o.name=name; o.dimensions=scale
 bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); o.data.materials.append(ma)
 if bevel:
  mod=o.modifiers.new('soft edges','BEVEL'); mod.width=bevel; mod.segments=2
  o.modifiers.new('weighted normals','WEIGHTED_NORMAL')
 return o

def uv(name,loc,scale,ma):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=8,radius=1,location=loc)
 o=bpy.context.object; o.name=name; o.scale=scale; o.data.materials.append(ma); return o

def cyl(name,loc,r,depth,ma,vertices=16):
 bpy.ops.mesh.primitive_cylinder_add(vertices=vertices,radius=r,depth=depth,location=loc)
 o=bpy.context.object; o.name=name; o.data.materials.append(ma); return o

railway=any(x in prompt for x in ['railway','platform','train','station','rail','metro'])
flyover=any(x in prompt for x in ['flyover','underpass','bridge','puddle','rainy'])
temple=any(x in prompt for x in ['lotus temple','qutub minar','monument','temple'])
sea=any(x in prompt for x in ['sea','ocean','coast','seaside','beach','shore'])
interior=any(x in prompt for x in ['interior','room','inside','bedroom','desk','lantern','phone'])
forest=any(x in prompt for x in ['forest','wood','tree','mountain','hill'])

cube('ground',(0,0,-.35),(120,120,.7),ground)
uv('sun',(0,30,14),(5.0,.5,5.0),gold)
cloudmat=mat('soft cloud',(.86,.82,.88),rough=1)
for j in range(16):
 x=random.uniform(-30,30); y=random.uniform(20,40); z=random.uniform(9,22)
 for k in range(random.randint(2,4)):
  uv('cloud',(x+k*2.2,y,z+random.uniform(-.4,.4)),(random.uniform(2,4),1.2,random.uniform(.8,1.6)),cloudmat)

if flyover:
 cube('flyover deck',(0,6,8.5),(32,70,1.8),concrete,.15)
 for y in [-18,0,18,36]:
  cube(f'pillar_l_{y}',(-7,y,4.0),(2.4,3.2,8.0),concrete,.1)
  cube(f'pillar_r_{y}',(7,y,4.0),(2.4,3.2,8.0),concrete,.1)
 cube('wet asphalt',(0,6,.05),(40,80,.1),mat('wet road',(.09,.11,.15),metal=.5,rough=.15))
 cube('road puddle',(1,2,.12),(7,9,.02),mat('puddle',(.04,.07,.11),metal=.9,rough=.04))

elif temple:
 uv('temple dome',(0,16,6),(11,11,13),mat('white marble',(.95,.94,.92),rough=.35))
 for angle in [0, 45, 90, 135, 180, 225, 270, 315]:
  rad=math.radians(angle)
  cube(f'petal_{angle}',(math.cos(rad)*7.5,16+math.sin(rad)*7.5,5),(2.6,2.6,9.5),mat('marble petal',(.97,.96,.94),rough=.3),.25)
 cyl('monument tower',(14,20,9),1.8,20,mat('red sandstone',(.62,.29,.23),rough=.75),16)

elif railway:
 cube('metro platform',(0,3,.2),(16,50,.5),concrete,.1)
 cube('tactile line',(-2,3,.46),(.6,48,.04),gold)
 for x in [-4.5,4.5]:
  cube(f'track_{x}',(x,-8,.15),(.2,50,.2),rail)
 cube('metro canopy',(0,6,6.5),(18,24,.3),rail)
 for y in [-8,4,16]:
  cyl(f'metro_pillar_{y}',(-6,y,3.2),.2,6.4,rail)
  cyl(f'metro_pillar_r_{y}',(6,y,3.2),.2,6.4,rail)

elif interior:
 cube('room back wall',(0,9,5),(20,.5,10),wall)
 cube('room side wall',(-9,0,5),(.5,18,10),wall)
 cube('room window',(-8.8,1,5.5),(.1,4.5,4.0),glass)
 cube('study desk',(0,5,2.4),(7.5,3.8,1.6),wood,.08)
 cyl('lantern base',(0,4.8,3.4),.45,.4,rail)
 uv('lantern glass',(0,4.8,4.1),(.4,.4,.6),glass)
 uv('lantern flame',(0,4.8,4.1),(.18,.18,.28),gold)

else:
 for side in [-1,1]:
  for j in range(6):
   x=side*(9+j*4.8); y=11+j*3.5; h=random.uniform(6,14); w=random.uniform(4,6)
   cube('building',(x,y,h/2),(w,random.uniform(4,7),h),wall,.12)
   cube('roof',(x,y,h+.18),(w+.6,random.uniform(4.5,7.5),.45),rail,.08)

ld=bpy.data.lights.new('sunset sun','SUN'); lo=bpy.data.objects.new('sunset sun',ld)
scene.collection.objects.link(lo); lo.rotation_euler=(math.radians(28),math.radians(-22),math.radians(-25)); ld.energy=2.6
area=bpy.data.lights.new('sky fill','AREA'); ao=bpy.data.objects.new('sky fill',area)
scene.collection.objects.link(ao); ao.location=(-8,-10,14); area.energy=1600; area.shape='DISK'; area.size=12

camd=bpy.data.cameras.new('cinematic camera'); cam=bpy.data.objects.new('cinematic camera',camd)
scene.collection.objects.link(cam); scene.camera=cam
if interior: cam.location=(0,-4,4.2); target=(0,5,3.6); camd.lens=50
elif flyover: cam.location=(0,-18,3.5); target=(0,6,4.0); camd.lens=32
elif temple: cam.location=(0,-20,4.5); target=(0,12,7.0); camd.lens=28
elif railway: cam.location=(0,-16,3.4); target=(0,6,2.8); camd.lens=38
else: cam.location=(0,-22,5.0); target=(0,8,4.0); camd.lens=35

cam.rotation_euler=(Vector(target)-cam.location).to_track_quat('-Z','Y').to_euler()
camd.sensor_fit='AUTO'

scene.use_nodes=True; nt=scene.node_tree; nt.nodes.clear()
rl=nt.nodes.new('CompositorNodeRLayers'); glare=nt.nodes.new('CompositorNodeGlare')
glare.glare_type='FOG_GLOW'; glare.threshold=1.5; glare.quality='MEDIUM'
comp=nt.nodes.new('CompositorNodeComposite')
nt.links.new(rl.outputs['Image'],glare.inputs['Image'])
nt.links.new(glare.outputs['Image'],comp.inputs['Image'])

scene.render.filepath=a.output
bpy.ops.render.render(write_still=True)
print('3D_ENV_RENDER_OK',a.output)
'''

# 9. make_zip.py utility
FILES["tools/make_zip.py"] = '''#!/usr/bin/env python3
import os, zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT_ZIP = ROOT.parent / "anime-studio-v11-2-1-action-fixed.zip"

EXCLUDE_DIRS = {".git", "__pycache__", "work", ".anime_tmp"}
EXCLUDE_EXTS = {".pyc", ".mp4", ".wav", ".fx.mp3"}

def package():
    with zipfile.ZipFile(OUT_ZIP, "w", zipfile.ZIP_DEFLATED) as zf:
        for foldername, subfolders, filenames in os.walk(ROOT):
            subfolders[:] = [d for d in subfolders if d not in EXCLUDE_DIRS and not d.startswith(".")]
            for filename in filenames:
                filepath = Path(foldername) / filename
                if filepath.suffix in EXCLUDE_EXTS: continue
                arcname = filepath.relative_to(ROOT.parent)
                zf.write(filepath, arcname)
    print(f"SUCCESS: Created {OUT_ZIP} ({OUT_ZIP.stat().st_size / (1024*1024):.2f} MB)")

if __name__ == "__main__": package()
'''

def write_and_zip():
    print("Extracting and writing all updated project files...")
    BASE_DIR.mkdir(parents=True, exist_ok=True)
    
    # Write all tracked files
    for rel_path, content in FILES.items():
        dest = BASE_DIR / rel_path
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_text(content, encoding="utf-8")
        print(f"  [written] {rel_path}")

    # Build clean ZIP
    print(f"\nCompressing into {ZIP_NAME}...")
    with zipfile.ZipFile(ZIP_NAME, "w", zipfile.ZIP_DEFLATED) as zf:
        for root, dirs, files in os.walk(BASE_DIR):
            for file in files:
                p = Path(root) / file
                arc = p.relative_to(BASE_DIR.parent)
                zf.write(p, arc)
                
    zip_size = Path(ZIP_NAME).stat().st_size / (1024 * 1024)
    print(f"\n✅ COMPLETE! {ZIP_NAME} successfully created ({zip_size:.2f} MB)")
    print("\nNext step: Run 'python tools/preflight_full.py --kind teaser --episode story/teaser/t01.json'")

if __name__ == "__main__":
    write_and_zip()
