# V9.2 Change Log

- Added Kaggle working-disk free-space checks before image and animation stages.
- Added configurable 4 GB warning / 2 GB hard-stop thresholds (`ANIME_WARN_FREE_GB`, `ANIME_MIN_FREE_GB`).
- Added dedicated temporary frame directory and guaranteed cleanup for interpolation and FFmpeg encoding.
- Added post-clip Python garbage collection and CUDA cache cleanup.
- Corrected clip-budget message: V9.2 stops and reports missing AI clips; it does not silently use still-image fallback.
- Added `save_scene_assets` workflow input, default false, to avoid bloating the GitHub repository with generated scene PNG/MP4 files.
- Kaggle output download folder is removed after copying; final GitHub Actions artifacts expire after 3 days.

Storage checks and cleanup are implemented, but Kaggle quotas, model caches, and session limits remain platform-controlled.
