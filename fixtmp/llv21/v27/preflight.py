#!/usr/bin/env python3
"""Read-only configuration check. Does not expose secret values."""
import os, sys, shutil
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
checks=[]
def check(label, ok, detail):
    checks.append((label,bool(ok),detail)); print(('PASS' if ok else 'WARN')+' | '+label+' | '+detail)
check('Blender executable', bool(shutil.which(os.getenv('BLENDER_BIN','blender'))), 'Blender found on PATH' if shutil.which(os.getenv('BLENDER_BIN','blender')) else 'Install Blender or set BLENDER_BIN')
check('FFmpeg', bool(shutil.which('ffmpeg')), 'ffmpeg found' if shutil.which('ffmpeg') else 'Install ffmpeg')
check('FFprobe', bool(shutil.which('ffprobe')), 'ffprobe found' if shutil.which('ffprobe') else 'Install ffprobe')
check('Project scene script', (ROOT/'surreal_scene.py').is_file(), 'surreal_scene.py present')
check('Titles database', (ROOT/'titles.json').is_file(), 'titles.json present')
check('YouTube OAuth secrets', all(os.getenv(k) for k in ('CLIENT_ID','CLIENT_SECRET','REFRESH_TOKEN')), 'all three credentials available' if all(os.getenv(k) for k in ('CLIENT_ID','CLIENT_SECRET','REFRESH_TOKEN')) else 'missing one or more; live upload cannot run (values are never printed)')
check('Kaggle remote GPU', False, 'not wired/verified by this repository; current GitHub runner is CPU')
failed=[x for x in checks if not x[1] and x[0] not in ('YouTube OAuth secrets','Kaggle remote GPU')]
print(f'\nV27 preflight: {len(checks)-len(failed)} checks passed/soft-warned; blocking failures={len(failed)}')
sys.exit(1 if failed else 0)
