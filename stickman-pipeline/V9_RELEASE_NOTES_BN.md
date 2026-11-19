# V9 — Illustrated Animation Upgrade

## User-requested scope
- Story generation is intentionally excluded.
- Automatic story-to-scene splitting is intentionally excluded.
- The renderer consumes the user's pre-written, pre-divided `scripts/short.json` or `scripts/long.json`.

## Changes
- Added the supplied character sheet as `assets/character-sheet-reference.png`.
- Replaced the minimal stickman styling with a more illustrated vector character rig: white round head, clear face, nose, bold outlined limbs, prehistoric tunic, belt/hem and role-aware costume color.
- Added explicit `characterType` support. `hero` defaults to `ancient_human`; `guide` defaults to `modern_narrator`.
- Added a detailed tiger-like dangerous-animal SVG prop.
- Added optional SDXL Turbo AI environment-art generation for existing scenes, using Kaggle CUDA GPU. If dependencies/GPU are missing, procedural backgrounds remain available.
- Kaggle kernel metadata now requests GPU and the notebook reports CUDA device and VRAM.
- Preserved existing TTS, word timing/lip sync, motion clips, GSAP animation, camera movement, audio mixing, FFmpeg muxing and QC.

## Verification
- `node --check` passed for composition JavaScript.
- Python compilation passed.
- Unit tests: 21 passed.
- A full Kaggle GPU render was not run from this environment; it requires the user's Kaggle credentials, GPU quota and internet-enabled kernel.
