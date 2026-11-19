# Lovely Loops V20 — Full Automatic Monster Animation Pipeline

এটি V17-এর পরবর্তী সমন্বিত সংস্করণ। লক্ষ্য: একটি Monster ছবি থেকে 3D mesh, দৃশ্যমান অঙ্গের 2D semantic mask, mask-ভিত্তিক candidate rig, procedural loop animation এবং MP4 render — যতটা সম্ভব স্বয়ংক্রিয়ভাবে।

## কী করে

1. **TripoSR** দিয়ে একক ছবির একটি আনুমানিক 3D GLB তৈরি করে।
2. **Grounding DINO + SAM** দিয়ে মূল ছবিতে body/head/arm/hand/leg/eye/mouth/tongue/horn/tail-এর সম্ভাব্য 2D mask বানায়।
3. Blender-এ mask-গুলোকে generated mesh-এর সামনের orthographic projection-এ map করে semantic candidate vertex groups তৈরি করে।
4. Mask থেকে পাওয়া candidate region-এর জন্য পৃথক control bone, সঙ্গে ROOT/BODY/HEAD fallback rig বানায়।
5. Basic procedural motion, camera, lighting এবং H.264 MP4 render করে।
6. JSON report-এ কোন mask থেকে কত vertex পাওয়া গেছে এবং সীমাবদ্ধতা লিখে দেয়।

## গুরুত্বপূর্ণ সত্য/সীমাবদ্ধতা

এটি **সম্পূর্ণ production-grade semantic 3D rigging-এর নিশ্চয়তা নয়**। একটিমাত্র 2D ছবিতে পেছনের/ঢাকা অঙ্গ দেখা যায় না। TripoSR সাধারণত একটানা বা fused mesh বানাতে পারে; Grounding DINO/SAM কেবল 2D mask দেয়। V20 mask-কে একক সামনের projection দিয়ে 3D mesh-এ map করে — তাই depth-এ একই X/Z অবস্থানের সামনের-পেছনের vertex একসঙ্গে group হতে পারে। চোখের পলক, ঠোঁটের deformation, tongue bend-এর জন্য পৃথক geometry, topology বা shape key প্রয়োজন; control bone একা তা তৈরি করে না।

অতএব V20 হলো **automated best-effort starter + Blender correction point**, নিখুঁত one-click studio নয়। `*_V20_report.json` এবং `.blend` খুলে ভুল mask/weight ঠিক করতে হবে। ভালো ফলের জন্য সামনে/পাশ/পেছন থেকে একাধিক reference image দিলে পরবর্তী manual correction সহজ হয়।

## প্রয়োজন

- Python 3.10 বা 3.11 (Transformers compatibility-এর জন্য সুপারিশ)
- Blender 4.x command-line executable, FFmpeg support-সহ
- NVIDIA GPU/VRAM সুপারিশ; CPU-তে DINO/SAM খুব ধীর হতে পারে
- ইন্টারনেট: প্রথমবার TripoSR repository, model weights এবং Hugging Face weights ডাউনলোড হবে
- পর্যাপ্ত disk space; 3D/AI model weights বড়

## ইনস্টল

প্রজেক্ট ফোল্ডারে virtual environment তৈরি করে:

```bash
python -m venv .venv
# Windows: .venv\\Scripts\\activate
# Linux/macOS: source .venv/bin/activate
python -m pip install --upgrade pip
pip install -r requirements.txt
```

PyTorch অবশ্যই তোমার CUDA/OS অনুযায়ী install করো। উদাহরণস্বরূপ CUDA 12.1-এর উপযুক্ত wheel দরকার হলে PyTorch-এর official install selector থেকে কমান্ড নাও; সব GPU-তে একই কমান্ড কাজ করে না।

Blender PATH-এ না থাকলে executable path দাও।

## এক কমান্ডে চালানো

```bash
python run_pipeline.py --image my_monster.png --bootstrap --blender blender --out output
```

Windows-এ Blender path উদাহরণ:

```powershell
python run_pipeline.py --image my_monster.png --bootstrap --blender "C:\\Program Files\\Blender Foundation\\Blender 4.2\\blender.exe" --out output
```

TripoSR আগে থেকে `third_party/TripoSR`-এ থাকলে `--bootstrap` বাদ দাও। শুধু 3D geometry fallback পরীক্ষা করতে semantic stage বাদ:

```bash
python run_pipeline.py --image my_monster.png --blender blender --skip-semantic --out output
```

## Output

```text
output/
  triposr/                  # generated GLB
  semantic/                 # part masks + semantic_parts.json
  <image>_V20_rigged.blend  # editable Blender scene + candidate rig
  <image>_V20_animation.mp4 # rendered portrait video
  <image>_V20_report.json  # controls, vertex counts, warnings
```

## সংশোধনের নিয়ম

1. `.blend` Blender-এ খুলে Armature নির্বাচন করো।
2. Pose Mode-এ `CTRL_*` bones নড়িয়ে deformation দেখো।
3. কোনো mask ভুল হলে `output/semantic/*.png` image editor-এ সংশোধন করে semantic segmentation ও Blender pipeline আবার চালাও।
4. Weight সমস্যা হলে Mesh নির্বাচন করে Weight Paint mode-এ `CTRL_*`, `BODY`, `HEAD` vertex groups ঠিক করো।
5. চোখ/মুখ/জিহ্বা আলাদাভাবে নড়াতে mesh topology আলাদা করো অথবা shape keys তৈরি করো; শুধু mask থাকলেই deformation সম্ভব নয়।

## Kaggle

Kaggle-এ GPU Notebook চালানো সম্ভব, কিন্তু Blender CLI, PyTorch/CUDA এবং TripoSR dependency একসঙ্গে configure করতে হবে। Kaggle quota/VRAM/Session time সীমা আছে; বড় render বা model download মাঝপথে বন্ধ হতে পারে। Local PC-তে Blender render করা অনেক সময় সহজ।

## Original character ও style

নিজের Monster design ব্যবহার করো। অন্য চ্যানেলের নির্দিষ্ট চরিত্র/ভিডিও কপি না করে কেবল সাধারণ বৈশিষ্ট্য—surreal creature motion, expressive movement, colourful fantasy lighting, camera motion এবং loop timing—থেকে অনুপ্রেরণা নাও।
