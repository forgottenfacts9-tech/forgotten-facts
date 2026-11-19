# Lovely Loops V31 — ৭ সেকেন্ডের Loop-Mastered Animation

V31 একটিমাত্র native AI clip থেকে ৭ সেকেন্ডের cyclic loop বানানোর চেষ্টা করে। প্রথমে AI prompt-এ periodic motion, locked camera এবং first/last pose মিলিয়ে দেওয়ার নির্দেশ থাকে। এরপর `v31_loop_master.py` ক্লিপের শেষ ও শুরুর ০.৫ সেকেন্ড crossfade করে seam-টি মাঝের অংশে সরিয়ে দেয়, এবং ঠিক ১৬৮টি frame (২৪ FPS × ৭ সেকেন্ড) encode করে।

## কী আছে
- ৭ সেকেন্ড / ১৬৮ frame / ২৪ FPS
- 1080×1920 vertical output
- ১২-frame head-tail cyclic crossfade
- seam visual-difference QC; score ৩৫-এর বেশি হলে workflow fail করবে এবং YouTube upload করবে না
- final video, thumbnail ও QC report GitHub-এ ফেরত এবং Actions Artifact backup
- YouTube upload আগের মতো Private; secrets/configuration প্রয়োজন

## চালানোর আগে
1. `KAGGLE_USERNAME`, `KAGGLE_API_TOKEN` (বা `KAGGLE_KEY`) secrets দিন।
2. `KAGGLE_IMAGE_DATASET` variable-এ image dataset slug দিন।
3. YouTube Private upload চাইলে `CLIENT_ID`, `CLIENT_SECRET`, `REFRESH_TOKEN` secrets দিন।
4. প্রথমে workflow-এ `dry_run=true` দিয়ে Manual Test করুন।

## গুরুত্বপূর্ণ সীমাবদ্ধতা
এটি crossfade-ভিত্তিক cyclic seam repair; arbitrary AI motion-কে গাণিতিকভাবে নিখুঁত periodic animation-এ রূপান্তর করে না। Crossfade-এ দ্রুত চলমান অংশে ghosting হতে পারে। Seam score কেবল শেষ-প্রথম frame-এর pixel difference মাপে; এটি motion vector, character pose, anatomy বা semantic continuity সম্পূর্ণ যাচাই করে না। QC fail হলে upload বন্ধ থাকবে। Final result normal speed-এ দেখে অনুমোদন করা প্রয়োজন। বাস্তব Kaggle GPU render ও YouTube upload এখানে চালিয়ে পরীক্ষা করা হয়নি।
