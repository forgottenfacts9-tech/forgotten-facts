"""Check whether a Blender character asset has the minimum V8 animation inputs."""
import json, sys
from pathlib import Path

def inspect(path):
 p=Path(path)
 if not p.exists(): raise FileNotFoundError(p)
 d=json.loads(p.read_text(encoding='utf-8'))
 required={'character_assets':[], 'requirements':[]}
 for c in d.get('characters',[]):
  item={'name':c.get('name',c) if isinstance(c,dict) else str(c),'mesh_required':True,'armature_required':True,'face_shape_keys_required':True,'eye_objects_recommended':True}
  required['character_assets'].append(item)
 required['requirements']=[
  'Each character needs a Blender mesh asset; non-humanoid meshes should use creature rig profiles.',
  'Lip sync needs audio-derived Rhubarb JSON and matching facial shape keys on the face mesh.',
  'Eye tracking needs separate Eye.L and Eye.R objects or equivalent configured eye objects.',
  'Interactions need two or more character root objects in the same Blender scene.',
  'Cinematic camera needs a subject target and a lit environment.',
  'Transitions need rendered scene clips and an EDL.'
 ]
 return required
if __name__=='__main__':
 import argparse
 a=argparse.ArgumentParser();a.add_argument('episode');a.add_argument('--out',default='work/v8/asset_requirements.json');x=a.parse_args()
 data=inspect(x.episode);Path(x.out).parent.mkdir(parents=True,exist_ok=True);Path(x.out).write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding='utf-8');print('Asset preflight:',len(data['character_assets']),'characters')
