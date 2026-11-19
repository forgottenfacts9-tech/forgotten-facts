from .background_library import ENVIRONMENTS, LAYERS

def environment_spec(name: str, workflow_id: str) -> dict:
    if name not in ENVIRONMENTS:
        raise ValueError(f"Unknown environment {name!r}; available: {', '.join(ENVIRONMENTS)}")
    return {"environment": name, "workflow_id": workflow_id, "layers": LAYERS, "parallax_ready": True,
            "prompt": f"Create a 16:9 {name.replace('_', ' ')} background in the selected workflow's locked visual style. No characters, no text, clear foreground/midground/background separation."}
