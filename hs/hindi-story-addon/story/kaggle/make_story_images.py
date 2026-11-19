"""
Runs on Kaggle (GPU + Internet). One anime-style image per story scene (open-weight SDXL anime model).
The workflow replaces the __PLACEHOLDERS__ below with the prompts of the chosen episode.
Output: /kaggle/working/images/scene_01.png, scene_02.png, ...
"""
import gc
import json
import os
import subprocess
import sys
import time
import traceback
from pathlib import Path

SCENES = json.loads(r'''__SCENES_JSON__''')          # [{"idx": 1, "prompt": "..."}, ...]
NEGATIVE = r'''__NEGATIVE__'''
BASE_SEED = int("__SEED__")
MODEL_ID = os.getenv("MODEL_ID", "cagliostrolab/animagine-xl-3.1")   # change here if you prefer another model
W, H, STEPS, CFG = 832, 1216, 28, 6.5
OUT = Path("/kaggle/working/images")
OUT.mkdir(parents=True, exist_ok=True)


def sh(cmd, check=True):
    print("$", cmd, flush=True)
    rc = subprocess.run(cmd, shell=True).returncode
    if check and rc != 0:
        sys.exit(rc)
    return rc


sh("nvidia-smi -L", check=False)
sh("pip install -q -U diffusers transformers accelerate safetensors")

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
for sc in SCENES:
    idx = int(sc["idx"])
    outfile = OUT / f"scene_{idx:02d}.png"
    print(f"== scene {idx}/{len(SCENES)}", flush=True)
    for attempt in range(2):
        try:
            gen = torch.Generator("cuda").manual_seed(BASE_SEED + idx + attempt * 1000)
            img = pipe(prompt=sc["prompt"], negative_prompt=NEGATIVE, width=W, height=H,
                       num_inference_steps=STEPS, guidance_scale=CFG, generator=gen).images[0]
            img.save(outfile)
            made += 1
            print("saved", outfile, f"({(time.time() - t0) / 60:.1f} min)", flush=True)
            break
        except torch.OutOfMemoryError:
            print("OUT OF MEMORY, retrying", flush=True)
            gc.collect()
            torch.cuda.empty_cache()
        except Exception:                            # noqa: BLE001
            traceback.print_exc()
            torch.cuda.empty_cache()
            break

print(f"done: {made}/{len(SCENES)} images", flush=True)
if made < len(SCENES):
    sys.exit("Some images are missing - see the log above.")
