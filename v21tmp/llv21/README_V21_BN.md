# Lovely Loops V21 — AI Image-to-Video + Loop Studio

V20-এর Blender/TripoSR 3D ধাপের বদলে এখন **তোমার ছবি → AI ক্লিপ (Kaggle) → seamless loop → FX + sound + SEO → YouTube**।

## ধাপ
1. তোমার ছবিগুলো Kaggle dataset `my-image`-এ রাখো (আগের মতোই)।
   চাইলে dataset-এ `motion_prompts.json` দাও: `{"ছবির-নাম": "চোখ ধীরে পিটপিট করছে, জিব দুলছে, ..."}`
2. GitHub → Actions → **Make AI Clips (Kaggle)** → Run workflow।
   Kaggle GPU-তে LTX-Video প্রতিটি ছবি থেকে ২টি (`CLIPS_PER_IMAGE`) ~৪ সেকেন্ডের ক্লিপ বানায় → `clips/*.mp4` হিসেবে repo-তে commit হয়।
3. `clips/` ফোল্ডারে mp4 থাকলে **Auto Upload Loop** নিজেই ক্লিপ ব্যবহার করে (`LOOP_SOURCE=auto`)।
   - ক্লিপ → ping-pong seamless loop (শেষ/শুরুর ফ্রেম দ্বিগুণ হয় না) → 1080×1920 → FX → সাউন্ড → final.mp4
   - `LOOP_SOURCE=blender` দিলে পুরনো Blender পথ, `clips` দিলে বাধ্যতামূলক ক্লিপ।
4. প্রথমে `dry_run=true`, পরে `privacy=private`, সব ঠিক থাকলে schedule।

## পরীক্ষা ও সীমাবদ্ধতা (সৎ কথা)
- ✅ পরীক্ষিত: ক্লিপ → loop → FX → sound → final.mp4 অংশ (নকল ক্লিপ দিয়ে, FFmpeg-এ)।
- ⚠️ **অপরীক্ষিত:** Kaggle-এ LTX-Video চালানো। প্রথম রানে log দেখো। T4/P100-এ ধীর (প্রতি ক্লিপে কয়েক মিনিট), মেমরি কম পড়লে `W,H` কমাও বা `FRAMES=65` করো।
- ছবিতে অনেক হাত/চোখ থাকলে AI মাঝে মাঝে আকৃতি বিকৃত করে; ভালো ক্লিপ রেখে খারাপগুলো `clips/` থেকে মুছে দাও। ভালো ফলের জন্য `CLIPS_PER_IMAGE` বাড়িয়ে বেছে নাও।
- ক্লিপ commit হয় repo-তে (প্রতিটি কয়েক MB)। অনেক হলে পুরনোগুলো মুছো।
- মডেলের লাইসেন্স (Lightricks/LTX-Video) নিজে যাচাই করো, বিশেষত monetization-এর আগে।
- SEO বর্ণনা ক্লিপ ব্যবহারে "AI-assisted animation" লেখে। এটা সৎ রাখো; YouTube-এর altered/synthetic content disclosure নিয়মও দেখে নিও।
- অন্য শিল্পীর ক্যারেক্টার/ভিডিও কপি করবে না; শুধু নিজের ছবি ব্যবহার করো।
