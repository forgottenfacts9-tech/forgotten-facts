# Asset library and audio provenance

Place only original or properly licensed media here. The current repository includes **synthetic placeholder audio** for pipeline smoke tests—not a finished score or production SFX palette:

- `music/mystery.mp3` and `music/tension.mp3` are generated tonal beds.
- `sfx/fire.mp3`, `footstep.mp3`, `impact.mp3`, `rain.mp3`, `whoosh.mp3` and `wind.mp3` are generated test effects.
- `tools/make_placeholder_audio.sh` creates only missing files; it does not overwrite files you supply.

Before publishing, replace those placeholders with original or properly licensed assets and keep a record of the source/license. The renderer's technical QC does not verify media licensing or whether the music/SFX sound professionally appropriate.

- `music.mp3`: optional global background score.
- `music/<cue>.mp3`: scene-specific cues such as `mystery.mp3`, `tension.mp3`, or `hopeful.mp3`.
- `sfx/<name>.mp3|wav|m4a|ogg`: action/environment effects. Script names must match filenames.

FFmpeg loops tracks, times effects, ducks music under narration, fades genuine track transitions, normalizes and limits the final mix.
