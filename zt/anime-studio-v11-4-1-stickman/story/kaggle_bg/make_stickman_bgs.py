"""
Runs on Kaggle (GPU + Internet). One CHARACTER-FREE background per stickman scene, using the same open-weight SDXL anime
model as the Anime mode (story/kaggle/make_story_images.py) - but without Blender, LoRA or video stages, so it is fast and cheap.
The workflow replaces the __PLACEHOLDERS__ below. Output: /kaggle/working/bg/scene_01.png, scene_02.png, ...
"""
import gc
import json
import os
import shutil
import subprocess
import sys
import time
import traceback
from pathlib import Path

JOBS = json.loads(r'''__JOBS_JSON__''')          # [{"prompt": "...", "idxs": [1, 4]}, ...]  scenes in "idxs" share one image
NEGATIVE = r'''__NEGATIVE__'''
BASE_SEED = int("__SEED__")
W, H = int("__W__"), int("__H__")
STEPS, CFG = 28, 6.5
MODEL_ID = os.getenv("MODEL_ID", "cagliostrolab/animagine-xl-3.1")
OUT = Path("/kaggle/working/bg")
OUT.mkdir(parents=True, exist_ok=True)


def sh(cmd):
    print("$", cmd, flush=True)
    rc = subprocess.run(cmd, shell=True).returncode
    if rc != 0:
        sys.exit(rc)


sh("nvidia-smi -L || true")
sh("pip install --no-cache-dir -q -U diffusers transformers accelerate safetensors")

import torch  # noqa: E402
from diffusers import AutoencoderKL, EulerAncestralDiscreteScheduler, StableDiffusionXLPipeline  # noqa: E402

print("loading", MODEL_ID, flush=True)
vae = AutoencoderKL.from_pretrained("madebyollin/sdxl-vae-fp16-fix", torch_dtype=torch.float16)
pipe = StableDiffusionXLPipeline.from_pretrained(MODEL_ID, vae=vae, torch_dtype=torch.float16, use_safetensors=True)
pipe.scheduler = EulerAncestralDiscreteScheduler.from_config(pipe.scheduler.config)
try:
    pipe.to("cuda")
except Exception:                                    # noqa: BLE001
    pipe.enable_model_cpu_offload()
try:
    pipe.enable_vae_tiling()
except Exception:                                    # noqa: BLE001
    pass

made, t0 = 0, time.time()
for n, job in enumerate(JOBS, 1):
    first = int(job["idxs"][0])
    target = OUT / f"scene_{first:02d}.png"
    print(f"== background {n}/{len(JOBS)} for scenes {job['idxs']}", flush=True)
    for attempt in range(3):
        try:
            gen = torch.Generator("cuda").manual_seed(BASE_SEED + first + attempt * 1000)
            img = pipe(prompt=job["prompt"], negative_prompt=NEGATIVE, width=W, height=H,
                       num_inference_steps=STEPS, guidance_scale=CFG, generator=gen).images[0]
            img.save(target)
            for other in job["idxs"][1:]:            # identical scenes share one image
                shutil.copyfile(target, OUT / f"scene_{int(other):02d}.png")
            made += 1
            print("saved", target, f"({(time.time() - t0) / 60:.1f} min)", flush=True)
            break
        except torch.OutOfMemoryError:
            print("OUT OF MEMORY, retrying", flush=True)
            gc.collect()
            torch.cuda.empty_cache()
        except Exception:                            # noqa: BLE001
            traceback.print_exc()
            torch.cuda.empty_cache()
            break

print(f"done: {made}/{len(JOBS)} backgrounds", flush=True)
if made < len(JOBS):
    sys.exit("Some backgrounds are missing - see the log above.")
