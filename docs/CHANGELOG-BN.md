
## Audio pass (main2 + channel-style sound)
- scripts/ci-audio.ts: new `renderArcLayer` — soft felt-piano chords in the first half, riser + boom at ~52%, then driving kick/snare/taiko + swelling strings, easing off for the ending. Tune with env `SF_ARC_GAIN` (default 1).
- scripts/kit-foley.ts: new synth sounds `alarm`, `breath`, `punch`, `thunder`.
- src/engine/kitSfx.ts: wake_slap = alarm buzz then slap; punch/kick use bank punch; lightning = bank thunder; sigh/hug_knees/lie/lean_back get heavy breathing.
- Nothing else (look, camera, text, stories) changed from main2.

## Scene rhythm (সিনের দৈর্ঘ্য)
- `short_film` JSON-এ সব সিন প্রায় একই দৈর্ঘ্যের হলে রেন্ডার/অডিও দুটোতেই স্বয়ংক্রিয়ভাবে ছোট-বড় করা হয় (`applySceneRhythm`, `src/engine/cinematicDirector.ts`)।
- ক্যাপশনের শব্দ, আবেগ, প্রথম/শেষ সিন, `boom` ইত্যাদি দেখে সময় ঠিক হয়; মোট সময় প্রায় একই থাকে, প্রতিটি সিন ২–১০ সেকেন্ড।
- আগে থেকেই ছোট-বড় দৈর্ঘ্য থাকলে কিছু বদলায় না। বন্ধ করতে JSON-এ `"autoRhythm": false`, জোর করে চালাতে `"autoRhythm": true`।
