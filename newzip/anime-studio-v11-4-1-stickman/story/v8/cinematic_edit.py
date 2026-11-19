"""FFmpeg EDL editor with hard cuts and real xfade transitions."""
import json, subprocess
from pathlib import Path

def build(edl_path, output):
 d=json.loads(Path(edl_path).read_text(encoding='utf-8')); scenes=d.get('scenes',[]); clips=[]
 for s in scenes:
  p=Path(s['clip'])
  if not p.exists(): raise FileNotFoundError(p)
  dur=float(s.get('duration',float(s.get('out',0))-float(s.get('in',0))))
  if dur<=0: raise ValueError('Each scene duration must be positive')
  clips.append((p,float(s.get('in',0)),dur,str(s.get('transition','cut')).lower(),float(s.get('transition_duration',.6))))
 if not clips: raise ValueError('EDL has no scenes')
 Path(output).parent.mkdir(parents=True,exist_ok=True)
 args=['ffmpeg','-y','-loglevel','error']
 for p,_,_,_,_ in clips:args+=['-i',str(p)]
 filters=[]
 for i,(_,start,dur,_,_) in enumerate(clips):
  filters.append(f'[{i}:v]trim=start={start}:duration={dur},setpts=PTS-STARTPTS,scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2,fps=24,format=yuv420p[v{i}]')
 if len(clips)==1: filters.append('[v0]null[outv]')
 else:
  prev='v0'; elapsed=clips[0][2]
  supported={'fade','dissolve','wipeleft','wiperight','slideleft','slideright','circleopen','smoothleft','radial'}
  for i in range(1,len(clips)):
   trans=clips[i][3]; td=min(clips[i][4],clips[i-1][2]*.45,clips[i][2]*.45)
   if trans not in supported or td<=0:
    out=f'join{i}';filters.append(f'[{prev}][v{i}]concat=n=2:v=1:a=0[{out}]');elapsed+=clips[i][2];prev=out
   else:
    out=f'join{i}';offset=max(0,elapsed-td)
    filters.append(f'[{prev}][v{i}]xfade=transition={trans}:duration={td}:offset={offset}[{out}]')
    elapsed+=clips[i][2]-td;prev=out
  filters.append(f'[{prev}]null[outv]')
 args+=['-filter_complex',';'.join(filters),'-map','[outv]','-an','-c:v','libx264','-crf','18','-preset','veryfast','-pix_fmt','yuv420p',str(output)]
 subprocess.run(args,check=True);return str(output)
if __name__=='__main__':
 import argparse
 p=argparse.ArgumentParser();p.add_argument('edl');p.add_argument('output');a=p.parse_args();print(build(a.edl,a.output))
