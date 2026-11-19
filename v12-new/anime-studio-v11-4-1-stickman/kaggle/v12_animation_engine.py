# Kaggle notebook source: Anime Studio V12.2 — AI Image → Pose → Animation
# Import this file into a Kaggle Notebook or run cells in order.

# %% [markdown]
# # Anime Studio V12.2 — Kaggle AI Animation Engine
# Supports four isolated outputs: stickman/detailed-cartoon × short/long.
# Keep IMAGE_API_URL and IMAGE_API_KEY in Kaggle Secrets. Never paste tokens here.
# Recommended: GPU T4/P100 or better; enable Internet for first-time model downloads.

# %%
import os, sys, json, subprocess, shutil
from pathlib import Path

# Set this to the Kaggle dataset mount containing the project ZIP or extracted project.
PROJECT = Path('/kaggle/working/anime-studio')
PROJECT.mkdir(parents=True, exist_ok=True)

# %% [markdown]
# ## 1. Install open-source pose + animation stack
# The image API already connected to your project remains the keyframe generator.
# OpenPose/DWPose estimates body pose; AnimateDiff + OpenPose ControlNet adds motion.

# %%
subprocess.run([sys.executable, '-m', 'pip', 'install', '-q',
    'diffusers>=0.30.0', 'transformers>=4.44.0', 'accelerate>=0.33.0',
    'safetensors', 'controlnet-aux', 'opencv-python-headless', 'Pillow', 'requests'], check=True)

# %% [markdown]
# ## 2. Mount/copy your project and configure Kaggle Secrets
# Add Kaggle Secrets named IMAGE_API_URL and IMAGE_API_KEY if your provider uses a key.
# Add approved single-character PNG references at: ink_explainer/references/characters/<style>/<character>.png

# %%
from kaggle_secrets import UserSecretsClient
secrets = UserSecretsClient()
os.environ['IMAGE_API_URL'] = secrets.get_secret('IMAGE_API_URL')
try:
    os.environ['IMAGE_API_KEY'] = secrets.get_secret('IMAGE_API_KEY')
except Exception:
    os.environ.pop('IMAGE_API_KEY', None)
# If the project is a Kaggle Dataset, copy/extract it into PROJECT before continuing.
# Example ZIP extraction:
# import zipfile
# with zipfile.ZipFile('/kaggle/input/YOUR_DATASET/anime-studio.zip') as z: z.extractall(PROJECT)

# %% [markdown]
# ## 3. Select exactly one workflow + format per run
# The profile files enforce style separation and identity invariants.

# %%
STYLE = 'stickman'          # 'stickman' OR 'detailed_cartoon'
FORMAT = 'short'            # 'short' OR 'long'
MANIFEST = PROJECT / 'jobs' / f'{STYLE}_{FORMAT}.json'
OUTPUT = Path('/kaggle/working/outputs') / f'{STYLE}_{FORMAT}'
assert STYLE in ('stickman', 'detailed_cartoon')
assert FORMAT in ('short', 'long')

# %% [markdown]
# ## 4. Generate consistent scene keyframes through the connected image API
# Manifest example: {"style":"stickman","format":"short","scenes":[{"id":"s01","character":"main_human","prompt":"..."}]}

# %%
sys.path.insert(0, str(PROJECT))
from ink_explainer.animation.ai_pipeline import make_scene_assets
assets = make_scene_assets(MANIFEST, OUTPUT)
print('Keyframes:', len(assets))

# %% [markdown]
# ## 5. Extract pose maps (OpenPose detector; DWPose backend can be swapped in)
# For best character consistency, use the same character reference per scene and do not
# feed a pose detector's altered character image back as a new identity reference.

# %%
from PIL import Image
from controlnet_aux import OpenposeDetector
pose_detector = OpenposeDetector.from_pretrained('lllyasviel/Annotators')
pose_dir = OUTPUT / 'poses'; pose_dir.mkdir(parents=True, exist_ok=True)
for item in assets:
    src = Path(item['keyframe'])
    pose = pose_detector(Image.open(src).convert('RGB'))
    pose.save(pose_dir / f'{src.stem}_pose.png')
print('Pose maps:', len(list(pose_dir.glob('*.png'))))

# %% [markdown]
# ## 6. Identity-conditioned AnimateDiff + OpenPose ControlNet
# IP-Adapter conditions every clip on the SAME approved character reference.
# Keep one clean reference image per character in references/characters/<style>/<character>.png.
# This substantially reduces identity drift; diffusion is still probabilistic, so it is not a mathematical 100% guarantee.

# %%
import torch
from diffusers import MotionAdapter, ControlNetModel, AnimateDiffControlNetPipeline, DDIMScheduler
from diffusers.utils import export_to_video

BASE_MODEL = 'runwayml/stable-diffusion-v1-5'
MOTION_ADAPTER = 'guoyww/animatediff-motion-adapter-v1-5-2'
POSE_CONTROLNET = 'lllyasviel/control_v11p_sd15_openpose'
device = 'cuda' if torch.cuda.is_available() else 'cpu'
dtype = torch.float16 if device == 'cuda' else torch.float32
motion = MotionAdapter.from_pretrained(MOTION_ADAPTER, torch_dtype=dtype)
controlnet = ControlNetModel.from_pretrained(POSE_CONTROLNET, torch_dtype=dtype)
pipe = AnimateDiffControlNetPipeline.from_pretrained(
    BASE_MODEL, motion_adapter=motion, controlnet=controlnet,
    torch_dtype=dtype, safety_checker=None
)
pipe.scheduler = DDIMScheduler.from_config(pipe.scheduler.config, beta_schedule='linear', clip_sample=False)
# Load IP-Adapter. Fail loudly rather than silently rendering without identity conditioning.
pipe.load_ip_adapter('h94/IP-Adapter', subfolder='models', weight_name='ip-adapter_sd15.bin')
pipe.set_ip_adapter_scale(0.85)
pipe = pipe.to(device)
if device == 'cuda':
    pipe.enable_vae_slicing()
    pipe.enable_attention_slicing()

# Generate short per-scene clips in small batches so a Kaggle session can resume safely.
from PIL import Image
clips_dir = OUTPUT / 'clips'; clips_dir.mkdir(parents=True, exist_ok=True)
for item in assets:
    sid = item['scene_id']
    clip_path = clips_dir / f'{sid}.mp4'
    if clip_path.exists() and clip_path.stat().st_size > 0:
        continue
    keyframe = Image.open(item['keyframe']).convert('RGB')
    pose = Image.open(pose_dir / f'{sid}_pose.png').convert('RGB')
    # AnimateDiff works best with dimensions divisible by 8; cap to a practical T4 size.
    w, h = keyframe.size
    scale = min(512 / max(w, h), 1.0)
    w, h = max(256, int(w * scale) // 8 * 8), max(256, int(h * scale) // 8 * 8)
    pose = pose.resize((w, h))
    scene = next(x for x in json.loads(MANIFEST.read_text())['scenes'] if str(x.get('id', '')) == sid)
    character = scene.get('character', 'main_human' if STYLE == 'stickman' else 'ancient_human')
    # Per-character approved reference is mandatory; do not use a multi-character sheet as identity input.
    character_ref = PROJECT / 'ink_explainer' / 'references' / 'characters' / STYLE / f'{character}.png'
    if not character_ref.exists():
        raise FileNotFoundError(f'Missing approved character reference: {character_ref}. Export/crop one clean full-body reference per character before rendering.')
    identity_image = Image.open(character_ref).convert('RGB')
    prompt = f"{scene['prompt']}, {STYLE} 2D animation, same exact character as reference image, identical face, hair, outfit, proportions and palette"
    result = pipe(prompt=prompt, negative_prompt='different identity, different face, changed hairstyle, changed outfit, changed body proportions, extra limbs, deformed face, text, watermark',
                  ip_adapter_image=identity_image, control_image=[pose] * 16, num_frames=16, height=h, width=w,
                  guidance_scale=7.0, num_inference_steps=20, generator=torch.Generator(device=device).manual_seed(1234))
    export_to_video(result.frames[0], str(clip_path), fps=8)
    print('Rendered', clip_path)

print('Finished scene clips:', len(list(clips_dir.glob('*.mp4'))))

# QUALITY GATE: visually review each clip against its approved character reference.
# Reject clips with identity drift; lower/raise IP-Adapter scale (0.75–1.0) and rerun that scene.
# For absolute identity preservation, use the source keyframe + 2D cutout/rig animation instead of diffusion motion.
