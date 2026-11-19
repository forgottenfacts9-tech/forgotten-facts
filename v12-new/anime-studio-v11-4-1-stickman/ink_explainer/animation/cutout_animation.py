def make_motion_spec(action: str, duration_sec: float = 4.0) -> dict:
    presets = {"walking": ["alternating_leg_swing", "opposite_arm_swing", "subtle_body_bob"],
               "running": ["fast_alternating_legs", "strong_arm_swing", "forward_lean"],
               "talking": ["subtle_head_motion", "mouth_shapes"],
               "idle": ["breathing_loop", "occasional_blink"],
               "hunting": ["crouch", "aim", "controlled_arm_motion"]}
    return {"action": action, "duration_sec": duration_sec, "motions": presets.get(action, ["pose_hold", "subtle_body_motion"]), "loop": action in {"walking", "running", "idle"}, "identity_geometry_mutable": False}
