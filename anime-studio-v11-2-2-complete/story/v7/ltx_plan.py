"""Export scene-level LTX-Video plans while keeping the existing Kaggle LTX renderer.
This creates planning metadata; it does not claim to run LTX outside the Kaggle workflow.
"""
from __future__ import annotations
import json
from pathlib import Path

DEFAULT_NEGATIVE = (
    "identity drift, face deformation, extra limbs, fused fingers, jitter, flicker, "
    "camera shake, sudden cuts, text, subtitles, watermark, low quality"
)

def export_plan(episode_path: str | Path, output_path: str | Path) -> dict:
    ep = json.loads(Path(episode_path).read_text(encoding="utf-8"))
    rows = []
    for idx, sc in enumerate(ep.get("scenes", []), 1):
        characters = sc.get("characters", [])
        motion = sc.get("motion_prompt") or sc.get("motion") or "subtle breathing, natural blink, gentle weight shift"
        acting = sc.get("acting", {})
        camera = sc.get("camera", {})
        rows.append({
            "idx": idx,
            "motion": motion,
            "negative_prompt": sc.get("negative_prompt", DEFAULT_NEGATIVE),
            "characters": characters,
            "acting": acting,
            "camera": camera,
            "duration_seconds": max(2, min(10, float(sc.get("video_seconds", 4)))),
            "chain": bool(sc.get("continue_from_prev", False)),
            "seed_offset": idx,
            "identity_reference": sc.get("character_reference", "scene_reference_image"),
            "lip_sync_after_generation": bool(sc.get("speaker") not in (None, "", "narrator")),
            "speaker": sc.get("speaker", "narrator"),
        })
    result = {"schema": "story-pipeline-v7-ltx-plan", "episode_id": ep.get("id", Path(episode_path).stem),
              "model": "Lightricks/LTX-Video", "fps": 24, "scenes": rows,
              "note": "Plan for the existing Kaggle LTX-Video stage; it does not itself launch a GPU job."}
    out = Path(output_path); out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    return result

if __name__ == "__main__":
    import argparse
    p=argparse.ArgumentParser(); p.add_argument("episode"); p.add_argument("output"); a=p.parse_args()
    r=export_plan(a.episode,a.output); print(f"Exported {len(r['scenes'])} LTX scene plans -> {a.output}")
