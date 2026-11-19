from .emotion import annotate_narration

def make_narration_plan(script: dict) -> list[dict]:
    return [annotate_narration(s.get("narration", ""), "curious" if s["id"] == "hook" else "conversational") for s in script.get("sections", [])]
