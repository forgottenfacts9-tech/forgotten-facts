"""Extract approved single-character sprites from the two supplied master sheets.
Background removal is edge-connected only: enclosed white faces/highlights stay intact.
"""
from pathlib import Path
from collections import deque
from PIL import Image
import json, math
ROOT=Path(__file__).resolve().parents[1]
REF=ROOT/'ink_explainer'/'references'
OUT=REF/'characters'
# Boxes are hand-selected from the uploaded master sheets, in source-image pixels.
BOXES={
 'stickman':{
  'main_human':(25,60,125,290),'ancient_human':(455,60,560,290),'cave_man':(835,60,955,290),
  'hunter':(1195,60,1345,290),'dangerous_animal':(1360,50,1530,290),
  'old_man':(1275,360,1370,620),'boy':(1370,360,1450,620),'girl':(1450,360,1535,620)},
 'detailed_cartoon':{
  'main_human':(15,65,125,350),'ancient_human':(455,65,575,350),'cave_woman':(850,65,980,350),
  'hunter':(1190,65,1355,350),'dangerous_animal':(1370,55,1660,350),
  'old_man':(1380,350,1485,730),'boy':(1470,350,1565,730),'girl':(1550,350,1665,730)} }

def remove_edge_paper(im, threshold=58):
    im=im.convert('RGB'); w,h=im.size; px=im.load(); seen=bytearray(w*h); q=deque()
    # use corner median as paper reference
    samples=[px[2,2],px[w-3,2],px[2,h-3],px[w-3,h-3]]
    bg=tuple(sorted(s[i] for s in samples)[len(samples)//2] for i in range(3))
    def close(c): return sum((int(c[i])-bg[i])**2 for i in range(3))**.5 < threshold
    for x in range(w):
      for y in (0,h-1):
       if close(px[x,y]): q.append((x,y)); seen[y*w+x]=1
    for y in range(h):
      for x in (0,w-1):
       if close(px[x,y]) and not seen[y*w+x]: q.append((x,y)); seen[y*w+x]=1
    while q:
      x,y=q.popleft()
      for nx,ny in ((x-1,y),(x+1,y),(x,y-1),(x,y+1)):
       if 0<=nx<w and 0<=ny<h:
        k=ny*w+nx
        if not seen[k] and close(px[nx,ny]): seen[k]=1; q.append((nx,ny))
    rgba=im.convert('RGBA'); a=Image.new('L',(w,h)); a.putdata([0 if seen[i] else 255 for i in range(w*h)]); rgba.putalpha(a)
    bbox=rgba.getbbox(); return rgba.crop(bbox) if bbox else rgba

def default_rig(sprite_path, style, cid):
    # Editable normalized segmentation guides. Character sprite pixels remain source artwork.
    # Fine-tune polygons for unusually shaped costumes/animals in rig.json before production.
    if cid=='dangerous_animal':
      parts={'torso':{'polygon':[[.18,.25],[.83,.22],[.96,.65],[.25,.82]],'pivot':[.52,.52]},
             'head':{'polygon':[[.65,.05],[.98,.05],[1,.48],[.68,.48]],'pivot':[.78,.32]},
             'left_thigh':{'polygon':[[.2,.58],[.48,.6],[.48,.95],[.18,.95]],'pivot':[.32,.64]},
             'right_thigh':{'polygon':[[.55,.55],[.82,.58],[.9,.95],[.62,.95]],'pivot':[.68,.62]}}
    else:
      parts={
       'torso':{'polygon':[[.28,.28],[.72,.28],[.78,.60],[.22,.60]],'pivot':[.5,.36]},
       'head':{'polygon':[[.25,.00],[.76,.00],[.80,.32],[.20,.32]],'pivot':[.5,.25]},
       'left_upper_arm':{'polygon':[[.18,.29],[.36,.31],[.31,.49],[.12,.48]],'pivot':[.28,.33]},
       'right_upper_arm':{'polygon':[[.64,.30],[.82,.29],[.9,.49],[.7,.49]],'pivot':[.72,.33]},
       'left_forearm':{'polygon':[[.10,.45],[.28,.46],[.25,.65],[.08,.65]],'pivot':[.18,.47]},
       'right_forearm':{'polygon':[[.72,.45],[.91,.45],[.94,.65],[.76,.65]],'pivot':[.82,.47]},
       'left_thigh':{'polygon':[[.27,.56],[.49,.56],[.47,.79],[.25,.79]],'pivot':[.37,.59]},
       'right_thigh':{'polygon':[[.51,.56],[.73,.56],[.76,.79],[.53,.79]],'pivot':[.63,.59]},
       'left_shin':{'polygon':[[.25,.76],[.46,.76],[.45,1],[.22,1]],'pivot':[.35,.78]},
       'right_shin':{'polygon':[[.54,.76],[.76,.76],[.78,1],[.55,1]],'pivot':[.65,.78]}}
    return {'character_id':cid,'style':style,'sprite':sprite_path.name,'identity_lock':{'master_sheet_is_source_of_truth':True,'diffusion_regeneration_for_character':False,'preserve_source_pixels':True},'parts':parts,'note':'Polygons are starter segmentation guides. Inspect/tune per-character polygons for production-quality joint seams.'}

def main():
  manifests=[]
  for style,items in BOXES.items():
    sheet=Image.open(REF/('workflow_01_stickman_master.png' if style=='stickman' else 'workflow_02_detailed_cartoon_master.png'))
    dest=OUT/style; dest.mkdir(parents=True,exist_ok=True)
    for cid,box in items.items():
      sprite=remove_edge_paper(sheet.crop(box))
      # Add transparent safety margin to allow rotations without clipping.
      pad=max(24,int(max(sprite.size)*.08)); canvas=Image.new('RGBA',(sprite.width+pad*2,sprite.height+pad*2),(0,0,0,0)); canvas.alpha_composite(sprite,(pad,pad))
      path=dest/f'{cid}.png'; canvas.save(path)
      rig=default_rig(path,style,cid); rigpath=dest/f'{cid}.rig.json'; rigpath.write_text(json.dumps(rig,indent=2),encoding='utf-8')
      manifests.append({'style':style,'character_id':cid,'sprite':str(path.relative_to(ROOT)),'rig':str(rigpath.relative_to(ROOT)),'size':list(canvas.size)})
  (OUT/'asset_manifest.json').write_text(json.dumps(manifests,indent=2),encoding='utf-8')
  print(f'Extracted {len(manifests)} sprites from supplied master sheets.')
if __name__=='__main__': main()
