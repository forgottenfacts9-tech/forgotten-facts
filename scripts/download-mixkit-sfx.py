#!/usr/bin/env python3
"""Fetch Mixkit Free-License SFX into public/audio/sfx for this user's render workspace.

Mixkit does not permit redistributing raw SFX as a standalone asset pack/template.
This script therefore downloads the assets at build time into the runner workspace.
"""
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError
import hashlib, json, shutil, subprocess, sys, time

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'public' / 'audio' / 'sfx'
ASSETS = [
  {'id':'footsteps','title':'Footsteps on tall grass','mixkit_id':532,'category':'footsteps','tags':['walk','walking','footstep','run']},
  {'id':'rain','title':'Rain long loop','mixkit_id':2394,'category':'rain','tags':['rain','storm','weather']},
  {'id':'night_crickets','title':'Summer night crickets loop','mixkit_id':1789,'category':'animals','tags':['crickets','insects','night','animals']},
  {'id':'forest_birds','title':'European forest ambience','mixkit_id':1213,'category':'animals','tags':['forest','birds','wildlife','nature']},
  {'id':'tech_ambience','title':'Futuristic Sci Fi computer ambience','mixkit_id':2507,'category':'technology','tags':['technology','computer','machine','ambience']},
]

def fetch(url, dest):
    req=Request(url, headers={'User-Agent':'Mozilla/5.0 (compatible; ForgottenFactsSFX/1.0)'})
    with urlopen(req, timeout=45) as r, dest.open('wb') as f:
        shutil.copyfileobj(r,f)

def main():
    OUT.mkdir(parents=True,exist_ok=True)
    results=[]
    for item in ASSETS:
        sid=item['mixkit_id']; wav=OUT/(item['id']+'.wav'); mp3=OUT/(item['id']+'-source.mp3')
        if wav.exists() and wav.stat().st_size>1024:
            data=wav.read_bytes(); status='already-present'
        else:
            wav_url=f'https://assets.mixkit.co/active_storage/sfx/{sid}/{sid}.wav'
            mp3_url=f'https://assets.mixkit.co/active_storage/sfx/{sid}/{sid}-preview.mp3'
            try:
                fetch(wav_url,wav); status='downloaded-wav'
            except Exception as e:
                wav.unlink(missing_ok=True)
                try:
                    fetch(mp3_url,mp3)
                    subprocess.run(['ffmpeg','-y','-i',str(mp3),'-ar','44100','-ac','2','-c:a','pcm_s16le',str(wav)],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
                    mp3.unlink(missing_ok=True); status='downloaded-mp3-converted-to-wav'
                except Exception as e2:
                    mp3.unlink(missing_ok=True); wav.unlink(missing_ok=True)
                    print(f"WARN: {item['title']} could not be downloaded: {e2}",file=sys.stderr)
                    results.append({**item,'file':None,'status':'failed'})
                    continue
            data=wav.read_bytes()
        if len(data)<1024 or data[:4]!=b'RIFF' or data[8:12]!=b'WAVE':
            wav.unlink(missing_ok=True)
            print(f"WARN: invalid WAV for {item['title']}",file=sys.stderr)
            results.append({**item,'file':None,'status':'invalid'}); continue
        results.append({**item,'file':f'audio/sfx/{wav.name}','status':status,'bytes':len(data),'sha256':hashlib.sha256(data).hexdigest(),'source':f'https://mixkit.co/free-sound-effects/{item["category"]}/','download_url':f'https://assets.mixkit.co/active_storage/sfx/{sid}/{sid}.wav'})
        print(f"OK {item['title']}: {len(data):,} bytes ({status})")
    manifest={'provider':'Mixkit','license':'Mixkit Sound Effects Free License','license_url':'https://mixkit.co/license/modal/sfxFree/','downloaded_at_utc':time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime()),'assets':results,'warning':'Do not redistribute raw SFX files as a standalone pack, stock asset, tool/template, or source-file bundle. Use them only incorporated into finished audiovisual end products.'}
    (OUT/'download-manifest.json').write_text(json.dumps(manifest,indent=2,ensure_ascii=False)+'\n')
    good=sum(bool(x.get('file')) for x in results)
    print(f'\nMixkit SFX ready: {good}/{len(ASSETS)} WAV files')
    if good==0:
        print('WARN: no recorded Mixkit assets downloaded; renderer will use its built-in non-verbal procedural fallback cues.', file=sys.stderr)
        # Do not abort the render: all SFX events have deterministic fallback synthesis.
if __name__=='__main__': main()
