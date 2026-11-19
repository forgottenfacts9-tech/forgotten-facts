# Lovely Loops V26 — Finger, Face & Mesh Morph Upgrade

এই সংস্করণে V25-এর Blender scene-কে আরও উন্নত করা হয়েছে।

## নতুন ব্যবস্থা

1. **Finger controls:** আটটি বাহুর প্রতিটিতে তিনটি digit control chain (proximal/distal) তৈরি হয়। Finger segment-এ armature Copy Rotation constraint থাকে এবং loop-এ আলাদা আলাদা curl motion হয়।
2. **Facial expressions:** মুখের facial surface-এ `Smile`, `Frown`, `Surprise`, `Angry` shape keys আছে; এগুলো অ্যানিমেশনে blend হয়। চোখের gaze/blink আগের মতো আলাদা থাকে।
3. **Skin-like deformation:** torso-তে weighted armature, subdivision এবং corrective-smooth modifier stack আছে। এটি skin-like smoothing; পূর্ণ muscle/soft-tissue simulation নয়।
4. **Topology-matched mesh morph:** torso mesh-এর একই vertex/polygon topology-র একটি target silhouette তৈরি করে `join_shapes` দিয়ে প্রকৃত Blender shape key বানানো হয়। Fusion phase-এ সেই key animate হয়। এটি arbitrary দুইটি ভিন্ন-topology mesh-এর স্বয়ংক্রিয় retopology/morph নয়; correspondence রাখা target mesh morph।

## ছোট পরীক্ষা

```bash
blender -b -noaudio -P surreal_scene.py -- \
  --seed 17 --frames 24 --out work/v26_test --width 360 --height 640 \
  --samples 8 --advanced-rig 1 --finger-rig 1 \
  --facial-expressions 1 --mesh-morph 1
```

Blender-এর console-এ error না থাকা, `work/v26_test/f_0000.png` থেকে `f_0023.png` তৈরি হওয়া এবং শেষ/প্রথম frame-এর motion continuity দেখা—এই তিনটি পরীক্ষা করো। তারপর `main.py` pipeline-এ `DRY_RUN=true`, `video_count=1` দিয়ে পরীক্ষা করো।

## GitHub Actions Environment (ঐচ্ছিক)

- `V26_ADVANCED_RIG=1`
- `V26_FINGER_RIG=1`
- `V26_FACIAL_EXPRESSIONS=1`
- `V26_MESH_MORPH=1`

সবগুলো default-এ enabled।

## সীমাবদ্ধতা — সত্যি করে জানা জরুরি

- Finger rods পৃথক articulated segments এবং bone constraints দিয়ে নড়ে; এটি এখনও realistic deforming hand mesh, knuckle topology, fingernail/skin crease rig নয়।
- Facial expressions dedicated face-surface shape keys; phoneme/lip-sync viseme set বা full facial muscle rig নয়।
- Corrective Smooth/Subdivision weighted deformation-কে মসৃণ করে; এটি বাস্তব flesh/cloth physics simulation নয়।
- Mesh morph হলো একই topology-র torso silhouette morph। আলাদা arbitrary GLB/mesh-এর স্বয়ংক্রিয় vertex correspondence তৈরি করে না।
- এই build environment-এ Blender runtime নেই/চালানো হয়নি; তাই Blender render pass দাবি করা হচ্ছে না। আগে ২৪-frame low-resolution test বাধ্যতামূলক।
