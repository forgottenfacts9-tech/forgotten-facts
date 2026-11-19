#!/usr/bin/env python3
"""Create a 7-second cyclic loop from one AI clip using a head/tail overlap.
This is a practical loop-seam repair, not a guarantee of perfect semantic motion.
"""
import argparse, json, subprocess, tempfile
from pathlib import Path
from PIL import Image, ImageChops, ImageStat

FPS = 24
FRAMES = 168  # exactly 7.0 s at 24 fps
W, H = 1080, 1920

def run(cmd):
    subprocess.run([str(x) for x in cmd], check=True)

def seam_score(a: Image.Image, b: Image.Image) -> float:
    # Mean absolute RGB pixel difference (0..255), lower is better.
    diff = ImageChops.difference(a.convert('RGB'), b.convert('RGB'))
    return sum(ImageStat.Stat(diff).mean) / 3.0

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--input', required=True)
    ap.add_argument('--output', default='work/v31_final.mp4')
    ap.add_argument('--thumbnail', default='work/v31_thumbnail.jpg')
    ap.add_argument('--overlap-frames', type=int, default=12, help='12 frames = 0.5 sec')
    ap.add_argument('--max-seam-score', type=float, default=24.0)
    a = ap.parse_args()
    src, out, thumb = Path(a.input), Path(a.output), Path(a.thumbnail)
    if not src.is_file() or src.stat().st_size < 100_000:
        raise SystemExit('Input MP4 missing or too small')
    k = a.overlap_frames
    if not 4 <= k <= 36:
        raise SystemExit('overlap-frames must be between 4 and 36')
    out.parent.mkdir(parents=True, exist_ok=True)
    thumb.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='v31_loop_') as td:
        td = Path(td); frames_dir = td/'frames'; frames_dir.mkdir()
        # Decode one native clip; scale/crop consistently before blending.
        run(['ffmpeg','-y','-i',src,'-vf',f'scale={W//2}:{H//2}:force_original_aspect_ratio=increase,crop={W//2}:{H//2},fps={FPS}',
             '-frames:v',str(FRAMES),str(frames_dir/'f_%04d.png')])
        files = sorted(frames_dir.glob('f_*.png'))
        if len(files) < 2*k + 24:
            raise SystemExit(f'Not enough decoded frames ({len(files)}); need at least {2*k+24}')
        imgs = [Image.open(p).convert('RGB') for p in files]
        # Crossfade the final K frames into the first K frames.
        tail, head = imgs[-k:], imgs[:k]
        bridge = []
        for i, (t, h) in enumerate(zip(tail, head)):
            alpha = (i + 1) / (k + 1)
            bridge.append(Image.blend(t, h, alpha))
        # Start after the head overlap, play the middle, then use the bridge.
        cyclic = imgs[k:-k] + bridge
        # Resample cyclic sequence to exactly 168 frames / 7 seconds.
        sampled = []
        n = len(cyclic)
        for j in range(FRAMES):
            idx = min(n-1, int(j*n/FRAMES))
            sampled.append(cyclic[idx])
        out_frames = td/'out'; out_frames.mkdir()
        for i, im in enumerate(sampled):
            im.save(out_frames/f'frame_{i:04d}.png', compress_level=1)
        first, last = sampled[0], sampled[-1]
        score = seam_score(last, first)
        # A loop seam should not contain a large abrupt visual jump.
        if score > a.max_seam_score:
            raise SystemExit(f'LOOP_QC_FAIL: seam score {score:.2f} > {a.max_seam_score:.2f}. Regenerate or adjust motion/overlap.')
        run(['ffmpeg','-y','-framerate',str(FPS),'-i',str(out_frames/'frame_%04d.png'),'-frames:v',str(FRAMES),
             '-vf',f'scale={W}:{H}:flags=lanczos','-c:v','libx264','-preset','fast','-crf','18','-pix_fmt','yuv420p','-movflags','+faststart',out])
        run(['ffmpeg','-y','-ss','1','-i',out,'-frames:v','1','-q:v','2',thumb])
        # Verify duration and stream dimensions with ffprobe.
        raw = subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration,size:stream=width,height,r_frame_rate', '-of','json',out], text=True)
        probe = json.loads(raw); stream = probe['streams'][0]; duration = float(probe['format']['duration'])
        if (int(stream['width']), int(stream['height'])) != (W,H) or abs(duration-7.0) > 0.05:
            raise SystemExit(f'OUTPUT_QC_FAIL: {stream.get("width")}x{stream.get("height")} {duration:.3f}s')
        report = {
            'output': str(out), 'duration_seconds': duration, 'width': W, 'height': H, 'fps': FPS,
            'frame_count': FRAMES, 'loop_method': 'cyclic_head_tail_crossfade',
            'overlap_frames': k, 'overlap_seconds': round(k/FPS,3),
            'seam_mean_absolute_rgb_difference': round(score,3),
            'seam_threshold': a.max_seam_score, 'loop_qc': 'PASS',
            'source_clip_repeated': False,
            'limitations': 'Visual seam metric does not prove motion/semantic perfection; inspect the loop at normal speed.'
        }
        Path('work/v31_loop_qc.json').write_text(json.dumps(report, indent=2), encoding='utf-8')
        print(json.dumps(report, indent=2))

if __name__ == '__main__':
    main()
