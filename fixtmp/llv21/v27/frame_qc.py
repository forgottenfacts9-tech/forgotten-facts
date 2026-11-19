#!/usr/bin/env python3
"""V27 frame-level validation and contact-sheet generator (Pillow only)."""
import argparse, json, math
from pathlib import Path
from PIL import Image, ImageStat, ImageChops, ImageDraw

def main():
    p=argparse.ArgumentParser()
    p.add_argument('--frames-dir', required=True)
    p.add_argument('--expected', type=int, required=True)
    p.add_argument('--width', type=int, required=True)
    p.add_argument('--height', type=int, required=True)
    p.add_argument('--report', default='frame_qc.json')
    p.add_argument('--contact-sheet', default='contact_sheet.jpg')
    a=p.parse_args(); d=Path(a.frames_dir)
    files=sorted(d.glob('f_*.png'))
    errors=[]; warnings=[]; stats=[]; thumbs=[]
    if len(files)!=a.expected: errors.append(f'Expected {a.expected} frames, found {len(files)}')
    expected_names={f'f_{i:04d}.png' for i in range(a.expected)}
    missing=sorted(expected_names-{x.name for x in files})
    if missing: errors.append('Missing frames: '+', '.join(missing[:10]))
    for f in files:
        try:
            im=Image.open(f).convert('RGB')
            if im.size!=(a.width,a.height): errors.append(f'{f.name}: expected {a.width}x{a.height}, got {im.width}x{im.height}')
            st=ImageStat.Stat(im); mean=sum(st.mean)/3
            if mean<2.0: warnings.append(f'{f.name}: nearly black frame (mean={mean:.2f})')
            stats.append({'file':f.name,'mean_luma_rgb':round(mean,3)})
            im.thumbnail((180,320)); thumbs.append((f.name,im.copy()))
        except Exception as e: errors.append(f'{f.name}: unreadable PNG: {e}')
    seam=None
    if len(files)>=2:
        try:
            first=Image.open(files[0]).convert('RGB').resize((96,170))
            last=Image.open(files[-1]).convert('RGB').resize((96,170))
            diff=ImageChops.difference(first,last)
            seam=round(sum(ImageStat.Stat(diff).mean)/3,3)
            if seam>35: warnings.append(f'First/last frame visual difference is high ({seam}); inspect loop manually')
        except Exception as e: warnings.append(f'Could not calculate loop seam: {e}')
    if thumbs:
        cols=4; rows=math.ceil(len(thumbs)/cols); cellw,cellh=190,345
        sheet=Image.new('RGB',(cols*cellw,rows*cellh),(18,18,24)); draw=ImageDraw.Draw(sheet)
        for i,(name,im) in enumerate(thumbs):
            x=(i%cols)*cellw+5; y=(i//cols)*cellh+5
            sheet.paste(im,(x,y+18)); draw.text((x,y),name,fill='white')
        sheet.save(a.contact_sheet,quality=88)
    report={'version':'V27','expected_frames':a.expected,'found_frames':len(files),'resolution':[a.width,a.height], 'loop_endpoint_rgb_mean_abs_diff':seam,'warnings':warnings,'errors':errors,'frames':stats,'passed':not errors}
    Path(a.report).write_text(json.dumps(report,indent=2),encoding='utf-8')
    print(json.dumps({k:report[k] for k in ('expected_frames','found_frames','resolution','loop_endpoint_rgb_mean_abs_diff','warnings','errors','passed')},indent=2))
    if errors: raise SystemExit(1)
if __name__=='__main__': main()
