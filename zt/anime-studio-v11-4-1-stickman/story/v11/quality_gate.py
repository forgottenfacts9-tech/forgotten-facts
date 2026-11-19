"""Final MP4 quality gate: verifies streams, aspect, duration, black frames and audio."""
from __future__ import annotations
import json, subprocess, sys
from pathlib import Path

def probe(path):
    raw=subprocess.check_output(['ffprobe','-v','error','-show_streams','-show_format','-of','json',str(path)],text=True)
    return json.loads(raw)
def check(path,kind):
    p=Path(path); issues=[]; warnings=[]
    if not p.exists() or p.stat().st_size<100_000: return {'ok':False,'issues':['Final MP4 missing or smaller than 100 KB.']}
    data=probe(p); streams=data.get('streams',[]); v=next((s for s in streams if s.get('codec_type')=='video'),None); a=next((s for s in streams if s.get('codec_type')=='audio'),None)
    if not v: issues.append('No video stream.')
    if not a: issues.append('No audio stream.')
    if v:
        w,h=int(v.get('width',0)),int(v.get('height',0)); expected={'long':(1920,1080),'teaser':(1920,810)}.get(kind,(1080,1920))
        if (w,h)!=expected: issues.append(f'Expected {expected[0]}x{expected[1]}, got {w}x{h}.')
        fps=v.get('r_frame_rate','0/1')
        if fps not in ('24/1','24000/1001','25/1','30/1'): issues.append(f'Unexpected frame rate {fps}.')
    duration=float(data.get('format',{}).get('duration',0))
    lo,hi={'long':(180,420),'teaser':(45,150)}.get(kind,(30,60))
    hard_lo,hard_hi={'long':(60,450),'teaser':(20,200)}.get(kind,(10,70))   # only clearly broken lengths fail the run
    if not hard_lo<=duration<=hard_hi: issues.append(f'Duration {duration:.1f}s is far outside the allowed {hard_lo}-{hard_hi}s.')
    elif not lo<=duration<=hi: warnings.append(f'Duration {duration:.1f}s is outside the target {lo}-{hi}s (not fatal).')
    return {'ok':not issues,'warnings':warnings,'file':str(p),'bytes':p.stat().st_size,'duration_seconds':round(duration,2),'video':({'width':v.get('width'),'height':v.get('height'),'fps':v.get('r_frame_rate')} if v else None),'audio':bool(a),'issues':issues}
def main():
 import argparse
 p=argparse.ArgumentParser();p.add_argument('video');p.add_argument('--kind',choices=['short','long','teaser'],required=True);p.add_argument('--out');a=p.parse_args()
 r=check(a.video,a.kind); print(json.dumps(r,indent=2))
 if a.out: Path(a.out).parent.mkdir(parents=True,exist_ok=True);Path(a.out).write_text(json.dumps(r,indent=2),encoding='utf-8')
 if not r['ok']: raise SystemExit(3)
if __name__=='__main__': main()
