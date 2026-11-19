# Lovely Loops V32 — Motion-Aware Professional Loop

V32-এর উদ্দেশ্য হলো ৭ সেকেন্ডের AI clip-কে যতটা সম্ভব অদৃশ্য seam-সহ loop করা। এটি V31-এর সরল seam pixel check-কে উন্নত করে:

- LTX prompt-এ এক সম্পূর্ণ periodic cycle, locked camera, এবং সব অঙ্গ/চোখ/অলংকারের শুরুতে ফিরে আসার নির্দেশ।
- ১৮-frame / ০.৭৫ সেকেন্ড cyclic smoothstep overlap; ১৬৮ ফ্রেমে temporal frame blending করা হয়; ছোট clip repeat করা হয় না।
- seam-এর pixel difference-কে সাধারণ adjacent-frame motion-এর median-এর সঙ্গে তুলনা করা হয়।
- QC fail হলে YouTube upload ধাপ চলে না।
- Output: ৭.০ সেকেন্ড, ১৬৮ frames, ২৪ FPS, 1080×1920।
- GitHub Actions-এ Kaggle GPU → loop mastering → Private YouTube upload → GitHub/Artifact backup pipeline।

## কত সময় লাগতে পারে?
বাস্তব Kaggle benchmark এখনো করা হয়নি। T4 16GB + LTX 480×832 + CPU offload ধরে একটি ৭ সেকেন্ড clip-এর জন্য আনুমানিক:
- ৮ inference steps: প্রায় ১৫–৪৫ মিনিট (দ্রুত smoke test, কম quality হতে পারে)।
- ২৪ steps: প্রায় ৩০–১২০ মিনিট (planning estimate, নিশ্চিত নয়)।
- Model cold download/setup: প্রথমবার আরও ১০–৩০ মিনিট লাগতে পারে।
- Loop mastering, upscale/encode, QC: আনুমানিক ৩–১৫ মিনিট।

সুতরাং প্রথমবার মোটামুটি ৪৫ মিনিট–২.৫ ঘণ্টা ধরে পরিকল্পনা করুন। T4-তে CPU offload ধীর হতে পারে; GPU quota, network, model download, OOM বা Kaggle queue-এর কারণে সময় আরও বাড়তে পারে/ব্যর্থও হতে পারে। এগুলো মাপা ফল নয়—প্রথম বাস্তব run-এর log-ই সঠিক সময় দেবে।

## নিখুঁত লুপের সীমা
কোনো arbitrary AI-generated clip-কে কেবল crossfade দিয়ে ১০০% নিখুঁত করা যায় না। চোখ/হাত/tentacle দ্রুত নড়লে crossfade ghosting হতে পারে। QC pixel continuity মাপে, চরিত্রের anatomy, pose, motion direction বা গল্পের অর্থ বোঝে না। তাই normal-speed playback review জরুরি। V32-কে perfect loop guarantee বলা হচ্ছে না; এটি আরও কঠোর automated loop repair ও rejection gate।

## সেটআপ
`START_HERE_V32_BN.md` অনুসরণ করুন। প্রথমে `dry_run=true` চালান। Artifact দেখে QC ও ভিডিও নিজে যাচাই করার পরই `dry_run=false` দিয়ে YouTube Private Upload পরীক্ষা করুন।
