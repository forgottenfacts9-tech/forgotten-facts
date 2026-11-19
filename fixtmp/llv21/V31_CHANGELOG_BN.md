# V31 Changelog
- Added cyclic head/tail crossfade loop mastering (`v31_loop_master.py`).
- AI motion prompts now request one periodic 7-second cycle, locked camera, and matching start/end pose.
- Output fixed to 168 frames, 24 FPS, 7 seconds, 1080×1920.
- Added seam pixel-difference QC; workflow fails closed when score exceeds configured threshold.
- Updated scheduled/manual Kaggle-to-YouTube workflow to run loop mastering before upload.
- Final video, thumbnail and loop QC report are returned to GitHub and Actions Artifact.
- No claim of perfect semantic/motion loop; visual review and real Kaggle test remain required.
