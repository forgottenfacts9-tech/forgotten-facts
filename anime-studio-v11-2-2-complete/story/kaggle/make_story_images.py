"""
Runs on Kaggle (GPU + Internet). One anime-style image per story scene (open-weight SDXL anime model),
then optional real AI animation (LTX-Video) with frame interpolation (RIFE) and an anime upscaler (Real-ESRGAN).
The workflow replaces the __PLACEHOLDERS__ below with the prompts of the chosen episode.
Output: /kaggle/working/images/scene_01.png, scene_02.png, ... and scene_05.mp4 for animated scenes.
"""
import gc
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
import traceback
import urllib.request
import zipfile
from pathlib import Path

os.environ.setdefault("PYTORCH_CUDA_ALLOC_CONF", "expandable_segments:True")   # fewer fragmentation OOMs

SCENES = json.loads(r'''__SCENES_JSON__''')
REQUIRE_LORA = "__REQUIRE_LORA__" == "1"          # [{"idx": 1, "prompt": "...", "loras": [{"name","file","weight"}]}, ...]
NEGATIVE = r'''__NEGATIVE__'''
ANIMATE = json.loads(r'''__ANIMATE_JSON__''')        # [{"idx": 5, "motion": "...", "chain": false}, ...] scenes that get real AI animation
LANDSCAPE = int('__W__') > int('__H__')
CLIP_MINUTES = int('__CLIP_MINUTES__')            # time budget for all-scene LTX generation
REQUIRE_ALL_CLIPS = True
BASE_SEED = int("__SEED__")
INTERP = int('__INTERP__')                        # 1 = off, 2 = RIFE doubles the frames (clip plays 2x slower = smooth slow motion)
UPSCALE = int('__UPSCALE__')                      # 1 = anime upscaler to 2x size, 0 = off
MODEL_ID = os.getenv("MODEL_ID", "cagliostrolab/animagine-xl-3.1")   # change here if you prefer another model
W, H, STEPS, CFG = int('__W__'), int('__H__'), 28, 6.5
WORKING = Path("/kaggle/working")
OUT = WORKING / "images"
OUT.mkdir(parents=True, exist_ok=True)
TOOLS = WORKING / "tools"
TOOLS.mkdir(parents=True, exist_ok=True)
TEMP_ROOT = WORKING / ".anime_tmp"
TEMP_ROOT.mkdir(parents=True, exist_ok=True)
MIN_FREE_GB = float(os.getenv("ANIME_MIN_FREE_GB", "2.0"))
WARN_FREE_GB = float(os.getenv("ANIME_WARN_FREE_GB", "4.0"))


def free_gb():
    return shutil.disk_usage(WORKING).free / (1024 ** 3)


def cleanup_temp():
    """Remove only this pipeline's disposable frame directories."""
    if TEMP_ROOT.exists():
        for item in TEMP_ROOT.iterdir():
            if item.is_dir():
                shutil.rmtree(item, ignore_errors=True)
            else:
                try:
                    item.unlink()
                except OSError:
                    pass


def storage_guard(stage):
    cleanup_temp()
    free = free_gb()
    print(f"[storage] {stage}: {free:.2f} GB free in /kaggle/working", flush=True)
    if free < MIN_FREE_GB:
        raise RuntimeError(
            f"Kaggle working storage is critically low ({free:.2f} GB free). "
            "Temporary frame files were cleaned; stop and rerun with fewer scenes or lower output settings."
        )
    if free < WARN_FREE_GB:
        print(f"[storage] WARNING: less than {WARN_FREE_GB:.1f} GB remains", flush=True)


def sh(cmd, check=True):
    print("$", cmd, flush=True)
    rc = subprocess.run(cmd, shell=True).returncode
    if check and rc != 0:
        sys.exit(rc)
    return rc


sh("nvidia-smi -L", check=False)
storage_guard("before installing Blender 3D environment renderer")
# A Blender 3D scene is rendered as the layout/depth plate for every shot when Blender can be installed.
# If it cannot (Kaggle package problems), the run continues and SDXL paints that scene from the prompt alone.
BLENDER = shutil.which("blender")
if BLENDER is None:
    try:
        sh("apt-get update -qq && apt-get install -y -qq blender", check=False)
    except BaseException as exc:                      # noqa: BLE001  (sh() may call sys.exit)
        print("Blender install problem:", repr(exc), flush=True)
    BLENDER = shutil.which("blender")
if not BLENDER:
    print("WARNING: Blender is not available - 3D environment plates are skipped; images use plain SDXL.", flush=True)
ENV_OUT = WORKING / "environment_3d"
ENV_OUT.mkdir(parents=True, exist_ok=True)
scene_manifest = WORKING / "environment_scenes.json"
scene_manifest.write_text(json.dumps(SCENES, ensure_ascii=False), encoding="utf-8")
blender_script = Path(__file__).resolve().parent / "render_anime_environment.py"
if not blender_script.exists():
    # Kaggle may expose the uploaded kernel files from the working directory.
    blender_script = WORKING / "render_anime_environment.py"
if BLENDER and not blender_script.exists():
    print("WARNING: render_anime_environment.py is missing from the kernel bundle - 3D plates skipped.", flush=True)
    BLENDER = None
env_ok = 0
for sc in SCENES if BLENDER else []:
    idx = int(sc["idx"])
    env_png = ENV_OUT / f"environment_{idx:02d}.png"
    cmd = [BLENDER, "-b", "--python", str(blender_script), "--", "--scene-json", str(scene_manifest),
           "--scene-index", str(idx), "--output", str(env_png), "--width", str(W), "--height", str(H),
           "--seed", str(BASE_SEED)]
    print("[3D environment] rendering scene", idx, flush=True)
    try:
        result = subprocess.run(cmd, timeout=900)
        if result.returncode == 0 and env_png.exists():
            env_ok += 1
        else:
            print(f"WARNING: Blender 3D environment render failed for scene {idx} - plain SDXL will be used", flush=True)
    except Exception as exc:                          # noqa: BLE001
        print(f"WARNING: Blender problem for scene {idx}: {exc!r}", flush=True)
    storage_guard(f"after 3D environment scene {idx}")
print(f"[3D environment] rendered {env_ok}/{len(SCENES)} Blender environments", flush=True)
scene_manifest.unlink(missing_ok=True)
sh("pip install --no-cache-dir -q -U diffusers transformers accelerate safetensors peft")

import numpy as np  # noqa: E402
import torch  # noqa: E402
from diffusers import (AutoencoderKL, EulerAncestralDiscreteScheduler,
                       StableDiffusionXLPipeline, StableDiffusionXLImg2ImgPipeline)  # noqa: E402
from PIL import Image  # noqa: E402

print("loading", MODEL_ID, flush=True)
vae = AutoencoderKL.from_pretrained("madebyollin/sdxl-vae-fp16-fix", torch_dtype=torch.float16)
try:
    vae.register_to_config(force_upcast=False)      # the fp16-fix VAE is fp16-safe; fp32 upcast of the decode is what ran out of memory
except Exception as exc:                             # noqa: BLE001
    print("force_upcast setting failed:", repr(exc), flush=True)
pipe = StableDiffusionXLPipeline.from_pretrained(MODEL_ID, vae=vae, torch_dtype=torch.float16, use_safetensors=True)
pipe.scheduler = EulerAncestralDiscreteScheduler.from_config(pipe.scheduler.config)
try:
    pipe.to("cuda")
except Exception:                                    # noqa: BLE001
    pipe.enable_model_cpu_offload()
for _opt in ("enable_tiling", "enable_slicing"):
    try:
        getattr(pipe.vae, _opt)()
    except Exception as exc:                         # noqa: BLE001
        print(f"VAE {_opt} failed:", repr(exc), flush=True)
print("VAE tiling:", getattr(pipe.vae, "use_tiling", "unknown"), "| slicing:", getattr(pipe.vae, "use_slicing", "unknown"),
      "| force_upcast:", getattr(pipe.vae.config, "force_upcast", "unknown"), flush=True)
try:
    pipe.enable_attention_slicing()
except Exception:                                    # noqa: BLE001
    pass
sh("nvidia-smi --query-gpu=name,memory.used,memory.total --format=csv", check=False)
# Reuse the same SDXL weights as img2img: the Blender render is the actual
# 3D layout/depth/composition plate; SDXL paints it into the requested anime look.
img_pipe = StableDiffusionXLImg2ImgPipeline.from_pipe(pipe)

# ---------------------------------------------------------------- character LoRAs (made by the 'Train Character LoRA' workflow)
LORA_OK = set()
need = {}
for _sc in SCENES:
    for _l in _sc.get("loras", []):
        need[_l["name"]] = _l["file"]
for name, fname in need.items():
    found = next(iter(Path("/kaggle/input").rglob(fname)), None)
    if not found:
        message = f"LoRA file {fname} not found in /kaggle/input for {name}. Train it first and attach the story-characters-lora dataset."
        if REQUIRE_LORA:
            raise RuntimeError(message)
        print("WARNING:", message, "Character will be generated without LoRA.", flush=True)
        continue
    try:
        pipe.load_lora_weights(str(found.parent), weight_name=found.name, adapter_name=name)
        LORA_OK.add(name)
        print("LoRA loaded:", name, found, flush=True)
    except Exception:                                # noqa: BLE001
        traceback.print_exc()


def use_loras(active):
    """active = [{"name","weight"}...] -> only these LoRAs are on for this scene."""
    if not LORA_OK:
        return
    try:
        if active:
            pipe.enable_lora()
            pipe.set_adapters([a["name"] for a in active], adapter_weights=[float(a["weight"]) for a in active])
        else:
            pipe.disable_lora()
    except Exception:                                # noqa: BLE001
        traceback.print_exc()


made, t0 = 0, time.time()
OOM_COUNT = 0
for sc in SCENES:
    storage_guard(f"before image scene {sc['idx']}")
    idx = int(sc["idx"])
    outfile = OUT / f"scene_{idx:02d}.png"
    print(f"== scene {idx}/{len(SCENES)}", flush=True)
    requested_loras = sc.get("loras", [])
    missing_loras = [a["name"] for a in requested_loras if a["name"] not in LORA_OK]
    if REQUIRE_LORA and missing_loras:
        raise RuntimeError(f"Scene {idx}: required character LoRAs failed to load: {missing_loras}")
    use_loras([a for a in requested_loras if a["name"] in LORA_OK])
    for attempt in range(3):
        try:
            scale = (1.0, 0.75, 0.5)[attempt]            # retry smaller on OOM, then resize back up
            gw, gh = max(256, int(W * scale) // 8 * 8), max(256, int(H * scale) // 8 * 8)
            gen = torch.Generator("cuda").manual_seed(BASE_SEED + idx + attempt * 1000)
            env_path = ENV_OUT / f"environment_{idx:02d}.png"
            if env_path.exists():
                env_image = Image.open(env_path).convert("RGB").resize((gw, gh), Image.LANCZOS)
                strength = 0.48 if sc.get("has_character", False) else 0.30
                img = img_pipe(prompt=sc["prompt"], negative_prompt=NEGATIVE, image=env_image,
                               strength=strength, num_inference_steps=STEPS,
                               guidance_scale=CFG, generator=gen).images[0]
                del env_image
            else:
                img = pipe(prompt=sc["prompt"], negative_prompt=NEGATIVE, width=gw, height=gh,
                           num_inference_steps=STEPS, guidance_scale=CFG, generator=gen).images[0]
            if img.size != (W, H):
                img = img.resize((W, H), Image.LANCZOS)
            img.save(outfile)
            made += 1
            print("saved", outfile, f"({(time.time() - t0) / 60:.1f} min)", flush=True)
            break
        except torch.OutOfMemoryError:
            OOM_COUNT += 1
            if OOM_COUNT <= 3:
                try:
                    free_b, total_b = torch.cuda.mem_get_info()
                    print(f"OUT OF MEMORY on scene {idx} attempt {attempt + 1}: GPU free {free_b / 1e9:.2f} of {total_b / 1e9:.2f} GB, size {gw}x{gh}", flush=True)
                    traceback.print_exc()
                except Exception:                    # noqa: BLE001
                    print("OUT OF MEMORY, retrying", flush=True)
                sh("nvidia-smi --query-gpu=name,memory.used,memory.total --format=csv", check=False)
            gc.collect()
            torch.cuda.empty_cache()
            if made == 0 and OOM_COUNT >= 6:
                sys.exit("GPU out of memory on every attempt - see the GPU lines above (name, memory used/total).")
        except Exception:                            # noqa: BLE001
            traceback.print_exc()
            torch.cuda.empty_cache()
            break

print(f"done: {made}/{len(SCENES)} images", flush=True)
shutil.rmtree(ENV_OUT, ignore_errors=True)
if made < len(SCENES):
    sys.exit("Some images are missing - see the log above.")

# ---------------------------------------------------------------- stage 2: real animation (image -> video)
if ANIMATE:
    del img_pipe, pipe, vae
    gc.collect()
    torch.cuda.empty_cache()
    sh("pip install -q -U 'diffusers>=0.33' sentencepiece imageio imageio-ffmpeg protobuf", check=False)
    from diffusers import LTXImageToVideoPipeline  # noqa: E402
    from diffusers.utils import export_to_video    # noqa: E402

    FFMPEG = shutil.which("ffmpeg")
    if not FFMPEG:
        import imageio_ffmpeg
        FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()

    # ------------------------------------------------ post-processing helpers: RIFE (frame interpolation) + anime upscaler
    def get_tool(name, url):
        """Download a release zip once, return the path of the binary `name` (or None)."""
        d = TOOLS / name
        try:
            if not d.exists():
                z = TOOLS / (name + ".zip")
                urllib.request.urlretrieve(url, z)
                zipfile.ZipFile(z).extractall(d)
                z.unlink(missing_ok=True)
            for b in d.rglob(name):
                if b.is_file():
                    b.chmod(0o755)
                    return b
        except Exception:                            # noqa: BLE001
            traceback.print_exc()
            shutil.rmtree(d, ignore_errors=True)
        return None

    def interpolate_cpu_rife(frames, factor):
        """OLD slow path (rife-ncnn-vulkan on CPU llvmpipe, ~3 min per clip). Kept only for reference - not called."""
        if factor <= 1:
            return frames
        work = Path(tempfile.mkdtemp(prefix="interp_", dir=TEMP_ROOT))
        try:
            ind, outd = work / "in", work / "out"
            ind.mkdir()
            outd.mkdir()
            for k, f in enumerate(frames):
                f.save(ind / f"{k + 1:08d}.png", compress_level=1)
            target = len(frames) * factor
            ok = False
            sh("apt-get install -y -q libvulkan1 mesa-vulkan-drivers > /dev/null 2>&1 && apt-get clean && rm -rf /var/lib/apt/lists/*", check=False)
            rife = get_tool("rife-ncnn-vulkan",
                            "https://github.com/nihui/rife-ncnn-vulkan/releases/download/20221029/rife-ncnn-vulkan-20221029-ubuntu.zip")
            if rife:
                for gpu in ("0", "-1"):
                    for f in outd.glob("*"):
                        f.unlink()
                    rc = subprocess.run([str(rife), "-i", str(ind), "-o", str(outd), "-m", str(rife.parent / "rife-v4.6"),
                                         "-n", str(target), "-g", gpu]).returncode
                    if rc == 0 and len(list(outd.glob("*.png"))) >= int(target * 0.9):
                        ok = True
                        print(f"RIFE ok (gpu={gpu}): {len(frames)} -> {target} frames", flush=True)
                        break
            if not ok:
                print("RIFE not available - using FFmpeg motion interpolation instead", flush=True)
                for f in outd.glob("*"):
                    f.unlink()
                rc = subprocess.run([FFMPEG, "-y", "-loglevel", "error", "-framerate", "24", "-i", str(ind / "%08d.png"),
                                     "-vf", f"minterpolate=fps={24 * factor}:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1",
                                     str(outd / "%08d.png")]).returncode
                if rc != 0:
                    return frames
            return [Image.open(p).convert("RGB") for p in sorted(outd.glob("*.png"))]
        finally:
            shutil.rmtree(work, ignore_errors=True)

    # ---- GPU frame interpolation (replaces the CPU-only ncnn RIFE: Kaggle exposes no NVIDIA Vulkan driver) ----
    # Optical flow with torchvision RAFT (official weights, runs on CUDA) + flow-based midpoint synthesis.
    # Any failure -> clips simply stay at 24 fps; it never breaks the run.
    _RAFT = {"failed": False}

    def _flow_warp(img, flow):
        import torch.nn.functional as TF
        n, _, hh, ww = img.shape
        ys, xs = torch.meshgrid(torch.arange(hh, device=img.device), torch.arange(ww, device=img.device), indexing="ij")
        grid = torch.stack((xs, ys), 0).float()[None] + flow
        gx = 2.0 * grid[:, 0] / max(ww - 1, 1) - 1.0
        gy = 2.0 * grid[:, 1] / max(hh - 1, 1) - 1.0
        return TF.grid_sample(img, torch.stack((gx, gy), -1), mode="bilinear", padding_mode="border", align_corners=True)

    def _double_frames(frames, dev, model):
        """N frames -> 2N frames: originals interleaved with synthesized midpoints."""
        import numpy as np
        import torch.nn.functional as TF
        w0, h0 = frames[0].size
        pw, ph = (8 - w0 % 8) % 8, (8 - h0 % 8) % 8                # RAFT needs sizes divisible by 8

        def to_t(f):
            return torch.from_numpy(np.asarray(f.convert("RGB"), dtype=np.uint8).copy()).permute(2, 0, 1).float() / 255.0

        pairs = list(zip(frames[:-1], frames[1:]))
        mids, batch, i = [], 4, 0
        while i < len(pairs):
            chunk = pairs[i:i + batch]
            try:
                a = torch.stack([to_t(x[0]) for x in chunk]).to(dev)
                b = torch.stack([to_t(x[1]) for x in chunk]).to(dev)
                if pw or ph:
                    a, b = TF.pad(a, (0, pw, 0, ph), mode="replicate"), TF.pad(b, (0, pw, 0, ph), mode="replicate")
                with torch.no_grad():
                    f01 = model(a * 2 - 1, b * 2 - 1)[-1]
                    f10 = model(b * 2 - 1, a * 2 - 1)[-1]
                    ft0 = 0.25 * (f10 - f01)                         # flow midpoint -> frame A (t = 0.5)
                    mid = 0.5 * (_flow_warp(a, ft0) + _flow_warp(b, -ft0))
                    mid = mid[..., :h0, :w0].clamp(0, 1)
                arr = (mid * 255).round().byte().permute(0, 2, 3, 1).cpu().numpy()
                mids.extend(Image.fromarray(x) for x in arr)
                i += len(chunk)
            except torch.OutOfMemoryError:
                torch.cuda.empty_cache()
                if batch == 1:
                    raise
                batch = max(1, batch // 2)
        out = []
        for k, f in enumerate(frames[:-1]):
            out += [f, mids[k]]
        out += [frames[-1], frames[-1]]
        return out

    def interpolate(frames, factor):
        if factor <= 1 or len(frames) < 2 or _RAFT["failed"]:
            return frames
        try:
            dev = torch.device("cuda:1" if torch.cuda.device_count() > 1 else "cuda:0")   # second T4 is idle
            if "m" not in _RAFT:
                from torchvision.models.optical_flow import raft_large, Raft_Large_Weights
                _RAFT["m"] = raft_large(weights=Raft_Large_Weights.DEFAULT, progress=False).to(dev).eval()
            out, f = frames, factor
            while f >= 2:
                out = _double_frames(out, dev, _RAFT["m"])
                f //= 2
            print(f"GPU interpolation ok ({dev}): {len(frames)} -> {len(out)} frames", flush=True)
            return out
        except Exception:                            # noqa: BLE001
            traceback.print_exc()
            _RAFT["failed"] = True
            print("GPU interpolation failed - clips stay at 24 fps without interpolation", flush=True)
            return frames
        finally:
            gc.collect()
            torch.cuda.empty_cache()

    _UP = {}

    def upscale(frames, tw, th):
        """Real-ESRGAN anime-video model (runs in plain PyTorch via spandrel) -> sharp lines; result resized to tw x th."""
        try:
            if "m" not in _UP:
                sh("pip install --no-cache-dir -q spandrel", check=False)
                p = TOOLS / "realesr-animevideov3.pth"
                if not p.exists():
                    urllib.request.urlretrieve("https://github.com/xinntao/Real-ESRGAN/releases/download/v0.2.5.0/realesr-animevideov3.pth", p)
                from spandrel import ModelLoader
                m = ModelLoader().load_from_file(str(p))
                m.cuda().eval()
                try:
                    m.half()
                except Exception:                    # noqa: BLE001
                    m.model.half()
                _UP["m"] = m
            m = _UP["m"]
            out = []
            with torch.inference_mode():
                for f in frames:
                    x = torch.from_numpy(np.asarray(f)).permute(2, 0, 1)[None].half().cuda() / 255.0
                    y = m(x).clamp(0, 1)[0].permute(1, 2, 0).float().cpu().numpy()
                    out.append(Image.fromarray((y * 255 + 0.5).astype(np.uint8)).resize((tw, th), Image.LANCZOS))
            print(f"upscaled {len(frames)} frames to {tw}x{th}", flush=True)
            return out
        except Exception:                            # noqa: BLE001
            traceback.print_exc()
            print("upscaler failed - plain resize instead", flush=True)
            return [f.resize((tw, th), Image.LANCZOS) for f in frames]

    def write_video(frames, path, fps=24):
        d = Path(tempfile.mkdtemp(prefix="encode_", dir=TEMP_ROOT))
        try:
            for k, f in enumerate(frames):
                f.save(d / f"{k:06d}.png", compress_level=1)
            rc = subprocess.run([FFMPEG, "-y", "-loglevel", "error", "-framerate", str(fps), "-i", str(d / "%06d.png"),
                                 "-c:v", "libx264", "-crf", "14", "-preset", "fast", "-pix_fmt", "yuv420p", str(path)]).returncode
            return rc == 0
        finally:
            shutil.rmtree(d, ignore_errors=True)

    # sizes: multiples of 32, frames = 8k+1. The first one that fits the 15 GB GPU is used.
    WIDE = int('__W__') > 2 * int('__H__')
    LADDER = [(768, 320, 97), (704, 288, 97), (640, 256, 89)] if WIDE else [(640, 352, 97), (576, 320, 97), (512, 288, 89)] if LANDSCAPE else [(352, 640, 97), (320, 576, 97), (288, 512, 89)]
    NEG_V = "worst quality, blurry, jittery, distorted, deformed face, extra limbs, watermark, text, subtitles, scene cut, fast camera movement"
    storage_guard("before loading LTX-Video model")
    dtype = torch.bfloat16 if torch.cuda.is_bf16_supported() else torch.float16
    vp = LTXImageToVideoPipeline.from_pretrained("Lightricks/LTX-Video", torch_dtype=dtype)
    vp.enable_model_cpu_offload()
    try:
        vp.vae.enable_tiling()
    except Exception:                                # noqa: BLE001
        pass
    T_START = time.time()
    clips = 0
    LAST = {}                                        # scene idx -> last frame of its AI clip (for chained scenes)
    for a in ANIMATE:
        idx = int(a["idx"])
        src = OUT / f"scene_{idx:02d}.png"
        if (time.time() - T_START) / 60 > CLIP_MINUTES:
            print("clip time budget reached - stopping; V9.2 will not substitute still-image animation", flush=True)
            break
        storage_guard(f"before AI animation scene {idx}")
        if not src.exists():
            continue
        prompt = ("cinematic Japanese anime feature-film animation, preserve the 2D hand-drawn anime character design, "
                  "clean line art and cel shading, preserve the Blender-composed CGI environment and screen direction, "
                  "natural character acting, subtle breathing and blinking, believable hair and clothing motion, "
                  "stable identity, temporally consistent face and costume, smooth physically coherent motion. "
                  + a.get("cinematic_motion", "") + " " + a["motion"] + " "
                  + "Camera: " + a.get("camera", "gentle cinematic camera movement") + ". "
                  + "Shot: " + a.get("shot", "medium") + ". Mood: " + a.get("mood", "calm") + ". "
                  + "Acting: " + a.get("acting", "natural subtle acting") + ".")
        chained = bool(a.get("chain")) and (idx - 1) in LAST
        if a.get("chain") and not chained:
            print(f"scene {idx}: continue_from_prev set but scene {idx - 1} has no clip - using its own image", flush=True)
        done = False
        for (w, h, nf) in LADDER:
            try:
                base = LAST[idx - 1] if chained else Image.open(src)
                im = base.convert("RGB").resize((w, h), Image.LANCZOS)
                gen = torch.Generator("cuda").manual_seed(BASE_SEED + idx)
                res = vp(image=im, prompt=prompt, negative_prompt=NEG_V, width=w, height=h, num_frames=nf,
                         num_inference_steps=30, generator=gen)
                frames = list(res.frames[0])
                LAST[idx] = frames[-1]
                final = frames
                final_fps = 24
                try:
                    if INTERP > 1:
                        interpolated = interpolate(final, INTERP)
                        if len(interpolated) > len(frames):
                            final = interpolated
                            final_fps = 24 * INTERP
                    if UPSCALE:
                        final = upscale(final, w * 2, h * 2)
                except Exception:                    # noqa: BLE001
                    traceback.print_exc()
                    final = frames
                    final_fps = 24
                mp4 = OUT / f"scene_{idx:02d}.mp4"
                if not write_video(final, mp4, fps=final_fps):
                    export_to_video(frames, str(mp4), fps=24)
                clips += 1
                done = True
                tag = " (chained)" if chained else ""
                print(f"clip scene {idx}{tag}: {w}x{h}x{nf} -> {len(final)} frames ok ({(time.time() - T_START) / 60:.1f} min)", flush=True)
                del res, frames, final, base, im
                gc.collect()
                torch.cuda.empty_cache()
                cleanup_temp()
                break
            except torch.OutOfMemoryError:
                print(f"OUT OF MEMORY at {w}x{h}x{nf}, trying smaller", flush=True)
                gc.collect()
                torch.cuda.empty_cache()
            except Exception:                        # noqa: BLE001
                traceback.print_exc()
                torch.cuda.empty_cache()
                break
        if not done:
            print(f"clip failed for scene {idx} (fallback will be used)", flush=True)
    print(f"animated clips: {clips}/{len(ANIMATE)}", flush=True)
    missing_clips = [int(a["idx"]) for a in ANIMATE if not (OUT / f"scene_{int(a['idx']):02d}.mp4").exists()]
    cleanup_temp()
    storage_guard("after AI animation")
    if REQUIRE_ALL_CLIPS and missing_clips:
        raise RuntimeError(
            f"V10 requires AI animation for every scene. Missing LTX clips: {missing_clips}. "
            f"Increase CLIP_MINUTES, reduce scene count, or retry the Kaggle run."
        )
