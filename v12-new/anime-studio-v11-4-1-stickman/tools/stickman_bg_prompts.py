#!/usr/bin/env python3
"""Print one AI-image prompt per scene (for Gemini/Leonardo/Flux). Same as: prepare_stickman_bgs.py <episode> --list --regen.
Save each image as story/stickman/<id>/bg/scene_NN.png - the build picks it up automatically (no bg_image field needed)."""
import subprocess, sys
from pathlib import Path
sys.exit(subprocess.call([sys.executable, str(Path(__file__).with_name("prepare_stickman_bgs.py")), sys.argv[1], "--list", "--regen"]))
