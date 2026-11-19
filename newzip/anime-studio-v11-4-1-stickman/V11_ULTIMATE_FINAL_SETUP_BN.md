# Anime Studio V11 Ultimate Final (11.1.0)

**লক্ষ্য:** Original Japanese-inspired cinematic anime — 2D anime character art + Blender-rendered 3D CGI environment, Hindi dialogue, AI motion, cinematic edit and YouTube upload.

## একবারের Setup
1. ZIP extract করে সম্পূর্ণ project GitHub repository-তে upload করো।
2. GitHub Actions চালু রাখো।
3. Repository Secrets-এ Kaggle username/API token দাও: `KAGGLE_USERNAME`, `KAGGLE_API_TOKEN` (বা legacy `KAGGLE_KEY`)।
4. YouTube upload চাইলে `CLIENT_ID`, `CLIENT_SECRET`, `REFRESH_TOKEN` দাও। Default হলো `dry_run=true`, তাই প্রথমে শুধু MP4 artifact বানাবে।
5. Kaggle account-এ Internet ও GPU access এবং পর্যাপ্ত quota/storage থাকতে হবে।
6. `story/series_bible.json`-এ চরিত্রের স্থায়ী description এবং `story/short/s01.json` / `story/long/l01.json`-এ episode edit করো।

## Workflow
- GitHub Actions → **Anime Story Pipeline (Shorts)** অথবা **Anime Story Pipeline (Long)** → Run workflow।
- `skip_images=false` হলে Kaggle-এ Blender 3D environment + SDXL image + LTX animation তৈরি হবে।
- `skip_images=true` হলে আগে থেকে থাকা scene PNG/MP4 দিয়ে final edit হবে।
- প্রথম পরীক্ষায় `dry_run=true` এবং `privacy=private` রাখো।
- সফল output artifact-এ `final.mp4`, `thumbnail.jpg`, `quality_report.json`, `cinematic_shot_plan.json`, `acting_manifest.json`, `character_reference_manifest.json` থাকবে।

## Local preflight (একটি সহজ কমান্ড)
```bash
python tools/preflight_full.py --kind short --episode story/short/s01.json
python tools/preflight_full.py --kind long --episode story/long/l01.json
python -m unittest discover -s tests -v
```

## Character consistency
`story/series_bible.json` হলো canonical character bible। Character description বদলালে পুরোনো episode-এর prompt-ও প্রয়োজনমতো update করো। Workflow প্রতিটি on-screen character-এর জন্য reference-sheet prompt manifest তৈরি করে। আরও ভালো identity consistency পেতে একই character-এর reference sheet থেকে LoRA train করে Kaggle private dataset যুক্ত করতে পারো; LoRA optional, এবং perfect consistency guarantee করে না।

## বাস্তব সীমাবদ্ধতা (গুরুত্বপূর্ণ)
- Blender এখানে procedural geometry দিয়ে environment তৈরি করে; এটি কোনো handcrafted AAA asset library নয়।
- Character artwork 2D anime-style; সম্পূর্ণ rigged 3D character স্বয়ংক্রিয়ভাবে তৈরি হয় না।
- LTX image-to-video clip স্বল্প দৈর্ঘ্যের; scene duration অনুযায়ী retime/hold/ping-pong হতে পারে। এটি frame-by-frame studio animation নয়।
- AI lip-sync কেবল compatible `LIP_SYNC_API_URL` configure করলে চলে। API ছাড়া স্বয়ংক্রিয় phoneme-perfect lip-sync দাবি করা হয় না।
- Final 1080p export মানেই native 1080p AI generation নয়; lower-resolution clip upscale করা হতে পারে।
- Kaggle GPU quota, internet, package/model compatibility, GitHub limits এবং YouTube OAuth account-এর উপর runtime নির্ভর করে।
- External AI service বা lip-sync API ব্যবহার করলে তার নিজস্ব rate limit/cost থাকতে পারে। Default pipeline-এ কোনো অজানা paid API auto-enable করা হয়নি।

## নিরাপত্তা
- API tokens/OAuth secrets কখনো source code বা JSON-এ লিখবে না; GitHub Actions Secrets ব্যবহার করো।
- প্রথমে dry-run; final review ছাড়া public upload করো না।
- YouTube upload workflow কেবল `dry_run=false` দিলে চলবে; privacy default `private`।

**Edition:** V11 Ultimate Final 11.1.0. ভবিষ্যতে feature update পরিকল্পিত নয়; শুধু প্রয়োজনীয় bug/security/compatibility fix লাগতে পারে। কোনো সফটওয়্যারকে চিরস্থায়ীভাবে update-free বা cloud-service independent নিশ্চিত করা যায় না।
