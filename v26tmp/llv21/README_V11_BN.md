# Lovely Loops V11 — নিজের Monster, দুই ধরনের Animation

এই সংস্করণে V10-এর ফাইল অক্ষত রেখে দুটি workflow-এর ভিত্তি যোগ করা হয়েছে। লক্ষ্য হলো **তোমার দেওয়া character-এর নিজস্ব চেহারা রাখা**, এবং reference channel-এর মতো energetic, playful, surreal motion language ব্যবহার করা—কোনো নির্দিষ্ট ভিডিও বা character কপি করা নয়।

## Mode A — AI Image-to-Video

1. ComfyUI চালু করে Wan Image-to-Video workflow ব্যবহার করো।
2. `input/`-এ নিজের character-এর পরিষ্কার ছবি রাখো; প্রথমে 5–8 সেকেন্ডের ক্লিপ পরীক্ষা করো।
3. Prompt-এ চেহারা/রং/চোখের সংখ্যা/অঙ্গের সংখ্যা অপরিবর্তিত রাখার নির্দেশ দাও।
4. আলাদা করে বলো: eyes blink, head sway, arms wave, body bounce, camera push-in; অতিরিক্ত অঙ্গ বা নতুন মুখ যেন না তৈরি হয়।
5. ফল ভালো হলে FFmpeg দিয়ে trim/loop/export করো।

উদাহরণ prompt:
`Preserve the exact creature design, silhouette, colors, number of eyes and limbs from the input image. Animate the existing eyes blinking independently, head gently swaying, existing arms waving at different rhythms, body bouncing subtly. Slow cinematic camera push-in, colorful surreal fantasy set, smooth playful motion. Do not add or remove body parts. Keep the character identity consistent.`

**নোট:** Wan/ComfyUI-এর model weights এই ZIP-এ নেই; সেগুলো আলাদাভাবে বৈধ official model source থেকে নামাতে হবে। AI video-তে frame-to-frame design drift হতে পারে।

## Mode B — 3D + Rigged Animation

TripoSR (`kaggle/make_models.py`) ছবি থেকে সাধারণত static mesh/GLB দেয়; এটি নিজে থেকে আলাদা হাত/চোখ/মুখের rig বানায় না। তাই ধাপগুলো:

1. Kaggle-এ `kaggle/make_models.py` চালিয়ে GLB বানাও।
2. Blender-এ GLB import করো।
3. Blender-এ mesh পরিষ্কার করে আলাদা movable parts তৈরি/বিভক্ত করো; character-এর anatomy অনুযায়ী armature বানাও। Rigify human-like rig-এ সহায়ক, কিন্তু বহু-হাত/চোখওয়ালা monster-এর জন্য custom bones/weights লাগতে পারে।
4. Bone-গুলোর নামের মধ্যে `upperarm`, `lowerarm`, `hand`, `tentacle`, `eye`, `head`, `jaw`, `tongue`, `leg`, `foot` রাখলে `blender/animate_imported_glb.py` সেগুলোতে সাধারণ procedural motion যোগ করার চেষ্টা করবে।
5. চালানোর উদাহরণ:

```bash
blender -b --python blender/animate_imported_glb.py -- models/my_monster.glb output/my_monster.blend
```

এটি `.blend` scene তৈরি করে; এটি স্বয়ংক্রিয়ভাবে perfect rig বা final MP4 তৈরি করে না। Unrigged GLB হলে শুধু পুরো character-এ gentle bob/turn হবে।

## দুই mode একসঙ্গে

AI mode দিয়ে দ্রুত motion concept তৈরি করো। পছন্দের motion বুঝে Mode B-তে rigged 3D animation তৈরি করো। 3D mode character-এর anatomy/identity ধরে রাখার জন্য ভালো; AI mode দ্রুত cinematic motion ও background movement-এর জন্য ভালো।

## Kaggle / GitHub

- Kaggle GPU availability ও quota account/সময়ভেদে বদলায়।
- GitHub Actions-এ প্রথমে `dry_run`/manual run-ই ব্যবহার করো। YouTube upload secrets বা auto-schedule সেট করার আগে local output পরীক্ষা করো।
- ZIP-এ কোনো Wan weights, ComfyUI server, auto-rigging model বা YouTube credentials অন্তর্ভুক্ত নেই।

## গুরুত্বপূর্ণ বাস্তব সীমা

একটি 2D ছবি থেকে নিখুঁত 3D back-side, hidden limbs বা articulated skeleton নিশ্চিতভাবে উদ্ধার করা যায় না। হাত/চোখ/মুখ আলাদা করে animate করতে front/side reference, clean segmentation এবং manual rig correction লাগতে পারে।
