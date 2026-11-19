# Lovely Loops V28 — Kaggle GPU Dispatch + GitHub Return

## V28-এ কী ঠিক করা হয়েছে
- নতুন `v28_kaggle_gpu_daily.yml` workflow GitHub Actions schedule অথবা manual run থেকে Kaggle Kernel API-তে `kaggle kernels push` করে। এটি Kaggle-এ GPU-enabled kernel execution শুরু করার অনুরোধ পাঠায়; Kaggle quota/session/policy-এর অধীন।
- Kaggle kernel status সর্বোচ্চ 345 মিনিট poll করে; success/error/cancel/timeout আলাদা করে।
- সফল হলে `kaggle kernels output` দিয়ে MP4 নামিয়ে `clips/kaggle-daily/YYYY-MM-DD/`-এ রাখে এবং GitHub-এ commit/push করে।
- GitHub repo-তে 90 MB-এর বেশি individual MP4 commit করে না; সব output workflow artifact-এ 7 দিন রাখা হয়। GitHub-এর 100 MB file limit এড়ানোর জন্য এই safety guard।
- Kaggle output এবং GitHub commit—দুটিরই artifact backup থাকে।

## একবারের সেটআপ (এগুলো ছাড়া Kaggle GPU launch হবে না)
GitHub Repository → Settings → Secrets and variables → Actions:

**Repository secrets**
1. `KAGGLE_USERNAME` = Kaggle username
2. `KAGGLE_API_TOKEN` = Kaggle API access token (`KGAT_...`) অথবা legacy token `KAGGLE_KEY` নামে রাখুন। Token কখনো workflow log বা chat-এ দেবেন না।

**Repository variable**
3. `KAGGLE_IMAGE_DATASET` = Kaggle image dataset slug, এই format-এ `username/dataset-slug`। Dataset-এ অন্তত একটি PNG/JPG/JPEG/WEBP image থাকতে হবে। `kaggle_clips/kernel-metadata.json`-এ আগের placeholder dataset-এর বদলে এই value ব্যবহার হবে।
4. `KAGGLE_DAILY_ENABLED` = `true` (schedule চালু করতে; প্রথমে manual test করা ভালো)।

Kaggle account-এ API access চালু থাকতে হবে। Notebook metadata-তে GPU ও Internet enabled আছে। Kaggle account-এর phone verification, GPU quota, concurrency, internet access, dataset permission বা policy restriction থাকলে launch ব্যর্থ হতে পারে।

## প্রথমে Manual Test (সুপারিশ)
1. GitHub → Actions → **V28 - Kaggle GPU Daily Render and Return to GitHub**।
2. Run workflow চাপুন। প্রথম পরীক্ষায় `clips_per_image=1`, `steps=8` দিন (workflow UI-তে input বদলানো যায়)।
3. Job সফল হলে `clips/kaggle-daily/তারিখ/` ফোল্ডারে MP4 commit হয়েছে কি না দেখুন।
4. Actions run-এর `v28-kaggle-output-...` Artifact-ও পরীক্ষা করুন।
5. ব্যর্থ হলে Actions log-এর error দেখুন; Token/secret value কখনো প্রকাশ করবেন না।

## দৈনিক Schedule
- Workflow 18:30 UTC = India time 00:00-তে শুরু হয়, যাতে 05:00-এর আগে সময় থাকে। এটি 05:00-তে upload নিশ্চিত করে না; Kaggle queue/runtime ধীর হলে দেরি হবে।
- `KAGGLE_DAILY_ENABLED=true` না হলে scheduled job skip হবে।
- GitHub Actions schedule default branch-এ workflow file থাকার পর কার্যকর হয়; GitHub schedule delay/drop করতে পারে।

## গুরুত্বপূর্ণ সীমাবদ্ধতা — কী এখনো স্বয়ংক্রিয় নয়
- বর্তমান Kaggle `make_clips.py` LTX-Video দিয়ে dataset-এর image থেকে প্রায় 4-সেকেন্ডের AI clip বানায়; এটি Blender-এর full procedural 3D rig/render pipeline নয়। একাধিক image/clip হলে একাধিক output আসতে পারে।
- V28 workflow MP4 GitHub-এ ফেরায়, কিন্তু existing `auto_upload.yml`-এর YouTube upload pipeline-এ Kaggle clip auto-import/Private upload যুক্ত করা হয়নি। তাই YouTube-এ দৈনিক upload এখনো আলাদা কাজ এবং verified নয়।
- এই workflow `Kaggle kernels push` ব্যবহার করে remote kernel execution request করে; এটি কোনো বন্ধ/expired interactive Kaggle session-কে arbitrary ভাবে wake করার নিশ্চয়তা নয়। Kaggle-এর API/queue/quota/terms-এর অধীন।
- GitHub-এ বড় MP4 commit না করে artifact রাখা হয়। Artifact 7 দিন পর expire হবে; দীর্ঘমেয়াদি বড় ভিডিওর জন্য Git LFS বা external storage আলাদা করে configure করতে হবে।
- প্রকৃত GPU run সফল হয়েছে—এ দাবি করা হচ্ছে না; আপনার Repository-তে secrets/variable দিয়ে প্রথম Manual Test চালানোর পরই নিশ্চিত হওয়া যাবে।

## আগের workflow
V27-এর validation workflow এবং V26/V27 ফাইলগুলো অপরিবর্তিত রাখা হয়েছে। পুরোনো `make_models.yml` ও `make_clips.yml` manual workflow হিসেবে থাকছে; দৈনিক Kaggle run-এর জন্য নতুন V28 workflow ব্যবহার করুন।
