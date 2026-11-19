"""
Build one Hindi cinematic anime episode (Anime Studio V9).

  python story/episode_builder.py --episode story/episodes/ep01.json

Needs: images in story/episodes/<id>/images/scene_01.png ... (made by the Kaggle workflow)
Env:   DRY_RUN=true (default: render only), PRIVACY, TTS_FAKE=1 (test without internet),
       NO_AI_DEPTH=1, NO_LAYERS=1 (single-layer parallax), SCENE_LIMIT=N (render only the first N scenes),
       CLIENT_ID/CLIENT_SECRET/REFRESH_TOKEN
Scene fields (all optional): shot, camera, fx [clouds, rays, leaves, hair, no_particles], mood, sfx [..] or "auto",
       continue_from_prev (start this AI clip from the previous clip's last frame)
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
sys.path.insert(0, str(HERE.parent))
sys.path.insert(0, str(HERE))
from audio_bits import build_sfx_track, make_score   # noqa: E402
from motion import animate, clip_to_scene, default_fx, voice_envelope   # noqa: E402
from shots import default_camera   # noqa: E402
from teaser import lines_of, make_card_clip   # noqa: E402
from ai_video import generate_scene, lip_sync, check_lipsync_endpoint   # noqa: E402

DRY_RUN = os.getenv("DRY_RUN", "true").strip().lower() == "true"
PRIVACY = os.getenv("PRIVACY", "private")
TTS_FAKE = os.getenv("TTS_FAKE", "") == "1"
USE_AI_DEPTH = os.getenv("NO_AI_DEPTH", "") != "1"
REQUIRE_AI_ANIMATION = os.getenv("REQUIRE_AI_ANIMATION", "true").strip().lower() == "true"
SCENE_LIMIT = int(os.getenv("SCENE_LIMIT") or 0)
LAND = False          # set from the episode kind in main()
KIND = "short"
RW, RH, OW, OH, FPS = 720, 1280, 1080, 1920, 24
LEAD, TAIL = 0.15, 0.75
FONT = os.getenv("CAPTION_FONT", "Noto Sans Devanagari")
LIMITS = {"short": (30, 60), "long": (180, 420), "teaser": (45, 150)}     # seconds (min only warns, max stops the build)
WRAP = 20


def run(cmd, **kw):
    cmd = [str(c) for c in cmd]
    print(">", " ".join(cmd[:8]), "...", flush=True)
    subprocess.run(cmd, check=True, **kw)


def duration(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                          "-of", "csv=p=0", str(path)], capture_output=True, text=True).stdout.strip()
    return float(out)


TRANSITIONS = {"fade", "dissolve", "wipeleft", "wiperight", "slideleft", "slideright", "smoothleft", "smoothright", "circleopen", "circleclose"}

def join_cinematic(segs, scenes, lengths, output, work):
    """Join scenes with optional film transitions. Default remains a clean hard cut."""
    if len(segs) == 1:
        run(["ffmpeg", "-y", "-loglevel", "error", "-i", segs[0], "-c", "copy", output])
        return [0.0], lengths[0]
    transitions = []
    for i in range(1, len(segs)):
        raw = scenes[i].get("transition", scenes[i].get("edit", "cut"))
        name = "fade" if raw == "crossfade" else raw
        transitions.append(name if name in TRANSITIONS else "cut")
    if all(t == "cut" for t in transitions):
        listing = work / "list.txt"
        listing.write_text("".join(f"file '{Path(x).name}'\n" for x in segs))
        run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", listing, "-c", "copy", output])
        starts, cursor = [], 0.0
        for d in lengths:
            starts.append(cursor); cursor += d
        return starts, cursor
    # xfade needs matching frame rates, dimensions and pixel formats (already guaranteed by scene render).
    args = ["ffmpeg", "-y", "-loglevel", "error"]
    for seg in segs: args += ["-i", seg]
    filters = []
    prev_v, prev_a = "[0:v]", "[0:a]"
    cursor = lengths[0]
    starts = [0.0]
    trans_d = 0.35
    for i in range(1, len(segs)):
        tr = transitions[i-1]
        if tr == "cut":
            # A hard cut inside a mixed transition chain is represented by a very short fade.
            tr = "fade"; td = 0.001
        else:
            td = min(trans_d, max(0.12, min(lengths[i-1], lengths[i]) * 0.2))
        offset = max(0.0, cursor - td)
        vout, aout = f"v{i}", f"a{i}"
        filters.append(f"{prev_v}[{i}:v]xfade=transition={tr}:duration={td:.3f}:offset={offset:.3f}[{vout}]")
        filters.append(f"{prev_a}[{i}:a]acrossfade=d={td:.3f}:c1=tri:c2=tri[{aout}]")
        prev_v, prev_a = f"[{vout}]", f"[{aout}]"
        starts.append(offset)
        cursor = offset + lengths[i]
    filters.append(f"{prev_v}format=yuv420p[vout]")
    fc = ";".join(filters)
    args += ["-filter_complex", fc, "-map", "[vout]", "-map", prev_a, "-c:v", "libx264", "-crf", "18", "-preset", "veryfast", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", output]
    run(args)
    return starts, cursor


# ------------------------------------------------------------------ voice
MOOD_VOICE = {"sad": (-8, -4), "excited": (8, 6), "scared": (10, 8), "tense": (-3, -3), "angry": (4, -6),
              "warm": (-2, 1), "calm": (-3, 0), "whisper": (-12, -2)}      # (rate %, pitch Hz) added to the voice


def _num(text):
    m = re.search(r"[+-]?\d+", str(text))
    return int(m.group()) if m else 0


def with_mood(spec, mood):
    """edge-tts only has rate and pitch, so a mood nudges both a little: sad = slower + lower, scared = faster + higher."""
    d = MOOD_VOICE.get(mood)
    if not d:
        return spec
    out = dict(spec)
    out["rate"] = f"{max(-60, min(60, _num(spec.get('rate', '+0%')) + d[0])):+d}%"
    out["pitch"] = f"{max(-60, min(60, _num(spec.get('pitch', '+0Hz')) + d[1])):+d}Hz"
    return out


def voice_fx(path, spec):
    """Optional FFmpeg audio filter per voice in series_bible.json (e.g. echo for the shadow woman)."""
    fx = spec.get("fx")
    if not fx:
        return
    tmp = Path(str(path) + ".fx.mp3")
    try:
        run(["ffmpeg", "-y", "-loglevel", "error", "-i", path, "-af", fx, tmp])
        tmp.replace(path)
    except Exception as e:                                          # noqa: BLE001
        print("voice fx skipped:", type(e).__name__, flush=True)


def infer_mood(sc):
    """Music mood for a scene when the episode file has no 'mood'."""
    if sc.get("mood"):
        return sc["mood"]
    text = (sc.get("image_prompt", "") + " " + sc.get("motion", "")).lower()
    if sc.get("speaker") == "chhaya" or re.search(r"shadow|smoke|ominous|violet|dark lantern|going dark", text):
        return "tense"
    if re.search(r"run|running|chase|rush", text):
        return "action"
    if re.search(r"smil|hope|golden light|burst|glowing village|calm", text):
        return "warm"
    if re.search(r"weak|bed|sad|worried|pleading", text):
        return "sad"
    if re.search(r"firefly|spirit|appearing", text):
        return "wonder"
    return "calm"


def tts(text, spec, out):
    # Explicit character voice identity: male/female presets can be selected per speaker.
    # A speaker may define voice_gender and override_voice in series_bible.json.
    gender = spec.get("voice_gender", "female" if spec.get("voice", "").endswith("SwaraNeural") else "male")
    presets = {
        "male": "hi-IN-MadhurNeural",
        "female": "hi-IN-SwaraNeural",
    }
    voice_name = (spec.get("override_voice") or os.getenv(f"VOICE_{gender.upper()}") or presets.get(gender) or spec.get("voice", "hi-IN-MadhurNeural"))
    if gender not in presets and not spec.get("override_voice"):
        raise ValueError(f"Unsupported voice_gender={gender!r}; use male/female or set override_voice")
    if TTS_FAKE:
        d = max(1.5, 0.07 * len(text))
        run(["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-i", f"sine=f=200:d={d:.2f}", "-ac", "1", out])
        return
    import edge_tts
    last = None
    for attempt in range(3):
        try:
            async def go():
                await edge_tts.Communicate(text, voice_name, rate=spec.get("rate", "+0%"),
                                           pitch=spec.get("pitch", "+0Hz")).save(str(out))
            asyncio.run(go())
            if Path(out).exists() and Path(out).stat().st_size > 1000:
                probe = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(out)], capture_output=True, text=True)
                try: valid_duration = float(probe.stdout.strip()) >= 0.25
                except (TypeError, ValueError): valid_duration = False
                if probe.returncode == 0 and valid_duration:
                    return
                print("Edge TTS output failed audio validation; retrying", flush=True)
        except Exception as e:                                      # noqa: BLE001
            last = e
            print("edge-tts retry", attempt + 1, type(e).__name__, str(e)[:100], flush=True)
    if os.getenv("TTS_ALLOW_GTTS_FALLBACK", "false").lower() == "true":
        try:
            from gtts import gTTS
            gTTS(text, lang="hi").save(str(out))
            print("used optional gTTS fallback (voice identity may differ)", flush=True)
        except Exception as e:                                      # noqa: BLE001
            raise RuntimeError(f"Hindi Edge TTS failed and optional gTTS fallback also failed: {last} / {e}")
    else:
        raise RuntimeError(
            f"Hindi Edge TTS failed for voice {voice_name}: {last}. "
            "For consistent character voices, gTTS fallback is disabled. Retry the job or explicitly set TTS_ALLOW_GTTS_FALLBACK=true."
        )
    # Verify that the generated file is readable and contains actual speech audio.
    check = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                            "-of", "default=noprint_wrappers=1:nokey=1", str(out)],
                           capture_output=True, text=True)
    try:
        seconds = float(check.stdout.strip())
    except (TypeError, ValueError):
        seconds = 0.0
    if check.returncode != 0 or seconds < 0.25 or Path(out).stat().st_size < 1000:
        raise RuntimeError(f"Hindi TTS produced an invalid/empty audio file: {out}")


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


def build_ass(scenes_timing, path, overlays=None):
    header = (f"[Script Info]\nScriptType: v4.00+\nPlayResX: {OW}\nPlayResY: {OH}\n\n"
              "[V4+ Styles]\nFormat: Name,Fontname,Fontsize,PrimaryColour,SecondaryColour,OutlineColour,BackColour,"
              "Bold,Italic,Underline,StrikeOut,ScaleX,ScaleY,Spacing,Angle,BorderStyle,Outline,Shadow,Alignment,"
              "MarginL,MarginR,MarginV,Encoding\n"
              f"Style: Default,{FONT},{40 if KIND == 'teaser' else (58 if LAND else 66)},&H00FFFFFF,&H000000FF,&H00000000,&H80000000,1,0,0,0,100,100,0,0,1,4,2,2,120,120,{50 if KIND == 'teaser' else (70 if LAND else 300)},1\n"
              f"Style: Card,{FONT},{54 if LAND else 60},&H00F2F2F2,&H000000FF,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,0,0,5,160,160,40,1\n"
              f"Style: Note,{FONT},{40 if LAND else 46},&H00F2F2F2,&H000000FF,&H00000000,&H80000000,0,0,0,0,100,100,0,0,1,2,1,2,160,160,{90 if LAND else 260},1\n\n"
              "[Events]\nFormat: Layer,Start,End,Style,Name,MarginL,MarginR,MarginV,Effect,Text\n")
    lines = [header]
    for start, dur, text in scenes_timing:
        chunks = [c.strip() for c in re.split(r"(?<=[।\.\?!])\s+", text) if c.strip()] or [text]
        total = sum(len(c) for c in chunks)
        t = start + LEAD
        for c in chunks:
            d = (dur) * len(c) / total
            safe = wrap(c.replace("{", "(").replace("}", ")"), WRAP)
            lines.append(f"Dialogue: 0,{ts(t)},{ts(t + d)},Default,,0,0,0,,{safe}\n")
            t += d
    for start, dur, text_lines, style in (overlays or []):
        body = "\\N".join(wrap(l.replace("{", "(").replace("}", ")"), WRAP) for l in text_lines)
        lines.append(f"Dialogue: 1,{ts(start)},{ts(start + dur)},{style},,0,0,0,,{{\\fad(700,700)}}{body}\n")
    Path(path).write_text("".join(lines), encoding="utf-8")


# ------------------------------------------------------------------ main
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--episode", required=True)
    ap.add_argument("--work", default=str(HERE.parent / "work"))
    ap.add_argument("--version", action="version", version="Anime Studio V11 Ultimate Final – Cinematic Anime Production")
    a = ap.parse_args()

    ep = json.loads(Path(a.episode).read_text(encoding="utf-8"))
    from v11.continuity_guard import validate as v11_validate
    from v11.cinematic_director import direct_episode
    v11_report = v11_validate(ep, json.loads((HERE / "series_bible.json").read_text(encoding="utf-8")))
    print("V11 continuity preflight:", json.dumps(v11_report, ensure_ascii=False), flush=True)
    if not v11_report["ok"]:
        sys.exit("V11 continuity preflight failed; fix the episode/bible before rendering.")
    plan = direct_episode(ep, json.loads((HERE / "series_bible.json").read_text(encoding="utf-8")))
    if not isinstance(ep.get("scenes"), list) or not ep["scenes"]:
        sys.exit("Episode JSON must contain a non-empty scenes array.")
    for n, scene in enumerate(ep["scenes"], 1):
        if not scene.get("narration", "").strip() and not (scene.get("duration") or scene.get("card")):
            sys.exit(f"Scene {n} has empty narration/dialogue (a silent scene needs a \"duration\" in seconds).")
    bible = json.loads((HERE / "series_bible.json").read_text(encoding="utf-8"))
    global LAND, KIND, RW, RH, OW, OH, WRAP
    kind = ep.get("format") or Path(a.episode).parent.name          # "short", "long" or "teaser"
    if kind not in ("short", "long", "teaser"):
        sys.exit("Episode must be in story/short/, story/long/ or story/teaser/ (or have a matching \"format\").")
    KIND = kind
    LAND = kind in ("long", "teaser")
    if kind == "long":
        RW, RH, OW, OH, WRAP = 1280, 720, 1920, 1080, 52
    elif kind == "teaser":
        RW, RH, OW, OH, WRAP = 1280, 540, 1920, 810, 60       # 2.37:1 cinema widescreen
    img_dir = Path(a.episode).parent / ep["id"] / "images"
    work = Path(a.work)
    shutil.rmtree(work, ignore_errors=True)
    work.mkdir(parents=True)
    (work / "cinematic_shot_plan.json").write_text(json.dumps(plan, ensure_ascii=False, indent=2), encoding="utf-8")
    # Export a portable scene-by-scene acting/gesture cue sheet for Blender rigs and external actors.
    from acting_manifest import main as write_acting_manifest
    write_acting_manifest(a.episode, work / "acting_manifest.json")
    from tools.character_reference_manifest import build as build_character_manifest
    (work / "character_reference_manifest.json").write_text(
        json.dumps(build_character_manifest(bible, ep), ensure_ascii=False, indent=2),
        encoding="utf-8"
    )

    scenes = ep["scenes"][:SCENE_LIMIT] if SCENE_LIMIT else ep["scenes"]
    if KIND == "teaser":                       # teasers dissolve softly between every shot unless a scene says otherwise
        for sc_ in scenes:
            sc_.setdefault("transition", "fade")
    missing = [i + 1 for i in range(len(scenes)) if not scenes[i].get("card") and not (img_dir / f"scene_{i + 1:02d}.png").exists()]
    if missing:
        sys.exit(f"Missing images for scenes {missing} in {img_dir}. Run 'Make Story Images (Kaggle)' first.")
    if REQUIRE_AI_ANIMATION:
        missing_clips = [i + 1 for i in range(len(scenes)) if not scenes[i].get("card") and not (img_dir / f"scene_{i + 1:02d}.mp4").exists()]
        if missing_clips:
            sys.exit(
                f"V10 requires real LTX AI animation for every scene. Missing clips: {missing_clips}. "
                "Run Kaggle with animate_all=true; do not use the 2.5D fallback."
            )

    # ---- 1) voices first, so the total length is known BEFORE the slow rendering starts
    # If strict lip-sync was requested, verify the service before generating all voice/video assets.
    speaking_scenes = [sc for sc in scenes if sc.get("speaker", "narrator") != "narrator"]
    if speaking_scenes and os.getenv("REQUIRE_LIP_SYNC", "false").lower() == "true":
        endpoint = os.getenv("LIP_SYNC_API_URL", os.getenv("AI_VIDEO_API_URL", "")).strip()
        check_lipsync_endpoint(endpoint, required=True)

    voices, durs = [], []
    for i, sc in enumerate(scenes, 1):
        spec = bible["voices"].get(sc.get("speaker", "narrator"), bible["voices"]["narrator"])
        voice = work / f"voice_{i:02d}.mp3"
        want = float(sc.get("duration") or 0)
        if sc.get("narration", "").strip():
            tts(sc["narration"], with_mood(spec, sc.get("mood")), voice)
            voice_fx(voice, spec)
            dv = duration(voice)
            if want and dv < want - LEAD - TAIL:           # a timed scene is never shorter than its duration
                dv = want - LEAD - TAIL
        else:                                              # silent scene (teaser shot or text card)
            dv = max(0.8, (want or 3.0) - LEAD - TAIL)
            run(["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-i", "anullsrc=r=24000:cl=mono", "-t", f"{dv:.2f}",
                 "-c:a", "libmp3lame", voice])
        voices.append(voice)
        durs.append(dv)
    total = sum(d + LEAD + TAIL for d in durs)
    lo, hi = LIMITS[kind]
    print(f"[{kind}] total length about {total:.0f}s (allowed {lo}-{hi}s)", flush=True)
    if total > hi and os.getenv("IGNORE_LIMIT") != "1":
        worst = sorted(range(len(durs)), key=lambda k: -durs[k])[:3]
        sys.exit(f"TOO LONG: {total:.0f}s but a {kind} video may be at most {hi}s. "
                 f"Shorten the narration or remove scenes (longest scenes: {[w + 1 for w in worst]}).")
    if total < lo:
        print(f"WARNING: shorter than the wanted minimum of {lo}s - consider adding a scene.", flush=True)

    # ---- 2) render every scene
    segs, timing, t0 = [], [], 0.0
    starts, lengths = [], []
    for i, sc in enumerate(scenes, 1):
        voice, dur = voices[i - 1], durs[i - 1]
        D = dur + LEAD + TAIL
        clip, seg = work / f"clip_{i:02d}.mp4", work / f"seg_{i:02d}.mp4"
        print(f"scene {i}/{len(scenes)}: voice {dur:.1f}s -> scene {D:.1f}s", flush=True)
        who = sc.get("speaker", "narrator")
        chars = sc.get("characters", [])
        # a narrator is off-screen: nobody's mouth moves. A character speaking: find which figure (left->right order)
        speaker_idx = None
        if who != "narrator" and who in chars:
            speaker_idx = chars.index(who) if len(chars) > 1 else 0
        env = voice_envelope(voice, FPS, LEAD, int(round(D * FPS))) if speaker_idx is not None else None
        ai_clip = img_dir / f"scene_{i:02d}.mp4"
        nxt = scenes[i] if i < len(scenes) else {}
        keep_end = bool(nxt.get("continue_from_prev"))
        # V6-ready provider adapter: real full-body video is generated only when an endpoint is configured.
        if not ai_clip.exists() and os.getenv("AI_VIDEO_API_URL", "").strip():
            try:
                made = generate_scene(img_dir / f"scene_{i:02d}.png", sc,
                                      [bible.get("characters", {}).get(c, c) for c in chars],
                                      ai_clip, ep.get("seed", 0) + i)
                if made:
                    print(f"  scene {i}: dedicated AI full-body video generated", flush=True)
            except Exception as e:  # noqa: BLE001
                print(f"  scene {i}: AI video generation failed ({type(e).__name__}: {e}); using 2.5D fallback", flush=True)
        # Character dialogue is lip-synced against the exact generated TTS audio where supported.
        if ai_clip.exists() and speaker_idx is not None and os.getenv("ENABLE_LIP_SYNC", "true").lower() == "true":
            synced = work / f"scene_{i:02d}_lipsync.mp4"
            try:
                if lip_sync(ai_clip, voice, synced, who):
                    ai_clip = synced
                    print(f"  scene {i}: phoneme lip-sync completed for {who}", flush=True)
            except Exception as e:  # noqa: BLE001
                if os.getenv("REQUIRE_LIP_SYNC", "false").lower() == "true":
                    raise RuntimeError(f"Scene {i}: required Hindi lip-sync failed for {who}: {e}") from e
                print(f"  scene {i}: lip-sync unavailable ({type(e).__name__}: {e}); keeping original clip", flush=True)
        if sc.get("card"):
            make_card_clip(clip, D, RW, RH, FPS, seed=ep.get("seed", 0) + i, tint=tuple(sc.get("tint", (255, 200, 90))))
            print(f"  scene {i}: text card (fireflies)", flush=True)
            if not sc.get("transition"):
                sc["transition"] = "fade"
        elif ai_clip.exists() and clip_to_scene(ai_clip, clip, D, FPS, OW, OH, keep_end=keep_end):
            print(f"  scene {i}: AI animation clip used", flush=True)
        else:
            if REQUIRE_AI_ANIMATION:
                sys.exit(f"V10: scene {i} has no usable LTX AI animation clip; stopping instead of creating a 2.5D still-image scene.")
            seed_i = ep.get("seed", 0) + i
            print(f"  scene {i}: using optional 2.5D fallback", flush=True)
            animate(img_dir / f"scene_{i:02d}.png", clip, D, FPS, RW, RH, seed=seed_i,
                    use_ai_depth=USE_AI_DEPTH, env=env, speaker_idx=speaker_idx,
                    character_motion=os.getenv("NO_CHAR_MOTION", "") != "1",
                    camera=sc.get("camera") or default_camera(sc.get("shot"), seed_i),
                    fx=sc.get("fx") if sc.get("fx") is not None else default_fx(sc.get("image_prompt", ""), bool(chars)),
                    layered=os.getenv("NO_LAYERS", "") != "1")
        fx = (f"[0:v]tpad=stop_mode=clone:stop_duration={D:.2f},fade=t=in:st=0:d=0.2,fade=t=out:st={D - 0.25:.2f}:d=0.25,"
              f"scale={OW}:{OH}:flags=lanczos,fps={FPS},format=yuv420p[v];"
              f"[1:a]aresample=48000,adelay={int(LEAD * 1000)}:all=1,apad=whole_dur={D:.2f},"
              f"afade=t=in:st=0:d=0.05,afade=t=out:st={D - 0.25:.2f}:d=0.25[a]")
        run(["ffmpeg", "-y", "-loglevel", "error", "-i", clip, "-i", voice, "-filter_complex", fx,
             "-map", "[v]", "-map", "[a]", "-t", f"{D:.2f}", "-c:v", "libx264", "-crf", "18",
             "-preset", "veryfast", "-c:a", "aac", "-ar", "48000", "-ac", "2", "-b:a", "160k", seg])
        segs.append(seg)
        timing.append((t0, dur, sc.get("narration", "")))
        starts.append(t0)
        lengths.append(D)
        t0 += D

    # V4: edit timeline supports scene-level dissolves/wipes while preserving dialogue sync.
    starts, joined_duration = join_cinematic(segs, scenes, lengths, work / "joined.mp4", work)
    # Re-time captions to the edited timeline so dialogue stays aligned after overlaps.
    timing = [(a, durs[i], scenes[i]["narration"]) for i, a in enumerate(starts) if scenes[i].get("narration", "").strip()]
    overlays = []
    for i, a0 in enumerate(starts):
        ln = lines_of(scenes[i])
        if ln:
            d0 = max(1.4, lengths[i] - 1.0)
            overlays.append((a0 + 0.5, min(d0, lengths[i] - 0.6), ln, "Card" if scenes[i].get("card") else "Note"))

    timeline = [(a, d, infer_mood(sc)) for a, d, sc in zip(starts, lengths, scenes)]
    make_score(work / "music.wav", timeline, seed=ep.get("seed", 0))
    build_sfx_track(work / "sfx.wav",
                    [{"sfx": sc.get("sfx"), "text": sc.get("image_prompt", "") + " " + sc.get("motion", "")} for sc in scenes],
                    starts, lengths, seed=ep.get("seed", 0))
    build_ass(timing, work / "captions.ass", overlays)
    fontsdir = "/usr/share/fonts"
    vf = f"ass={work / 'captions.ass'}" + (f":fontsdir={fontsdir}" if Path(fontsdir).exists() else "")
    # music ducks under the voice (sidechain); effects stay steady; loudness is normalised at the end
    mix = ("[0:a]asplit=2[vo][sc];"
           "[1:a]aresample=48000,aformat=channel_layouts=stereo,volume=" + ("0.6" if KIND == "teaser" else "0.32") + "[mus];"
           "[mus][sc]sidechaincompress=threshold=0.02:ratio=8:attack=15:release=500:makeup=1[musd];"
           "[2:a]aresample=48000,aformat=channel_layouts=stereo[fx];"
           "[vo][musd][fx]amix=inputs=3:duration=first:normalize=0:weights=1 1 1,loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000[a]")
    run(["ffmpeg", "-y", "-loglevel", "error", "-i", work / "joined.mp4", "-i", work / "music.wav", "-i", work / "sfx.wav",
         "-filter_complex",
         f"[0:v]{vf},vignette=PI/5,noise=alls=4:allf=t[v];" + mix,
         "-map", "[v]", "-map", "[a]", "-c:v", "libx264", "-crf", "19", "-preset", "veryfast",
         "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", work / "final.mp4"])
    run(["ffmpeg", "-y", "-loglevel", "error", "-ss", "1", "-i", work / "final.mp4", "-frames:v", "1",
         "-q:v", "3", work / "thumbnail.jpg"])
    final = work / "final.mp4"
    print(f"DONE {final}  ({duration(final):.1f}s)", flush=True)
    from v11.quality_gate import check as v11_quality_check
    quality = v11_quality_check(final, kind)
    (work / "quality_report.json").write_text(json.dumps(quality, ensure_ascii=False, indent=2), encoding="utf-8")
    print("V11 final quality gate:", json.dumps(quality, ensure_ascii=False), flush=True)
    if not quality["ok"]:
        sys.exit("Final video failed V11 quality gate; inspect work/quality_report.json.")

    if DRY_RUN:
        print("DRY_RUN=true -> not uploading")
        return
    from upload import upload
    desc = ep["description"] + "\n\n#HindiAnime" + (" #Teaser" if KIND == "teaser" else ("" if LAND else " #Shorts")) + "\n\nAI-generated images and voice. Story, characters and script are original."
    upload(final, ep["title"] + ("" if LAND else " #Shorts"), desc, ep.get("tags", []), PRIVACY)


if __name__ == "__main__":
    main()
