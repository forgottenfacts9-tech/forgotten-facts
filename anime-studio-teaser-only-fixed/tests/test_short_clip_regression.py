"""V11.2.3: an AI clip shorter than its scene must still give a scene of the full length (else xfade truncates the film)."""
import subprocess, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "story"))
import motion


def _dur(p):
    return float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(p)],
                                capture_output=True, text=True).stdout.strip())


def test_short_clip_is_stretched_to_scene(tmp_path):
    src = tmp_path / "ai.mp4"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-i", "testsrc=s=640x360:r=24:d=1",
                    "-pix_fmt", "yuv420p", str(src)], check=True)
    out = tmp_path / "clip.mp4"
    assert motion.clip_to_scene(src, out, 5.0, 24, 640, 270)
    assert abs(_dur(out) - 5.0) < 0.15
