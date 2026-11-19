#!/usr/bin/env python3
"""Package one native ~7-second Kaggle LTX clip as a vertical Shorts MP4.
No clip repetition is used. Technical QC cannot guarantee a perfect loop.
"""
import argparse, json, subprocess
from pathlib import Path

TARGET_SECONDS = 7.0

def run(cmd):
    print('+', ' '.join(map(str, cmd)), flush=True)
    subprocess.run(cmd, check=True)

def probe(path):
    raw = subprocess.check_output([
        'ffprobe', '-v', 'error', '-show_entries',
        'format=duration,size:stream=codec_type,codec_name,width,height,r_frame_rate',
        '-of', 'json', str(path)
    ], text=True)
    return json.loads(raw)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--input', required=True)
    ap.add_argument('--output', default='work/v30_final.mp4')
    ap.add_argument('--thumbnail', default='work/v30_thumbnail.jpg')
    a = ap.parse_args()
    src, out, thumb = Path(a.input), Path(a.output), Path(a.thumbnail)
    if not src.is_file() or src.stat().st_size < 100_000:
        raise SystemExit('Input MP4 missing or too small')
    before = probe(src)
    streams = before.get('streams', [])
    v = next((x for x in streams if x.get('codec_type') == 'video'), None)
    if not v:
        raise SystemExit('Input contains no video stream')
    w, h = int(v.get('width', 0)), int(v.get('height', 0))
    source_duration = float(before.get('format', {}).get('duration', 0))
    if w < 256 or h < 256:
        raise SystemExit(f'Input resolution too small: {w}x{h}')
    if source_duration < 6.8:
        raise SystemExit(f'Expected a native ~7s AI clip, got {source_duration:.2f}s; refusing to loop/repeat it')
    out.parent.mkdir(parents=True, exist_ok=True)
    thumb.parent.mkdir(parents=True, exist_ok=True)
    # Trim/encode one generated clip only. There is deliberately no -stream_loop.
    run([
        'ffmpeg', '-y', '-i', str(src), '-t', str(TARGET_SECONDS),
        '-vf', 'scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,fps=24,format=yuv420p',
        '-an', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20',
        '-movflags', '+faststart', str(out)
    ])
    info = probe(out)
    vv = next((x for x in info.get('streams', []) if x.get('codec_type') == 'video'), {})
    dur = float(info.get('format', {}).get('duration', 0))
    size = int(info.get('format', {}).get('size', 0))
    if (int(vv.get('width', 0)), int(vv.get('height', 0))) != (1080, 1920):
        raise SystemExit('Final dimensions are not 1080x1920')
    if not 6.8 <= dur <= 7.2:
        raise SystemExit(f'Final duration invalid: {dur:.2f}s')
    if size < 100_000:
        raise SystemExit('Final MP4 is unexpectedly small')
    run(['ffmpeg', '-y', '-ss', '1', '-i', str(out), '-frames:v', '1', '-q:v', '2', str(thumb)])
    report = {
        'input': str(src), 'input_resolution': f'{w}x{h}',
        'input_duration_seconds': round(source_duration, 3),
        'output': str(out), 'duration_seconds': round(dur, 3),
        'width': 1080, 'height': 1920, 'fps': '24', 'size_bytes': size,
        'generation': 'native LTX image-to-video clip, 169 frames at 24 FPS',
        'repeated_source_clip': False,
        'note': 'One native AI clip; no repetition. Technical QC does not guarantee a seamless loop.'
    }
    Path('work/v30_qc.json').write_text(json.dumps(report, indent=2), encoding='utf-8')
    print(json.dumps(report, indent=2))

if __name__ == '__main__':
    main()
