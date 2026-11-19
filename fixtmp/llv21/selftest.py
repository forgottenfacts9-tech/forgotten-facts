"""Offline self-test (no Blender, no YouTube). Run:  python selftest.py

Checks story/SEO limits, every FX level through real FFmpeg, audio generation,
the duplicate guard, and the whole main.py pipeline in dry-run mode using a
fake Blender that writes placeholder frames.
"""
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).parent
sys.path.insert(0, str(ROOT))


def ok(msg):
    print("  ok  -", msg, flush=True)


def ff(*args):
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *map(str, args)], check=True)


def test_story_seo():
    from story_engine import make_story, SCENES
    from seo_engine import build_seo
    for seed in range(300):
        for genre in ("auto", "horror", "funny_horror", "cute_horror"):
            st = make_story(seed, genre, "auto")
            assert st["scene"] in SCENES
            seo = build_seo(st, {"title": "x", "tags": ["a", "b", "c"]}, seed)
            assert 0 < len(seo["title"]) <= 100, seo["title"]
            assert sum(len(t) + 1 for t in seo["tags"]) <= 480
            assert len(seo["hashtags"]) <= 10 and seo["hashtags"][0] == "#Shorts"
            assert len(seo["description"]) <= 5000
    ok("story + SEO limits (1200 combinations)")


def test_fx(tmp):
    from fx_engine import build_fx
    ff("-f", "lavfi", "-i", "testsrc=size=160x284:rate=12", "-t", 1, tmp / "in.mp4")
    for lvl in ("off", "light", "medium", "heavy"):
        for seed in (77,):
            vf, _ = build_fx(seed, 6.0, lvl)
            ff("-i", tmp / "in.mp4", "-vf", vf, "-t", 1, "-pix_fmt", "yuv420p", tmp / "o.mp4")
    ok("FX filters run in FFmpeg (4 levels x 1 seed)")


def test_audio(tmp):
    from audio_engine import make_sfx, make_drone, random_events, pitch_speed_filter
    for seed in (3, 99):
        ev = random_events(seed, ["heartbeat", "whisper"], "horror")
        make_sfx(tmp / "s.wav", 12, seed, ev)
        make_drone(tmp / "d.wav", 12, seed)
        ff("-i", tmp / "s.wav", "-af", pitch_speed_filter(seed, 0.05, 0.03), tmp / "p.wav")
    ok("audio: sfx, drone, pitch/speed filter")


def test_guard(tmp):
    from duplicate_guard import check_duplicate, record
    ff("-f", "lavfi", "-i", "testsrc=size=270x480", "-frames:v", 1, tmp / "a.png")
    ff("-f", "lavfi", "-i", "mandelbrot=size=270x480", "-frames:v", 1, tmp / "b.png")
    hist = tmp / "h.json"
    dup, h, _ = check_duplicate(tmp / "a.png", hist)
    assert not dup and not hist.exists(), "check must not write"
    record(h, hist)
    assert check_duplicate(tmp / "a.png", hist)[0], "same image must be flagged"
    assert not check_duplicate(tmp / "b.png", hist)[0], "different image must pass"
    ok("duplicate guard (flags same, passes different, no write on check)")


FAKE_BLENDER = '''#!/usr/bin/env python3
import subprocess, sys
a = sys.argv
get = lambda k: a[a.index(k) + 1]
out, n = get("--out"), int(get("--frames"))
print("fake blender ok", flush=True)
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-i",
                "testsrc=size=270x480:rate=24", "-frames:v", str(n), out + "/f_%04d.png"], check=True)
'''


def test_pipeline(tmp):
    fake = tmp / "fake_blender"
    fake.write_text(FAKE_BLENDER)
    fake.chmod(0o755)
    work = tmp / "work"
    env = dict(os.environ, LL_WORK=str(work), LL_USED=str(tmp / "used.json"),
               LL_HISTORY=str(tmp / "hist.json"), BLENDER_BIN=str(fake), DRY_RUN="true",
               MONSTER_FRAMES="192", REPEATS="1", FX_LEVEL="off", AUDIO_FX="true", SCENE_MODE="auto")
    subprocess.run([sys.executable, str(ROOT / "main.py")], check=True, env=env, cwd=ROOT)
    final = work / "final.mp4"
    assert final.exists() and final.stat().st_size > 10000
    probe = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "stream=codec_type,width,height",
                            "-of", "csv=p=0", str(final)], capture_output=True, text=True, check=True).stdout
    assert "video,1080,1920" in probe and "audio" in probe, probe
    for f in ("thumbnail.png", "story.json", "seo.json", "fx.json"):
        assert (work / f).exists(), f
    story = json.loads((work / "story.json").read_text())
    assert story["scene"] != "auto"
    assert not (work / "uploaded.flag").exists()
    assert not (tmp / "hist.json").exists(), "dry-run must not record history"
    ok("full pipeline dry-run (fake Blender) -> 1080x1920 MP4 with audio, story/seo/fx files")



def test_v32_loop(tmp):
    """Exercise the actual V32 loop master with a deterministic cyclic test clip."""
    from PIL import Image, ImageDraw
    import math
    frames = tmp / "v32_frames"
    frames.mkdir()
    for i in range(169):
        im = Image.new("RGB", (540, 960), (18, 10, 35))
        draw = ImageDraw.Draw(im)
        x = int(270 + 100 * math.sin(2 * math.pi * i / 168))
        y = int(480 + 80 * math.cos(2 * math.pi * i / 168))
        draw.ellipse((x - 60, y - 60, x + 60, y + 60), fill=(220, 80, 190))
        im.save(frames / f"f_{i:04d}.png")
    src = tmp / "v32_cyclic_source.mp4"
    ff("-framerate", 24, "-i", frames / "f_%04d.png", "-c:v", "libx264", "-pix_fmt", "yuv420p", src)
    out = tmp / "v32_final.mp4"
    thumb = tmp / "v32_thumb.jpg"
    subprocess.run([sys.executable, str(ROOT / "v32_loop_master.py"), "--input", str(src),
                    "--output", str(out), "--thumbnail", str(thumb)], check=True, cwd=ROOT)
    probe = subprocess.run(["ffprobe", "-v", "error", "-show_entries",
                            "format=duration:stream=width,height,r_frame_rate,nb_frames",
                            "-of", "json", str(out)], capture_output=True, text=True, check=True)
    data = json.loads(probe.stdout)
    st = data["streams"][0]
    assert int(st["width"]) == 1080 and int(st["height"]) == 1920
    assert st["r_frame_rate"] == "24/1" and int(st["nb_frames"]) == 168
    assert abs(float(data["format"]["duration"]) - 7.0) < 0.05
    assert thumb.exists() and thumb.stat().st_size > 1000
    ok("V32 cyclic loop master -> 7s / 168 frames / 1080x1920 / 24fps")

def test_fail_fast(tmp):
    env = dict(os.environ, LL_WORK=str(tmp / "w2"), DRY_RUN="false", CLIENT_ID="", CLIENT_SECRET="", REFRESH_TOKEN="")
    r = subprocess.run([sys.executable, str(ROOT / "main.py")], env=env, cwd=ROOT, capture_output=True, text=True)
    assert r.returncode != 0 and "Missing GitHub secrets" in (r.stderr + r.stdout)
    ok("live run without secrets fails immediately (before rendering)")


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as d:
        tmp = Path(d)
        test_story_seo()
        test_fx(tmp)
        test_audio(tmp)
        test_guard(tmp)
        test_pipeline(tmp)
        test_v32_loop(tmp)
        test_fail_fast(tmp)
    print("ALL SELF-TESTS PASSED")
