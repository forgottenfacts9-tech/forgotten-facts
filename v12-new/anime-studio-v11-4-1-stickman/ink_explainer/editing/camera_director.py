def camera_plan(scene: dict) -> dict:
    return {"shot": scene.get("camera", "medium_wide"), "movement": scene.get("camera_movement", "static"), "safe_area": "title_and_caption_safe", "aspect_ratio": "16:9"}
