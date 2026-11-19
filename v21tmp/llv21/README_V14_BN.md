# Lovely Loops V14 — AI-assisted Creature Rigging (বাংলা)

V14-এ V13-এর starter rig-এর বদলে geometry-driven proximity skinning-সহ উন্নত Blender rigging prototype যোগ হয়েছে। এটি GLB import করে torso/head/jaw/tongue/eye-gaze controls, ৮টি তিন-হাড়ের appendage chain এবং দুইটি leg/foot chain তৈরি করে। Mesh vertex-গুলো নিকটবর্তী bone segment অনুযায়ী smooth weight পায় এবং একটি basic loop action তৈরি হয়।

## চালানোর নিয়ম

1. Blender 3.6 LTS বা নতুন সংস্করণ ইনস্টল করো।
2. Monster GLB-টি `models/my_monster.glb` নামে রাখো।
3. প্রজেক্ট root থেকে চালাও:

```bash
mkdir -p output
blender -b --python blender/ai_assisted_rig.py -- models/my_monster.glb output/my_monster_rigged.blend
```

4. `output/my_monster_rigged.blend` Blender-এ খুলে `Creature_Rig` নির্বাচন করে Pose Mode-এ bones পরীক্ষা করো। Weight Paint-এ deformation ঠিক করো।
5. Render Animation থেকে MP4 তৈরি করো।

## কী স্বয়ংক্রিয় হয়েছে

- GLB mesh import এবং bounds-based rig placement
- ৮টি ৩-segment appendage chain
- spine, head, jaw, tongue, eye-gaze, legs ও feet controls
- bone segment থেকে vertex-এর দূরত্বের ভিত্তিতে normalized smooth weights
- basic 4-second looping pose animation

## গুরুত্বপূর্ণ সীমাবদ্ধতা — বাস্তবতা

এটি **সম্পূর্ণ semantic AI rigging নয়**। কোনো সাধারণ একক ছবি বা একটিমাত্র fused GLB mesh থেকে সফটওয়্যার নির্ভুলভাবে বুঝতে পারে না কোন vertex চোখ, জিহ্বা, মুখ বা নির্দিষ্ট হাতের অংশ। এই V14-এর skinning হলো geometry/proximity-ভিত্তিক; এটি নিজে চোখ/মুখের সীমানা আবিষ্কার করে না। ফলে fused mesh-এ jaw/eye controls ভুল অংশ টানতে পারে।

সত্যিকারের স্বয়ংক্রিয় production rig পেতে প্রয়োজন হতে পারে: (১) multi-view বা ভালো topology-র 3D asset, (২) semantic part segmentation, (৩) segmentation mask থেকে পৃথক mesh/parts, (৪) skeleton fitting ও skinning, এবং (৫) Blender-এ deformation validation। V14-এর output অবশ্যই Blender-এ পরীক্ষা ও সংশোধন করতে হবে।

**একটি মাত্র front-view ছবি থেকে নিখুঁত 3D rig-এর নিশ্চয়তা নেই।** হাত-পা একে অপরের সঙ্গে মিশে থাকলে বা মুখের অংশগুলো একই mesh-এ fused হলে manual cleanup প্রয়োজন হবে।

## পরিবর্তিত ফাইল

- `blender/ai_assisted_rig.py` — multi-chain creature rig + proximity skin weights + loop action
- `README_V14_BN.md` — বাংলা নির্দেশিকা ও সীমাবদ্ধতা
- `V14_CHANGELOG_BN.md` — পরিবর্তনের সারাংশ

V13-এর `auto_rig_character.py` আগের সংস্করণ হিসেবে রাখা হয়েছে।
