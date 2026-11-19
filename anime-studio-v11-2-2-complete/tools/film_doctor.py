#!/usr/bin/env python3
"""V7 pre-production and render QA for Story Pipeline episodes.
Usage: python tools/film_doctor.py story/short/s01.json [--images]
"""
import argparse, json, re, shutil, subprocess, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
BEATS = {"hook", "setup", "goal", "conflict", "escalation", "turning_point", "climax", "resolution", "tag"}

def main():
    p=argparse.ArgumentParser(description="Check story structure, voice casting, shot grammar and optional assets")
    p.add_argument("episode")
    p.add_argument("--images", action="store_true", help="also verify scene image files")
    a=p.parse_args(); path=Path(a.episode); ep=json.loads(path.read_text(encoding="utf-8"))
    bible=json.loads((ROOT/"story/series_bible.json").read_text(encoding="utf-8"))
    errors=[]; warns=[]; scenes=ep.get("scenes",[])
    if not ep.get("title"): errors.append("episode title is missing")
    if len(scenes)<5: warns.append("fewer than 5 scenes: story may feel rushed")
    if not scenes: errors.append("episode has no scenes")
    if scenes and scenes[0].get("shot") not in ("wide","establishing","silhouette",None): warns.append("opening shot should establish the world")
    beats=[s.get("beat") for s in scenes if s.get("beat")]
    unknown=set(beats)-BEATS
    if unknown: errors.append("unknown story beat(s): "+", ".join(sorted(unknown)))
    if beats:
        for b in ("hook","conflict","climax","resolution"):
            if b not in beats: warns.append(f"story beat '{b}' is not explicitly marked")
        order=[BEATS_ORDER for BEATS_ORDER in ["hook","setup","goal","conflict","escalation","turning_point","climax","resolution","tag"]]
        idx=[order.index(x) for x in beats]
        if idx != sorted(idx): warns.append("story beats are out of cinematic order")
    last_shot=last_cam=None; same_shot=same_cam=0; total_chars=0
    voices=bible.get("voices",{})
    for i,s in enumerate(scenes,1):
        narration=s.get("narration","").strip(); total_chars+=len(narration)
        if not narration and not (s.get("duration") or s.get("card")): errors.append(f"scene {i}: narration/dialogue is empty")
        who=s.get("speaker","narrator")
        if who not in voices: errors.append(f"scene {i}: speaker '{who}' has no voice preset")
        elif voices[who].get("voice_gender") not in ("male","female","neutral"):
            errors.append(f"scene {i}: {who} needs voice_gender male/female/neutral")
        if who!="narrator" and who not in s.get("characters",[]): warns.append(f"scene {i}: speaker '{who}' is not in characters; visual mouth motion cannot be assigned")
        if s.get("shot") and s["shot"] not in ("wide","medium","close","detail","low_angle","high_angle","over_shoulder","silhouette","establishing","overhead","dutch","tracking","reveal","hero","reaction","insert"):
            errors.append(f"scene {i}: unknown shot '{s['shot']}'")
        shot=s.get("shot"); cam=s.get("camera")
        same_shot=same_shot+1 if shot and shot==last_shot else 1
        same_cam=same_cam+1 if cam and cam==last_cam else 1
        if same_shot>=3: warns.append(f"scene {i}: 3+ consecutive '{shot}' shots")
        if same_cam>=3: warns.append(f"scene {i}: 3+ consecutive '{cam}' camera moves")
        last_shot,last_cam=shot,cam
        if len(narration)>150: warns.append(f"scene {i}: long dialogue; split into reaction/cutaway shots")
        if a.images:
            img=path.parent/ep.get("id",path.stem)/"images"/f"scene_{i:02d}.png"
            if not img.exists(): errors.append(f"scene {i}: missing image {img}")
    print(f"V7 FILM DOCTOR — {ep.get('title',path.name)}")
    print(f"Scenes: {len(scenes)} | Approx narration: {total_chars/12:.0f}s at 12 chars/sec")
    for x in warns: print("WARNING:",x)
    for x in errors: print("ERROR:",x)
    if errors: print(f"FAILED: {len(errors)} error(s), {len(warns)} warning(s)"); return 1
    print(f"PASSED: no blocking errors; {len(warns)} improvement suggestion(s)")
    return 0
if __name__=="__main__": sys.exit(main())
