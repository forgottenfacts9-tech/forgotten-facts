"""Final MP4 quality gate for Lovely Loops. Requires ffprobe."""
import json, subprocess, sys
from pathlib import Path

def probe(path):
    raw = subprocess.run(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", str(path)], capture_output=True, text=True, check=True).stdout
    return json.loads(raw)

def validate(path, min_seconds=8.0, max_seconds=15.0):
    path = Path(path)
    if not path.is_file() or path.stat().st_size < 50_000:
        raise SystemExit(f"QC FAIL: MP4 missing or too small: {path}")
    data = probe(path)
    streams = data.get("streams", [])
    video = next((s for s in streams if s.get("codec_type") == "video"), None)
    audio = next((s for s in streams if s.get("codec_type") == "audio"), None)
    if not video: raise SystemExit("QC FAIL: no video stream")
    if not audio: raise SystemExit("QC FAIL: no audio stream")
    if (video.get("width"), video.get("height")) != (1080, 1920):
        raise SystemExit(f"QC FAIL: expected 1080x1920, got {video.get('width')}x{video.get('height')}")
    rate = video.get("r_frame_rate", "0/1")
    num, den = map(int, rate.split("/"))
    fps = num / den if den else 0
    if abs(fps - 24) > 0.01: raise SystemExit(f"QC FAIL: expected 24 FPS, got {fps}")
    duration = float(data.get("format", {}).get("duration", 0))
    if not min_seconds <= duration <= max_seconds:
        raise SystemExit(f"QC FAIL: duration {duration:.2f}s outside {min_seconds}-{max_seconds}s")
    print(f"QC PASS: {path.name} | 1080x1920 | {fps:g} FPS | {duration:.2f}s | audio present")
    return True

if __name__ == "__main__":
    validate(sys.argv[1] if len(sys.argv) > 1 else "work/final.mp4")
