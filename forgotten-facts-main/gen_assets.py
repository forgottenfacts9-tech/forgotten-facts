"""
Runs on Kaggle GPU. Builds three things from a queue JSON file:
  output/bg/scene_XX.png    SDXL background
  output/voice/scene_XX.mp3 TTS voice (gTTS)
  output/music.wav          MusicGen background music

Usage:  python gen_assets.py queue/001.json
Failure policy:
  - backgrounds: non-fatal (make.py falls back to a flat color)
  - music:       non-fatal (make.py falls back to assets/music/ambient.wav). MusicGen only runs when
                 ALLOW_NONCOMMERCIAL_MUSICGEN=1, so music_prompt is ignored otherwise.
  - voice:       fatal (a video without narration is never produced silently)
"""
import json
import sys
import os
from pathlib import Path

ROOT = Path(__file__).parent
OUT_ROOT = ROOT / "output"
OUT = OUT_ROOT
STYLE_SUFFIX = "minimal 2D illustration, flat colors, clean composition, no characters, no people, no text"
NEGATIVE = ("character, person, people, human, face, text, watermark, signature, blurry, "
            "low quality, extra limbs, deformed")
BG_W, BG_H = 1344, 768


def gen_backgrounds(scenes, width, height):
    import torch
    from diffusers import StableDiffusionXLPipeline
    pipe = StableDiffusionXLPipeline.from_pretrained(
        "stabilityai/stable-diffusion-xl-base-1.0",
        torch_dtype=torch.float16, variant="fp16", use_safetensors=True,
    ).to("cuda")
    pipe.set_progress_bar_config(disable=True)
    (OUT / "bg").mkdir(parents=True, exist_ok=True)
    for i, s in enumerate(scenes):
        target = OUT / "bg" / f"scene_{i:02d}.png"
        if target.exists():
            try:
                from PIL import Image
                if Image.open(target).size == (width, height):
                    continue
            except Exception:
                pass
            target.unlink(missing_ok=True)
        prompt = f"{s['bg']}, {STYLE_SUFFIX}"
        img = pipe(prompt=prompt, negative_prompt=NEGATIVE,
                   width=width, height=height, num_inference_steps=30, guidance_scale=7.0).images[0]
        img.save(target)
        print("Background:", target.name)
    del pipe
    torch.cuda.empty_cache()


def gen_voices(scenes, lang):
    from gtts import gTTS
    (OUT / "voice").mkdir(parents=True, exist_ok=True)
    for i, s in enumerate(scenes):
        text = s.get("voice", "").strip()
        if not text:
            continue
        target = OUT / "voice" / f"scene_{i:02d}.mp3"
        if target.exists() and target.stat().st_size > 0:
            continue
        target.unlink(missing_ok=True)
        gTTS(text=text, lang=s.get("lang", lang), slow=False).save(str(target))
        print("Voice:", target.name)


def gen_music(prompt, seconds):
    if os.environ.get("ALLOW_NONCOMMERCIAL_MUSICGEN") != "1":
        print("MusicGen skipped: its weights are non-commercial; add a properly licensed output/<job>/music.wav instead.")
        return
    import torch
    import scipy.io.wavfile as wavfile
    from transformers import AutoProcessor, MusicgenForConditionalGeneration
    target = OUT / "music.wav"
    if target.exists():
        return
    proc = AutoProcessor.from_pretrained("facebook/musicgen-small")
    model = MusicgenForConditionalGeneration.from_pretrained("facebook/musicgen-small").to("cuda")
    inputs = proc(text=[prompt], padding=True, return_tensors="pt").to("cuda")
    # About 50 tokens per second; generate a little extra, then trim in ffmpeg
    tokens = int(min(seconds + 5, 30) * 50)
    audio = model.generate(**inputs, do_sample=True, guidance_scale=3, max_new_tokens=tokens)
    rate = model.config.audio_encoder.sampling_rate
    wavfile.write(str(target), rate, audio[0, 0].cpu().numpy())
    print("Music:", target.name)


def background_dimensions(data):
    aspect = data.get("aspect", "16:9")
    if aspect in ("9:16", "vertical", "shorts", "reels"):
        return 768, 1344
    if aspect != "16:9":
        raise ValueError("aspect must be '16:9' or '9:16'")
    return 1344, 768

def main(json_path):
    global OUT
    script = Path(json_path).resolve()
    data = json.loads(script.read_text(encoding="utf-8"))
    OUT = OUT_ROOT / script.stem
    (OUT / "bg").mkdir(parents=True, exist_ok=True)
    (OUT / "voice").mkdir(parents=True, exist_ok=True)
    scenes = data["scenes"]
    total = sum(float(s["sec"]) for s in scenes)
    lang = data.get("lang", "en")
    bg_width, bg_height = background_dimensions(data)
    steps = [
        ("backgrounds", lambda: gen_backgrounds(scenes, bg_width, bg_height)),
        ("voice", lambda: gen_voices(scenes, lang)),
        ("music", lambda: gen_music(data.get("music_prompt", "cinematic"), total)),
    ]
    for name, fn in steps:
        try:
            fn()
        except Exception as e:  # noqa: BLE001
            if name == "voice":
                raise RuntimeError(f"Voice generation failed; refusing to render without narration: {e}") from e
            print(f"Warning: {name} failed: {e}. The fallback will be used.")


if __name__ == "__main__":
    main(sys.argv[1])
