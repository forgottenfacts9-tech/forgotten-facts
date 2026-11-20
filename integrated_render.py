#!/usr/bin/env python3
"""Script JSON -> RigForge headless character -> scene backgrounds -> FFmpeg final MP4."""
import json, os, sys, subprocess, shutil, tempfile
from pathlib import Path

ROOT=Path(__file__).resolve().parent
OUTROOT=ROOT/"output"
def run(cmd, cwd=ROOT):
    print("+", " ".join(map(str,cmd)), flush=True)
    subprocess.run(cmd,cwd=cwd,check=True)
def ffprobe_duration(p):
    return float(subprocess.check_output(["ffprobe","-v","error","-show_entries","format=duration","-of","default=nw=1:nk=1",str(p)],text=True).strip())
def generate_ambient_music(path, duration):
    """Create a lightweight procedural cinematic ambient bed with FFmpeg."""
    path.parent.mkdir(parents=True, exist_ok=True)
    duration=max(1.0,float(duration))
    cmd=["ffmpeg","-y","-loglevel","error",
         "-f","lavfi","-i",f"sine=frequency=55:sample_rate=44100:duration={duration}",
         "-f","lavfi","-i",f"sine=frequency=82.41:sample_rate=44100:duration={duration}",
         "-f","lavfi","-i",f"anoisesrc=color=pink:sample_rate=44100:duration={duration}",
         "-filter_complex",
         "[0:a]volume=0.12,lowpass=f=180[a0];"
         "[1:a]volume=0.07,lowpass=f=240[a1];"
         "[2:a]volume=0.018,lowpass=f=900,highpass=f=120[a2];"
         "[a0][a1][a2]amix=inputs=3:duration=longest:normalize=0,"
         f"afade=t=in:st=0:d=2,afade=t=out:st={max(0,duration-3):.3f}:d=3,"
         "alimiter=limit=0.8[out]",
         "-map","[out]","-t",str(duration),"-c:a","pcm_s16le",str(path)]
    run(cmd)

def esc(p):
    s=str(p.resolve()).replace("\\","/")
    return s.replace(":","\\:").replace("'","\\'")
def main(script_path):
    sp=Path(script_path).resolve()
    data=json.loads(sp.read_text(encoding="utf-8"))
    scenes=data.get("scenes",[])
    if not scenes: raise ValueError("JSON must contain a non-empty scenes[]")
    char=data.get("character",{})
    variant=char.get("variant","apose")
    rig=Path(char.get("rigPackagePath",f"public/rig-data/{variant}/complete-rig-package.json"))
    if not rig.is_absolute(): rig=(ROOT/rig).resolve()
    if not rig.exists(): raise FileNotFoundError(f"Rig package missing: {rig}")
    output=data.get("output",{})
    W=int(output.get("width",1280)); H=int(output.get("height",720)); FPS=int(output.get("fps",24))
    bg_color=output.get("backgroundColor","#1E2430")
    job=OUTROOT/sp.stem
    bgdir=job/"bg"; voicedir=job/"voice"; sfxdir=job/"sfx"; tmp=job/"tmp"
    for d in (bgdir,voicedir,sfxdir,tmp): d.mkdir(parents=True,exist_ok=True)
    # Render each scene using the exact selected rig package and its animation library.
    scene_mp4s=[]
    for i,scene in enumerate(scenes):
        sid=scene.get("id",f"scene_{i+1:02d}")
        duration=float(scene.get("durationSec",scene.get("sec",4)))
        anim=scene.get("animationId","idle")
        scene_bg=bgdir/f"scene_{i:02d}.png"
        if not scene_bg.exists():
            # User may provide a pre-generated background path.
            supplied=scene.get("backgroundImage")
            if supplied:
                src=Path(supplied); src=src if src.is_absolute() else ROOT/src
                if src.exists(): shutil.copy2(src,scene_bg)
        # Each temporary scene script invokes RigForge headless renderer.
        one=dict(data)
        one["title"]=f"{data.get('title','Video')} - {sid}"
        one["character"]={**char,"variant":variant,"rigPackagePath":str(rig),"lockAppearance":True}
        one["output"]={"width":W,"height":H,"fps":FPS,"backgroundColor":bg_color,"formats":["webm_alpha"]}
        one["scenes"]=[{**scene,"id":sid,"durationSec":duration,"animationId":anim,"transition":{"type":"cut","durationSec":0}}]
        one_path=tmp/f"scene_{i:02d}.json"; one_path.write_text(json.dumps(one),encoding="utf-8")
        alpha_dir=tmp/f"rig_{i:02d}"
        run(["npx","tsx","src/headless/renderCli.ts","--script",str(one_path),"--out",str(alpha_dir)])
        alpha=alpha_dir/"transparent-character.webm"
        if not alpha.exists(): raise FileNotFoundError(f"RigForge did not export transparent character for {sid}")
        if not scene_bg.exists():
            # Explicit fallback if the Kaggle SDXL stage did not produce a background.
            run(["ffmpeg","-y","-loglevel","error","-f","lavfi","-i",f"color=c={bg_color}:s={W}x{H}:r={FPS}","-frames:v","1",str(scene_bg)])
        dest=tmp/f"composite_{i:02d}.mp4"
        # Slow cinematic background movement; keep character rendered from the locked master rig.
        zoompan=f"scale={W*2}:{H*2}:force_original_aspect_ratio=increase,crop={W*2}:{H*2},zoompan=z='min(1.0+0.035*on/{max(1,int(duration*FPS))},1.035)':d=1:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':s={W}x{H}:fps={FPS},setsar=1"
        filt=f"[0:v]{zoompan}[bg];[1:v]scale={W}:{H}:flags=lanczos,format=rgba[fg];[bg][fg]overlay=0:0:shortest=1,format=yuv420p[v]"
        run(["ffmpeg","-y","-loglevel","error","-loop","1","-framerate",str(FPS),"-i",str(scene_bg),"-c:v","libvpx-vp9","-i",str(alpha),"-filter_complex",filt,"-map","[v]","-an","-t",str(duration),"-c:v","libx264","-preset","veryfast","-crf","19","-pix_fmt","yuv420p",str(dest)])
        scene_mp4s.append(dest)
    # Join scene clips with real xfade transitions, not simple hard cuts.
    joined=tmp/"joined.mp4"
    durations=[ffprobe_duration(p) for p in scene_mp4s]
    trans=float(data.get("transitionSec",0.45))
    if len(scene_mp4s)==1:
        shutil.copy2(scene_mp4s[0],joined)
    else:
        cmd=["ffmpeg","-y","-loglevel","error"]
        for p in scene_mp4s: cmd+=["-i",str(p)]
        filters=[]
        prev="[0:v]"
        elapsed=durations[0]
        for i in range(1,len(scene_mp4s)):
            nxt=f"[{i}:v]"; out=f"[x{i}]"
            t=min(trans,durations[i]*0.4,durations[i-1]*0.4)
            offset=max(0,elapsed-t)
            filters.append(f"{prev}{nxt}xfade=transition=fade:duration={t:.3f}:offset={offset:.3f}{out}")
            prev=out; elapsed+=durations[i]-t
        filters.append(f"{prev}format=yuv420p[vout]")
        run(cmd+["-filter_complex",";".join(filters),"-map","[vout]","-an","-c:v","libx264","-preset","medium","-crf","18","-pix_fmt","yuv420p",str(joined)])
    # Narration, sound effects and ducked music.
    total=ffprobe_duration(joined)
    cmd=["ffmpeg","-y","-loglevel","error","-i",str(joined)]
    inputs=[]; filters=[]; labels=[]
    for i,s in enumerate(scenes):
        sid=s.get("id",f"scene_{i+1:02d}")
        duration=float(s.get("durationSec",s.get("sec",4)))
        voice=voicedir/f"scene_{i:02d}.mp3"
        if voice.exists():
            delay=int(max(0,sum(float(x.get("durationSec",x.get("sec",4))) for x in scenes[:i])-trans*max(0,i))*1000)
            ix=1+len(inputs); cmd+=["-i",str(voice)]; inputs.append(voice)
            voice_len=ffprobe_duration(voice)
            tempo=max(1.0,voice_len/max(duration-0.08,0.25))
            if tempo>1.4:
                raise ValueError(f"Voiceover for {sid} is too long ({voice_len:.1f}s) for a {duration:.1f}s scene; shorten text or increase durationSec.")
            filters.append(f"[{ix}:a]asetpts=PTS-STARTPTS,atempo={tempo:.4f},adelay={delay}|{delay},volume=1.0[v{i}]"); labels.append(f"[v{i}]")
        sfx=s.get("sfxFile")
        if sfx:
            sf=Path(sfx); sf=sf if sf.is_absolute() else ROOT/sf
            if sf.exists():
                ix=1+len(inputs); cmd+=["-i",str(sf)]; inputs.append(sf)
                delay=int((max(0,sum(float(x.get("durationSec",x.get("sec",4))) for x in scenes[:i])-trans*max(0,i))+float(s.get("sfxAt",0.2)))*1000)
                filters.append(f"[{ix}:a]adelay={delay}|{delay},volume={float(s.get('sfxVolume',0.75))}[sfx{i}]"); labels.append(f"[sfx{i}]")
    music=job/"music.wav"
    if data.get("musicFile"):
        supplied_music=Path(data["musicFile"])
        supplied_music=supplied_music if supplied_music.is_absolute() else ROOT/supplied_music
        if supplied_music.exists(): music=supplied_music
    if not music.exists():
        music=job/"music-generated.wav"
        generate_ambient_music(music,total)
    voice_labels=[x for x in labels if x.startswith("[v")]
    other_labels=[x for x in labels if not x.startswith("[v")]
    if voice_labels:
        filters.append("".join(voice_labels)+f"amix=inputs={len(voice_labels)}:duration=longest:normalize=0,apad,atrim=0:{total}[voicebus]")
        other_labels.append("[voicebus]")
    if music.exists():
        ix=1+len(inputs); cmd+=["-stream_loop","-1","-i",str(music)]; inputs.append(music)
        filters.append(f"[{ix}:a]volume=0.22,atrim=0:{total},asetpts=PTS-STARTPTS[music0]")
        if voice_labels:
            filters.append("[music0][voicebus]sidechaincompress=threshold=0.025:ratio=8:attack=20:release=350[musicduck]")
        else:
            filters.append("[music0]anull[musicduck]")
        other_labels.append("[musicduck]")
    labels=other_labels
    if labels:
        filters.append("".join(labels)+f"amix=inputs={len(labels)}:duration=longest:normalize=0,apad,atrim=0:{total}[aout]")
        run(cmd+["-filter_complex",";".join(filters),"-map","0:v","-map","[aout]","-c:v","copy","-c:a","aac","-b:a","192k","-t",str(total),str(job/f"{sp.stem}.mp4")])
    else:
        run(cmd+["-map","0:v","-c:v","copy","-t",str(total),str(job/f"{sp.stem}.mp4")])
    # Final integrity check.
    final=job/f"{sp.stem}.mp4"
    run(["ffmpeg","-v","error","-i",str(final),"-f","null","-"])
    print(f"SUCCESS: {final} ({total:.2f}s)",flush=True)

if __name__=="__main__":
    if len(sys.argv)!=2: sys.exit("Usage: python integrated_render.py queue/your-script.json")
    main(sys.argv[1])
