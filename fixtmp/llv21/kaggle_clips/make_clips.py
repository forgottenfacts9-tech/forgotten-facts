"""
Runs on Kaggle (GPU + Internet). Turns every image in the attached dataset into
short AI-animated clips (image-to-video) with the open LTX-Video model.
Output: /kaggle/working/clips/*.mp4   (main.py loops them, adds FX + sound)

Optional: put a motion_prompts.json in the dataset, e.g.
  {"my_monster": "the big eyes blink slowly, the tongue sways, the six arms drift"}
(key = image file name without extension). Otherwise built-in prompts are used.

Env (edit below or set in the notebook): CLIPS_PER_IMAGE, STEPS, MAX_MINUTES.
"""
import gc
import glob
import json
import os
import random
import subprocess
import sys
import time
import traceback
from pathlib import Path

os.environ.setdefault("PYTORCH_CUDA_ALLOC_CONF", "expandable_segments:True")

CLIPS_PER_IMAGE = int(os.getenv("CLIPS_PER_IMAGE", "1"))
MAX_IMAGES = int(os.getenv("MAX_IMAGES", "1"))
STEPS = int(os.getenv("STEPS", "40"))
MAX_MINUTES = int(os.getenv("MAX_MINUTES", "300"))       # stop starting new clips after this
# 480x832x169 needs ~17 GB for attention alone and ALWAYS runs out of memory on Kaggle T4 (15 GB).
# The loop master needs >= 84 source frames (it stretches the cycle to 7 s), so every size below keeps >= 89.
# Sizes: multiples of 32; frames = 8k+1. The first size that fits in GPU memory is used.
LADDER = [(352, 640, 97), (320, 576, 97), (288, 512, 89), (256, 448, 89)]
W, H, FRAMES = LADDER[0]
FPS = 24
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
sh("pip install -q 'diffusers>=0.33,<1.0' 'transformers>=4.44,<5' 'accelerate>=0.33' sentencepiece imageio imageio-ffmpeg protobuf")

import torch                                              # noqa: E402
from PIL import Image                                     # noqa: E402
from diffusers import LTXImageToVideoPipeline             # noqa: E402
from diffusers.utils import export_to_video               # noqa: E402

DEFAULT_PROMPTS = [
    "Create ONE complete seven-second cyclic idle-motion cycle. At the final moment, every moving part must return to the exact starting pose and phase: torso sway completes one full cycle, arms and tentacles return to their starting angles, pupils return to their starting direction, eyelids complete a full blink cycle, particles return to their initial positions. Locked tripod camera, fixed framing, fixed background, constant lighting. No one-way travel, no scene cuts, no camera motion, no new objects appearing. Slow periodic motion with matching start/end pose and velocity.",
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
random.shuffle(imgs)
imgs = imgs[:MAX_IMAGES]
print(f"selected {len(imgs)} image(s) for at most one daily clip", flush=True)
if not imgs:
    sys.exit("No images found in the attached dataset.")

prompts = {}
for f in glob.glob("/kaggle/input/**/motion_prompts.json", recursive=True):
    try:
        prompts.update(json.loads(Path(f).read_text(encoding="utf-8")))
    except Exception as e:                                # noqa: BLE001
        print("motion_prompts.json unreadable:", e)

if not torch.cuda.is_available():
    sys.exit("Kaggle GPU is not available. Enable GPU in the kernel settings and retry.")

dtype = torch.bfloat16 if (torch.cuda.is_available() and torch.cuda.is_bf16_supported()) else torch.float16
print("dtype:", dtype, flush=True)
pipe = LTXImageToVideoPipeline.from_pretrained(MODEL, torch_dtype=dtype)
pipe.enable_model_cpu_offload()                           # fits 16 GB GPUs (slower)
try:
    pipe.vae.enable_tiling()
except Exception:                                         # noqa: BLE001
    pass


def fit_image(path, W=W, H=H):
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
    for k in range(CLIPS_PER_IMAGE):
        if (time.time() - START) / 60 > MAX_MINUTES:
            print("time budget reached, stopping", flush=True)
            break
        prompt = prompts.get(stem) or DEFAULT_PROMPTS[(len(stem) + k) % len(DEFAULT_PROMPTS)]
        seed = random.randint(0, 10**6)
        outfile = OUT / f"{stem}_{k + 1}_{seed}.mp4"
        print(f"== {stem} clip {k + 1}/{CLIPS_PER_IMAGE} seed={seed}", flush=True)
        saved = False
        for (w, h, nf) in LADDER:
            try:
                img = fit_image(path, w, h)
                gen = torch.Generator("cuda").manual_seed(seed)
                res = pipe(image=img, prompt=prompt, negative_prompt=NEGATIVE, width=w, height=h,
                           num_frames=nf, num_inference_steps=STEPS, generator=gen)
                export_to_video(res.frames[0], str(outfile), fps=FPS)
                made += 1
                saved = True
                print("saved", outfile, f"({w}x{h}, {nf} frames)", flush=True)
                break
            except torch.OutOfMemoryError:
                print(f"OUT OF MEMORY at {w}x{h}x{nf} - trying smaller settings", flush=True)
                gc.collect()
                torch.cuda.empty_cache()
            except Exception:                             # noqa: BLE001
                traceback.print_exc()
                torch.cuda.empty_cache()
                break
        if not saved:
            print(f"clip failed: {stem} #{k + 1}", flush=True)

print(f"done: {made} clip(s) in {OUT}", flush=True)
if made == 0:
    sys.exit("No clip was created - see the log above.")
