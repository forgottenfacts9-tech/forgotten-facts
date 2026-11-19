#!/usr/bin/env python3
"""Lovely Loops V20: image -> TripoSR GLB -> DINO/SAM masks -> semantic-assisted Blender rig -> MP4."""
import argparse, os, shutil, subprocess, sys
from pathlib import Path
ROOT=Path(__file__).resolve().parent

def run(cmd,cwd=None):
    print('\n>>>',' '.join(map(str,cmd)),flush=True); subprocess.run(list(map(str,cmd)),cwd=cwd,check=True)
def main():
    p=argparse.ArgumentParser(description='One monster image to best-effort semantic 3D rig and MP4')
    p.add_argument('--image',required=True); p.add_argument('--out',default='output'); p.add_argument('--blender',default='blender')
    p.add_argument('--triposr-dir',default='third_party/TripoSR'); p.add_argument('--bootstrap',action='store_true')
    p.add_argument('--skip-semantic',action='store_true',help='Skip DINO/SAM; use geometry fallback only')
    p.add_argument('--box-threshold',type=float,default=.22); p.add_argument('--text-threshold',type=float,default=.18)
    a=p.parse_args(); image=Path(a.image).expanduser().resolve(); out=Path(a.out).expanduser().resolve(); repo=(ROOT/a.triposr_dir).resolve()
    if not image.is_file(): p.error(f'Image not found: {image}')
    blender=shutil.which(a.blender) or (a.blender if Path(a.blender).is_file() else None)
    if not blender: p.error('Blender executable not found. Install Blender and pass --blender /path/to/blender')
    if a.bootstrap:
        if not repo.exists(): repo.parent.mkdir(parents=True,exist_ok=True); run(['git','clone','--depth','1','https://github.com/VAST-AI-Research/TripoSR.git',repo])
        run([sys.executable,'-m','pip','install','-r',repo/'requirements.txt'])
    if not (repo/'run.py').is_file(): p.error(f'TripoSR missing at {repo}; run with --bootstrap or clone it first')
    out.mkdir(parents=True,exist_ok=True); model_dir=out/'triposr'; model_dir.mkdir(exist_ok=True)
    run([sys.executable,'run.py',str(image),'--output-dir',str(model_dir),'--model-save-format','glb'],cwd=repo)
    glbs=sorted(model_dir.rglob('*.glb'),key=lambda x:x.stat().st_mtime,reverse=True)
    if not glbs: raise RuntimeError('TripoSR produced no GLB. Check its installation/logs.')
    semdir=out/'semantic'; semdir.mkdir(exist_ok=True)
    if not a.skip_semantic:
        run([sys.executable,ROOT/'kaggle'/'semantic_segment.py','--image',image,'--out',semdir,'--box-threshold',str(a.box_threshold),'--text-threshold',str(a.text_threshold)])
    else:
        import json
        (semdir/'semantic_parts.json').write_text(json.dumps({'parts':[],'warnings':['Semantic stage skipped; geometry fallback only.']}))
    blend=out/(image.stem+'_V20_rigged.blend'); mp4=out/(image.stem+'_V20_animation.mp4'); report=out/(image.stem+'_V20_report.json')
    run([blender,'-b','--python',ROOT/'blender'/'semantic_auto_rig_render_v20.py','--',glbs[0],semdir/'semantic_parts.json',semdir,blend,mp4,report])
    print('\nV20 PIPELINE FINISHED'); print('GLB:',glbs[0]); print('BLEND:',blend); print('MP4:',mp4); print('REPORT:',report)
if __name__=='__main__': main()
