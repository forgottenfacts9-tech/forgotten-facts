"""Create a portable acting/viseme cue sheet for Blender rigs and lip-sync services."""
import json, re, sys
from pathlib import Path

GESTURES = {
    "walk": ["walk_cycle"], "run": ["run_cycle"], "running": ["run_cycle"],
    "turn": ["turn_torso", "head_look"], "look": ["head_look", "eye_target"],
    "raise": ["raise_arm"], "point": ["point_hand"], "sit": ["sit_down"],
    "fall": ["stumble_fall"], "fight": ["combat_combo"], "cry": ["sad_pose", "face_cry"],
    "smile": ["smile", "cheek_raise"], "laugh": ["laugh", "shoulder_bounce"],
    "talk": ["talk_gesture", "head_nod"], "whisper": ["lean_in", "small_head_motion"],
}

def cues(scene):
    text = " ".join(str(scene.get(k, "")) for k in ("motion", "acting", "narration", "image_prompt")).lower()
    actions = []
    for key, vals in GESTURES.items():
        if re.search(rf"\b{key}\w*\b", text): actions.extend(vals)
    return list(dict.fromkeys(actions or ["breathing_idle", "natural_weight_shift"]))

def main(ep_path, out):
    ep = json.loads(Path(ep_path).read_text(encoding="utf-8"))
    rows=[]
    for i, sc in enumerate(ep["scenes"], 1):
        rows.append({"scene": i, "characters": sc.get("characters", []), "speaker": sc.get("speaker", "narrator"),
                     "acting_cues": cues(sc), "dialogue": sc.get("narration", ""),
                     "emotion": sc.get("mood", "neutral"), "camera": sc.get("camera", {}),
                     "motion_prompt": sc.get("motion", ""), "lip_sync_required": sc.get("speaker", "narrator") != "narrator"})
    Path(out).parent.mkdir(parents=True, exist_ok=True)
    Path(out).write_text(json.dumps({"episode": ep.get("id"), "fps": 24, "scenes": rows}, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Wrote {out}: {len(rows)} scene acting cues")

if __name__ == "__main__":
    if len(sys.argv) != 3: raise SystemExit("usage: python story/acting_manifest.py episode.json output.json")
    main(sys.argv[1], sys.argv[2])
