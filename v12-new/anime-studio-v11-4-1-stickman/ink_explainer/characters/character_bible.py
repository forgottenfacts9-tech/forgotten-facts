"""Character identity locks and reference-aware prompt construction."""
from __future__ import annotations
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PROFILES = {
    "stickman": ROOT / "profiles" / "stickman.json",
    "detailed_cartoon": ROOT / "profiles" / "detailed_cartoon.json",
}

def load_profile(workflow: str) -> dict:
    key = workflow.strip().lower().replace("-", "_")
    aliases = {"workflow_01": "stickman", "workflow_01_stickman": "stickman", "workflow_02": "detailed_cartoon", "workflow_02_detailed_cartoon": "detailed_cartoon", "cartoon": "detailed_cartoon"}
    key = aliases.get(key, key)
    if key not in PROFILES:
        raise ValueError(f"Unknown workflow {workflow!r}; choose stickman or detailed_cartoon")
    return json.loads(PROFILES[key].read_text(encoding="utf-8"))

def identity_lock_prompt(profile: dict, character_id: str, action: str, expression: str = "neutral") -> str:
    style = profile["visual_style"]
    invariants = ", ".join(profile["identity_invariants"])
    return (f"Use the approved master reference for {character_id}. Preserve identity invariants: {invariants}. "
            f"Style: {json.dumps(style, ensure_ascii=False)}. Only change pose/action to '{action}' and expression to '{expression}'. "
            "Do not redesign, reinterpret, beautify, age, recolor, or change clothing/body proportions. Keep the same character model.")

def validate_character_record(record: dict, profile: dict) -> list[str]:
    errors = []
    if record.get("workflow_id") != profile["workflow_id"]:
        errors.append("Character workflow_id does not match selected workflow")
    if not record.get("character_id"):
        errors.append("Missing character_id")
    if record.get("identity_locked") is not True:
        errors.append("identity_locked must be true")
    return errors
