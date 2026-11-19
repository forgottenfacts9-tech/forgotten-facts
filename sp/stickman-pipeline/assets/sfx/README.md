# Scene sound effects

The bundled `fire.mp3`, `footstep.mp3`, `impact.mp3`, `rain.mp3`, `whoosh.mp3`, and `wind.mp3` are generated placeholder effects for testing timing and mixing. They are not a curated production sound library. Replace them with original or properly licensed recordings before publishing, and retain source/license notes.

For additional effects, add `assets/sfx/<name>.mp3|wav|m4a|ogg` and reference the same name in the scene's `sfx` or `sfx_events` field. `tools/make_placeholder_audio.sh` creates only missing files and never overwrites your supplied media.
