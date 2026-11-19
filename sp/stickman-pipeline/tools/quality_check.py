#!/usr/bin/env python3
"""Preflight and final-media QC. Critical failures produce non-zero exit."""
import argparse, json, os, re, shutil, subprocess, sys
from fractions import Fraction
from generate_story import validate
import profiles
p=argparse.ArgumentParser(); p.add_argument('--profile',default=None); p.add_argument('--preflight',action='store_true'); p.add_argument('--final',default='output/final_stickman_video.mp4'); p.add_argument('--allow-short',action='store_true'); a=p.parse_args()
if a.profile: os.environ['PROFILE']=a.profile
prof=profiles.active() or {}
errors=[]; warnings=[]
with open(profiles.script_file(),encoding='utf-8') as f: doc=validate(json.load(f))
words=sum(len(s.get('narration','').split()) for s in doc['scenes'])
min_scenes=prof.get('min_scenes',0); min_words=prof.get('min_words',0)
if len(doc['scenes'])<min_scenes: warnings.append(f'Fewer than {min_scenes} scenes for the {prof.get("label","")} profile: pacing may feel sparse.')
if words<min_words: warnings.append(f'{words} narration words: below the {prof.get("label","")} profile minimum of {min_words}.')
if not shutil.which('ffmpeg') or not shutil.which('ffprobe'): errors.append('FFmpeg and ffprobe must both be installed.')
for i,s in enumerate(doc['scenes'],1):
    for sound in s.get('sfx',[]):
        nm=re.sub(r'[^a-zA-Z0-9_-]','',str(sound))
        if nm and not any(os.path.isfile(f'assets/sfx/{nm}.{e}') for e in ('mp3','wav','m4a','ogg')): warnings.append(f'Scene {i}: missing SFX asset {nm}.')
    for ev in s.get('sfx_events',[]):
        nm=re.sub(r'[^a-zA-Z0-9_-]','',str(ev.get('name','')))
        if nm and not any(os.path.isfile(f'assets/sfx/{nm}.{e}') for e in ('mp3','wav','m4a','ogg')): warnings.append(f'Scene {i}: missing timed SFX asset {nm}.')
if a.preflight:
    print(f'Preflight: scenes={len(doc["scenes"])} words={words} actors={len(doc.get("actors",[]))}')
    for x in warnings: print('WARNING:',x)
    for x in errors: print('ERROR:',x)
    print('PREFLIGHT PASS' if not errors else 'PREFLIGHT FAIL'); sys.exit(1 if errors else 0)
path=a.final
if not os.path.isfile(path): errors.append(f'Final video not found: {path}')
else:
    try:
        raw=subprocess.check_output(['ffprobe','-v','error','-show_streams','-show_format','-of','json',path],text=True)
        info=json.loads(raw); streams=info.get('streams',[]); v=next((x for x in streams if x.get('codec_type')=='video'),None); au=next((x for x in streams if x.get('codec_type')=='audio'),None)
        dur=float(info.get('format',{}).get('duration',0));
        if not v: errors.append('No video stream found.')
        else:
            if (v.get('width'),v.get('height'))!=(1920,1080): errors.append(f'Expected 1920x1080, got {v.get("width")}x{v.get("height")}.')
            fps=float(Fraction(v.get('avg_frame_rate') or '0/1')) if str(v.get('avg_frame_rate') or '0/1').split('/')[-1] not in ('0','') else 0.0
            if abs(float(fps)-24)>0.1 and abs(float(fps)-30)>0.1: warnings.append(f'Frame rate is {fps}; target is 24 or 30 FPS.')
        if not au: errors.append('No audio stream found.')
        if dur<=0: errors.append('Invalid or zero duration.')
        lim=profiles.limits()
        if lim and not a.allow_short and not lim[0]<=dur<=lim[1]: errors.append(f'Duration {dur:.1f}s is outside the {prof.get("label","")} profile target of {lim[0]}–{lim[1]}s.')
        # Full decode catches truncated/corrupt output.
        subprocess.run(['ffmpeg','-v','error','-i',path,'-f','null','-'],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.PIPE)
        # Black-frame scan; only warn because intentional fades/cutaways can be black.
        scan=subprocess.run(['ffmpeg','-hide_banner','-i',path,'-vf','blackdetect=d=2:pix_th=0.10','-an','-f','null','-'],text=True,stdout=subprocess.PIPE,stderr=subprocess.PIPE)
        if 'black_start' in scan.stderr: warnings.append('Black-frame intervals detected; review whether they are intentional.')
        # Loudness measurement for reporting, not hard rejection on short samples.
        loud=subprocess.run(['ffmpeg','-hide_banner','-i',path,'-af','volumedetect','-f','null','-'],text=True,stdout=subprocess.PIPE,stderr=subprocess.PIPE)
        m=re.search(r'max_volume: ([^ ]+)',loud.stderr)
        if m and m.group(1)!='-inf' and float(m.group(1).replace(' dB',''))>0: errors.append('Audio clipping detected (peak above 0 dBFS).')
        print(f'FINAL QC: {dur/60:.2f} minutes | {v.get("width")}x{v.get("height")} | {fps:.3f} fps | audio={bool(au)}')
    except Exception as e: errors.append(f'Media QC failed: {e}')
for x in warnings: print('WARNING:',x)
for x in errors: print('ERROR:',x)
print('TECHNICAL QC PASS — editorial, visual, subtitle/lip-sync, audio-balance and license review still required' if not errors else 'TECHNICAL QC FAIL — do not publish')
sys.exit(1 if errors else 0)
