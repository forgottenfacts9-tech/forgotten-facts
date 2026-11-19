"""Composite approved sprite PNGs over background plates listed in a scene manifest.
Manifest: {style, scenes:[{id,background_asset,character,x?,y?,height_ratio?}]}
"""
from pathlib import Path
import argparse,json
from ink_explainer.animation.fixed_sprite_rig import render_pose
from ink_explainer.animation.scene_compositor import composite_fixed_character
ROOT=Path(__file__).resolve().parents[1]
p=argparse.ArgumentParser();p.add_argument('manifest');p.add_argument('--output',default='outputs/fixed_scenes');a=p.parse_args()
m=json.loads(Path(a.manifest).read_text(encoding='utf-8'));style=m['style']
if style not in ('stickman','detailed_cartoon'): raise SystemExit('style must be stickman or detailed_cartoon')
for scene in m['scenes']:
 cid=scene['character']; folder=ROOT/'ink_explainer'/'references'/'characters'/style
 rig=folder/f'{cid}.rig.json'; bg=Path(scene['background_asset']); bg=bg if bg.is_absolute() else ROOT/bg
 pose=scene.get('pose',{})
 posed=Path(a.output)/'posed'/f"{scene['id']}_{cid}.png";render_pose(rig,pose,posed)
 out=Path(a.output)/f"{scene['id']}.png"
 composite_fixed_character(bg,posed,out,x=scene.get('x',.5),y=scene.get('y',.95),height_ratio=scene.get('height_ratio',.72))
 print(out)
