# Anime Studio V10.1 — Hybrid Cinematic Anime + Real Blender 3D Environments

## লক্ষ্য
V10.1-এর Visual Direction হলো cinematic Japanese anime feature-film look: 2D hand-drawn anime character appearance + CGI-inspired detailed anime environment + painterly finish. রেফারেন্স থেকে শুধু সামগ্রিক সিনেমাটিক অনুভূতি নেওয়া হবে; চরিত্র, দৃশ্য, গল্প, সংলাপ বা ফুটেজ কপি করা হবে না।

## V10-এ কী বদলেছে
- V10 hybrid visual profile এবং prompt composer যোগ হয়েছে।
- Image prompts-এ 2D anime character ও CGI-inspired anime environment আলাদা করে নির্দেশ করা হয়।
- আগের negative prompt থেকে `3d render` নিষেধাজ্ঞা সরানো হয়েছে, কারণ hybrid environment look দরকার।
- LTX motion prompt-এ character acting, hair/clothing motion, identity stability এবং environment continuity স্পষ্ট করা হয়েছে।
- RIFE 2x interpolation এখন 48 fps-এ encode হয়, ফলে আগের মতো দ্বিগুণ slow-motion duration তৈরি হওয়ার কথা নয়; final timeline-এ 24 fps-এ conform করা হয়।
- Shorts ও Long-এর আলাদা workflow অপরিবর্তিত।

## চালানো
GitHub → Actions → `Anime Shorts Pipeline` বা `Anime Story Pipeline` → Run workflow। প্রথম পরীক্ষা `dry_run=true`, `privacy=private` রেখে করো। Kaggle secrets আগের মতোই লাগবে।

## অত্যন্ত গুরুত্বপূর্ণ বাস্তব সীমাবদ্ধতা
- এটি **Hybrid-look AI pipeline**, পূর্ণ 3D CGI scene renderer নয়। Environment-এর CGI-ধাঁচ prompt দিয়ে model-কে নির্দেশ করা হয়; সম্পূর্ণ 3D শহর/লোকেশন Blender-এ আলাদা করে model/render করা হচ্ছে না।
- Character animation LTX-Video image-to-video model-এর ওপর নির্ভরশীল। এটি professional studio-grade frame-by-frame anime animation নিশ্চিত করে না।
- শুধু একই seed বা prompt দিয়ে character identity 100% স্থির থাকে না। Character LoRA train করে ব্যবহার করলে ধারাবাহিকতা বাড়তে পারে; তবুও নিশ্চয়তা নয়।
- 1080p হলো final export resolution; generated source clips কম resolution-এর হতে পারে, তাই native 1080p detail নিশ্চিত নয়।
- Kaggle GPU-তে end-to-end বাস্তব পরীক্ষা না হওয়া পর্যন্ত সফল runtime, quality বা storage দাবি করা যাবে না।
- V10 package syntax/preflight checks পাস করলেও সেটি visual-quality certification নয়।

## Output
- Long: 16:9, 1920×1080 final export, 24 fps target.
- Shorts: 9:16, 1080×1920 final export, 24 fps target.

## ফাইল
- `story/v10/hybrid_profile.json` — visual direction ও limitations
- `tools/v10_hybrid_prompt.py` — hybrid style prompt composer
- `blender/render_anime_environment.py` — প্রতিটি shot-এর procedural Blender 3D environment renderer
- `story/kaggle/make_story_images.py` — Kaggle Blender + SDXL img2img + LTX animation stage
- `.github/workflows/short_pipeline.yml` — Shorts
- `.github/workflows/long_pipeline.yml` — Long
