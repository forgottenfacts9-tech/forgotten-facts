# V29 চালু করার বাংলা নির্দেশনা

## V29 কী করে
GitHub Actions → Kaggle GPU LTX clip → 12 সেকেন্ড vertical MP4 → QC → (অনুমতি থাকলে) YouTube Private Upload → GitHub/Artifact backup।

## একবারের GitHub সেটআপ
Repository → Settings → Secrets and variables → Actions।

**Secrets**
- `KAGGLE_USERNAME` — Kaggle username
- `KAGGLE_API_TOKEN` — নতুন `KGAT_...` token; অথবা legacy token `KAGGLE_KEY` নামে
- `CLIENT_ID` — Google OAuth Client ID
- `CLIENT_SECRET` — Google OAuth Client Secret
- `REFRESH_TOKEN` — YouTube upload scope-সহ OAuth refresh token

**Variables**
- `KAGGLE_IMAGE_DATASET` — `username/dataset-slug` (এই Dataset-এ PNG/JPG/JPEG/WEBP source image থাকতে হবে)
- `KAGGLE_DAILY_ENABLED` — প্রথম পরীক্ষার আগে `false` রাখুন; সব পরীক্ষা সফল হলে `true` করুন।

Kaggle account-এ GPU eligibility/quota, Internet এবং Dataset permission থাকতে হবে। Google OAuth-এ `https://www.googleapis.com/auth/youtube.upload` scope থাকতে হবে। Token chat বা log-এ দেবেন না।

## প্রথম পরীক্ষা (YouTube upload হবে না)
1. GitHub → Actions → **V29 - Kaggle GPU to YouTube Private (End-to-End)**।
2. Run workflow। `clips_per_image=1`, `steps=8`, `dry_run=true` রাখুন।
3. সফল হলে Artifact খুলে `v29_final.mp4`, thumbnail, QC JSON দেখুন।
4. QC-তে 1080×1920, 12s দেখা উচিত।

## দ্বিতীয় পরীক্ষা (YouTube Private upload)
1. সব Kaggle/Google secrets ঠিক আছে নিশ্চিত করুন।
2. একই workflow Manual Run করুন; `dry_run=false` দিন।
3. Job সফল হলে `work/v29_upload.json`-এ video ID এবং privacy `private` থাকবে। YouTube Studio-তে Private ভিডিও যাচাই করুন।

## দৈনিক চালু করা
শুধু বাস্তব Manual GPU, QC ও Private Upload—তিনটি পরীক্ষা সফল হলে `KAGGLE_DAILY_ENABLED=true` করুন। Workflow প্রতিদিন 23:00 India time-এ শুরু হবে; 05:00-তে upload শেষ হওয়ার নিশ্চয়তা নেই—Kaggle queue/quota/model download দেরি করতে পারে।

## সতর্কতা
- V29-এর 12s ভিডিও একই 4s AI clip তিনবার repeat করে; এটি seamless loop guarantee করে না।
- AI clip output-এর জন্য Kaggle Dataset-এ source image লাগে।
- Kaggle Notebook kernel `lovely-loops-clip-maker` নামে তৈরি/আপডেট হবে।
- GitHub repo-তে 90MB-এর বেশি ফাইল commit করা হবে না; artifact-এ সর্বোচ্চ 7 দিন থাকবে।
- YouTube upload কেবল `private`; workflow-এ public/unlisted option নেই।
