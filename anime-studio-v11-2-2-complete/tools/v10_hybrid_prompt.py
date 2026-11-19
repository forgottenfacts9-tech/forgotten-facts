"""V10 hybrid Japanese-anime visual prompt composer.

Creates a single coherent image prompt with 2D anime characters and a
CGI-inspired anime environment direction. It does not claim to render a
separate 3D environment pass.
"""
from __future__ import annotations
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PROFILE = json.loads((ROOT / "story/v10/hybrid_profile.json").read_text(encoding="utf-8"))

def compose_prompt(style: str, characters: list[str], scene: dict, shot_tag: str = "") -> str:
    # CLIP reads only the first ~77 tokens. Scene content and characters therefore come FIRST;
    # the long style text goes last, so if anything is cut it is style words, not the scene.
    parts = [scene.get("environment_prompt") or scene.get("image_prompt", "")]
    parts.extend(characters)
    if scene.get("acting"):
        parts.append("character acting: " + str(scene["acting"]))
    if scene.get("camera"):
        parts.append("camera direction: " + str(scene["camera"]))
    if shot_tag:
        parts.append(shot_tag)
    parts.extend([
        "cinematic Japanese anime feature-film frame, 2D hand-drawn anime characters, CGI-inspired detailed anime environment",
        style,
        "consistent original character model sheets, same face hairstyle eye colour and costume",
    ])
    return ", ".join(str(p).strip() for p in parts if p and str(p).strip())

def negative_prompt(original: str) -> str:
    # Deliberately do NOT ban 3D/CGI environment language: the target is a hybrid look.
    original = original.replace("3d render,", "").replace("3D render,", "")
    extra = ", ".join(PROFILE["negative_additions"])
    return original.rstrip(" ,") + ", " + extra
