# Anime Studio V9.2 — All-Scene Cinematic Anime Generator

এটি Anime-only pipeline। প্রতিটি Scene-এ LTX-Video দিয়ে AI animation বাধ্যতামূলক; শুধু স্থির ছবি zoom/pan করে Scene বানানো হবে না।

## Output
- ৫–১০ মিনিটের 16:9 cinematic Japanese-anime-style Hindi story।
- ৩০–৬০ সেকেন্ডের 9:16 Anime Shorts।
- Original character/story; কোনো বিদ্যমান সিনেমার চরিত্র, গল্প বা ফুটেজ কপি নয়।

## V9.1-এর সুবিধা

1. `animate_all=true` ডিফল্ট—প্রতিটি Scene-এর image LTX-Video-তে পাঠানো হবে।
2. প্রতিটি Scene-এর জন্য `scene_XX.mp4` না পাওয়া গেলে Kaggle stage ব্যর্থ হবে।
3. Build stage-ও সব Scene-এর AI clip যাচাই করবে। কোনো clip অনুপস্থিত/ব্যর্থ হলে 2.5D still-image fallback ব্যবহার না করে কাজ থামবে।
4. Hindi Edge-TTS, music/SFX, subtitles, transitions এবং FFmpeg export থাকবে।

## V9.2-এ নতুন: Automatic Kaggle Storage Management
1. Kaggle `/kaggle/working`-এর খালি জায়গা model install/load-এর আগে, প্রতিটি scene-এর আগে এবং animation stage-এর আগে পরীক্ষা করে।
2. 4 GB-এর কম খালি থাকলে warning দেয়; 2 GB-এর কম থাকলে নতুন generation থামায়, যাতে storage পুরো ভরে গিয়ে session নষ্ট না হয়।
3. RIFE interpolation ও FFmpeg encoding-এর অস্থায়ী frame directory কাজ সফল/ব্যর্থ যাই হোক মুছে ফেলা হয়।
4. প্রতিটি AI clip তৈরির পরে অপ্রয়োজনীয় Python/GPU memory পরিষ্কার করা হয়।
5. GitHub Actions-এ Kaggle থেকে নামানো temporary output build-এর পর মুছে ফেলা হয়।
6. `save_scene_assets=false` ডিফল্ট: generated PNG/MP4 স্থায়ীভাবে GitHub repo-তে জমা হয় না; শুধু ওই workflow run-এ build হয়। `skip_images=true` দিয়ে পরে reuse করতে চাইলে `save_scene_assets=true` করে assets repo-তে রাখতে হবে।
7. Final video artifact 3 দিন রাখা হয়।

**সীমা:** Kaggle-এর model cache, input dataset এবং final scene PNG/MP4 output পুরোপুরি মুছে ফেলা হয় না—এগুলো generation/build-এর জন্য প্রয়োজন। Storage guard Kaggle-এর নির্দিষ্ট quota বা session duration বাড়ায় না।

## চালানো
GitHub → Actions → Anime Story Pipeline / Anime Shorts Pipeline → Run workflow।
- `episode=l01` (long) অথবা `episode=s01` (short)
- `skip_images=false`
- `animate_all=true` (default)
- `save_scene_assets=false` (ডিফল্ট; repo storage বাঁচায়)
- `dry_run=true` প্রথম পরীক্ষায়
- `clip_minutes` যথেষ্ট বড় রাখবে; default long 300 min, short 120 min।

## Secrets
Kaggle: `KAGGLE_USERNAME`, `KAGGLE_API_TOKEN` (বা `KAGGLE_KEY`)। YouTube upload চাইলে `CLIENT_ID`, `CLIENT_SECRET`, `REFRESH_TOKEN`।

## খুব গুরুত্বপূর্ণ সীমাবদ্ধতা
এটি প্রতিটি Scene-এ LTX image-to-video AI animation তৈরি করে, কিন্তু **এটি হাতে আঁকা frame-by-frame cel animation নয়**। ভিজ্যুয়ালটি hand-drawn Japanese anime film style-এ রাখার চেষ্টা করে। LTX-এর generated clip-এ মুখ/হাতের বিকৃতি, character drift বা motion artifact হতে পারে। Scene-এর dialogue clip-এর চেয়ে দীর্ঘ হলে clip retime/loop হতে পারে; পুরো সময় ধরে নতুন continuous action নিশ্চিত নয়। Kaggle GPU runtime, VRAM, model download ও quota-র ওপর সফলতা নির্ভর করে।

## Test
Python syntax/YAML/manifest tests local-এ করা যাবে; বাস্তব LTX inference-এর জন্য Kaggle GPU run প্রয়োজন।


## V10 note
V10 hybrid visual direction and limitations: see `ANIME_STUDIO_V10_README_BN.md`.
