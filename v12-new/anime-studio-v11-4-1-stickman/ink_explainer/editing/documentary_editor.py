def edit_manifest(storyboard: dict, fps: int = 30, width: int = 1920, height: int = 1080) -> dict:
    return {"workflow_id": storyboard["workflow_id"], "fps": fps, "width": width, "height": height,
            "aspect_ratio": "16:9", "scenes": storyboard["scenes"], "audio_tracks": ["narration", "music", "sfx"],
            "render_status": "not_rendered", "assets_required": True}
