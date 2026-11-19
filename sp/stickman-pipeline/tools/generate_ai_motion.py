#!/usr/bin/env python3
"""Generate optional AI-animated cutaway plates for scenes marked ai_video=true.

Uses Wan 2.1 T2V 1.3B (Apache-2.0) through Diffusers on a Kaggle CUDA GPU.
Writes numbered still frames plus a manifest so HyperFrames can seek them
frame-accurately; the final video is not played as an unsynchronized HTML video.
"""
import argparse
import json
import os
from pathlib import Path

VIDEO_STYLE = (
    'Minimalist 2D educational webcomic animation, clean bold black ink outlines, '
    'simple readable shapes, flat muted earth colors, pale sky, restrained detail, '
    'original design, empty background plate, no people, no characters, no animals, no visible writing.'
)
NEGATIVE = (
    'photorealistic, 3D CGI, realistic film, glossy, text, captions, logo, watermark, '
    'flicker, morphing, duplicate objects, busy background, bad anatomy, deformed'
)

def make_prompt(scene):
    subject = (scene.get('video_prompt') or scene.get('visual_prompt') or
               scene.get('background_prompt') or scene.get('image_prompt') or '').strip()
    if not subject:
        caption = str(scene.get('caption') or '').strip()
        narration = ' '.join(str(scene.get('narration') or '').split())[:180]
        subject = f'{caption}. {narration}'.strip('. ')
    environment = str(scene.get('environment') or scene.get('background') or 'plain').replace('_', ' ')
    return (f'{subject}. Early historical setting: {environment}. A short, gentle '
            f'camera move and subtle environmental motion. {VIDEO_STYLE}')

def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--script', default=os.environ.get('SCRIPT_FILE', 'scripts/short.json'))
    ap.add_argument('--out', default='assets/generated/motion')
    ap.add_argument('--frames', type=int, default=int(os.environ.get('AI_VIDEO_FRAMES', '41')))
    ap.add_argument('--fps', type=int, default=int(os.environ.get('AI_VIDEO_FPS', '15')))
    ap.add_argument('--max-scenes', type=int, default=int(os.environ.get('MAX_AI_VIDEO_SCENES', '2')))
    ap.add_argument('--force', action='store_true')
    args = ap.parse_args()
    try:
        import torch
        from diffusers import AutoencoderKLWan, WanPipeline
    except Exception as e:
        print(f'Wan AI-video dependencies unavailable; keep still image/puppet animation: {e}')
        return 0
    if not torch.cuda.is_available():
        print('No CUDA GPU attached; skipping AI video and keeping the standard animation.')
        return 0
    with open(args.script, encoding='utf-8') as f:
        doc = json.load(f)
    flagged = [(i, s) for i, s in enumerate(doc.get('scenes', [])) if s.get('ai_video') is True]
    if not flagged:
        print('No scenes have ai_video=true; skipping Wan model download.')
        return 0
    if args.max_scenes > 0:
        flagged = flagged[:args.max_scenes]
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    todo = []
    for i, scene in flagged:
        target = out / f'scene_{i:03}'
        if not args.force and (target / 'manifest.json').is_file():
            print(f'Scene {i}: existing AI video frames found; skipping.')
        else:
            todo.append((i, scene, target))
    if not todo:
        print('All selected AI-video scenes already have frames.')
        return 0
    model_id = os.environ.get('VIDEO_MODEL', 'Wan-AI/Wan2.1-T2V-1.3B-Diffusers')
    frames = max(17, min(args.frames, 81))
    frames = 4 * round((frames - 1) / 4) + 1
    fps = max(1, min(args.fps, 24))
    print(f'Loading open video model: {model_id} on {torch.cuda.get_device_name(0)}')
    vae = AutoencoderKLWan.from_pretrained(
        model_id, subfolder='vae', torch_dtype=torch.float32, use_safetensors=True)
    pipe = WanPipeline.from_pretrained(
        model_id, vae=vae, torch_dtype=torch.float16, use_safetensors=True)
    pipe.enable_model_cpu_offload()
    try:
        pipe.vae.enable_slicing()
        pipe.vae.enable_tiling()
    except Exception:
        pass
    from PIL import Image
    for i, scene, target in todo:
        target.mkdir(parents=True, exist_ok=True)
        seed = int(scene.get('video_seed', 9000 + i))
        prompt = make_prompt(scene)
        print(f'Generating scene {i}: {prompt[:180]}')
        result = pipe(
            prompt=prompt,
            negative_prompt=NEGATIVE,
            height=480,
            width=832,
            num_frames=frames,
            guidance_scale=float(os.environ.get('VIDEO_GUIDANCE', '5.0')),
            num_inference_steps=int(os.environ.get('VIDEO_STEPS', '25')),
            generator=torch.Generator(device='cuda').manual_seed(seed),
        )
        video_frames = result.frames[0]
        for j, frame in enumerate(video_frames):
            if not isinstance(frame, Image.Image):
                frame = Image.fromarray(frame)
            frame = frame.convert('RGB').resize((1024, 576), Image.Resampling.LANCZOS)
            frame.save(target / f'frame_{j:03}.jpg', quality=90, optimize=True)
        (target / 'manifest.json').write_text(json.dumps({
            'model': model_id, 'frames': len(video_frames), 'fps': fps,
            'width': 1024, 'height': 576, 'seed': seed,
        }, indent=2), encoding='utf-8')
        print(f'Saved {len(video_frames)} frames to {target}')
        del result
        torch.cuda.empty_cache()
    del pipe
    torch.cuda.empty_cache()
    print('AI motion plates ready. The renderer overlays the consistent SVG puppet rig.')
    return 0

if __name__ == '__main__':
    raise SystemExit(main())
