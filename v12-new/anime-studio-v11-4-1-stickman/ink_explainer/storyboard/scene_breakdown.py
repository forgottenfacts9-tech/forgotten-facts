def build_scenes(script: dict, workflow_id: str, count: int = 60, format_profile: dict | None = None) -> list[dict]:
    sections = script.get("sections", [])
    if not sections:
        raise ValueError("script.sections is empty")
    fmt = format_profile or {"format_id": "long", "scene_duration_sec": [6, 14], "aspect_ratio": "16:9"}
    count = max(len(sections), min(int(count), 120))
    lo, hi = fmt.get("scene_duration_sec", [6, 14])
    base_duration = max(lo, min(hi, round(fmt.get("default_duration_sec", 600) / count)))
    scenes = []
    for i in range(count):
        section = sections[i % len(sections)]
        scenes.append({
            "scene_id": f"scene_{i+1:03d}", "workflow_id": workflow_id,
            "format_id": fmt.get("format_id", "long"), "section_id": section["id"],
            "duration_sec": base_duration, "scene_type": "historical_explanation",
            "camera": "medium_wide", "camera_movement": "slow_pan",
            "character_ids": [], "character_action": "illustrate narration",
            "background": "prehistoric_forest", "foreground": [],
            "animation": "character_cutout", "lighting": "natural_daylight",
            "mood": "curious", "narration": section.get("narration", ""),
            "asset_status": "needs_assets"
        })
    return scenes
