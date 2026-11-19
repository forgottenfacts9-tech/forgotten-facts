"""
Build one Hindi motion-comic episode.

  python story/episode_builder.py --episode story/episodes/ep01.json

Needs: images in story/episodes/<id>/images/scene_01.png ... (made by the Kaggle workflow)
Env:   DRY_RUN=true (default: render only), PRIVACY, TTS_FAKE=1 (test without internet),
       NO_AI_DEPTH=1, SCENE_LIMIT=N (render only the first N scenes), CLIENT_ID/CLIENT_SECRET/REFRESH_TOKEN
"""
import argparse
import asyncio
import json
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).parent
sys.path.insert(0, str(HERE))
from audio_bits import make_ambient   # noqa: E402
from motion import animate            # noqa: E402

DRY_RUN = os.getenv("DRY_RUN", "true").strip().lower() == "true"
PRIVACY = os.getenv("PRIVACY", "private")
TTS_FAKE = os.getenv("TTS_FAKE", "") == "1"
USE_AI_DEPTH = os.getenv("NO_AI_DEPTH", "") != "1"
SCENE_LIMIT = int(os.getenv("SCENE_LIMIT") or 0)
RW, RH, FPS = 720, 1280, 24
LEAD, TAIL = 0.15, 0.75
FONT = os.getenv("CAPTION_FONT", "Noto Sans Devanagari")


def run(cmd, **kw):
    cmd = [str(c) for c in cmd]
    print(">", " ".join(cmd[:8]), "...", flush=True)
    subprocess.run(cmd, check=True, **kw)


def duration(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                          "-of", "csv=p=0", str(path)], capture_output=True, text=True).stdout.strip()
    return float(out)


# ------------------------------------------------------------------ voice
def tts(text, spec, out):
    if TTS_FAKE:
        d = max(1.5, 0.07 * len(text))
        run(["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-i", f"sine=f=200:d={d:.2f}", "-ac", "1", out])
        return
    import edge_tts
    last = None
    for attempt in range(3):
        try:
            async def go():
                await edge_tts.Communicate(text, spec["voice"], rate=spec.get("rate", "+0%"),
                                           pitch=spec.get("pitch", "+0Hz")).save(str(out))
            asyncio.run(go())
            if Path(out).exists() and Path(out).stat().st_size > 1000:
                return
        except Exception as e:                                      # noqa: BLE001
            last = e
            print("edge-tts retry", attempt + 1, type(e).__name__, str(e)[:100], flush=True)
    try:
        from gtts import gTTS
        gTTS(text, lang="hi").save(str(out))
        print("used gTTS fallback", flush=True)
    except Exception as e:                                          # noqa: BLE001
        raise RuntimeError(f"No Hindi voice could be created: {last} / {e}")


# ------------------------------------------------------------------ captions
def wrap(text, width=20):
    words, lines, cur = text.split(), [], ""
    for w in words:
        if cur and len(cur) + 1 + len(w) > width:
            lines.append(cur)
            cur = w
        else:
            cur = (cur + " " + w).strip()
    if cur:
        lines.append(cur)
    return "\\N".join(lines)


def ts(t):
    h, rem = divmod(t, 3600)
    m, s = divmod(rem, 60)
    return f"{int(h)}:{int(m):02d}:{s:05.2f}"


def build_ass(scenes_timing, path):
    header = ("[Script Info]\nScriptType: v4.00+\nPlayResX: 1080\nPlayResY: 1920\n\n"
              "[V4+ Styles]\nFormat: Name,Fontname,Fontsize,PrimaryColour,SecondaryColour,OutlineColour,BackColour,"
              "Bold,Italic,Underline,StrikeOut,ScaleX,ScaleY,Spacing,Angle,BorderStyle,Outline,Shadow,Alignment,"
              "MarginL,MarginR,MarginV,Encoding\n"
              f"Style: Default,{FONT},66,&H00FFFFFF,&H000000FF,&H00000000,&H80000000,1,0,0,0,100,100,0,0,1,5,2,2,60,60,300,1\n\n"
              "[Events]\nFormat: Layer,Start,End,Style,Name,MarginL,MarginR,MarginV,Effect,Text\n")
    lines = [header]
    for start, dur, text in scenes_timing:
        chunks = [c.strip() for c in re.split(r"(?<=[।\.\?!])\s+", text) if c.strip()] or [text]
        total = sum(len(c) for c in chunks)
        t = start + LEAD
        for c in chunks:
            d = (dur) * len(c) / total
            safe = wrap(c.replace("{", "(").replace("}", ")"))
            lines.append(f"Dialogue: 0,{ts(t)},{ts(t + d)},Default,,0,0,0,,{safe}\n")
            t += d
    Path(path).write_text("".join(lines), encoding="utf-8")


# ------------------------------------------------------------------ main
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--episode", required=True)
    ap.add_argument("--work", default=str(HERE.parent / "work"))
    a = ap.parse_args()

    ep = json.loads(Path(a.episode).read_text(encoding="utf-8"))
    bible = json.loads((HERE / "series_bible.json").read_text(encoding="utf-8"))
    img_dir = Path(a.episode).parent / ep["id"] / "images"
    work = Path(a.work)
    shutil.rmtree(work, ignore_errors=True)
    work.mkdir(parents=True)

    scenes = ep["scenes"][:SCENE_LIMIT] if SCENE_LIMIT else ep["scenes"]
    missing = [i + 1 for i in range(len(scenes)) if not (img_dir / f"scene_{i + 1:02d}.png").exists()]
    if missing:
        sys.exit(f"Missing images for scenes {missing} in {img_dir}. Run 'Make Story Images (Kaggle)' first.")

    segs, timing, t0 = [], [], 0.0
    for i, sc in enumerate(scenes, 1):
        spec = bible["voices"].get(sc.get("speaker", "narrator"), bible["voices"]["narrator"])
        voice = work / f"voice_{i:02d}.mp3"
        tts(sc["narration"], spec, voice)
        dur = duration(voice)
        D = dur + LEAD + TAIL
        clip, seg = work / f"clip_{i:02d}.mp4", work / f"seg_{i:02d}.mp4"
        print(f"scene {i}/{len(scenes)}: voice {dur:.1f}s -> scene {D:.1f}s", flush=True)
        animate(img_dir / f"scene_{i:02d}.png", clip, D, FPS, RW, RH, seed=ep.get("seed", 0) + i,
                use_ai_depth=USE_AI_DEPTH)
        fx = (f"[0:v]fade=t=in:st=0:d=0.2,fade=t=out:st={D - 0.25:.2f}:d=0.25,"
              f"scale=1080:1920:flags=lanczos,fps={FPS},format=yuv420p[v];"
              f"[1:a]aresample=48000,adelay={int(LEAD * 1000)}:all=1,apad=whole_dur={D:.2f},"
              f"afade=t=in:st=0:d=0.05,afade=t=out:st={D - 0.25:.2f}:d=0.25[a]")
        run(["ffmpeg", "-y", "-loglevel", "error", "-i", clip, "-i", voice, "-filter_complex", fx,
             "-map", "[v]", "-map", "[a]", "-t", f"{D:.2f}", "-c:v", "libx264", "-crf", "18",
             "-preset", "veryfast", "-c:a", "aac", "-ar", "48000", "-ac", "2", "-b:a", "160k", seg])
        segs.append(seg)
        timing.append((t0, dur, sc["narration"]))
        t0 += D

    listing = work / "list.txt"
    listing.write_text("".join(f"file '{s.name}'\n" for s in segs))
    run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", listing, "-c", "copy",
         work / "joined.mp4"])

    make_ambient(work / "music.wav", t0 + 1, seed=ep.get("seed", 0))
    build_ass(timing, work / "captions.ass")
    fontsdir = "/usr/share/fonts"
    vf = f"ass={work / 'captions.ass'}" + (f":fontsdir={fontsdir}" if Path(fontsdir).exists() else "")
    run(["ffmpeg", "-y", "-loglevel", "error", "-i", work / "joined.mp4", "-i", work / "music.wav",
         "-filter_complex",
         f"[0:v]{vf},vignette=PI/5,noise=alls=4:allf=t[v];"
         "[0:a][1:a]amix=inputs=2:duration=first:weights=1 0.16,loudnorm=I=-16:TP=-1.5:LRA=11[a]",
         "-map", "[v]", "-map", "[a]", "-c:v", "libx264", "-crf", "19", "-preset", "veryfast",
         "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", work / "final.mp4"])
    run(["ffmpeg", "-y", "-loglevel", "error", "-ss", "1", "-i", work / "final.mp4", "-frames:v", "1",
         "-q:v", "3", work / "thumbnail.jpg"])
    final = work / "final.mp4"
    print(f"DONE {final}  ({duration(final):.1f}s)", flush=True)

    if DRY_RUN:
        print("DRY_RUN=true -> not uploading")
        return
    from upload import upload
    desc = ep["description"] + "\n\n#HindiStory #HindiAnime #Shorts\n\nAI-generated images and voice. Story, characters and script are original."
    upload(final, ep["title"] + " #Shorts", desc, ep.get("tags", []), PRIVACY)


if __name__ == "__main__":
    main()
