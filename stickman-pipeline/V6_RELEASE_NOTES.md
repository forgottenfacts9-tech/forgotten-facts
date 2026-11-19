# V6 Release Notes

## Added
- Strict JSON validation and expanded action/weather schema.
- Expanded procedural movement/action shorthand and atmospheric weather layers.
- Timeline/continuity report with duplicate narration detection.
- Optional eSpeak NG IPA-informed viseme categories using estimated intra-word timing.
- End-to-end render orchestrator, transient retries, explicit FFmpeg mux and final media QC gate.
- Final QC: stream presence, decode integrity, 1080p, 24/30 FPS, 9–15 minute gate, black interval warning and clipping check.
- Added V6 tests and Kaggle/Linux instructions.

## Verification status
- Python compilation and unit tests are run at package build time.
- Node syntax and generated composition checks are run at package build time.
- Synthetic FFmpeg tests are run where FFmpeg is available.
- Full HyperFrames/Chromium render and long-duration Kaggle T4 test are not claimed unless actually executed on Kaggle.
