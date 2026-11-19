# Anime Studio V11 Ultimate Final

নতুন পূর্ণ সেটআপ ও সীমাবদ্ধতা: `V11_ULTIMATE_FINAL_SETUP_BN.md`

# Anime Studio V9.1 — All-Scene Cinematic Anime Generator

এটি Anime-only pipeline। প্রতিটি Scene-এ LTX-Video দিয়ে AI animation বাধ্যতামূলক; শুধু স্থির ছবি zoom/pan করে Scene বানানো হবে না।

## Output
- ৫–১০ মিনিটের 16:9 cinematic Japanese-anime-style Hindi story।
- ৩০–৬০ সেকেন্ডের 9:16 Anime Shorts।
- Original character/story; কোনো বিদ্যমান সিনেমার চরিত্র, গল্প বা ফুটেজ কপি নয়।

## কী বদলেছে V9.1-এ
1. `animate_all=true` ডিফল্ট—প্রতিটি Scene-এর image LTX-Video-তে পাঠানো হবে।
2. প্রতিটি Scene-এর জন্য `scene_XX.mp4` না পাওয়া গেলে Kaggle stage ব্যর্থ হবে।
3. Build stage-ও সব Scene-এর AI clip যাচাই করবে। কোনো clip অনুপস্থিত/ব্যর্থ হলে 2.5D still-image fallback ব্যবহার না করে কাজ থামবে।
4. Hindi Edge-TTS, music/SFX, subtitles, transitions এবং FFmpeg export থাকবে।

## চালানো
GitHub → Actions → Anime Story Pipeline / Anime Shorts Pipeline → Run workflow।
- `episode=l01` (long) অথবা `episode=s01` (short)
- `skip_images=false`
- `animate_all=true` (default)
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


## V11 Full Cinematic Upgrade
সম্পূর্ণ নতুন cinematic director, continuity preflight, enhanced AI motion prompts এবং final MP4 quality gate যোগ হয়েছে। বিস্তারিত: `ANIME_STUDIO_V11_FULL_CINEMATIC_README_BN.md`।


## V11.1 Character Consistency ও Hindi Lip Sync

`V11_1_CHARACTER_VOICE_LIPSYNC_SETUP_BN.md` দেখো। LoRA training-এর জন্য প্রতিটি চরিত্রের ৮–২০টি আসল reference image দিতে হবে। Hindi lip-sync-এর জন্য `LIP_SYNC_API_URL` secret-এ একটি MuseTalk-compatible inference endpoint দিতে হবে।

## V12.0 Dual Workflow

V12-এর নতুন আলাদা `ink_explainer/` package, দুইটি locked visual workflow, planning CLI এবং setup নির্দেশনার জন্য `V12_SETUP_BN.md` দেখুন। পুরোনো V11.4.1 modules অক্ষত রাখা হয়েছে।

## V12.3 Fixed Character Cutout + 2D Rig
আপনার দেওয়া দুইটি Master Character Sheet থেকে ১৬টি আলাদা transparent sprite এবং rig JSON তৈরি করা হয়েছে। বিস্তারিত ব্যবহার: `CHARACTER_CUTOUT_RIG_V12_3_BN.md`। Character-কে আর AI image generation দিয়ে redraw করা হয় না; background plate আলাদা তৈরি করে locked sprite overlay করা হয়।
