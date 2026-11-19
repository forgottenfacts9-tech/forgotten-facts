#!/usr/bin/env python3
import os, zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT_ZIP = ROOT.parent / "anime-studio-v11-2-1-action-fixed.zip"

EXCLUDE_DIRS = {".git", "__pycache__", "work", ".anime_tmp"}
EXCLUDE_EXTS = {".pyc", ".mp4", ".wav", ".fx.mp3"}

def package():
    with zipfile.ZipFile(OUT_ZIP, "w", zipfile.ZIP_DEFLATED) as zf:
        for foldername, subfolders, filenames in os.walk(ROOT):
            subfolders[:] = [d for d in subfolders if d not in EXCLUDE_DIRS and not d.startswith(".")]
            for filename in filenames:
                filepath = Path(foldername) / filename
                if filepath.suffix in EXCLUDE_EXTS: continue
                arcname = filepath.relative_to(ROOT.parent)
                zf.write(filepath, arcname)
    print(f"SUCCESS: Created {OUT_ZIP} ({OUT_ZIP.stat().st_size / (1024*1024):.2f} MB)")

if __name__ == "__main__": package()
