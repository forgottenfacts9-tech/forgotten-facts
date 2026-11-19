# Lovely Loops V13 — Auto Rigging Starter (বাংলা)

V13-এ GLB Character-এর জন্য Blender-ভিত্তিক **heuristic starter rig** যোগ করা হয়েছে। এটি একটি skeleton বানায়, আটটি tentacle/arm control, head, jaw, tongue, eye-gaze, spine এবং leg control যোগ করে এবং Blender-এর Automatic Weights দিয়ে mesh-কে rig-এর সঙ্গে bind করার চেষ্টা করে। এরপর একটি ছোট loop pose animation বসায়।

## চালানোর নিয়ম

1. Blender 3.6 LTS বা নতুন সংস্করণ ইনস্টল করো (GLB import ও Python API-সহ)।
2. ZIP extract করে প্রজেক্ট ফোল্ডারে যাও।
3. তোমার GLB ফাইল `models/my_monster.glb`-এ রাখো।
4. Terminal/Command Prompt-এ চালাও:

```bash
blender -b --python blender/auto_rig_character.py -- models/my_monster.glb output/my_monster_rigged.blend
```

`output` ফোল্ডার আগে তৈরি করে নেবে। Blender background mode-এ চালানো যায়; না হলে Blender GUI থেকে Scripting workspace-এ script চালাও।

5. তৈরি `.blend` Blender-এ খুলে Pose Mode-এ `Monster_Rig` নির্বাচন করে bones পরীক্ষা করো। Weight Paint-এ deformation ঠিক আছে কি না দেখো। তারপর Render > Render Animation দিয়ে MP4 export করো।

## গুরুত্বপূর্ণ সীমাবদ্ধতা — অবশ্যই পড়বে

- এটি **স্বয়ংক্রিয় পূর্ণ AI rigging বা AI segmentation নয়**; এটি bounding-box-ভিত্তিক প্রাথমিক skeleton তৈরি করে।
- Blender automatic weights সব mesh-এ সফল হবে এমন নিশ্চয়তা নেই। Non-manifold, খুব পাতলা, disconnected বা জটিল mesh-এ weight সমস্যা হতে পারে।
- যদি GLB-তে পুরো Monster একটি মাত্র mesh হয়, তাহলে আলাদা চোখ/মুখ/জিহ্বা/হাতকে নিখুঁতভাবে পৃথকভাবে নড়ানো সম্ভব নাও হতে পারে। সেক্ষেত্রে Blender-এ Edit Mode/mesh segmentation করে আলাদা অংশ বানাতে হবে, অথবা AI segmentation/manual cleanup দরকার হবে।
- যদি GLB-তে আগে থেকেই ভালো armature থাকে, এই script নতুন skeleton তৈরি করে; সে ক্ষেত্রে বিদ্যমান rig ব্যবহার করাই ভালো।
- script চালানোর পর bone placement ও weights হাতে পরীক্ষা/সংশোধন করো। এটি production-ready rig-এর বিকল্প নয়।

## ভালো ফলের জন্য ইনপুট

- Monster-এর সামনে/পাশের পরিষ্কার ছবি থেকে তৈরি ভালো topology-র 3D mesh ব্যবহার করো।
- আলাদা চলমান অংশগুলোকে আলাদা mesh object হিসেবে রাখলে (যেমন `eye_left`, `eye_right`, `jaw`, `tongue`, `arm_01`) পরবর্তী animation অনেক সহজ হয়।
- মূল GLB-এর backup রাখবে।

## V13-এ নতুন

- `blender/auto_rig_character.py` — starter skeleton + auto-weight attempt + loop pose
- `README_V13_BN.md` — বাংলা setup ও limitation guide
- `V13_CHANGELOG_BN.md` — পরিবর্তনের তালিকা
