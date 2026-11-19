#!/usr/bin/env python3
"""Optional Kaggle GPU reference-guided keyframe + image-to-video generation.
Input is a user-authored scene keyframe. This does NOT create/split stories.
Requires a character reference crop and a scene keyframe prompt.
"""
import argparse, os
from pathlib import Path
from PIL import Image

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--reference',required=True,help='Single-character reference crop (not the full contact sheet)')
    ap.add_argument('--prompt',required=True,help='Describe pose, action, setting and camera for this shot')
    ap.add_argument('--out',default='output/ai_motion')
    ap.add_argument('--frames',type=int,default=25)
    ap.add_argument('--fps',type=int,default=7)
    ap.add_argument('--seed',type=int,default=1234)
    ap.add_argument('--motion-bucket',type=int,default=110)
    ap.add_argument('--noise-aug',type=float,default=0.02)
    a=ap.parse_args()
    try:
        import torch
        from diffusers import StableDiffusionXLPipeline, StableVideoDiffusionPipeline
        from diffusers.utils import export_to_video
    except Exception as e: raise SystemExit('Install torch, diffusers, transformers, accelerate, safetensors, pillow. '+str(e))
    if not torch.cuda.is_available(): raise SystemExit('CUDA GPU not found. Run this on a Kaggle GPU session.')
    ref=Image.open(a.reference).convert('RGB')
    # Keep aspect ratio and use a model-friendly reference size.
    ref.thumbnail((1024,1024))
    out=Path(a.out); out.mkdir(parents=True,exist_ok=True)
    dtype=torch.float16
    # IP-Adapter supplies visual identity guidance; it is guidance, not a hard identity guarantee.
    base=os.environ.get('CHARACTER_IMAGE_MODEL','stabilityai/stable-diffusion-xl-base-1.0')
    ip_repo=os.environ.get('IP_ADAPTER_REPO','h94/IP-Adapter')
    pipe=StableDiffusionXLPipeline.from_pretrained(base,torch_dtype=dtype,use_safetensors=True,variant='fp16')
    pipe.load_ip_adapter(ip_repo,subfolder='sdxl_models',weight_name='ip-adapter-plus_sdxl_vit-h.safetensors')
    pipe.set_ip_adapter_scale(float(os.environ.get('IP_ADAPTER_SCALE','0.75')))
    pipe.enable_vae_slicing(); pipe.enable_attention_slicing(); pipe.to('cuda')
    gen=torch.Generator(device='cuda').manual_seed(a.seed)
    image=pipe(prompt=a.prompt+', detailed hand-drawn 2D illustrated cartoon, consistent character design, clean ink outlines, warm natural colors, coherent anatomy, no text, no watermark',
      negative_prompt='photorealistic, 3d, extra limbs, extra fingers, deformed hands, duplicate character, text, watermark',
      ip_adapter_image=ref, width=1024,height=576,num_inference_steps=25,guidance_scale=6.0,generator=gen).images[0]
    keyframe=out/'reference_guided_keyframe.png'; image.save(keyframe)
    del pipe; torch.cuda.empty_cache()
    # SVD animates the generated keyframe. It may introduce temporal/identity drift.
    vid=os.environ.get('IMAGE_TO_VIDEO_MODEL','stabilityai/stable-video-diffusion-img2vid-xt')
    vpipe=StableVideoDiffusionPipeline.from_pretrained(vid,torch_dtype=dtype,variant='fp16')
    vpipe.enable_model_cpu_offload()
    try: vpipe.unet.enable_forward_chunking()
    except Exception: pass
    frames=vpipe(image=image, num_frames=max(14,min(a.frames,25)), decode_chunk_size=4,
       motion_bucket_id=max(1,min(a.motion_bucket,255)), noise_aug_strength=max(0,min(a.noise_aug,0.1)),
       generator=torch.Generator(device='cuda').manual_seed(a.seed)).frames[0]
    mp4=out/'ai_motion_shot.mp4'; export_to_video(frames,str(mp4),fps=a.fps)
    print('KEYFRAME='+str(keyframe)); print('VIDEO='+str(mp4))
    print('NOTE: image-to-video is a shot generator, not a complete scene/character rig. Review identity, hands and motion before use.')
if __name__=='__main__': main()
