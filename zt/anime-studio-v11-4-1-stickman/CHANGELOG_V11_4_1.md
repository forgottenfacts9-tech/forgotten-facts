# V11.4.1 — Merge: newer make_story_images.py + workflow fix
- `story/kaggle/make_story_images.py` replaced by the newer script: OOM-safe image generation (VAE tiling/slicing, 3-step size retry, expandable segments), GPU (RAFT) frame interpolation instead of CPU RIFE, `fit_for_ltx` (no squashed aspect ratio), LTX melt detector with seed retry, higher LTX resolution ladder, stronger negative prompt.
- Previous script kept in `migration_conflicts/previous_v11_4_scripts/make_story_images.v11_4_original.py`.
- FIX: `long/short/teaser_pipeline.yml` replaced the literal numbers `300/120/180` instead of the `__CLIP_MINUTES__` placeholder, which left `int('__CLIP_MINUTES__')` unresolved in the Kaggle script. Now replaces `__CLIP_MINUTES__`.
