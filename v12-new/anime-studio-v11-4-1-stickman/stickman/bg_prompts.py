"""Character-free background prompts for the AI-background step (V11.4).

One prompt per scene, built from the scene's `bg` kind + `time`, plus an episode-wide style string so every scene
looks like the same cartoon world. Scenes that would get an identical prompt share ONE generated image (cheaper).
Per-scene overrides:  "bg_prompt": "extra scene detail"   |  "bg_image": false (keep procedural)  |  "bg_image": "path" (use yours)
Episode-wide:         "bg_style": "...", "ai_bg": false (turn the whole feature off)
"""
from __future__ import annotations
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from stickman import scenes as SC  # noqa: E402

STYLE = ("minimal flat vector cartoon background, very simple shapes, limited harmonious colour palette, smooth soft gradient sky, "
         "no tiny details, clean uncluttered scenery, YouTube stickman-animation background, wide empty flat ground area for characters to stand on")
NEGATIVE = ("1girl, 1boy, person, people, human, character, animal, creature, face, hands, text, watermark, signature, logo, "
            "caption, frame, border, photo, realistic, 3d render, blurry, low quality, lowres, jpeg artifacts, cluttered foreground")
KIND = {
    "field": "open green meadow with a few round trees and gentle hills, distant clouds",
    "forest": "dense cartoon forest with tall trees and bushes, a clear grassy path",
    "village": "small peaceful village with simple houses and fences, dirt road",
    "prehistoric": "prehistoric landscape with volcano in the distance, ferns, big rocks and caves",
    "jungle": "lush jungle with huge leaves, vines and tropical trees",
    "desert": "sandy desert with dunes, a few cacti and rocks",
    "egypt": "ancient Egypt, sandy ground, pyramids and palm trees in the distance",
    "city": "modern city street with tall buildings, sidewalk and road",
    "castle": "medieval castle with towers on a green hill, stone path",
    "snow": "snowy landscape with pine trees, snow-covered ground and hills",
    "beach": "tropical beach with calm sea, palm trees and golden sand",
    "mountain": "tall rocky mountains with a grassy valley and a small stream",
    "room": "cosy indoor room interior with wall, window, shelves and a wooden floor",
    "cave": "rocky cave interior with stalactites and a flat stone floor, warm torchlight",
    "space": "outer space scene with planets and stars, a flat grey moon-surface ground",
}
TIME = {
    "day": "bright sunny daytime, blue sky",
    "sunset": "warm orange and purple sunset sky, golden light",
    "night": "night time, dark blue sky with stars and moon, cool moonlight",
    "dawn": "early morning dawn, soft pink and yellow sky",
    "gloomy": "overcast grey gloomy sky, muted colours",
}


def ground_y(kind: str) -> float:
    return SC.ground_y(kind)


def scene_prompt(ep: dict, sc: dict) -> str:
    kind = sc.get("bg", "field")
    desc = KIND.get(kind, f"{kind} environment")
    extra = sc.get("bg_prompt", "")
    style = ep.get("bg_style", STYLE)
    horizon = int(round(ground_y(kind) * 100))
    return (f"scenery, no humans, {desc}{', ' + extra if extra else ''}, {TIME.get(sc.get('time', 'day'), TIME['day'])}, "
            f"horizon line at about {horizon}% from the top, flat empty ground in the lower part, {style}")


def wanted(ep: dict, sc: dict) -> bool:
    """Does this scene need an AI background? (explicit bg_image / bg_image:false / ai_bg:false opt out)"""
    return ep.get("ai_bg") is not False and not sc.get("bg_image") and sc.get("bg_image") is not False


def plan(ep: dict) -> list[dict]:
    """[{'prompt','idxs':[scene numbers sharing it]}] - scene numbers are 1-based."""
    groups: dict[str, list[int]] = {}
    for i, sc in enumerate(ep.get("scenes", []), 1):
        if wanted(ep, sc):
            groups.setdefault(scene_prompt(ep, sc), []).append(i)
    return [{"prompt": p, "idxs": idxs} for p, idxs in groups.items()]
