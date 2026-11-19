"""Validate story and prepare V8 director, LTX plan and acting manifest."""
import argparse, json, subprocess, sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
def main():
 p=argparse.ArgumentParser();p.add_argument('episode');p.add_argument('--out',default='work/v8');a=p.parse_args();out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
 ep=Path(a.episode)
 subprocess.run([sys.executable,str(ROOT/'tools/film_doctor.py'),str(ep)],check=True)
 subprocess.run([sys.executable,str(ROOT/'tools/check_storyboard.py'),str(ep)],check=True)
 subprocess.run([sys.executable,str(ROOT/'story/v7/ltx_plan.py'),str(ep),str(out/'ltx_plan.json')],check=True)
 subprocess.run([sys.executable,str(ROOT/'story/acting_manifest.py'),str(ep),str(out/'acting_manifest.json')],check=True)
 subprocess.run([sys.executable,str(ROOT/'story/v8/scene_director.py'),str(ep),'--out',str(out/'scene_director.json')],check=True)
 subprocess.run([sys.executable,str(ROOT/'story/v8/asset_preflight.py'),str(ep),'--out',str(out/'asset_requirements.json')],check=True)
 print('V8 preparation complete:',out)
if __name__=='__main__':main()
