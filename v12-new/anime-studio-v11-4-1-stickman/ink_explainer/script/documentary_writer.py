from .hook_generator import make_hook
from .storytelling import structure_script

def create_script_draft(topic: str) -> dict:
    data = structure_script(topic, make_hook(topic))
    data["editorial_rules"] = ["Use second-person narration selectively", "Separate evidence from speculation", "Avoid fabricated quotations and certainty", "Cite every factual historical/scientific claim", "Use natural spoken language and clear transitions"]
    return data
