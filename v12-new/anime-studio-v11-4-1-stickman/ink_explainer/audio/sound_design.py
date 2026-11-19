def sound_cue(mood: str, action: str) -> dict:
    return {"mood": mood, "action": action, "music_ducking_under_voice": True, "sfx_suggestions": {"walking": ["footsteps"], "rain": ["rain", "distant_thunder"], "fire": ["fire_crackle"], "hunting": ["forest_ambience", "footsteps"]}.get(action, ["environment_ambience"])}
