
## Audio pass (main2 + channel-style sound)
- scripts/ci-audio.ts: new `renderArcLayer` — soft felt-piano chords in the first half, riser + boom at ~52%, then driving kick/snare/taiko + swelling strings, easing off for the ending. Tune with env `SF_ARC_GAIN` (default 1).
- scripts/kit-foley.ts: new synth sounds `alarm`, `breath`, `punch`, `thunder`.
- src/engine/kitSfx.ts: wake_slap = alarm buzz then slap; punch/kick use bank punch; lightning = bank thunder; sigh/hug_knees/lie/lean_back get heavy breathing.
- Nothing else (look, camera, text, stories) changed from main2.

## Scene rhythm (সিনের দৈর্ঘ্য)
- `short_film` JSON-এ সব সিন প্রায় একই দৈর্ঘ্যের হলে রেন্ডার/অডিও দুটোতেই স্বয়ংক্রিয়ভাবে ছোট-বড় করা হয় (`applySceneRhythm`, `src/engine/cinematicDirector.ts`)।
- ক্যাপশনের শব্দ, আবেগ, প্রথম/শেষ সিন, `boom` ইত্যাদি দেখে সময় ঠিক হয়; মোট সময় প্রায় একই থাকে, প্রতিটি সিন ২–১০ সেকেন্ড।
- আগে থেকেই ছোট-বড় দৈর্ঘ্য থাকলে কিছু বদলায় না। বন্ধ করতে JSON-এ `"autoRhythm": false`, জোর করে চালাতে `"autoRhythm": true`।

## 9:16 ফ্রেমিং + শেষের সাউন্ড
- ৯:১৬-এ ক্যামেরা এখন মূল ক্যারেক্টারকে অনুসরণ করে মাঝখানে রাখে (`kitFocus`, `src/engine/storyKit.ts`)। হাঁটা/দৌড়ের পোজে ক্যামেরা সঙ্গে সঙ্গে সরে।
- `cast` থাকলে (দুই ক্যারেক্টার দূরে দূরে) ক্যামেরা নিজে থেকে চওড়া হয়, কেউ কাটা পড়ে না। ফাঁকা ওপর-নিচ blur করা ব্যাকগ্রাউন্ডে ভরা।
- `day`, `villain`, `caption` ৯:১৬-এ বড় লেখা হিসেবে আলাদা আঁকা হয়; লম্বা ক্যাপশন নিজে থেকে ছোট হয়ে ফ্রেমে আটে। (Remotion export: `codeGenerator.ts`, ব্রাউজার প্রিভিউ/এক্সপোর্ট: `canvasRenderer.ts`)
- অডিও: ড্রাম থামার পর শেষ ~১২ সেকেন্ড পাতলা/নিস্তব্ধ হয়ে যেত। এখন শেষের ৫ সেকেন্ড আগে পর্যন্ত গতি থাকে, তারপর নরম পিয়ানো আউট্রো বাজে, আর শেষ ফেড ২.৫ থেকে ১.৫ সেকেন্ড।
