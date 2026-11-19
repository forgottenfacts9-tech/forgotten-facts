#!/usr/bin/env python3
"""Edge-TTS narration + word timing + FFmpeg music ducking and timed SFX mixer."""
import asyncio, json, os, subprocess, re
import sys
import edge_tts
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import profiles
from audio_timing import coalesce_adjacent_music, group_subtitle_words
VOICE=os.getenv('TTS_VOICE','hi-IN-MadhurNeural'); RATE=os.getenv('TTS_RATE','-8%')

def run(cmd): subprocess.run(cmd,check=True)
def stamp(seconds):
    ms=int(max(0,seconds)*1000); h,ms=divmod(ms,3600000); m,ms=divmod(ms,60000); sec,ms=divmod(ms,1000)
    return f'{h:02}:{m:02}:{sec:02},{ms:03}'
def probe(path):
    return float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','default=nw=1:nk=1',path],text=True).strip())
async def synthesize(text, out):
    comm=edge_tts.Communicate(text, VOICE, rate=RATE, boundary='WordBoundary')
    chunks=[]; boundaries=[]
    async for item in comm.stream():
        if item['type']=='audio': chunks.append(item['data'])
        elif item['type']=='WordBoundary': boundaries.append(item)
    with open(out,'wb') as f:
        for chunk in chunks: f.write(chunk)
    return boundaries

def find_asset(name, folder):
    safe=re.sub(r'[^a-zA-Z0-9_-]','',str(name))
    for ext in ('mp3','wav','m4a','ogg'):
        path=os.path.join(folder,safe+'.'+ext)
        if os.path.isfile(path): return path
    return None

async def main():
    with open(profiles.script_file(),encoding='utf-8') as f: doc=json.load(f)
    os.makedirs('work/voice',exist_ok=True); os.makedirs('assets/sfx',exist_ok=True)
    scene_records=[]; srt=[]; subtitle_words=[]; word_map=[]; cursor=0.0; idx=1
    for i,scene in enumerate(doc['scenes']):
        text=(scene.get('narration') or '').strip()
        if not text: continue
        out=f'work/voice/scene_{i:03}.mp3'; bounds=await synthesize(text,out); dur=probe(out)
        if bounds:
            for b in bounds:
                start=cursor+float(b.get('offset',0))/10_000_000
                end=start+max(.06,float(b.get('duration',0))/10_000_000)
                word=str(b.get('text','')).strip()
                if word:
                    subtitle_words.append({'scene':i,'start':start,'end':end,'text':word})
                    word_map.append({'scene':i,'offset':float(b.get('offset',0))/10_000_000,'duration':max(.06,float(b.get('duration',0))/10_000_000),'text':word}); idx+=1
        else:
            words=re.findall(r'\S+',text); step=dur/max(1,len(words))
            for j,w in enumerate(words):
                subtitle_words.append({'scene':i,'start':cursor+j*step,'end':cursor+(j+1)*step,'text':w})
                word_map.append({'scene':i,'offset':j*step,'duration':step,'text':w}); idx+=1
        scene_records.append({'index':i,'start':cursor,'duration':dur,'scene':scene})
        cursor+=dur
    if not scene_records: raise SystemExit('No narration found in the selected script')
    for cue_no, cue in enumerate(group_subtitle_words(subtitle_words), 1):
        srt.append(f'{cue_no}\n{stamp(cue["start"])} --> {stamp(cue["end"])}\n{cue["text"]}\n')
    with open('work/voice/concat.txt','w',encoding='utf-8') as f:
        for r in scene_records: f.write("file '"+os.path.abspath(f"work/voice/scene_{r['index']:03}.mp3")+"'\n")
    run(['ffmpeg','-y','-f','concat','-safe','0','-i','work/voice/concat.txt','-c:a','libmp3lame','-q:a','3','work/voiceover.mp3'])
    with open('work/subtitles.srt','w',encoding='utf-8') as f: f.write('\n'.join(srt))
    with open('work/word_boundaries.json','w',encoding='utf-8') as f: json.dump(word_map,f,ensure_ascii=False,indent=2)
    with open('work/scene_durations.json','w',encoding='utf-8') as f: json.dump({str(r['index']):r['duration'] for r in scene_records},f,indent=2)
    # Input 0 is narration; optional music is side-chain ducked by narration.
    inputs=['-i','work/voiceover.mp3']; filters=['[0:a]volume=1.0[voice]']; labels=['[voice]']; n=1
    # A scene may select assets/music/<key>.mp3; otherwise assets/music.mp3
    # is used as the continuous score. Each cue gets fades and voice ducking.
    music_events=[]
    for r in scene_records:
        cue=r['scene'].get('music')
        if isinstance(cue,dict): cue_name=cue.get('track',''); cue_volume=float(cue.get('volume',0.20))
        else: cue_name=str(cue or ''); cue_volume=0.20
        if cue_name.lower() in ('off','none','silent'): continue
        cue_path=find_asset(cue_name,'assets/music') if cue_name and cue_name.lower() not in ('default','global') else None
        if not cue_path: cue_path=find_asset('music','assets')
        if cue_path: music_events.append((cue_path,r['start'],r['duration'],max(0,min(1,cue_volume))))
    # Keep a selected bed running across adjacent scenes instead of restarting it at every cut.
    music_events=coalesce_adjacent_music(music_events)
    for mi,(music_path,music_start,music_dur,music_volume) in enumerate(music_events):
        inputs += ['-stream_loop','-1','-i',music_path]
        delay=int(music_start*1000); fade=max(.15,min(1.0,music_dur/3)); fadeout=max(0.0,music_dur-fade)
        filters.append(f'[{n}:a]atrim=duration={music_dur:.3f},afade=t=in:st=0:d={fade:.3f},afade=t=out:st={fadeout:.3f}:d={fade:.3f},volume={music_volume:.3f},adelay={delay}|{delay}[musicraw{mi}]')
        filters.append(f'[musicraw{mi}][0:a]sidechaincompress=threshold=0.025:ratio=5:attack=25:release=450[musicduck{mi}]')
        labels.append(f'[musicduck{mi}]'); n+=1
    sfx_count=0
    for r in scene_records:
        scene=r['scene']; events=[]
        for name in scene.get('sfx',[]): events.append({'name':name,'at':0,'volume':scene.get('sfx_volume',0.42)})
        if scene.get('sound'): events.append({'name':scene['sound'],'at':0,'volume':scene.get('sfx_volume',0.42)})
        events += scene.get('sfx_events',[])
        for ev in events:
            path=find_asset(ev.get('name',''),'assets/sfx')
            if not path: continue
            at=max(0,min(float(r['duration']),float(ev.get('at',0))))
            absolute=r['start']+at; vol=max(0,min(1,float(ev.get('volume',scene.get('sfx_volume',0.42)))))
            inputs += ['-i',path]
            delay=int(absolute*1000)
            filters.append(f'[{n}:a]volume={vol:.3f},adelay={delay}|{delay},aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo[sfx{n}]')
            labels.append(f'[sfx{n}]'); n+=1; sfx_count+=1
    filters.append(''.join(labels)+f'amix=inputs={len(labels)}:duration=first:dropout_transition=2,loudnorm=I=-16:TP=-1.5:LRA=11,alimiter=limit=0.95[mix]')
    run(['ffmpeg','-y',*inputs,'-filter_complex',';'.join(filters),'-map','[mix]','-ar','48000','-ac','2','-c:a','aac','-b:a','192k','work/final_audio.m4a'])
    print(f'Audio ready: {len(scene_records)} scenes, {idx-1} word timestamps, {sfx_count} scene/action-timed SFX; FFmpeg music ducking + loudness normalization complete.')
asyncio.run(main())
