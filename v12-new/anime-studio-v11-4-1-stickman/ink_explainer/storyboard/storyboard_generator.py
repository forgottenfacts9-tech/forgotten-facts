from .scene_breakdown import build_scenes

def generate_storyboard(script: dict, profile: dict, scene_count: int = 60, format_profile: dict | None = None) -> dict:
    return {"workflow_id": profile["workflow_id"], "style_lock": True,
            "format_id": (format_profile or {}).get("format_id", "long"),
            "scenes": build_scenes(script, profile["workflow_id"], scene_count, format_profile)}
