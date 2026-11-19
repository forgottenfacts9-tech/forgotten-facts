"""2D cutout rig manifest. Actual rig deformation/rendering is delegated to renderer adapters."""
PARTS = ["head", "torso", "left_upper_arm", "left_forearm", "right_upper_arm", "right_forearm", "left_thigh", "left_shin", "right_thigh", "right_shin", "face"]

def make_rig(character_id: str, workflow_id: str) -> dict:
    return {"character_id": character_id, "workflow_id": workflow_id, "parts": PARTS, "pivot_required": True, "identity_locked": True, "rig_status": "awaiting_cutout_assets"}
