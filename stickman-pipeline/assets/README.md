# Asset library

Place only original or properly licensed media here.

- `music.mp3`: optional global background score.
- `music/<cue>.mp3`: optional scene-specific cues, e.g. `mystery.mp3`, `tension.mp3`, `hopeful.mp3`.
- `sfx/<name>.mp3|wav|m4a|ogg`: action/environment effects. Names referenced in `scripts/short.json` / `scripts/long.json` must match filenames.

No music/SFX is bundled because licensing must be confirmed by the channel owner. FFmpeg handles looping, timing, ducking, fades, loudness normalization, limiting and final mix.
