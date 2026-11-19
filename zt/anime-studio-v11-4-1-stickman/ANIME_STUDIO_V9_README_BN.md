# Anime Studio V9 — Cinematic Anime Story & Shorts Generator

এটি এখন Anime-only pipeline। পুরোনো creature/horror preset এই V9 production path-এর অংশ নয়।

## কী তৈরি করবে
- ৫–১০ মিনিটের 16:9 cinematic Japanese-anime-style Hindi story।
- ৩০–৬০ সেকেন্ডের 9:16 Anime Shorts।
- মৌলিক চরিত্র ও গল্প; কোনো বিদ্যমান সিনেমার চরিত্র/দৃশ্য/ফুটেজ কপি নয়।

## Pipeline
1. `story/series_bible.json`-এ স্থায়ী character descriptions ও Hindi voices।
2. `tools/prepare_v9_anime.py` anime-only validation, character continuity ও shot plan তৈরি করে।
3. GitHub Actions Kaggle-এ Animagine XL দিয়ে anime scene images তৈরি করে।
4. `animate: true` scene-এ LTX-Video image-to-video চালায়।
5. Edge TTS Hindi voice, 2.5D camera fallback, music, SFX, subtitles ও FFmpeg editing দিয়ে MP4 তৈরি হয়।
6. `dry_run=true` হলে artifact download; `false` এবং OAuth secrets থাকলে YouTube upload।

## চালানোর নিয়ম
GitHub → Actions → `Anime Story Pipeline` অথবা `Anime Shorts Pipeline` → Run workflow।
- Story: `episode=l01`, Shorts: `episode=s01`
- প্রথমবার `skip_images=false`
- `dry_run=true` রাখবে
- Shorts 30–60 sec, Story 300–600 sec target।

## Kaggle / GitHub Secrets
আগের V8.1-এর `KAGGLE_USERNAME`, `KAGGLE_API_TOKEN` (বা `KAGGLE_KEY`) secrets লাগবে। YouTube upload চাইলে `CLIENT_ID`, `CLIENT_SECRET`, `REFRESH_TOKEN` লাগবে।

## বাস্তব সীমাবদ্ধতা
- এটি সম্পূর্ণ AI feature-film character animation নয়: LTX কেবল `animate: true` scenes animate করে; বাকি scene-এ existing 2.5D camera-motion fallback।
- Dialogue TTS হলো Hindi Edge-TTS; নির্ভুল phoneme lip-sync external compatible service/3D assets ছাড়া নিশ্চিত নয়।
- 4K native rendering নিশ্চিত নয়; base final export 1080p landscape / 1080x1920 portrait pipeline scaling।
- Kaggle GPU time, quotas, model download এবং workflow run বাস্তবে পরীক্ষা না করে নির্দিষ্ট runtime নিশ্চয়তা দেওয়া যায় না।
- V9 anime-only validator prompts/genre checks করে; image model output-এ শতভাগ style consistency নিশ্চয়তা নেই। Optional trained character LoRA consistency উন্নত করতে পারে।

## Sample
- `story/short/s01.json`: 30–60 sec sample anime short।
- `story/long/l01.json`: original emotional anime story starter। প্রয়োজন হলে 5–10 min পেতে narration/scene count বাড়াও; preflight-এ long episode-এর জন্য কমপক্ষে 20 scene লাগে।


## V10 note
V10 hybrid visual direction and limitations: see `ANIME_STUDIO_V10_README_BN.md`.
