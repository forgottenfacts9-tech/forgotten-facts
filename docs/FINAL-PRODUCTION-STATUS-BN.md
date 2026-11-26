# StoryKit Final Production Status

This project contains the StoryKit silent-film workflow and automated pre-render audit. It does not provide YouTube monetization approval or replace human review.

## Required external setup
1. Add `GEMINI_API_KEY` to GitHub repository Actions secrets (one-time setup). Default text model is `gemini-3.8-flash`; fallback models are `gemini-3.6-flash` and `gemini-3.5-flash-lite`, subject to current project quota/availability.
2. Use a GitHub Actions runner with internet access and FFmpeg for runtime Mixkit downloads and final rendering.
3. Review Mixkit licence terms before using each downloaded asset; the downloader manifest records asset ids, hashes, URLs and download status.
4. Commit only approved/published project JSON into `films/archive/` for comparison.

## Important honesty notes
- The ZIP does not bundle raw Mixkit WAV assets; they are fetched at render time because raw stock audio redistribution is restricted.
- If asset download fails, the workflow can continue with synthesized fallback effects; check `public/audio/sfx/download-manifest.json` in the runner output if you need recorded assets.
- Crowd-talking/voice-containing sound assets are excluded to preserve the silent audio rule.
- AI-generated factual sources are suggestions until a human opens and verifies them.
- Camera, lighting and shot metadata are passed into the renderer, but new photorealistic backgrounds or completely new character animation cannot be created solely by text metadata; the current StoryKit asset library remains the source of visuals.
