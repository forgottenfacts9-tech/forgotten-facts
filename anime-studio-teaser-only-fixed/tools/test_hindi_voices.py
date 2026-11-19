#!/usr/bin/env python3
"""Synthesize and validate every configured Hindi character voice using Edge TTS."""
import argparse, asyncio, json, shutil, subprocess
from pathlib import Path
import edge_tts

async def main_async(bible_path: Path, out: Path):
    bible=json.loads(bible_path.read_text(encoding='utf-8'))
    out.mkdir(parents=True,exist_ok=True)
    available=await edge_tts.list_voices()
    names={v['ShortName'] for v in available}
    report=[]
    for speaker,spec in bible.get('voices',{}).items():
        voice=spec.get('override_voice') or spec.get('voice')
        if not voice or voice not in names:
            raise RuntimeError(f'{speaker}: configured Hindi voice {voice!r} is not available from Edge TTS')
        target=out/f'{speaker}.mp3'
        sample=f'नमस्ते। यह {speaker} की आवाज़ जाँच है। आज हम एक नई कहानी शुरू करेंगे।'
        last=None
        for attempt in range(3):
            try:
                await edge_tts.Communicate(sample,voice,rate=spec.get('rate','+0%'),pitch=spec.get('pitch','+0Hz')).save(str(target))
                break
            except Exception as e:
                last=e
                await asyncio.sleep(2*(attempt+1))
        if not target.exists() or target.stat().st_size<1000:
            raise RuntimeError(f'{speaker}: Hindi voice synthesis failed: {last}')
        probe=subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',str(target)],capture_output=True,text=True)
        try: duration=float(probe.stdout.strip())
        except ValueError: duration=0
        if probe.returncode or duration<0.25: raise RuntimeError(f'{speaker}: invalid generated audio')
        report.append({'speaker':speaker,'voice':voice,'file':str(target),'duration_seconds':duration,'bytes':target.stat().st_size})
        print(f'OK {speaker}: {voice}, {duration:.2f}s, {target.stat().st_size} bytes')
    (out/'voice_test_report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
    print('All configured Hindi voices passed live synthesis test.')

def main():
    p=argparse.ArgumentParser();p.add_argument('--bible',default='story/series_bible.json');p.add_argument('--out',default='work/voice_smoke_test');a=p.parse_args()
    if not shutil.which('ffprobe'): raise SystemExit('ffprobe is required; install FFmpeg first')
    asyncio.run(main_async(Path(a.bible),Path(a.out)))
if __name__=='__main__': main()
