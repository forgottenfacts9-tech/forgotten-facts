"""Procedural original micro-story and shot planner. No external assets or API."""
import random

GENRES = {
    "horror": {
        "hooks": ["A tiny heartbeat came from inside the wall", "The mirror blinked before the monster did", "Something answered from the empty tunnel", "The little creature found a second shadow"],
        "beats": ["The creature hears a strange sound", "A second creature emerges from the darkness", "The two creatures circle each other", "A sudden transformation reveals a new form", "The new creature stares directly into the camera"],
        "sfx": ["heartbeat", "whisper", "sting", "growl"]},
    "funny_horror": {
        "hooks": ["The monster tried to look terrifying and sneezed", "A hungry monster mistook its tail for dinner", "The tiny monster challenged the giant one", "The scary creature got startled by its own reflection"],
        "beats": ["A monster makes a dramatic entrance", "It notices something unexpected", "A silly chase or tumble begins", "The creature changes into an even stranger shape", "Both monsters freeze in an awkward pose"],
        "sfx": ["boing", "pop", "growl", "sting"]},
    "cute_horror": {
        "hooks": ["A glowing egg hatched in the moonlight", "A shy little monster searched for a friend", "A baby creature followed the floating lights", "Two strange monsters shared one tiny star"],
        "beats": ["A small creature appears in a glowing nest", "A friendly monster approaches slowly", "They exchange curious expressions", "A baby monster hatches or transforms", "The new friends make a playful pose"],
        "sfx": ["chime", "heartbeat", "pop", "coo"]}}

SCENES = ["solo", "duo", "chase", "transform", "birth", "consume"]
CAMERAS = ["close_up", "low_angle", "orbit", "wide_two_shot", "dramatic_push_in"]

def make_story(seed, genre="auto", scene_mode="auto"):
    r=random.Random(seed)
    genre=r.choice(list(GENRES)) if genre=="auto" else genre
    if genre not in GENRES: genre="horror"
    bank=GENRES[genre]
    scene= r.choice(SCENES) if scene_mode=="auto" else scene_mode
    if scene not in SCENES: scene="duo"
    hook=r.choice(bank["hooks"])
    # Lovely Loops uses one continuous camera shot and one looping action,
    # not a sequence of separately edited story scenes.
    beat=r.choice(bank["beats"])
    plan=[{"shot":1,"beat":beat,"camera":r.choice(["close_up","low_angle","orbit"]),
           "sound":r.choice(bank["sfx"]),"duration":12}]
    title=hook.rstrip(".!?")
    description=(f"{hook}. An original {genre.replace('_',' ')} 3D creature loop, created with procedural character animation and sound.\n\n#Shorts #MonsterAnimation #3DAnimation #OriginalAnimation")
    return {"genre":genre,"scene":scene,"hook":hook,"beats":plan,"title":title,"description":description,"tags":["monster animation","3d animation",genre.replace('_',' '),"original animation"]}
