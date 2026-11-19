# Anime Studio V11.2.3 — GitHub Actions সেটআপ

## যুক্ত করা Workflow
1. `short_pipeline.yml` — Vertical Anime Short।
2. `long_pipeline.yml` — Widescreen Long Episode।
3. `teaser_pipeline.yml` — Cinematic Teaser।
4. `train_lora.yml` — Character LoRA Training (আগের Workflow)।

## GitHub Secrets যোগ করো
Repository → Settings → Secrets and variables → Actions → New repository secret।

- `KAGGLE_USERNAME` — তোমার Kaggle Username।
- `KAGGLE_API_TOKEN` — Kaggle API Token (অথবা পুরোনো `KAGGLE_KEY`)।
- `CLIENT_ID` — Google OAuth Client ID (শুধু YouTube Upload-এর জন্য)।
- `CLIENT_SECRET` — Google OAuth Client Secret (শুধু YouTube Upload-এর জন্য)।
- `REFRESH_TOKEN` — YouTube OAuth Refresh Token (শুধু Upload-এর জন্য)।

## চালানোর নিয়ম
GitHub → Actions → প্রয়োজনীয় Workflow → Run workflow। Episode ID দিতে হবে, যেমন `s01`, `s02_action`, `l01`, `t01`। নতুন Image/Video বানাতে `skip_images=false` রাখবে। আগে থেকেই সব Scene Image ও MP4 থাকলে তবেই `skip_images=true`।

প্রথমবার `upload=false` রাখবে। এতে Final MP4 GitHub Actions Artifact হিসেবে পাওয়া যাবে। সব OAuth Secret ঠিকভাবে সেট করার পরেই `upload=true` করবে। Privacy ডিফল্ট `private`।

## সীমাবদ্ধতা
- Kaggle GPU, LTX Model, Internet, Storage ও Kaggle Quota-এর ওপর Generation নির্ভরশীল।
- কোনো Scene-এর Image বা AI Animation Clip না থাকলে Workflow ব্যর্থ হবে; অসম্পূর্ণ ভিডিওকে সফল বলা হবে না।
- এই Workflow-গুলো Manual Run। প্রতিদিন ৩টি ভিডিওর Automatic Scheduler এখানে চালু করা হয়নি।
