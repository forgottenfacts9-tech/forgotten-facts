"""SEO-friendly YouTube metadata built from the story that was actually rendered.

Title, description, hashtags and tags all come from the real story (genre, hook,
scene, beats), so the text matches the video. There is NO live trend lookup
(that needs a network/API); to follow current trends, add your own keywords to
`seo_keywords.json` (see README) or the EXTRA_TAGS env var - they are mixed in.

Limits respected: title <= 100 chars, tags <= 480 chars total, <= 12 hashtags
(YouTube ignores all hashtags if a video has more than 15).
"""
import json
import os
import random
from pathlib import Path

KEYWORDS = {
    "horror": ["creepy animation", "horror short", "scary monster", "dark fantasy",
               "spooky loop", "creepy cute", "monster horror", "unsettling animation"],
    "funny_horror": ["funny monster", "comedy horror", "silly monster", "monster fail",
                     "funny animation", "cute and creepy", "monster comedy"],
    "cute_horror": ["cute monster", "creepy cute", "baby monster", "cozy horror",
                    "wholesome monster", "kawaii monster", "cute creature"],
}
COMMON = ["3d animation", "original animation", "looping animation", "seamless loop",
          "blender 3d", "monster animation", "short animation", "procedural animation"]
SCENE_WORDS = {
    "solo": "solo creature", "duo": "two monsters", "chase": "monster chase",
    "transform": "monster transformation", "birth": "monster hatching",
    "consume": "hungry monster",
}
TITLE_SUFFIX = ["", "", " | 3D Monster Loop", " | Creepy Cute Loop", " | Watch It Loop"]
CTA = ["Watch it twice - the loop is seamless.", "Can you spot where the loop restarts?",
       "Loop it and see what changes the second time.", "Which monster would you keep?"]


def _tag(s):
    words = s.replace("_", " ").split()
    return "#" + "".join(w[0].upper() + w[1:] for w in words if w)


def _extra_keywords(genre):
    extra = []
    f = Path(__file__).parent / "seo_keywords.json"
    if f.exists():
        try:
            data = json.loads(f.read_text(encoding="utf-8"))
            extra += data.get("all", []) + data.get(genre, [])
        except Exception:
            pass
    extra += [x.strip() for x in os.getenv("EXTRA_TAGS", "").split(",") if x.strip()]
    return extra


def build_seo(story, item=None, seed=0):
    r = random.Random(seed * 41 + 9)
    genre = story.get("genre", "horror")
    scene = SCENE_WORDS.get(story.get("scene", "solo"), "monster")
    hook = story.get("hook") or (item or {}).get("title", "A strange creature appeared")
    base = [k for k in story.get("tags", [])]
    pool = KEYWORDS.get(genre, KEYWORDS["horror"])
    kws = base + r.sample(pool, k=min(4, len(pool))) + r.sample(COMMON, k=4) + [scene]
    kws += _extra_keywords(genre)
    if item:
        kws += list(item.get("tags", []))[:3]

    # tags: de-duplicated, total length capped
    tags, total, seen = [], 0, set()
    for k in kws + ["shorts", "loop", "satisfying"]:
        k = k.strip()
        if not k or k.lower() in seen:
            continue
        if total + len(k) + 1 > 480:
            break
        seen.add(k.lower())
        tags.append(k)
        total += len(k) + 1

    # title
    suffix = r.choice(TITLE_SUFFIX)
    title = hook.rstrip(".!?")
    room = 100 - len(" #Shorts") - len(suffix)
    if len(title) > room:
        title = title[:room - 1].rstrip() + "\u2026"
    title = f"{title}{suffix} #Shorts"

    # hashtags: first three show above the title on YouTube
    tag_src = ["Shorts", scene, genre.replace("_", " "), "3DAnimation", "MonsterAnimation",
               "SeamlessLoop", "CreepyCute" if genre != "horror" else "HorrorShorts", "OriginalAnimation"]
    hashtags, seen_h = [], set()
    for t in tag_src:
        h = _tag(t) if t != "Shorts" else "#Shorts"
        if h.lower() not in seen_h:
            seen_h.add(h.lower())
            hashtags.append(h)
    hashtags = hashtags[:10]

    beats = [b["beat"] for b in story.get("beats", [])][:4]
    beat_line = (" ".join(f"{i + 1}) {b}." for i, b in enumerate(beats))) if beats else ""
    ai_clips = os.getenv("LL_AI_CLIPS") == "1"
    desc = [
        f"{hook}.",
        (f"An original {genre.replace('_', ' ')} {scene} micro-loop. Artwork is my own; "
         f"the motion is AI-assisted animation, with generated sound.") if ai_clips else
        (f"An original {genre.replace('_', ' ')} 3D {scene} micro-story, made with procedural "
         f"characters, animation and sound."),
    ]
    if beat_line:
        desc.append(f"What happens: {beat_line}")
    desc += [r.choice(CTA), "", ("Original artwork, animated with AI tools + code." if ai_clips else
                  "Made with Blender + code. All visuals and sounds are original."),
             "", " ".join(hashtags)]
    description = "\n".join(desc)[:4900]

    return {"title": title, "description": description, "tags": tags, "hashtags": hashtags}


def save_seo(seo, path):
    Path(path).write_text(json.dumps(seo, ensure_ascii=False, indent=2), encoding="utf-8")
