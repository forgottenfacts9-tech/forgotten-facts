# V17 Changelog
- Added Grounding DINO prompt-based object detection for monster body parts.
- Added SAM mask generation for each detected part.
- Added per-part PNG masks and semantic_parts.json report.
- Added Blender front-projection helper to create SEM_* vertex groups for mesh correction.
- Added optional `--semantic` orchestration flag to run_pipeline.py.
- Documented single-view, occlusion, projection and manual-review limitations.
