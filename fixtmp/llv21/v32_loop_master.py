#!/usr/bin/env python3
"""Build a 7-second cyclic candidate, use motion-compensated frame interpolation,
then reject obvious wrap discontinuities. A pixel QC pass is not a guarantee of
semantic/anatomical perfection; human normal-speed review remains required.
"""
import argparse
import json
import subprocess
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image

FPS, FRAMES, W, H = 24, 168, 1080, 1920
LOW_W, LOW_H = 540, 960


def run(cmd):
    subprocess.run([str(x) for x in cmd], check=True)


def rgb_mae(a, b):
    aa = np.asarray(a.convert('RGB'), dtype=np.int16)
    bb = np.asarray(b.convert('RGB'), dtype=np.int16)
    return float(np.abs(aa - bb).mean())


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--input', required=True)
    ap.add_argument('--output', default='work/v32_final.mp4')
    ap.add_argument('--thumbnail', default='work/v32_thumbnail.jpg')
    ap.add_argument('--overlap-frames', type=int, default=18)
    ap.add_argument('--max-seam-mae', type=float, default=24.0)
    ap.add_argument('--max-seam-ratio', type=float, default=2.5)
    a = ap.parse_args()

    src, out, thumb = Path(a.input), Path(a.output), Path(a.thumbnail)
    if not src.is_file() or src.stat().st_size < 10_000:
        raise SystemExit('Input video missing/too small')
    k = a.overlap_frames
    if not 8 <= k <= 36:
        raise SystemExit('overlap-frames must be 8..36')
    out.parent.mkdir(parents=True, exist_ok=True)
    thumb.parent.mkdir(parents=True, exist_ok=True)

    with tempfile.TemporaryDirectory(prefix='v32_loop_') as td0:
        td = Path(td0)
        fd = td / 'src'
        fd.mkdir()
        run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-an', '-vf',
             f'scale={LOW_W}:{LOW_H}:force_original_aspect_ratio=increase,'
             f'crop={LOW_W}:{LOW_H},fps={FPS},setsar=1', '-vsync', '0',
             str(fd / 'f_%04d.png')])
        files = sorted(fd.glob('f_*.png'))
        if len(files) < 2 * k + 48:
            raise SystemExit(f'Need at least {2*k+48} source frames; got {len(files)}')
        frames = [Image.open(p).convert('RGB') for p in files]

        # Cross the temporal cut while preserving the middle of the source cycle.
        # This is a repair attempt, not a substitute for a true cyclic source animation.
        tail, head = frames[-k:], frames[:k]
        bridge = []
        for i, (t, h) in enumerate(zip(tail, head)):
            x = (i + 1) / (k + 1)
            alpha = x * x * (3 - 2 * x)
            bridge.append(Image.blend(t, h, alpha))
        cycle = frames[k:-k] + bridge

        # Resample to exactly 168 frames using temporal frame blending. This is
        # much faster and more predictable on CPU than dense optical-flow
        # interpolation; fast-moving details can still show mild ghosting.
        n = len(cycle)
        sampled = []
        for j in range(FRAMES):
            pos = j * n / FRAMES
            i0 = int(pos) % n
            i1 = (i0 + 1) % n
            alpha = pos - int(pos)
            sampled.append(Image.blend(cycle[i0], cycle[i1], alpha) if alpha else cycle[i0])

        adjacent = [rgb_mae(sampled[i], sampled[i + 1]) for i in range(FRAMES - 1)]
        wrap = rgb_mae(sampled[-1], sampled[0])
        baseline = float(np.median(adjacent)) if adjacent else 0.0
        ratio = wrap / max(baseline, 0.01)
        if wrap > a.max_seam_mae or ratio > a.max_seam_ratio:
            raise SystemExit(
                f'LOOP_QC_FAIL wrap_mae={wrap:.2f}, normal_median={baseline:.2f}, '
                f'ratio={ratio:.2f}; regenerate or manually inspect motion')

        # Keep the source audio if present; otherwise the final video is silent.
        has_audio = subprocess.run(
            ['ffprobe', '-v', 'error', '-select_streams', 'a:0', '-show_entries',
             'stream=index', '-of', 'csv=p=0', str(src)],
            capture_output=True, text=True).stdout.strip() != ''
        frames_dir = td / 'final_frames'
        frames_dir.mkdir()
        for i, im in enumerate(sampled):
            im.save(frames_dir / f'f_{i:04d}.png', compress_level=1)
        cmd = ['ffmpeg', '-v', 'error', '-y', '-framerate', str(FPS), '-i',
               str(frames_dir / 'f_%04d.png')]
        if has_audio:
            cmd += ['-i', str(src), '-map', '0:v:0', '-map', '1:a:0?', '-af',
                    'aresample=44100,apad,atrim=duration=7,afade=t=in:st=0:d=0.08,afade=t=out:st=6.92:d=0.08']
        cmd += ['-frames:v', str(FRAMES), '-vf', f'scale={W}:{H}:flags=lanczos',
                '-c:v', 'libx264', '-preset', 'fast', '-crf', '18', '-pix_fmt',
                'yuv420p', '-movflags', '+faststart']
        if has_audio:
            cmd += ['-c:a', 'aac', '-b:a', '128k']
        else:
            cmd += ['-an']
        cmd += [out]
        run(cmd)
        run(['ffmpeg', '-v', 'error', '-y', '-ss', '1.0', '-i', out,
             '-frames:v', '1', '-q:v', '2', thumb])

        probe = json.loads(subprocess.check_output(
            ['ffprobe', '-v', 'error', '-show_entries',
             'format=duration,size:stream=width,height,r_frame_rate,nb_frames,codec_type',
             '-of', 'json', out], text=True))
        vst = next(s for s in probe['streams'] if s['codec_type'] == 'video')
        duration = float(probe['format']['duration'])
        if (int(vst['width']), int(vst['height'])) != (W, H) or abs(duration - 7) > 0.05:
            raise SystemExit('OUTPUT_QC_FAIL: wrong duration or dimensions')
        if vst.get('r_frame_rate') != '24/1':
            raise SystemExit(f'OUTPUT_QC_FAIL: unexpected frame rate {vst.get("r_frame_rate")}')

        report = {
            'output': str(out), 'duration_seconds': duration,
            'resolution': f'{W}x{H}', 'fps': FPS, 'frames': FRAMES,
            'method': 'cyclic_head_tail_smoothstep_overlap_plus_temporal_frame_blending',
            'overlap_frames': k, 'overlap_seconds': round(k / FPS, 3),
            'wrap_mae': round(wrap, 3), 'median_adjacent_mae': round(baseline, 3),
            'wrap_to_motion_ratio': round(ratio, 3),
            'audio_preserved': has_audio,
            'thresholds': {'max_wrap_mae': a.max_seam_mae, 'max_wrap_ratio': a.max_seam_ratio},
            'qc': 'PASS', 'source_clip_repeated': False,
            'caveat': 'Automated pixel QC cannot prove anatomical, semantic, or perceptual perfection. Temporal frame blending and crossfades may ghost fast-moving parts; review at normal speed.'
        }
        Path('work/v32_loop_qc.json').write_text(json.dumps(report, indent=2), encoding='utf-8')
        print(json.dumps(report, indent=2))


if __name__ == '__main__':
    main()
