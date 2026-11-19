"""
Runs on Kaggle (GPU + Internet). Turns every image in the attached dataset into
short AI-animated clips (image-to-video) with the open LTX-Video model.
Output: /kaggle/working/clips/*.mp4   (main.py loops them, adds FX + sound)

Optional: put a motion_prompts.json in the dataset, e.g.
  {"my_monster": "the big eyes blink slowly, the tongue sways, the six arms drift"}
(key = image file name without extension). Otherwise built-in prompts are used.

Env (edit below or set in the notebook): CLIPS_PER_IMAGE, STEPS, MAX_MINUTES.
"""
import glob
import json
import os
import random
import subprocess
import sys
import time
import traceback
from pathlib import Path

CLIPS_PER_IMAGE = int(os.getenv("CLIPS_PER_IMAGE", "2"))
STEPS = int(os.getenv("STEPS", "40"))
MAX_MINUTES = int(os.getenv("MAX_MINUTES", "300"))       # stop starting new clips after this
W, H, FRAMES, FPS = 480, 832, 97, 24                     # W,H multiples of 32; FRAMES = 8k+1 (~4 s)
MODEL = "Lightricks/LTX-Video"

OUT = Path("/kaggle/working/clips")
OUT.mkdir(parents=True, exist_ok=True)
START = time.time()


def sh(cmd, check=True):
    print("$", cmd, flush=True)
    rc = subprocess.run(cmd, shell=True).returncode
    if check and rc != 0:
        sys.exit(rc)
    return rc


sh("nvidia-smi -L", check=False)
sh("pip install -q -U diffusers transformers accelerate sentencepiece imageio imageio-ffmpeg protobuf")

import torch                                              # noqa: E402
from PIL import Image                                     # noqa: E402
from diffusers import LTXImageToVideoPipeline             # noqa: E402
from diffusers.utils import export_to_video               # noqa: E402

DEFAULT_PROMPTS = [
    "The creature's huge eyes blink slowly and look around, its tongue sways gently, "
    "its many arms drift in a slow hypnotic rhythm, small objects float and bob in the air, "
    "colors shimmer softly. The camera stays still. Smooth, steady, seamless looping motion.",
    "The character breathes slowly, its mouth opens and closes slightly, eyes shift toward "
    "the camera, tiny glowing details pulse with light, dripping liquid moves slowly, "
    "floating ornaments orbit gently. Static camera, smooth cinematic motion.",
    "A slow, eerie, cute-creepy idle animation: the body sways left and right, the arms wave "
    "softly, the eyes blink, the background lights twinkle and drift. Static camera, "
    "stable shapes, no sudden changes.",
]
NEGATIVE = ("worst quality, inconsistent motion, blurry, jittery, distorted, deformed, "
            "watermark, text, subtitles, fast camera movement, scene cut")

imgs = []
for ext in ("png", "jpg", "jpeg", "webp"):
    imgs += glob.glob(f"/kaggle/input/**/*.{ext}", recursive=True)
imgs = sorted(set(imgs))
print(f"found {len(imgs)} image(s)", flush=True)
if not imgs:
    sys.exit("No images found in the attached dataset.")

prompts = {}
for f in glob.glob("/kaggle/input/**/motion_prompts.json", recursive=True):
    try:
        prompts.update(json.loads(Path(f).read_text(encoding="utf-8")))
    except Exception as e:                                # noqa: BLE001
        print("motion_prompts.json unreadable:", e)

dtype = torch.bfloat16 if (torch.cuda.is_available() and torch.cuda.is_bf16_supported()) else torch.float16
print("dtype:", dtype, flush=True)
pipe = LTXImageToVideoPipeline.from_pretrained(MODEL, torch_dtype=dtype)
pipe.enable_model_cpu_offload()                           # fits 16 GB GPUs (slower)
try:
    pipe.vae.enable_tiling()
except Exception:                                         # noqa: BLE001
    pass


def fit_image(path):
    im = Image.open(path).convert("RGB")
    tw, th = W / H, im.width / im.height
    if th > tw:                                           # too wide -> crop sides
        nw = int(im.height * tw)
        x0 = (im.width - nw) // 2
        im = im.crop((x0, 0, x0 + nw, im.height))
    else:                                                 # too tall -> crop top/bottom
        nh = int(im.width / tw)
        y0 = (im.height - nh) // 2
        im = im.crop((0, y0, im.width, y0 + nh))
    return im.resize((W, H), Image.LANCZOS)


made = 0
for path in imgs:
    stem = Path(path).stem
    img = fit_image(path)
    for k in range(CLIPS_PER_IMAGE):
        if (time.time() - START) / 60 > MAX_MINUTES:
            print("time budget reached, stopping", flush=True)
            break
        prompt = prompts.get(stem) or DEFAULT_PROMPTS[(len(stem) + k) % len(DEFAULT_PROMPTS)]
        seed = random.randint(0, 10**6)
        outfile = OUT / f"{stem}_{k + 1}_{seed}.mp4"
        print(f"== {stem} clip {k + 1}/{CLIPS_PER_IMAGE} seed={seed}", flush=True)
        try:
            gen = torch.Generator("cuda").manual_seed(seed)
            res = pipe(image=img, prompt=prompt, negative_prompt=NEGATIVE, width=W, height=H,
                       num_frames=FRAMES, num_inference_steps=STEPS, generator=gen)
            export_to_video(res.frames[0], str(outfile), fps=FPS)
            made += 1
            print("saved", outfile, flush=True)
        except Exception:                                 # noqa: BLE001
            traceback.print_exc()
            torch.cuda.empty_cache()

print(f"done: {made} clip(s) in {OUT}", flush=True)
if made == 0:
    sys.exit("No clip was created - see the log above.")
