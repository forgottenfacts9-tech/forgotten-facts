#!/usr/bin/env python3
"""Optional Kaggle GPU background artwork generation using SDXL Turbo.

Consumes the user's already-authored scene JSON. It never writes stories or
creates/splits scenes. Character assets remain deterministic SVG rigs.
"""
import argparse, json, os, sys
from pathlib import Path

ENV_PROMPTS = {
    'forest': 'lush prehistoric forest, tall broadleaf trees, layered green foliage, winding dirt path',
    'prehistoric_forest': 'lush prehistoric forest, giant ferns, broadleaf trees, distant hills',
    'jungle': 'dense prehistoric jungle, tropical foliage, vines and giant ferns',
    'cave': 'large ancient stone cave entrance, rugged rock formations, warm earthy ground',
    'grassland': 'wide prehistoric grassland, golden grasses, scattered trees, distant blue mountains',
    'mountain': 'dramatic ancient mountain range, layered peaks, rocky foothills and open sky',
    'ice_age': 'cold ice age valley, snowy mountains, icy rocks and pale winter sky',
    'snow': 'snow covered prehistoric landscape, distant mountains, soft winter light',
    'river': 'clear winding river through a prehistoric valley, rocks, grasses and distant hills',
    'ocean': 'ancient rocky coastline, blue sea, cliffs and open sky',
    'desert': 'wide ancient desert, rolling sand dunes, rocky mesas and warm sunlight',
    'pyramids': 'ancient desert plain with monumental pyramids under a bright sky',
    'ancient_village': 'small prehistoric village with primitive huts, trees and earthy paths',
    'ancient_egypt': 'ancient Egyptian desert settlement, sandstone buildings and distant pyramids',
    'battlefield': 'wide rugged prehistoric battlefield, dusty hills and scattered rocks',
    'plain': 'open natural prehistoric landscape, rolling hills and distant trees',
}

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('--script',default=os.environ.get('SCRIPT_FILE','scripts/short.json'))
    ap.add_argument('--out',default='assets/generated')
    ap.add_argument('--force',action='store_true')
    args=ap.parse_args()
    try:
        import torch
        from diffusers import AutoPipelineForText2Image
    except Exception as e:
        print(f'AI background dependencies unavailable; procedural backgrounds will be used: {e}')
        return 0
    if not torch.cuda.is_available():
        print('No CUDA GPU attached; skipping SDXL Turbo and using vector backgrounds.')
        return 0
    with open(args.script,encoding='utf-8') as f: doc=json.load(f)
    scenes=doc.get('scenes',[])
    if not scenes: raise SystemExit('Scene JSON contains no scenes.')
    out=Path(args.out); out.mkdir(parents=True,exist_ok=True)
    todo=[(i,s) for i,s in enumerate(scenes) if args.force or not (out/f'scene_{i:03}.png').is_file()]
    if not todo:
        print(f'AI backgrounds already exist for all {len(scenes)} scenes; skipping model load.')
        return 0
    model_id=os.environ.get('BACKGROUND_MODEL','stabilityai/sdxl-turbo')
    print(f'Loading open-weight background model: {model_id} on {torch.cuda.get_device_name(0)}')
    pipe=AutoPipelineForText2Image.from_pretrained(model_id,torch_dtype=torch.float16,variant='fp16',use_safetensors=True)
    pipe.to('cuda'); pipe.enable_attention_slicing()
    try: pipe.set_progress_bar_config(disable=False)
    except Exception: pass
    for i,scene in todo:
        env=str(scene.get('environment') or scene.get('background') or 'plain').lower()
        setting=ENV_PROMPTS.get(env,ENV_PROMPTS['plain'])
        custom=str(scene.get('background_prompt') or scene.get('image_prompt') or '').strip()
        prompt=(custom if custom else setting)+', polished hand-drawn 2D cartoon illustration, warm natural colors, clean ink outlines, detailed illustrated environment, wide cinematic establishing shot, cohesive educational animation background, no people, no characters, no animals, no words, no letters, no watermark'
        negative='photorealistic, 3d render, text, logo, watermark, blurry, low quality, people, humans, characters'
        generator=torch.Generator(device='cuda').manual_seed(4100+i)
        image=pipe(prompt=prompt,negative_prompt=negative,width=1024,height=576,num_inference_steps=4,guidance_scale=0.0,generator=generator).images[0]
        path=out/f'scene_{i:03}.png'; image.save(path,optimize=True)
        print(f'[{i+1}/{len(scenes)}] saved {path}')
    del pipe
    torch.cuda.empty_cache()
    print(f'Generated {len(todo)} AI background(s); character rigs remain consistent vector assets.')
    return 0

if __name__=='__main__': raise SystemExit(main())
