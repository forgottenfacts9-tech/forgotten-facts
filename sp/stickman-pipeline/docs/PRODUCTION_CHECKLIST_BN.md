# Ink Explainer Studio V6 — বাংলা নির্দেশিকা

## কী লাগবে
- Kaggle Notebook অথবা Linux cloud runtime
- Node.js 22+, Python 3.10+
- FFmpeg + ffprobe
- Edge TTS-এর জন্য ইন্টারনেট
- ঐচ্ছিক: `espeak-ng` (viseme নির্বাচন উন্নত করতে)
- নিজের/লাইসেন্সকৃত background music ও SFX

## প্রথমে যা করবে
1. GitHub-এ V6 repository রাখো।
2. `scripts/short.json` (30–60 সেকেন্ড) বা `scripts/long.json` (7–10 মিনিট)-এ নিজের researched story বসাও।
3. Short-এর জন্য প্রায় ৬৫–১২০ শব্দ, Long-এর জন্য প্রায় ৮৭০–১,২৩০ শব্দ (২৪+ scene) রাখো; `npm run check` দিয়ে যাচাই করো।
4. `assets/music.mp3` অথবা `assets/music/<cue>.mp3` যোগ করো।
5. `assets/sfx/`-এ `footstep`, `impact`, `whoosh`, `wind`, `rain`, `fire` ইত্যাদি licensed sound রাখো।
6. Workflow চালানোর সময় `runner` বেছে নাও: `github` (ডিফল্ট, Kaggle লাগে না) বা `kaggle` (তখন `KAGGLE_USERNAME` এবং `KAGGLE_API_TOKEN`/`KAGGLE_KEY` secret লাগবে); দুই ক্ষেত্রেই repo private থাকলে চলবে।
7. Actions থেকে **Render SHORT video** বা **Render LONG video** workflow চালাও; QC gate নিজেই চলবে।

## গুরুত্বপূর্ণ JSON নিয়ম
- প্রতিটি actor-এর `id` আলাদা হতে হবে।
- প্রতিটি beat-এর `dur` ০-এর বেশি হতে হবে।
- `environment`, `camera`, `action`, `weather`, `prop.motion` অবশ্যই supported value হতে হবে।
- `sfx_events[].at` scene-এর শুরু থেকে সেকেন্ডে দিতে হবে।
- `props[].motion` ব্যবহার করলে `throw`, `fly`, `float`, `sail`, `pulse`, `burn`, `walk`, `run`, `attack` দেওয়া যায়। এগুলো 2D tween, বাস্তব physics নয়।

## Render কমান্ড
- Short: `npm run render:short` — ৩০–৬০ সেকেন্ডের gate।
- Long: `npm run render:long` — ৭–১০ মিনিটের gate; narration-এর আসল দৈর্ঘ্য browser render-এর আগেই যাচাই হয়।

## Final QC কী পরীক্ষা করে
- MP4 সম্পূর্ণ decode হয় কি না
- Video ও audio stream আছে কি না
- 1920×1080 resolution
- 24 বা 30 FPS (অন্য হলে warning)
- Profile অনুযায়ী দৈর্ঘ্য (Short ৩০–৬০ সেকেন্ড, Long ৭–১০ মিনিট)
- Black interval warning
- Audio peak clipping

## যা এখনও মানুষের চোখে পরীক্ষা করতে হবে
- চরিত্রের pose/দৃশ্য বাস্তবসম্মত কি না
- Scene transition ও subtitle ঠিক আছে কি না
- Lip-sync যথেষ্ট মেলে কি না
- Music/SFX-এর লাইসেন্স আছে কি না
- ইতিহাস/বিজ্ঞানের তথ্য সত্য কি না

V6 সম্পূর্ণ 3D, motion capture বা physics engine নয়। Phoneme/viseme cue-ও estimated timing; publish করার আগে ভিডিও দেখে নিতে হবে।
