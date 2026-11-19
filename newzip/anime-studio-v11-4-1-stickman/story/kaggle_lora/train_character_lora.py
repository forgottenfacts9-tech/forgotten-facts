"""
Runs on Kaggle (GPU + Internet): trains a small character LoRA for the SDXL anime model.
The 'Train Character LoRA' workflow fills in the __PLACEHOLDERS__ below.
Pictures: 8-20 user-approved reference images (private Kaggle dataset 'lora-refs-<character>').
Synthetic fallback is deliberately disabled: identity LoRAs must be trained from approved references.
Output: /kaggle/working/<character>.safetensors + three validation images.
"""
import gc
import json
import os
import shutil
import subprocess
import sys
import traceback
import urllib.request
from pathlib import Path

CHAR = "__CHAR_KEY__"
DESC = r'''__CHAR_DESC__'''
STYLE = r'''__STYLE__'''
NEGATIVE = r'''__NEGATIVE__'''
TRIGGER = "__TRIGGER__"
STEPS = int("__STEPS__")
HAVE_REFS = "__HAVE_REFS__" == "1"
MODEL_ID = os.getenv("MODEL_ID", "cagliostrolab/animagine-xl-3.1")
VAE_ID = "madebyollin/sdxl-vae-fp16-fix"
SEED = 1234
WORK = Path("/kaggle/working")
DS = WORK / "train_ds"
LORA_DIR = WORK / "lora_out"
CAPTION = f"{TRIGGER}, {DESC}"


def sh(cmd, check=True):
    print("$", cmd, flush=True)
    rc = subprocess.run(cmd, shell=True).returncode
    if check and rc != 0:
        sys.exit(rc)
    return rc


sh("nvidia-smi -L", check=False)
# the training example script needs the matching diffusers version, so take both from the same place
sh("pip install -q git+https://github.com/huggingface/diffusers")
sh("pip install -q -U transformers accelerate peft datasets safetensors tensorboard")

import torch  # noqa: E402
from PIL import Image  # noqa: E402

DS.mkdir(parents=True, exist_ok=True)
rows = []


def add_image(img, name):
    img.save(DS / name)
    rows.append({"file_name": name, "text": CAPTION})


def square_variants(img):
    """Portrait/landscape picture -> padded full picture + a square crop of the most important part (top for portrait)."""
    img = img.convert("RGB")
    w, h = img.size
    s = max(w, h)
    pad = Image.new("RGB", (s, s), tuple(int(v) for v in img.resize((1, 1)).getpixel((0, 0))))
    pad.paste(img, ((s - w) // 2, (s - h) // 2))
    m = min(w, h)
    top = 0
    left = (w - m) // 2
    crop = img.crop((left, top, left + m, top + m))
    return [pad.resize((1024, 1024), Image.LANCZOS), crop.resize((1024, 1024), Image.LANCZOS)]


# ---------------------------------------------------------------- 1) the training pictures
refs = []
if HAVE_REFS:
    refs = sorted(p for p in Path("/kaggle/input").rglob("*")
                  if p.suffix.lower() in (".png", ".jpg", ".jpeg") and ("lora-refs-" + CHAR) in str(p))
print(f"{len(refs)} reference pictures found for {CHAR}", flush=True)
MIN_REFS = 8
MAX_REFS = 20
if len(refs) > MAX_REFS:
    raise SystemExit(f"Too many reference images for {CHAR}: found {len(refs)}, maximum {MAX_REFS}. Curate the best 8-20 images.")
if len(refs) < MIN_REFS:
    raise SystemExit(
        f"Not enough real reference images for {CHAR}: found {len(refs)}, need at least {MIN_REFS}. "
        f"Add 8-20 approved images to story/lora_refs/{CHAR}/ and rerun Train Character LoRA. "
        "Synthetic self-generated images are not used because they can reinforce identity drift."
    )
for k, p in enumerate(refs):
    for v, im in enumerate(square_variants(Image.open(p))):
        add_image(im, f"ref_{k:03d}_{v}.png")

with open(DS / "metadata.jsonl", "w", encoding="utf-8") as f:
    for r in rows:
        f.write(json.dumps(r, ensure_ascii=False) + "\n")
print(len(rows), "training pictures prepared; caption:", CAPTION[:120], flush=True)

# ---------------------------------------------------------------- 2) training (official diffusers SDXL LoRA example)
script = WORK / "train_text_to_image_lora_sdxl.py"
urllib.request.urlretrieve(
    "https://raw.githubusercontent.com/huggingface/diffusers/main/examples/text_to_image/train_text_to_image_lora_sdxl.py", script)
cmd = (f"accelerate launch --mixed_precision=fp16 {script} "
       f"--pretrained_model_name_or_path={MODEL_ID} --pretrained_vae_model_name_or_path={VAE_ID} "
       f"--train_data_dir={DS} --caption_column=text --resolution=768 --train_batch_size=1 "
       f"--gradient_accumulation_steps=4 --gradient_checkpointing --max_train_steps={STEPS} "
       f"--learning_rate=1e-4 --lr_scheduler=constant --lr_warmup_steps=0 --mixed_precision=fp16 --rank=16 "
       f"--seed={SEED} --checkpointing_steps=1000000 --dataloader_num_workers=2 --output_dir={LORA_DIR}")
sh(cmd)

weights = LORA_DIR / "pytorch_lora_weights.safetensors"
if not weights.exists():
    sys.exit("Training finished but no pytorch_lora_weights.safetensors was written - see the log above.")
shutil.copy(weights, WORK / f"{CHAR}.safetensors")
print("saved", WORK / f"{CHAR}.safetensors", f"({weights.stat().st_size / 1e6:.0f} MB)", flush=True)

# ---------------------------------------------------------------- 3) three test pictures with the new LoRA
try:
    gc.collect()
    torch.cuda.empty_cache()
    from diffusers import AutoencoderKL, EulerAncestralDiscreteScheduler, StableDiffusionXLPipeline
    vae = AutoencoderKL.from_pretrained(VAE_ID, torch_dtype=torch.float16)
    pipe = StableDiffusionXLPipeline.from_pretrained(MODEL_ID, vae=vae, torch_dtype=torch.float16, use_safetensors=True).to("cuda")
    pipe.scheduler = EulerAncestralDiscreteScheduler.from_config(pipe.scheduler.config)
    pipe.load_lora_weights(str(WORK), weight_name=f"{CHAR}.safetensors")
    tests = ["standing on a wooden bridge at sunrise, looking at the camera, smiling",
             "running through a dark forest at night, lantern in hand, dramatic light",
             "close-up portrait, tears of joy, soft golden light"]
    for k, t in enumerate(tests, 1):
        gen = torch.Generator("cuda").manual_seed(SEED + 100 + k)
        im = pipe(prompt=", ".join([STYLE, CAPTION, t]), negative_prompt=NEGATIVE, width=832, height=1216,
                  num_inference_steps=28, guidance_scale=6.5, generator=gen).images[0]
        im.save(WORK / f"test_{k}.png")
except Exception as exc:                             # noqa: BLE001
    traceback.print_exc()
    raise SystemExit(f"LoRA validation failed; refusing to publish an unverified adapter: {exc}")

for k in (1, 2, 3):
    test_image = WORK / f"test_{k}.png"
    if not test_image.exists() or test_image.stat().st_size < 10_000:
        raise SystemExit(f"LoRA validation image missing or invalid: {test_image}")

# keep the Kaggle output small: only the LoRA, the test pictures and the log
for junk in (DS, LORA_DIR):
    shutil.rmtree(junk, ignore_errors=True)
script.unlink(missing_ok=True)
print("done", flush=True)
