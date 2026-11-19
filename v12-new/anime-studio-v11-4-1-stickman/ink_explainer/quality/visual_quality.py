from pathlib import Path

def validate_project(project: dict) -> list[str]:
    errors = []
    workflow = project.get("workflow_id")
    if workflow not in {"workflow_01_stickman", "workflow_02_detailed_cartoon"}:
        errors.append("Invalid workflow_id")
    if project.get("style_lock") is not True:
        errors.append("style_lock must be true")
    scenes = project.get("scenes") or project.get("storyboard", {}).get("scenes", [])
    if not scenes:
        errors.append("No scenes found")
    for i, scene in enumerate(scenes):
        if scene.get("workflow_id") != workflow:
            errors.append(f"Scene {i+1}: workflow mismatch (cross-style contamination risk)")
        if scene.get("duration_sec", 0) <= 0:
            errors.append(f"Scene {i+1}: duration_sec must be positive")
    return errors

def check_asset_folder(path: str) -> dict:
    p = Path(path)
    files = list(p.rglob("*")) if p.exists() else []
    return {"exists": p.exists(), "file_count": sum(x.is_file() for x in files)}
