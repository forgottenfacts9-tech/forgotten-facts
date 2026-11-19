#!/usr/bin/env python3
"""Validate character reference images and trained LoRA files before a production run."""
import argparse, json
from pathlib import Path
from PIL import Image

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('--bible',default='story/series_bible.json')
    ap.add_argument('--require-lora',action='store_true')
    ap.add_argument('--require-all-refs',action='store_true')
    ap.add_argument('--lora-dir',default='story/lora_weights')
    a=ap.parse_args(); bible=json.loads(Path(a.bible).read_text(encoding='utf-8'))
    errors=[]; warnings=[]; lora_dir=Path(a.lora_dir)
    for name in ('hina','ren','mei'):
        folder=Path('story/lora_refs')/name
        files=sorted(p for p in folder.glob('*') if p.suffix.lower() in ('.png','.jpg','.jpeg','.webp')) if folder.exists() else []
        valid=[]
        for f in files:
            try:
                with Image.open(f) as im:
                    im.verify()
                valid.append(f)
            except Exception as e: errors.append(f'{f}: invalid image ({e})')
        if len(valid)<8:
            msg=f'{name}: {len(valid)} valid reference images; need 8-20 approved images'
            (errors if a.require_all_refs else warnings).append(msg)
        if len(valid)>20: errors.append(f'{name}: {len(valid)} references; maximum is 20')
        cfg=bible.get('lora',{}).get(name,{})
        weights=list(Path('/kaggle/input').rglob(cfg.get('file','__missing__'))) if Path('/kaggle/input').exists() else []
        weights += [lora_dir/cfg.get('file','__missing__')]
        found=next((x for x in weights if x.is_file() and x.stat().st_size>100_000),None)
        if not found:
            msg=f'{name}: trained {cfg.get("file")} not found; run Train Character LoRA first'
            (errors if a.require_lora else warnings).append(msg)
        else: print(f'OK LoRA {name}: {found}')
    for x in warnings: print('WARNING:',x)
    for x in errors: print('ERROR:',x)
    if errors: raise SystemExit(1)
    print('Character asset validation passed.')
if __name__=='__main__': main()
