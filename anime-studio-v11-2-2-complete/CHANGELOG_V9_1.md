# Anime Studio V9.1 — All-Scene AI Animation

- Every scene is sent to LTX-Video by default (`animate_all=true`).
- Build now requires one LTX-generated MP4 clip for every scene.
- Missing/failed clips stop the pipeline instead of silently substituting 2.5D still-image camera motion.
- Existing Hindi voice, subtitles, music/SFX, cinematic transitions and export remain.

## Honest capability note
This is AI-generated image-to-video animation in a hand-drawn-anime visual style, not literal frame-by-frame human-drawn cel animation. LTX may still have motion artifacts, character drift, or imperfect hands/faces. A clip is generated per scene; scenes longer than the generated clip may require retiming/looping, so movement may not be continuously unique for the entire dialogue duration. Kaggle GPU completion is quota/time dependent.
