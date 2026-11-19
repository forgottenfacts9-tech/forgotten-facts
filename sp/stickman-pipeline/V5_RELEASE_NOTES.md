# V5 Release Notes

## Added
- Expanded JSON scene schema, offline storyboard generation and preflight quality report.
- Fixed V4 puppet rig defects: joint nodes and brow elements were referenced but not created. V5 now creates them and updates them with each pose.
- Added finger-line hand details and head-angle control.
- Added procedural climb, swim, carry, sneak and flee cycles plus action-to-pose shortcuts.
- Added original vector environments for forest/jungle, mountains/ice age/snow, river/ocean, ancient village/Egypt and battlefield.
- Added spear, stone, fire, tree, house, animal, map and chart props.
- Added tracking/follow/overhead/focus/shake camera presets.
- Added timed per-action SFX and optional scene-selected music cues from `assets/music/<cue>.<ext>`.
- FFmpeg music cues fade in/out, duck under narration, and final mix receives loudness normalization and limiting.

## Verification performed
- Python compile checks passed.
- Node syntax checks passed.
- Generated composition inline JavaScript syntax check passed.
- JSON validation and storyboard tests passed (3 unit tests).
- FFmpeg synthetic audio-mix smoke test passed.
- Sample composition generated: 5 scenes, 2 actors, 25.7 seconds.

## Not verified / limitations
- Full HyperFrames browser render and final MP4 export were not run in this environment.
- Current sample script is only 63 words / about 25 seconds. Supply a researched long-form JSON script for a 9–15 minute episode.
- Lip animation uses word timestamps and heuristic mouth-shape selection, not true phoneme extraction.
- Procedural action cycles and vector assets are illustrative 2D animation, not realistic motion capture, 3D physics, or detailed hand-drawn historical artwork.
- Research, fact-checking and story authoring remain external/manual; V5 consumes JSON and does not use a story-generation API.
