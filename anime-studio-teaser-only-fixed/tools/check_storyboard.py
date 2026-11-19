"""Checks an episode file BEFORE the slow part: shot variety, rhythm, missing fields, rough length.
   python tools/check_storyboard.py story/short/s01.json [more files...]
   Exit code 1 if there is a real error (unknown character/speaker), warnings do not fail."""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "story"))
from shots import CAMERAS, SHOTS  # noqa: E402

CHARS_PER_SEC = 12.0          # Hindi narration speed with the current voice settings (rough)
LIMITS = {"short": (30, 60), "long": (180, 420), "teaser": (45, 150)}
MOODS = {"calm", "warm", "sad", "tense", "wonder", "action", "hopeful", "happy", "scared", "dark", "angry", "excited",
         "mystery", "peaceful", "whisper"}


def check(path):
    ep = json.loads(Path(path).read_text(encoding="utf-8"))
    bible = json.loads((ROOT / "story" / "series_bible.json").read_text(encoding="utf-8"))
    kind = ep.get("format") or Path(path).parent.name
    scenes = ep["scenes"]
    errors, warns = [], []
    print(f"\n== {path}  ({kind}, {len(scenes)} scenes)")
    print(f"{'#':>2} {'shot':<13} {'camera':<10} {'mood':<7} {'anim':<5} {'sec':>4}  who")
    total = 0.0
    for i, sc in enumerate(scenes, 1):
        sec = float(sc["duration"]) if sc.get("duration") else len(sc.get("narration", "")) / CHARS_PER_SEC + 0.9
        total += sec
        who = sc.get("speaker", "narrator")
        print(f"{i:>2} {sc.get('shot', '-'):<13} {sc.get('camera', 'auto'):<10} {sc.get('mood', 'auto'):<7} "
              f"{'AI' if sc.get('animate') or sc.get('continue_from_prev') else '':<5} {sec:>4.1f}  {who}")
        for c in sc.get("characters", []):
            if c not in bible["characters"]:
                errors.append(f"scene {i}: character '{c}' is not in series_bible.json")
        if who != "narrator" and who not in bible["voices"]:
            errors.append(f"scene {i}: speaker '{who}' has no voice in series_bible.json")
        if who != "narrator" and who not in sc.get("characters", []):
            warns.append(f"scene {i}: '{who}' speaks but is not in 'characters' (mouth will not move)")
        if sc.get("shot") and sc["shot"] not in SHOTS:
            errors.append(f"scene {i}: unknown shot '{sc['shot']}' (use: {', '.join(SHOTS)})")
        if sc.get("camera") and sc["camera"] not in CAMERAS:
            errors.append(f"scene {i}: unknown camera '{sc['camera']}' (use: {', '.join(CAMERAS)})")
        valid_transitions = {"cut", "fade", "crossfade", "dissolve", "wipeleft", "wiperight", "slideleft", "slideright", "smoothleft", "smoothright", "circleopen", "circleclose"}
        if sc.get("transition", sc.get("edit", "cut")) not in valid_transitions:
            errors.append(f"scene {i}: unknown transition '{sc.get('transition', sc.get('edit'))}'")
        if sc.get("transition", sc.get("edit", "cut")) != "cut" and i == 1:
            warns.append("scene 1 transition is ignored; transitions are applied when entering scenes 2 onward")
        if sc.get("mood") and sc["mood"] not in MOODS:
            warns.append(f"scene {i}: unknown mood '{sc['mood']}' (calm is used)")
        if sc.get("continue_from_prev") and i > 1 and not (scenes[i - 2].get("animate") or scenes[i - 2].get("continue_from_prev")):
            warns.append(f"scene {i}: continue_from_prev needs scene {i - 1} to be an AI clip too (animate: true)")
        if not sc.get("shot") and not sc.get("card"):
            warns.append(f"scene {i}: no 'shot' - add one of {', '.join(SHOTS)}")
        if sec > 12:
            warns.append(f"scene {i}: about {sec:.0f}s on one picture - split it into two shots")
    shots = [sc.get("shot") for sc in scenes]
    run = 1
    for i in range(1, len(shots)):
        run = run + 1 if shots[i] and shots[i] == shots[i - 1] else 1
        if run >= 3:
            warns.append(f"scenes {i - 1}-{i + 1}: the same shot '{shots[i]}' three times in a row")
    used = {s for s in shots if s}
    if len(scenes) >= 6 and len(used) < 4:
        warns.append(f"only {len(used)} different shot types in {len(scenes)} scenes - aim for 4 or more")
    if shots and shots[0] not in (None, "wide", "silhouette"):
        warns.append("the first scene is not a wide/establishing shot")
    if len(scenes) >= 6 and not ({"close", "detail"} & used):
        warns.append("no close-up or detail shot - the emotional beats need one")
    lo, hi = LIMITS.get(kind, (0, 9999))
    print(f"estimated length about {total:.0f}s (allowed {lo}-{hi}s)")
    if total > hi:
        warns.append(f"estimated {total:.0f}s is over the {hi}s limit - the build will stop")
    for w in warns:
        print("  warning:", w)
    for e in errors:
        print("  ERROR:  ", e)
    if not warns and not errors:
        print("  looks good")
    return not errors


if __name__ == "__main__":
    files = sys.argv[1:] or [str(p) for p in sorted((ROOT / "story").glob("*/*.json")) if p.parent.name in ("short", "long", "teaser")]
    ok = all([check(f) for f in files])
    sys.exit(0 if ok else 1)
