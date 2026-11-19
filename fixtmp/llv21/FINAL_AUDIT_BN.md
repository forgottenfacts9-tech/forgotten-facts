# Lovely Loops — Final Audited Package (V32)

## এই ZIP-এ কী আছে

- আগের Lovely Loops character/Blender/SEO/audio/duplicate-guard ফাইলগুলো রাখা হয়েছে।
- Kaggle LTX Image-to-Video workflow প্রতিদিন একটি source image বেছে নিয়ে একটি clip তৈরি করার জন্য সেট করা।
- ৭ সেকেন্ডের output: ১৬৮ frames, ২৪ FPS, 1080×1920।
- Loop mastering: cyclic head/tail overlap + temporal frame blending; ছোট clip repeat করা হয় না।
- Loop QC ব্যর্থ হলে YouTube upload ধাপ চালু হয় না।
- YouTube upload Private-only।
- Upload ব্যর্থ হলেও তৈরি হওয়া MP4/QC report GitHub backup/artifact-এ রাখার চেষ্টা হয়।
- পুরোনো daily schedules বন্ধ; কেবল V32 daily schedule সক্রিয় করা যায়।

## প্রথমবারের সেটআপ

### GitHub Actions Secrets

- `KAGGLE_USERNAME`
- `KAGGLE_API_TOKEN` (নতুন Kaggle token) অথবা `KAGGLE_KEY` (legacy key)
- `CLIENT_ID`
- `CLIENT_SECRET`
- `REFRESH_TOKEN`

YouTube OAuth refresh token-এ `https://www.googleapis.com/auth/youtube.upload` scope থাকতে হবে।

### GitHub Actions Variables

- `KAGGLE_IMAGE_DATASET` = `kaggle-username/dataset-slug`
- প্রথম manual test না হওয়া পর্যন্ত `KAGGLE_DAILY_ENABLED` unset বা `false` রাখুন।
- manual test সফল ও ভিডিও হাতে দেখে অনুমোদন করার পর `KAGGLE_DAILY_ENABLED=true` করুন।

### Kaggle Dataset

`KAGGLE_IMAGE_DATASET`-এ অন্তত একটি অনুমতিপ্রাপ্ত Character Image (PNG/JPG/JPEG/WEBP) থাকতে হবে। একাধিক ছবি থাকলে প্রতিদিন একটি random image বেছে নেওয়া হবে। Image/texture/audio/model ব্যবহারের অধিকার আপনার থাকতে হবে।

## প্রথম পরীক্ষা — নিরাপদ পদ্ধতি

1. GitHub → Actions খুলুন।
2. `V32 - Seamless Loop Kaggle GPU to YouTube Private` নির্বাচন করুন।
3. `Run workflow` চাপুন।
4. `steps=8`, `dry_run=true` দিয়ে শুরু করুন।
5. Run সফল হলে Artifact থেকে MP4 এবং `v32_loop_qc.json` ডাউনলোড করুন।
6. ভিডিও স্বাভাবিক গতিতে অন্তত ১০ বার loop করে দেখুন—বিশেষ করে চোখ, আঙুল, tentacle, মাথা, shadow ও background।
7. সব ঠিক মনে হলে আলাদা manual run-এ `dry_run=false` দিয়ে YouTube Private Upload পরীক্ষা করুন।
8. সব পরীক্ষা সফল হওয়ার পরই `KAGGLE_DAILY_ENABLED=true` করুন।

## দৈনিক সময়সূচি

- GitHub schedule: 00:00 Asia/Kolkata-তে শুরু করার চেষ্টা।
- লক্ষ্য: 05:00 Asia/Kolkata-র আগে render ও Private Upload শেষ করা।
- Render 05:00-এর পরে শেষ হলে upload তখনই হবে; 05:00-তে শেষ হবে এমন নিশ্চয়তা নেই। GitHub schedule delay, Kaggle queue/quota, model download ও GPU runtime-এর ওপর সময় নির্ভর করে।
- পুরোনো `auto_upload.yml` এবং V31 schedule সরিয়ে দেওয়া হয়েছে; তারা কেবল manual workflow। V32-ই একমাত্র daily schedule।

## Loop ও Quality সম্পর্কে সীমাবদ্ধতা

- এই ব্যবস্থা pixel-level seam metric পরীক্ষা করে; এটি মানুষের চোখে/perceptual, anatomy, pose, motion direction বা character consistency ১০০% যাচাই করতে পারে না।
- Crossfade এবং temporal frame blending দ্রুত চলমান অঙ্গ/টেন্টাকলে ghosting তৈরি করতে পারে। QC PASS মানে স্বয়ংক্রিয় মেট্রিকের সীমার মধ্যে, নিখুঁত লুপের নিশ্চয়তা নয়।
- Kaggle LTX source clip-এ audio না থাকলে final clip silent থাকবে; audio থাকলে সেটি trim/fade করে রাখা হয়।
- 1080×1920 output-এ 480×832 AI source upscale হয়; upscale নতুন হারানো detail তৈরি করে না।
- Kaggle GPU launch, real model download/inference, YouTube OAuth upload এবং scheduled run এই offline audit-এ চালানো সম্ভব হয়নি। এগুলো আপনার GitHub/Kaggle/YouTube credentials ও quota দিয়ে বাস্তবে পরীক্ষা করতে হবে।

## Offline audit-এ পাস করা পরীক্ষা

- সব Python ফাইল compile।
- সব workflow YAML parse।
- Kaggle kernel metadata JSON parse।
- Repository self-test: story/SEO, FFmpeg FX, audio generator, duplicate guard, main dry-run, V32 cyclic loop output, missing-secret fail-fast।
- V32 synthetic cyclic source থেকে ৭.০০ সেকেন্ড, ১৬৮ frames, ২৪ FPS, 1080×1920 MP4 তৈরি ও QC PASS।

এগুলো local/offline tests; বাস্তব Kaggle GPU বা YouTube-এর end-to-end success-এর প্রমাণ নয়।
