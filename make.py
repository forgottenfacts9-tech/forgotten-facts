"""Render a queued script to isolated output/<job>/ assets and video."""
import json, shutil, subprocess, sys
from pathlib import Path
import animator
ROOT=Path(__file__).parent
ASSETS=ROOT/'assets'; OUT_ROOT=ROOT/'output'; FPS=30
FONTS=[ASSETS/'fonts'/'HindSiliguri-Regular.ttf',ASSETS/'fonts'/'NotoSansBengali-Regular.ttf',ASSETS/'fonts'/'font.ttf',Path('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf')]
def run(cmd): subprocess.run(cmd,check=True)
def font_file(): return next((f for f in FONTS if f.exists()),None)
def esc_path(p):
    s=str(p).replace('\\','/')
    if "'" in s: raise ValueError(f"Path contains an apostrophe, which ffmpeg filters cannot quote: {s}")
    return s.replace(':','\\:')
def pos_expr(motion,sec):
    cx='(W-w)/2'; by='H-h-30'
    if motion=='walk': return f'W*0.12+(W*0.76-w)*t/{sec}',f'{by}-8*abs(sin(t*PI*4))'
    if motion=='slide_in': return f'if(lt(t,1),{cx}-({cx}+w)*(1-t),{cx})',by
    if motion=='breathe': return cx,f'{by}+3*sin(t*PI)'
    if motion=='shake': return f'{cx}+6*sin(t*47)',f'{by}+4*sin(t*61)'
    return cx,by
def dimensions(data):
    aspect=data.get('aspect','16:9')
    if aspect in ('9:16','vertical','shorts','reels'): return 720,1280
    if aspect!='16:9': raise ValueError("aspect must be '16:9' or '9:16'")
    return 1280,720
def build_scene(idx,scene,tmp,out,W,H):
    sec=float(scene['sec'])
    if sec<=0: raise ValueError(f'Scene {idx+1} sec must be positive')
    motion=scene.get('motion',''); char_h=min(int(scene.get('char_h',480)),int(H*.72)); dest=tmp/f'scene_{idx:02d}.mp4'
    bg=out/'bg'/f'scene_{idx:02d}.png'
    ins=['-loop','1','-framerate',str(FPS),'-t',str(sec),'-i',str(bg)] if bg.exists() else ['-f','lavfi','-t',str(sec),'-i',f'color=c=0x101828:s={W}x{H}:r={FPS}']
    cdir=tmp/f'char_{idx:02d}'; animator.render_character_sequence(scene,cdir,FPS,sec,char_h,max_h=int(H*.85)); ins+=['-framerate',str(FPS),'-i',str(cdir/'f_%05d.png')]
    if motion=='pan':
        bg_filter=f"[0:v]scale={int(W*1.2)}:{int(H*1.2)}:force_original_aspect_ratio=increase,crop={W}:{H}:x='(iw-{W})*t/{sec}':y='(ih-{H})/2',fps={FPS},setsar=1[bg]"
    elif motion=='zoom':
        frames=max(1,int(sec*FPS))
        bg_filter=f"[0:v]scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},zoompan=z='min(1+0.08*on/{frames},1.08)':d=1:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':s={W}x{H}:fps={FPS},setsar=1[bg]"
    else:
        bg_filter=f"[0:v]scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},fps={FPS},setsar=1[bg]"
    fc=[bg_filter,'[1:v]format=rgba[ch]']
    x,y=pos_expr(motion,sec); fc.append(f"[bg][ch]overlay=x='{x}':y='{y}':shortest=1[s0]")
    text=scene.get('text','')
    if text:
        tf=tmp/f'text_{idx:02d}.txt'; tf.write_text(text,encoding='utf-8'); ff=font_file()
        if any(ord(c)>127 for c in text) and not ff: raise FileNotFoundError('Caption needs a Unicode font in assets/fonts/ (Hind Siliguri is bundled).')
        size=max(24,int(W*(.06 if W<H else .042))); yy='h*0.10' if scene.get('text_pos','top')=='top' else 'h-th-h*0.08'
        opts=[f"textfile='{esc_path(tf)}'",f'fontsize={size}','fontcolor=white','x=(w-tw)/2',f'y={yy}','fix_bounds=1','box=1','boxcolor=black@0.45','boxborderw=14',"alpha='if(lt(t,0.6),t/0.6,1)'",'expansion=none']
        if ff: opts.insert(0,f"fontfile='{esc_path(ff)}'")
        fc.append(f"[s0]drawtext={':'.join(opts)}[vout]")
    else: fc.append('[s0]null[vout]')
    run(['ffmpeg','-y','-loglevel','error']+ins+['-filter_complex',';'.join(fc),'-map','[vout]','-t',str(sec),'-c:v','libx264','-preset','veryfast','-crf','20','-pix_fmt','yuv420p',str(dest)])
    return dest
def concat(parts,final):
    if not parts: raise ValueError('Cannot render a script with no scenes')
    lf=final.parent/'concat.txt'; lf.write_text('\n'.join(f"file '{p.resolve()}'" for p in parts),encoding='utf-8')
    run(['ffmpeg','-y','-loglevel','error','-f','concat','-safe','0','-i',str(lf),'-c','copy',str(final)])
def mix_audio(video,scenes,total,final,out):
    voices=[]; t=0.0
    for i,s in enumerate(scenes):
        vf=out/'voice'/f'scene_{i:02d}.mp3'
        if vf.exists(): voices.append((vf,int(t*1000),float(s['sec'])))
        t+=float(s['sec'])
    music=out/'music.wav'
    if not music.exists(): music=ASSETS/'music'/'ambient.wav'
    cmd=['ffmpeg','-y','-loglevel','error','-i',str(video)]
    if music.exists(): cmd+=['-stream_loop','-1','-i',str(music)]
    for vf,_,_ in voices: cmd+=['-i',str(vf)]
    filters=[]; labels=[]; ix=1
    if music.exists():
        fade=min(2.,max(.2,total*.08)); filters.append(f'[{ix}:a]volume=0.14,atrim=0:{total},asetpts=PTS-STARTPTS,afade=t=in:st=0:d={fade},afade=t=out:st={max(0,total-fade)}:d={fade}[mus]'); labels.append('[mus]'); ix+=1
    for j,(_,delay,duration) in enumerate(voices):
        measured=float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','default=noprint_wrappers=1:nokey=1',str(voices[j][0])],text=True).strip())
        tempo=max(1.0, measured/max(duration-0.12,0.25))
        if tempo>1.35: raise ValueError(f'Voice line {j+1} is too long for its scene ({measured:.1f}s for {duration:.1f}s); shorten narration or lengthen the scene.')
        filters.append(f'[{ix+j}:a]asetpts=PTS-STARTPTS,atempo={tempo:.4f},adelay={delay}|{delay},volume=1.0[v{j}]'); labels.append(f'[v{j}]')
    if labels:
        filters.append(''.join(labels)+f'amix=inputs={len(labels)}:duration=longest:normalize=0,apad,atrim=0:{total}[aout]')
        cmd+=['-filter_complex',';'.join(filters),'-map','0:v','-map','[aout]','-c:a','aac','-b:a','160k']
    else: cmd+=['-map','0:v']
    run(cmd+['-c:v','copy','-t',str(total),str(final)])
def main(json_path):
    script=Path(json_path).resolve(); data=json.loads(script.read_text(encoding='utf-8')); scenes=data.get('scenes',[])
    if not scenes: raise ValueError('Script must contain at least one scene')
    W,H=dimensions(data); out=OUT_ROOT/script.stem; (out/'bg').mkdir(parents=True,exist_ok=True); (out/'voice').mkdir(parents=True,exist_ok=True)
    tmp=out/'tmp'
    if tmp.exists(): shutil.rmtree(tmp)
    tmp.mkdir(parents=True); total=sum(float(s['sec']) for s in scenes); final=out/f'{script.stem}.mp4'
    try:
        parts=[build_scene(i,s,tmp,out,W,H) for i,s in enumerate(scenes)]; video=tmp/'joined.mp4'; concat(parts,video); mix_audio(video,scenes,total,final,out)
    finally: shutil.rmtree(tmp,ignore_errors=True)
    print(f'Created: {final} ({total:.0f} seconds)')
if __name__=='__main__':
    if len(sys.argv)!=2: sys.exit('Usage: python make.py queue/001.json')
    main(sys.argv[1])
