# Lovely Loops V26 — সম্পূর্ণ সেটআপ ও পরবর্তী কাজ

এই ZIP-এ V26-এর Blender render test, finger/face/mesh-morph prototype, audio/SEO/duplicate-check pipeline এবং YouTube upload workflow আছে। আগে ZIP-এর সব ফাইল Repository-তে আপডেট করার আগে পুরোনো ফাইলের backup রাখবেন।

## এখনকার নির্ধারিত লক্ষ্য
- প্রতিদিন ১টি ভিডিও
- ১২ সেকেন্ড (২৮৮ frame ÷ ২৪ FPS), vertical 9:16, 1080×1920 MP4
- একটি single-scene loop; বহু scene জোড়া গল্প নয়
- অরিজিনাল colorful glossy slime + psychedelic horror-fantasy 3D look
- YouTube privacy: Private
- প্রতিদিন সকাল ০৫:০০, Asia/Kolkata (GitHub cron: আগের দিন ২৩:৩০ UTC)

## ধাপ ১ — আগে render test
GitHub → Actions → **V26 Blender Render Test** → Run workflow। প্রথমে ২৪ frames, ৩৬০×৬৪০, ৮ samples রাখুন। Artifact download করে frames দেখুন। এই workflow শুধু test render করে, YouTube-এ upload করে না।

## ধাপ ২ — সম্পূর্ণ pipeline dry-run
Actions → **Auto Upload Loop** → Run workflow। `dry_run=true`, `privacy=private`, `frames=24`, `samples=8`, `scene_mode=solo`, `video_count=1` দিন। এটি দ্রুত smoke test; এটি production duration নয়। Final MP4-এ 1080×1920, ২৪ FPS, audio এবং ৮–১৫ সেকেন্ড QC pass হওয়া চাই।

## ধাপ ৩ — YouTube credentials
Repository → Settings → Secrets and variables → Actions → Secrets-এ এই তিনটি Secret লাগবে:
- `CLIENT_ID`
- `CLIENT_SECRET`
- `REFRESH_TOKEN`

এই OAuth credentials ছাড়া Live YouTube upload হবে না। এগুলো কাউকে chat-এ পাঠাবেন না।

## ধাপ ৪ — দৈনিক schedule চালু
Repository → Settings → Secrets and variables → Actions → Variables-এ `SCHEDULE_ENABLED` নামের Variable তৈরি করে value `true` দিন। Schedule enabled না করলে cron run ইচ্ছাকৃতভাবে skip হবে। Daily workflow Private-তে ঠিক ১টি ভিডিও তৈরি/upload করার চেষ্টা করবে।

## গুরুত্বপূর্ণ বাস্তব সীমাবদ্ধতা
1. GitHub Actions runner CPU-ভিত্তিক; এই workflow নিজে Kaggle GPU session চালু করে না। Kaggle notebook-কে GitHub থেকে নির্ভরযোগ্যভাবে wake করার স্বয়ংক্রিয় পথ এই ZIP-এ এখনো যুক্ত/প্রমাণিত নয়।
2. ১২ সেকেন্ডের 3D render CPU-তে ধীর হতে পারে; প্রথমে ২৪-frame test এবং পরে ২৮৮-frame production benchmark আবশ্যক। GitHub-এর runtime/quota limit-এ job fail হলে daily upload নিশ্চিত নয়।
3. V26 finger rig, facial shape keys, deformation modifiers ও topology-matched shape-key morph হলো procedural prototype। arbitrary GLB-র সব আঙুল/মুখ স্বয়ংক্রিয়ভাবে professional rig হয় না। arbitrary ভিন্ন topology mesh-এর true morph/retopology নেই।
4. এই build-এ Blender-এর বাস্তব render এখনো runtime-এ যাচাই করা হয়নি। syntax check বা GitHub workflow file থাকা মানেই render success নয়।
5. YouTube upload সফল হলেও YouTube-এর নিজস্ব API quota, OAuth, policy বা account-side restriction প্রযোজ্য থাকবে।

## V26 render test সফল হওয়ার শর্ত
- ২৪/২৪ PNG তৈরি
- `f_0000.png` থেকে শেষ frame পর্যন্ত artifact পাওয়া
- প্রথম/শেষ frame ও motion continuity চোখে দেখে পরীক্ষা
- এরপর ২৮৮-frame production run-এ Blender render, MP4 QC এবং dry-run pass

## মোবাইল থেকে কাজ
GitHub app/browser-এ Repository → Actions খুলুন। Workflow run শেষ হলে সবুজ check এবং Artifacts দেখুন। ফোন বন্ধ থাকলেও GitHub Actions চলতে পারে; তবে GitHub job সম্পূর্ণ হতে হবে এবং repository-তে schedule/Secrets সঠিক থাকতে হবে।
