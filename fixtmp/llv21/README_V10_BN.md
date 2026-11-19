# Lovely Loops V10 — নিজের ছবির GLB Character Animation

এই আপডেটে Kaggle TripoSR image-to-3D output (`.glb`) Blender-এর surreal scene renderer-এ যুক্ত করা হয়েছে।

## দ্রুত শুরু
1. Kaggle-এ নিজের character image dataset attach করে `kaggle/make_models.py` চালান।
2. `/kaggle/working/models/` থেকে তৈরি `.glb` Download করুন।
3. `.glb` GitHub repository-র `models/` ফোল্ডারে Upload/commit করুন।
4. GitHub Actions-এ `dry_run=true`, `frames=24`, `video_count=1` দিয়ে পরীক্ষা করুন।
5. Artifact MP4 ঠিক থাকলে পরে `frames=96` বা `192` ব্যবহার করুন।

## Model নির্বাচন
- `MODEL_GLB` environment variable দিলে নির্দিষ্ট GLB ব্যবহার হবে।
- এটি না দিলে `models/`-এর alphabetical প্রথম `.glb` ব্যবহার হবে।
- কোনো GLB না থাকলে procedural V9 character render হবে।

## কী অ্যানিমেট হবে
Imported GLB-তে loop-safe whole-character bob, sway ও tilt; সঙ্গে scene-এর camera, lights ও পরিবেশের motion।

**সীমাবদ্ধতা:** TripoSR output সাধারণত unrigged static mesh। তাই শুধু GLB import করে আলাদা হাত, পা, চোখ, মুখ বা জিহ্বা নড়ানো সম্ভব নয়। এগুলোর জন্য rig/skeleton প্রয়োজন; V10 তা স্বয়ংক্রিয়ভাবে তৈরি করে না।

বিস্তারিত বাংলা নির্দেশনা: `README_V9_BN.md`-এর শেষে “V10” অংশ দেখুন।
