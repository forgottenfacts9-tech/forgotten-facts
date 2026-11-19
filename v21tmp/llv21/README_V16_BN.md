# Lovely Loops V16 — One Image → 3D → Auto-Rig → MP4

এই সংস্করণটি আগের V15 প্রজেক্টের সঙ্গে একটি end-to-end runner যোগ করে। লক্ষ্য: Monster-এর একটি ছবি দিলে TripoSR দিয়ে 3D GLB তৈরি, Blender-এ geometry-based automatic rigging, procedural idle motion এবং MP4 render।

## বাস্তব সীমা (আগে পড়ুন)

একটি মাত্র 2D ছবি থেকে সব অঙ্গের সঠিক 3D গঠন জানা সম্ভব নয়। TripoSR সাধারণত একখণ্ড/কয়েকটি mesh তৈরি করে; চোখ, মুখ, জিহ্বা ও প্রতিটি আঙুলকে আলাদা semantic object হিসেবে নিশ্চয়তা দিয়ে বের করে না। এই V16 **disconnected mesh islands** আলাদা করে control bone দেয়। যদি হাত/চোখ/মুখ মূল শরীরের সঙ্গে একই connected mesh-এ মিশে থাকে, সেগুলো আলাদা করে rig হবে না। রিপোর্টে সতর্কতা লেখা হবে। এটি সম্পূর্ণ স্বয়ংক্রিয় production-grade semantic rigging বলে দাবি করে না; তবে এক কমান্ডে সর্বোচ্চ ব্যবহারযোগ্য automatic baseline এবং MP4 render দেয়।

## প্রয়োজন

- Windows / Linux PC (Linux সবচেয়ে সহজ) অথবা Kaggle notebook-এ অনুরূপ setup
- Git, Python 3.10–3.11 (TripoSR-এর compatibility অনুযায়ী), Blender 4.x
- NVIDIA GPU strongly recommended; TripoSR CPU-তে অত্যন্ত ধীর হতে পারে
- পর্যাপ্ত RAM/VRAM ও ডিস্ক জায়গা

## PC-তে চালানো

1. ZIP extract করো এবং project folder-এ terminal খোলো।
2. Python virtual environment বানিয়ে activate করো।
3. একবারে TripoSR clone ও dependencies install করতে:

```bash
python run_pipeline.py --image "my_monster.png" --bootstrap --blender blender --out output
```

যদি Blender PATH-এ না থাকে, পূর্ণ path দাও, যেমন:

```bash
python run_pipeline.py --image "my_monster.png" --bootstrap --blender "/usr/bin/blender" --out output
```

Windows উদাহরণ:

```powershell
python run_pipeline.py --image "my_monster.png" --bootstrap --blender "C:\Program Files\Blender Foundation\Blender 4.3\blender.exe" --out output
```

পরের বার TripoSR ইতিমধ্যে ইনস্টল থাকলে `--bootstrap` বাদ দাও।

## আউটপুট

- `output/triposr/.../*.glb` — 3D mesh
- `output/*_rigged.blend` — Blender scene + armature + animation
- `output/*_animation.mp4` — 1080×1920, 24 fps, প্রায় 4 সেকেন্ডের procedural loop
- `output/*_rig_report.json` — mesh islands ও limitations রিপোর্ট

## ফলাফল ঠিক করার উপায়

Blender project খুলে Armature select করো, Pose Mode-এ bone পরীক্ষা করো। কোনো অঙ্গ আলাদা না হলে সেটি input mesh-এ fused। সে ক্ষেত্রে Blender Edit Mode-এ অঙ্গ আলাদা করা, অথবা multi-view/semantic segmentation দিয়ে mesh পুনর্গঠন প্রয়োজন। রিপোর্টে `connected_components` কম হলে এই সমস্যা হওয়ার সম্ভাবনা বেশি।

## Kaggle

Kaggle-এ GPU notebook চালানো যায়, কিন্তু Blender headless rendering ও TripoSR dependencies-এর জন্য notebook session-এর environment নিজে configure করতে হবে। Kaggle-এর quota/Internet/Blender package availability account ও সময়ভেদে বদলায়। PC workflow-টি সবচেয়ে সরল। ZIP-এ `kaggle/README_KAGGLE_BN.md`-এ প্রাথমিক নির্দেশনা আছে।

## GitHub

এই project-টি GitHub-এ private repository হিসেবে রাখো। `.env`, API key বা YouTube credentials কখনো commit করবে না। Auto-upload workflow আগে `dry_run` দিয়ে পরীক্ষা করো।
