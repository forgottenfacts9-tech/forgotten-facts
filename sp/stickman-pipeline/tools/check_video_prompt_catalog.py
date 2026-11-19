#!/usr/bin/env python3
"""Validate the count and required fields of the reusable video prompt catalog."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CATALOG_PATH = ROOT / "prompts" / "video_prompt_catalog.json"
REQUIRED = {"id", "title", "topic", "duration_seconds", "target_word_count", "scene_count", "story_arc", "prompt"}


def check_group(name, entries, duration, words, scenes):
    if not isinstance(entries, list) or len(entries) != 10:
        raise ValueError(f"{name} must contain exactly 10 prompts")
    ids = [item.get("id") for item in entries]
    if len(set(ids)) != 10 or any(not isinstance(value, str) or not value for value in ids):
        raise ValueError(f"{name} prompt IDs must be unique, non-empty strings")
    for item in entries:
        missing = REQUIRED - item.keys()
        if missing:
            raise ValueError(f"{item.get('id', '<unknown>')} missing {sorted(missing)}")
        if not all(isinstance(item[key], str) and item[key].strip() for key in ("title", "topic", "prompt")):
            raise ValueError(f"{item['id']} has an empty text field")
        if item["duration_seconds"] != duration:
            raise ValueError(f"{item['id']} has the wrong duration target")
        if item["target_word_count"] != words:
            raise ValueError(f"{item['id']} has the wrong word-count target")
        if item["scene_count"] != scenes:
            raise ValueError(f"{item['id']} has the wrong scene-count target")
        if not isinstance(item["story_arc"], list) or len(item["story_arc"]) < 3:
            raise ValueError(f"{item['id']} needs at least three story-arc beats")


def main():
    data = json.loads(CATALOG_PATH.read_text(encoding="utf-8"))
    if not data.get("shared_instructions") or not isinstance(data.get("output_contract"), dict):
        raise ValueError("Catalog needs shared_instructions and output_contract")
    check_group("short_prompts", data.get("short_prompts"), [30, 60], [95, 115], [5, 7])
    check_group("long_prompts", data.get("long_prompts"), [420, 600], [950, 1250], [24, 30])
    print("OK  video prompt catalog: 10 short + 10 long prompts")


if __name__ == "__main__":
    main()
