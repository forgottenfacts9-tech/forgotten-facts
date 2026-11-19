# Scene sound effects (optional)

Place licensed MP3 effects here. In a scene in `scripts/short.json` / `scripts/long.json`, add `"sfx": ["footstep", "impact"]`; this resolves to `assets/sfx/footstep.mp3` and `assets/sfx/impact.mp3`. Optional `sfx_volume` accepts 0.0–1.0. FFmpeg positions each effect at the beginning of that scene's narration. `assets/music.mp3` is looped quietly under narration. Suggested names: `footstep`, `run`, `jump`, `impact`, `whoosh`, `door_slam`, `crowd`, `wind`, `explosion`, `bell`. Supply only audio you are licensed to use.
