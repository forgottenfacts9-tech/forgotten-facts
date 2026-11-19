from pathlib import Path
import argparse
from ink_explainer.animation.fixed_sprite_rig import make_walk_cycle, render_pose
from ink_explainer.animation.scene_compositor import composite_fixed_character
ROOT=Path(__file__).resolve().parents[1]
p=argparse.ArgumentParser(description='Render from locked master-sheet character pixels')
p.add_argument('--style',choices=['stickman','detailed_cartoon'],required=True)
p.add_argument('--character',required=True)
p.add_argument('--action',choices=['idle','walk'],default='walk')
p.add_argument('--output',default='outputs/fixed_rig')
a=p.parse_args()
rig=ROOT/'ink_explainer'/'references'/'characters'/a.style/f'{a.character}.rig.json'
if not rig.exists(): raise SystemExit(f'No locked character rig: {rig}')
out=Path(a.output)
if a.action=='walk':
 frames=make_walk_cycle(rig,out/f'{a.style}_{a.character}_walk',frames=12)
 print('\n'.join(frames))
else:
 image=render_pose(rig,{},out/f'{a.style}_{a.character}_idle.png'); print(image)
