#!/usr/bin/env python3
"""Create one content-aware illustrated background plate per script scene.

Kaggle's CUDA image model generates backgrounds only; character actors remain in
the consistent, animated SVG rig. A per-scene metadata fingerprint prevents old
backgrounds from being silently reused after script or prompt changes.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path

ENV_PROMPTS = {
    'forest': 'prehistoric woodland with broadleaf trees, ferns and a winding dirt path',
    'prehistoric_forest': 'prehistoric woodland with giant ferns, broadleaf trees and distant hills',
    'jungle': 'dense prehistoric jungle with tropical foliage, vines and giant ferns',
    'cave': 'large ancient stone cave entrance with rugged rock formations and earthy ground',
    'grassland': 'open prehistoric grassland with golden grasses, scattered trees and distant hills',
    'mountain': 'layered mountain range with rocky foothills and open sky',
    'ice_age': 'cold ice age valley with snowy mountains, icy rocks and pale winter sky',
    'snow': 'snow covered landscape with distant mountains and soft winter light',
    'river': 'winding river through a broad valley, rocks, grasses and distant hills',
    'ocean': 'ancient rocky coastline with blue sea, cliffs and open sky',
    'desert': 'ancient desert with rolling sand dunes, rocky mesas and warm sunlight',
    'pyramids': 'ancient desert plain with monumental pyramids under a pale sky',
    'ancient_village': 'small prehistoric village with primitive huts, trees and earthy paths',
    'ancient_egypt': 'ancient Egyptian settlement with sandstone buildings and distant pyramids',
    'battlefield': 'wide rugged battlefield with dusty hills and scattered rocks',
    'plain': 'simple open landscape with distant low hills and a clear horizon',
    'city': 'early ancient city with low mud-brick buildings and a simple horizon',
    'castle': 'ancient fortified settlement with stone walls and watchtowers',
    'medieval': 'medieval settlement with stone buildings and a simple open foreground',
    'space': 'deep space with stars and a distant planet',
    'lab': 'clean educational science laboratory with simple equipment and open space',
}
HABITATION_PROMPTS = {
    'nomadic_camp': 'a temporary nomadic camp with small hide-and-branch shelters, portable fire ring and gathered bundles, no permanent walls',
    'nomadic_shelter': 'one or two temporary brushwood and hide shelters beside a cold-weather trail, sparse and portable rather than a permanent village',
    'early_village': 'a small early farming village with low hand-formed mud-brick houses, flat roofs, tiny courtyards, clay storage jars and dirt lanes',
    'mudbrick_village': 'compact mud-brick homes with flat roofs, shared courtyard, grain baskets and a dusty footpath',
    'grain_village': 'simple mud-brick houses and a low grain storehouse with clay jars and stacked harvest bundles',
    'jericho_settlement': 'ancient Jericho-style settlement with rounded mud-brick houses, a substantial stone wall and a prominent round stone tower',
    'early_city': 'an early city of tightly clustered mud-brick flat-roofed homes, narrow alleys, small courtyards and a simple storehouse',
    'mesopotamian_city': 'an ancient Mesopotamian town of sun-dried mud-brick homes, flat roofs, narrow dusty lanes and low grain granaries',
    'uruk': 'a dense Uruk-style Mesopotamian city with mud-brick homes, crowded lanes and a monumental stepped temple platform rising in the distance',
    'indus_city': 'an Indus Valley city of baked-brick, flat-roofed courtyard houses, straight planned streets and covered brick drains',
    'indus_grid': 'Indus Valley baked-brick homes arranged along straight intersecting grid streets, consistent block sizes and orderly courtyards',
    'indus_drainage': 'baked-brick Indus Valley houses with covered street drains, household outlets and a clean public bathing tank',
    'lothal_port': 'an ancient Lothal trading settlement with a rectangular brick dock basin, warehouses, low brick homes and a tidal channel',
    'temple_city': 'a Mesopotamian temple district with a stepped mud-brick temple, low flat-roofed homes and a broad public approach',
    'record_house': 'a small mud-brick record house with storage jars, low shelves and a shaded courtyard in an ancient city',
    'scribal_room': 'a quiet mud-brick writing room with a low work surface, clay tablets and a reed stylus',
    'dense_ancient_city': 'a tightly packed ancient city quarter with flat-roofed mud-brick houses, narrow alleys and irregular courtyards',
    'fortified_city': 'a walled ancient settlement with mud-brick and stone ramparts, a guarded gate and sturdy watchtowers',
    'abandoned_city': 'weathered mud-brick houses and granaries partly buried by desert sand beside a dry irrigation channel',
    'modern_city': 'simple present-day low-rise city buildings, paved streets, a public water point and a clean market frontage',
    'open_trail': 'no houses in the foreground; an open ancient dirt track and low distant hills',
}
SHOT_PROMPTS = {
    'establishing': 'wide establishing composition; show the settlement and surrounding landscape clearly in the middle and far distance; keep the lower foreground simple and open for the animated cast',
    'wide_action': 'wide action composition; leave a clear ground plane and generous empty space in the foreground for full-body animated characters; buildings stay in the background',
    'medium_action': 'medium-wide composition; the key house or village structure is readable behind the action while keeping a clean foreground lane for full-body animated characters',
    'close_detail': 'environment detail composition focused on architectural materials and household objects; keep the middle foreground uncluttered for an animated character overlay',
    'interior': 'simple interior view of an ancient home or storehouse with visible mud-brick or baked-brick walls, a doorway and a few period-appropriate household objects; leave a clear floor area',
}
HABITATION_DEPTH_PROMPTS = {
    'background': 'place the homes on the distant horizon, small and atmospheric',
    'midground': 'place the homes clearly in the middle distance behind a clean open foreground',
    'foreground': 'show one readable home close to the camera while preserving an uncluttered character stage',
    'interior': 'frame the architecture from inside the dwelling, with the floor visible',
}
STYLE_PROMPT = (
    'original minimalist 2D educational webcomic illustration, hand-drawn ink outlines, '
    'bold clean black contour lines, simple readable shapes, flat muted earth colors, '
    'pale sky, sparse iconic background details, consistent visual language, 16:9 wide shot, '
    'empty foreground for animated characters, no people, no characters, no animals, '
    'no lettering, no captions, no logos, no watermark'
)
NEGATIVE_PROMPT = (
    'photorealistic, 3D render, glossy CGI, gradients, overly detailed, cluttered, '
    'people, humans, character, animal, text, letters, logo, watermark, blurry, low quality'
)


def scene_prompt(scene, story_title=None):
    """Build a scene-specific prompt from explicit visual_prompt or script fields."""
    env = str(scene.get('environment') or scene.get('background') or 'plain').lower()
    setting = ENV_PROMPTS.get(env, ENV_PROMPTS['plain'])
    habitation = str(scene.get('habitation') or '').strip().lower()
    home = HABITATION_PROMPTS.get(habitation, habitation.replace('_', ' ') if habitation else '')
    composition = scene.get('composition') if isinstance(scene.get('composition'), dict) else {}
    shot = str(composition.get('shot') or scene.get('shot') or '').strip().lower()
    framing = SHOT_PROMPTS.get(shot, '')
    depth = str(composition.get('habitation_depth') or '').strip().lower()
    depth_prompt = HABITATION_DEPTH_PROMPTS.get(depth, '')
    content = (scene.get('visual_prompt') or scene.get('background_prompt') or
               scene.get('image_prompt') or '').strip()
    if not content:
        caption = str(scene.get('caption') or '').strip()
        narration = ' '.join(str(scene.get('narration') or '').split())[:240]
        props = ', '.join(str(p.get('label') or p.get('type') or '')
                          for p in scene.get('props', []) if isinstance(p, dict))
        details = '; '.join(x for x in [caption, narration, props] if x)
        content = f'script scene: {details}' if details else setting
    else:
        content = f'script scene: {content}'
    title = str(story_title or '').strip()
    title_context = f' Story subject: {title}.' if title and title.isascii() else ''
    return '; '.join(x for x in [setting, home, depth_prompt, framing, title_context.strip(), content, STYLE_PROMPT] if x)


def generation_fingerprint(prompt, settings):
    payload = json.dumps({'prompt': prompt, 'settings': settings}, sort_keys=True,
                         ensure_ascii=False, separators=(',', ':'))
    return hashlib.sha256(payload.encode('utf-8')).hexdigest()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--script', default=os.environ.get('SCRIPT_FILE', 'scripts/short.json'))
    ap.add_argument('--out', default='assets/generated')
    ap.add_argument('--force', action='store_true')
    args = ap.parse_args()
    try:
        import torch
        from diffusers import AutoPipelineForText2Image
    except Exception as e:
        print(f'AI image dependencies unavailable; procedural backgrounds will be used: {e}')
        return 0
    if not torch.cuda.is_available():
        print('No CUDA GPU attached; skipping AI images and using vector backgrounds.')
        return 0
    with open(args.script, encoding='utf-8') as f:
        doc = json.load(f)
    scenes = doc.get('scenes', [])
    if not scenes:
        raise SystemExit('Scene JSON contains no scenes.')
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    model_id = os.environ.get('BACKGROUND_MODEL', 'stable-diffusion-v1-5/stable-diffusion-v1-5')
    is_turbo = 'turbo' in model_id.lower()
    steps = int(os.environ.get('IMAGE_STEPS', '4' if is_turbo else '22'))
    guidance = float(os.environ.get('IMAGE_GUIDANCE', '0.0' if is_turbo else '7.0'))
    width = int(os.environ.get('IMAGE_WIDTH', '768'))
    height = int(os.environ.get('IMAGE_HEIGHT', '432'))
    settings = {'model': model_id, 'steps': steps, 'guidance': guidance,
                'width': width, 'height': height, 'output_size': [1024, 576]}
    todo = []
    for i, scene in enumerate(scenes):
        prompt = scene_prompt(scene, doc.get('title'))
        target = out / f'scene_{i:03}.png'
        metadata = out / f'scene_{i:03}.json'
        fingerprint = generation_fingerprint(prompt, settings)
        cached = False
        if not args.force and target.is_file() and metadata.is_file():
            try:
                cached = json.loads(metadata.read_text(encoding='utf-8')).get('fingerprint') == fingerprint
            except (OSError, json.JSONDecodeError):
                cached = False
        if cached:
            print(f'Scene {i}: matching script-specific background exists; skipping.')
        else:
            todo.append((i, scene, prompt, fingerprint, target, metadata))
    if not todo:
        print(f'AI backgrounds are current for all {len(scenes)} scenes.')
        return 0
    print(f'Loading open-weight image model: {model_id} on {torch.cuda.get_device_name(0)}')
    print(f'Generating {len(todo)} script-specific background(s) at {width}x{height}; {steps} steps, guidance={guidance}')
    pipe = AutoPipelineForText2Image.from_pretrained(
        model_id, torch_dtype=torch.float16, use_safetensors=True)
    if os.environ.get('IMAGE_CPU_OFFLOAD', '0') == '1':
        pipe.enable_model_cpu_offload()
    else:
        pipe.to('cuda')
    try:
        pipe.enable_attention_slicing()
    except Exception:
        pass
    try:
        pipe.set_progress_bar_config(disable=False)
    except Exception:
        pass
    for i, scene, prompt, fingerprint, target, metadata in todo:
        generator = torch.Generator(device='cuda').manual_seed(
            int(scene.get('background_seed', 4100 + i)))
        print(f'[{i + 1}/{len(scenes)}] script scene {i}: {prompt[:220]}')
        image = pipe(prompt=prompt, negative_prompt=NEGATIVE_PROMPT,
                     width=width, height=height, num_inference_steps=steps,
                     guidance_scale=guidance, generator=generator).images[0]
        image = image.resize((1024, 576))
        image.save(target, optimize=True)
        metadata.write_text(json.dumps({
            'scene': i, 'model': model_id, 'fingerprint': fingerprint,
            'prompt': prompt, 'settings': settings,
        }, ensure_ascii=False, indent=2), encoding='utf-8')
        print(f'Saved {target}')
    del pipe
    torch.cuda.empty_cache()
    print(f'Generated {len(todo)} scene-matched background(s); the SVG actors remain consistent.')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
