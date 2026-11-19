# শুরু করুন — Lovely Loops V32

1. ZIP Extract করে আপনার Repository-তে V32 ফাইলগুলো আপডেট করুন; আগে Backup রাখুন।
2. GitHub Secrets-এ `KAGGLE_USERNAME`, `KAGGLE_API_TOKEN` (অথবা সমর্থিত পুরোনো `KAGGLE_KEY`), `CLIENT_ID`, `CLIENT_SECRET`, `REFRESH_TOKEN` দিন।
3. Repository Variables-এ `KAGGLE_IMAGE_DATASET=username/dataset-name` দিন। প্রথম পরীক্ষা শেষ না হওয়া পর্যন্ত `KAGGLE_DAILY_ENABLED` unset বা `false` রাখুন।
4. Kaggle-এ `kaggle_clips` kernel-টি GPU + Internet-সহ চালানোর অনুমতি/Quota আছে কি না নিশ্চিত করুন। Dataset-এ এক বা একাধিক Character Image থাকতে পারে; Workflow প্রতিদিন একটি Image বেছে নেবে।
5. Actions → `V32 - Motion-Aware Seam Loop Kaggle GPU to YouTube Private` → Run workflow → `dry_run=true` দিয়ে শুরু করুন।
6. Artifact থেকে MP4 এবং `v32_loop_qc.json` পরীক্ষা করুন। স্বাভাবিক গতিতে বারবার চালিয়ে seam/ghosting দেখুন।
7. সব ঠিক থাকলে আলাদা Manual Run-এ `dry_run=false` দিন; YouTube upload Private হবে।

প্রথম বাস্তব GPU Run সফল না হওয়া পর্যন্ত `KAGGLE_DAILY_ENABLED=true` করবেন না। Daily schedule 00:00 IST-এ শুরু হয়ে 05:00 IST-এর মধ্যে upload করার চেষ্টা করে; Kaggle/GitHub delay হলে সময় নিশ্চিত নয়। Kaggle GPU quota/session ও model compatibility-র কারণে Run ব্যর্থ হতে পারে।
