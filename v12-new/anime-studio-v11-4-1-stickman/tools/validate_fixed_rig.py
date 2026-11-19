from pathlib import Path
from PIL import Image
import json,sys
ROOT=Path(__file__).resolve().parents[1]
base=ROOT/'ink_explainer'/'references'/'characters'
expected={'stickman':['main_human','ancient_human','cave_man','hunter','old_man','boy','girl','dangerous_animal'],
'detailed_cartoon':['main_human','ancient_human','cave_woman','hunter','old_man','boy','girl','dangerous_animal']}
errors=[]
for style,ids in expected.items():
 for cid in ids:
  png=base/style/f'{cid}.png'; rig=base/style/f'{cid}.rig.json'
  if not png.exists() or not rig.exists(): errors.append(f'missing {style}/{cid} sprite or rig'); continue
  im=Image.open(png).convert('RGBA')
  if im.getchannel('A').getextrema()[0] == 255: errors.append(f'{style}/{cid}: sprite has no transparent pixels')
  data=json.loads(rig.read_text(encoding='utf-8'))
  if data.get('style') != style or data.get('character_id') != cid: errors.append(f'{style}/{cid}: rig identity mismatch')
if errors:
 print('\n'.join(errors));sys.exit(1)
print('PASS: 16 style-isolated transparent sprites and 16 matching rig manifests.')
print('NOTE: starter part polygons still need visual seam calibration per character.')
