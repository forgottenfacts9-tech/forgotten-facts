
## Audio pass (main2 + channel-style sound)
- scripts/ci-audio.ts: new `renderArcLayer` — soft felt-piano chords in the first half, riser + boom at ~52%, then driving kick/snare/taiko + swelling strings, easing off for the ending. Tune with env `SF_ARC_GAIN` (default 1).
- scripts/kit-foley.ts: new synth sounds `alarm`, `breath`, `punch`, `thunder`.
- src/engine/kitSfx.ts: wake_slap = alarm buzz then slap; punch/kick use bank punch; lightning = bank thunder; sigh/hug_knees/lie/lean_back get heavy breathing.
- Nothing else (look, camera, text, stories) changed from main2.
