# V5.0.0 — Film Production Edition

- Added `tools/film_doctor.py` for preflight checks of story beats, speaker casting, dialogue, shot/camera repetition and optional image assets.
- Both GitHub Actions pipelines now run Film Doctor and storyboard validation before expensive Kaggle work.
- Added empty-scene/narration validation in the episode renderer.
- Voice resolution now supports explicit `override_voice` and `VOICE_MALE` / `VOICE_FEMALE` environment overrides, while preserving distinct Hindi male/female defaults.
- Annotated the sample short episode with story beat metadata.
- Documented the real capability boundary: 2.5D fallback is not full 3D actor animation or guaranteed perfect lip-sync.
