"""Shot types: one place that says what each shot adds to the image prompt and which camera move suits it."""

SHOTS = {
    "wide":          ("extreme wide shot, vast landscape, tiny figures, establishing shot, sense of scale", ["pull_out", "pan_right", "pan_left"]),
    "medium":        ("medium shot, characters from the waist up, balanced composition", ["drift", "push_in"]),
    "close":         ("close-up portrait, face filling the frame, detailed expressive eyes, shallow depth of field", ["push_in", "hold"]),
    "detail":        ("extreme close-up of a small object, shallow depth of field, bokeh background", ["push_in", "hold"]),
    "low_angle":     ("low angle shot, looking up at the subject, dramatic perspective", ["tilt_up", "push_in"]),
    "high_angle":    ("high angle shot, looking down at the scene, small figures", ["tilt_down", "pull_out"]),
    "over_shoulder": ("over the shoulder shot, one character seen from behind in the foreground", ["drift", "push_in"]),
    "silhouette":    ("backlit silhouette against a glowing sky, strong rim light", ["hold", "pull_out"]),
    "establishing":  ("epic cinematic establishing shot, layered foreground, atmospheric depth, grand scale", ["crane_up", "pull_out"]),
    "overhead":      ("top-down overhead shot, carefully composed geometry, dramatic visual storytelling", ["crane_down", "drift"]),
    "dutch":         ("subtle dutch angle, tilted dramatic composition, psychological tension", ["handheld", "push_in"]),
    "tracking":      ("dynamic tracking shot, subject moving through frame, strong foreground parallax", ["orbit_left", "orbit_right"]),
    "reveal":        ("cinematic reveal shot, foreground framing gradually exposes the subject", ["reveal", "dolly_in"]),
    "hero":          ("low-angle heroic character shot, dramatic rim light, powerful composition", ["dolly_in", "crane_up"]),
    "reaction":      ("intimate reaction close-up, expressive eyes, subtle facial emotion, shallow depth of field", ["push_in", "handheld"]),
    "insert":        ("cinematic insert shot, meaningful story object in sharp focus, macro detail", ["dolly_in", "hold"]),
}

CAMERAS = ["push_in", "pull_out", "pan_left", "pan_right", "drift", "tilt_up", "tilt_down", "hold",
           "dolly_in", "dolly_out", "handheld", "orbit_left", "orbit_right", "crane_up", "crane_down",
           "reveal", "dolly_zoom"]


def shot_tags(shot, landscape):
    """Prompt text for a scene. Without a shot name we keep the old default."""
    if shot in SHOTS:
        return SHOTS[shot][0]
    return "wide cinematic composition, full scene" if landscape else "vertical composition, full scene"


def default_camera(shot, seed):
    if shot in SHOTS:
        opts = SHOTS[shot][1]
        return opts[seed % len(opts)]
    return None
