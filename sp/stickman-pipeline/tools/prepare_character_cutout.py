#!/usr/bin/env python3
"""Prepare transparent whole-character cutouts from approved reference crops.
This does NOT split limbs into independent rig layers. Run in Kaggle after installing rembg.
"""
import argparse
from pathlib import Path
from PIL import Image

def main():
 p=argparse.ArgumentParser()
 p.add_argument('--input',required=True); p.add_argument('--output',required=True)
 a=p.parse_args()
 try:
  from rembg import remove, new_session
 except Exception as e: raise SystemExit('Install rembg first: pip install rembg\n'+str(e))
 src=Image.open(a.input).convert('RGBA')
 session=new_session('isnet-general-use')
 out=remove(src,session=session)
 Path(a.output).parent.mkdir(parents=True,exist_ok=True)
 out.save(a.output)
 print('Saved whole-character transparent cutout:',a.output)
 print('NOTICE: this is one cutout, NOT separate head/torso/limb layers.')
if __name__=='__main__': main()
