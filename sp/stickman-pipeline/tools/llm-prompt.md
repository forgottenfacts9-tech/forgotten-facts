# JSON story authoring

This project intentionally does not call an AI API. Edit `scripts/short.json` (30–60 sec) or `scripts/long.json` (7–10 min) yourself, or create the JSON with any AI tool, then check it offline:

```bash
npm run check          # validates both scripts and verifies each estimated runtime fits its window
```

Pacing rule of thumb (Hindi, TTS rate −8%): about 2.05 words per second (measured: 106 words = 52 s).
- Short: ~65–120 words, 5–10 scenes.
- Long: ~870–1,230 words, 24+ scenes.

Keep the sum of a scene's beat durations a little below its narration time; the last pose is held for the remainder. Use only the supported poses (`idle, thinking, pointing, happy, sad, shocked, crouch, reach, laugh, jump_prep`) and clips from `composition/ink-theater/mocap/catalog.json`.
