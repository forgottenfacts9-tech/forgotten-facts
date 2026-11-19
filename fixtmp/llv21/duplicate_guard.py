"""Perceptual thumbnail duplicate guard (256-bit dHash).

History lives in the repository (visual_history.json) so it survives between
GitHub Actions runs. A hash is only recorded AFTER a successful upload, so
dry-runs and failed runs never pollute the history.

This is a visual-similarity flag only - not Content ID / copyright clearance.
"""
import json
import os
import time
from pathlib import Path

from PIL import Image

HASH_SIZE = 16                      # 16x16 -> 256 bits -> 64 hex chars
DEFAULT_THRESHOLD = 12              # max differing bits (of 256) counted as "near duplicate"


def dhash(path, size=HASH_SIZE):
    im = Image.open(path).convert("L").resize((size + 1, size), Image.LANCZOS)
    px = list(im.getdata())
    bits = 0
    for y in range(size):
        for x in range(size):
            bits = (bits << 1) | (1 if px[y * (size + 1) + x] > px[y * (size + 1) + x + 1] else 0)
    return f"{bits:0{size * size // 4}x}"


def distance(a, b):
    return (int(a, 16) ^ int(b, 16)).bit_count()


def _load(history_file):
    p = Path(history_file)
    if not p.exists():
        return []
    try:
        data = json.loads(p.read_text(encoding="utf-8") or "[]")
        return data if isinstance(data, list) else []
    except Exception:
        return []


def _threshold(threshold):
    if threshold is not None:
        return int(threshold)
    try:
        return int(os.getenv("DUP_THRESHOLD") or DEFAULT_THRESHOLD)
    except ValueError:
        return DEFAULT_THRESHOLD


def check_duplicate(image, history_file, threshold=None):
    """Return (is_duplicate, hash, closest_match). Does NOT write anything."""
    h = dhash(image)
    limit = _threshold(threshold)
    hist = [x for x in _load(history_file) if len(str(x.get("hash", ""))) == len(h)]
    matches = [x for x in hist if distance(h, x["hash"]) <= limit]
    return (bool(matches), h, matches[-1] if matches else None)


def record(h, history_file, meta=None):
    """Append a hash to the history (call after a successful upload)."""
    hist = _load(history_file)
    entry = {"hash": h, "time": int(time.time())}
    if meta:
        entry.update(meta)
    hist.append(entry)
    Path(history_file).write_text(json.dumps(hist[-500:], indent=2), encoding="utf-8")


def is_duplicate(image, history_file, threshold=None):
    """Legacy helper: check, and record when the image is new."""
    dup, h, match = check_duplicate(image, history_file, threshold)
    if not dup:
        record(h, history_file)
    return dup, h, match
