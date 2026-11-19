#!/usr/bin/env python3
"""Final MP4 check for stickman videos: has video+audio, not tiny, not silent."""
import json, subprocess, sys
from pathlib import Path

p = Path(sys.argv[1])
if not p.exists() or p.stat().st_size < 50_000: raise SystemExit("final.mp4 missing or too small")
d = json.loads(subprocess.check_output(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", str(p)], text=True))
kinds = {s["codec_type"] for s in d["streams"]}
dur = float(d["format"]["duration"])
v = next(s for s in d["streams"] if s["codec_type"] == "video")
print(json.dumps({"duration": round(dur, 1), "size": f"{v['width']}x{v['height']}", "streams": sorted(kinds)}))
if kinds != {"video", "audio"}: raise SystemExit("needs both video and audio")
if dur < 5: raise SystemExit("video shorter than 5 seconds")
vol = subprocess.run(["ffmpeg", "-i", str(p), "-af", "volumedetect", "-vn", "-f", "null", "-"], capture_output=True, text=True).stderr
if "mean_volume: -inf" in vol: raise SystemExit("audio is completely silent")
print("OK")
