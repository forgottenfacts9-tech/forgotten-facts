SECTIONS = ["hook", "setup", "historical_context", "main_story", "scientific_explanation", "surprising_discovery", "twist", "conclusion"]

def structure_script(topic: str, narration: str = "") -> dict:
    return {"topic": topic, "format": "documentary_explainer", "sections": [{"id": s, "purpose": s.replace("_", " ").title(), "narration": narration if s == "hook" else "", "visual_notes": "", "source_ids": []} for s in SECTIONS], "approval_status": "draft"}
