# Lovely Loops V15 — Automatic Part Segmentation + Rigging (বাংলা)

এই সংস্করণে V14-এর rigging prototype-এর বদলে disconnected mesh-island segmentation যোগ করা হয়েছে। Blender mesh-এর polygon connectivity দেখে আলাদা দ্বীপ/পার্ট খুঁজে, প্রতিটি পার্টের জন্য control bone বানায় এবং সেই পার্টের vertex-গুলোকে ওই bone-এ weight দেয়। সঙ্গে torso/head/jaw/tongue/eye-gaze controls ও একটি test loop থাকে।

## চালানোর নিয়ম

1. Blender 3.6 LTS বা নতুন সংস্করণ ইনস্টল করো।
2. তোমার 3D model-টি `models/my_monster.glb` নামে রাখো।
3. প্রজেক্টের root folder থেকে চালাও:

```bash
mkdir -p output
blender -b --python blender/ai_segment_rig_v15.py -- models/my_monster.glb output/my_monster_v15.blend output/segmentation_report.json
```

4. `output/my_monster_v15.blend` খুলে Armature নির্বাচন করে Pose Mode-এ পরীক্ষা করো।
5. `segmentation_report.json`-এ কতগুলো আলাদা mesh island পাওয়া গেছে এবং তাদের guessed label দেখো।

## কী স্বয়ংক্রিয়

- GLB import
- Connected-component / mesh-island segmentation
- প্রতিটি বিচ্ছিন্ন island-এর জন্য আলাদা control bone
- island-এর vertex-এ স্বয়ংক্রিয় weight assignment
- head/spine/jaw/tongue/eye-gaze helper bones
- পরীক্ষামূলক loop animation
- segmentation report JSON

## জরুরি সীমাবদ্ধতা — সঠিকভাবে বোঝা প্রয়োজন

এটি **সম্পূর্ণ semantic AI segmentation নয়**। এটি 3D topology-ভিত্তিক segmentation। যদি আটটি হাত, চোখ, মুখ ও জিহ্বা আলাদা connected mesh/object হিসেবে থাকে, সেগুলো আলাদা control পেতে পারে। কিন্তু সব অঙ্গ যদি একই continuous/fused mesh হয়, Blender শুধু connectivity দেখে বুঝতে পারে না কোন অংশ চোখ বা জিহ্বা। সেই ক্ষেত্রে semantic image masks, multi-view data, অথবা manual mesh separation দরকার।

একটি মাত্র 2D ছবি থেকে নির্ভুল 3D shape, hidden backside, joint placement এবং skin weights অনুমান করা যায় না। তাই এই pipeline-এর output production-ready ধরে নেওয়া যাবে না—Blender-এ deformation পরীক্ষা ও প্রয়োজনমতো সংশোধন করতে হবে।

## ভালো ফলের জন্য input model

- প্রতিটি হাত/চোখ/জিহ্বা আলাদা mesh/object অথবা disconnected island হিসেবে রাখো।
- Character-এর front direction ও scale ঠিক রাখো।
- GLB-তে meaningful object names/materials থাকলে তা বজায় রাখো।
- হাত-পা শরীরের সঙ্গে পুরোপুরি merge করা থাকলে আগে আলাদা mesh করো।

## পরিবর্তিত ফাইল

- `blender/ai_segment_rig_v15.py` — connected-component segmentation, per-part controls, weight assignment ও test loop
- `README_V15_BN.md` — বাংলা নির্দেশিকা
- `V15_CHANGELOG_BN.md` — পরিবর্তনের সারাংশ
