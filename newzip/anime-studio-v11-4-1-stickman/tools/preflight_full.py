#!/usr/bin/env python3
"""One-command offline preflight for Anime Studio V11 Ultimate Final."""
from __future__ import annotations
import argparse, json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "story"))

def load(p):
    return json.loads(Path(p).read_text(encoding="utf-8"))

def validate_episode(ep, bible, kind):
    errors, warnings = [], []
    scenes = ep.get("scenes")
    if not isinstance(scenes, list) or not scenes:
        return ["Episode must contain a non-empty scenes list."], warnings
    if ep.get("format", kind) != kind:
        errors.append(f"Episode format must be {kind!r}.")
    if not ep.get("id"): errors.append("Episode id is required.")
    if not ep.get("title"): errors.append("Episode title is required.")
    if not ep.get("description"): warnings.append("Description is empty.")
    if len(scenes) < {"short": 5, "teaser": 6}.get(kind, 20):
        warnings.append(f"Only {len(scenes)} scenes; cinematic pacing may feel too short.")
    cast, voices = bible.get("characters", {}), bible.get("voices", {})
    seen = set()
    prompts = set()
    for n, sc in enumerate(scenes, 1):
        card = bool(sc.get("card"))
        if not card and not str(sc.get("image_prompt", "")).strip(): errors.append(f"Scene {n}: image_prompt is empty.")
        if not str(sc.get("narration", "")).strip() and not (sc.get("duration") or card):
            errors.append(f"Scene {n}: narration is empty (silent scenes need a \"duration\" in seconds).")
        for c in sc.get("characters", []):
            if c not in cast: errors.append(f"Scene {n}: unknown character {c!r}.")
            seen.add(c)
        speaker = sc.get("speaker", "narrator")
        if speaker not in voices: warnings.append(f"Scene {n}: no dedicated voice for {speaker!r}.")
        if speaker != "narrator" and speaker not in sc.get("characters", []):
            warnings.append(f"Scene {n}: speaker {speaker!r} is not in characters; visible lip-sync cannot be expected.")
        p = re.sub(r"\W+", " ", sc.get("image_prompt", "").lower()).strip()
        if p and p in prompts: warnings.append(f"Scene {n}: duplicate image prompt.")
        prompts.add(p)
        if len(sc.get("characters", [])) > 3: warnings.append(f"Scene {n}: more than 3 characters may reduce identity stability.")
        if sc.get("continue_from_prev") and n == 1: warnings.append("Scene 1 cannot continue from a previous scene.")
    if not bible.get("style"): errors.append("series_bible.json missing style.")
    if not bible.get("negative"): warnings.append("No negative prompt configured.")
    if not seen: warnings.append("No on-screen characters referenced; this episode is environment-led.")
    return errors, warnings

def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--kind", choices=("short", "long", "teaser"), required=True)
    ap.add_argument("--episode", required=True)
    ap.add_argument("--bible", default=str(ROOT / "story/series_bible.json"))
    ap.add_argument("--out", default="work/preflight_report.json")
    a = ap.parse_args()
    ep, bible = load(a.episode), load(a.bible)
    errors, warnings = validate_episode(ep, bible, a.kind)
    report = {"edition":"V11 Ultimate Final","ok":not errors,"kind":a.kind,
              "episode_id":ep.get("id"),"scene_count":len(ep.get("scenes",[])),
              "errors":errors,"warnings":warnings,
              "targets":{"short":"1080x1920 / 24 fps / 30-60 sec","long":"1920x1080 / 24 fps / 180-420 sec","teaser":"1920x810 (2.37:1) / 24 fps / 45-150 sec"}[a.kind],
              "external_dependencies":{"kaggle_gpu":True,"ai_video_model":True,
                "lip_sync_api":"optional; requires configured endpoint",
                "youtube_oauth":"required only for upload"}}
    dest=Path(a.out); dest.parent.mkdir(parents=True,exist_ok=True)
    dest.write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding="utf-8")
    print(json.dumps(report,ensure_ascii=False,indent=2))
    if errors: raise SystemExit(2)
if __name__=="__main__": main()
