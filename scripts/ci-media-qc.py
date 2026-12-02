#!/usr/bin/env python3
"""Validate the rendered StoryKit MP4 container, codecs, dimensions and duration."""
import json, subprocess, sys
from pathlib import Path

if len(sys.argv) < 2:
    raise SystemExit('Usage: python3 scripts/ci-media-qc.py <video.mp4> [16:9|9:16] [1080p|4k]')
video = Path(sys.argv[1])
aspect = sys.argv[2] if len(sys.argv) > 2 else '16:9'
resolution = sys.argv[3] if len(sys.argv) > 3 else '1080p'
expected_fps = float(sys.argv[4]) if len(sys.argv) > 4 and sys.argv[4] not in ('', 'project-default') else None
if not video.is_file() or video.stat().st_size < 1024:
    raise SystemExit(f'QC FAILED: missing/empty video: {video}')
raw = subprocess.check_output(['ffprobe','-v','error','-show_entries','stream=codec_type,codec_name,width,height,r_frame_rate','-show_entries','format=duration','-of','json',str(video)], text=True)
data = json.loads(raw)
streams = data.get('streams', [])
video_stream = next((s for s in streams if s.get('codec_type') == 'video'), None)
audio_stream = next((s for s in streams if s.get('codec_type') == 'audio'), None)
if not video_stream: raise SystemExit('QC FAILED: no video stream.')
if not audio_stream: raise SystemExit('QC FAILED: no audio stream (music/ambience/SFX soundtrack expected).')
if video_stream.get('codec_name') != 'h264': raise SystemExit(f"QC FAILED: expected H.264, got {video_stream.get('codec_name')}")
w, h = int(video_stream.get('width',0)), int(video_stream.get('height',0))
base = 2160 if resolution == '4k' else 1080
expected = (base, round(base*16/9)) if aspect == '9:16' else (round(base*16/9), base)
if (w,h) != expected: raise SystemExit(f'QC FAILED: expected {expected[0]}x{expected[1]}, got {w}x{h}')
if expected_fps is not None:
    num, _, den = str(video_stream.get('r_frame_rate', '0/1')).partition('/')
    actual_fps = float(num) / float(den or 1)
    if abs(actual_fps - expected_fps) > 0.5: raise SystemExit(f'QC FAILED: expected {expected_fps:g}fps, got {actual_fps:g}fps')
duration = float(data.get('format',{}).get('duration') or 0)
if duration < 1: raise SystemExit(f'QC FAILED: invalid duration {duration}')
subprocess.run(['ffmpeg','-v','error','-i',str(video),'-f','null','-'],check=True,stdout=subprocess.DEVNULL)
print(f'QC PASSED: H.264 {w}x{h}, {duration:.2f}s, audio+video streams, full decode passed.')
