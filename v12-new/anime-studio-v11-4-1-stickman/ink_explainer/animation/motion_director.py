def direct_motion(scene: dict) -> dict:
    return {"scene_id": scene["scene_id"], "character_action": scene.get("character_action", "idle"),
            "camera_movement": scene.get("camera_movement", "static"), "parallax_layers": ["distant_background", "midground_environment", "foreground_objects"],
            "ai_video_suggested": scene.get("scene_type") in {"environment_motion", "creature_motion"}}
