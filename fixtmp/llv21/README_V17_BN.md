# Lovely Loops V17 — Semantic Segmentation & Mesh Correction

এই সংস্করণে V16-এর এক-ছবি থেকে 3D/rig/render pipeline-এর সঙ্গে **Grounding DINO + SAM**-ভিত্তিক semantic 2D part-mask ধাপ এবং Blender-এ projected semantic vertex-group helper যোগ হয়েছে।

## কীভাবে কাজ করে
1. Grounding DINO prompt দিয়ে body, head, arms, hands, legs, eyes, mouth, tongue, horns, tail খোঁজে।
2. SAM প্রতিটি detection-এর mask তৈরি করে। `output/semantic/`-এ PNG mask এবং `semantic_parts.json` থাকে।
3. Blender helper mesh-এর front-view projection-এর সঙ্গে mask মিলিয়ে `SEM_*` vertex group বানায়।
4. V16-এর rig/render pipeline আগের মতো `.blend` ও MP4 বানায়।

## ইনস্টল
Python 3.10/3.11 environment-এ:

```bash
pip install -r requirements.txt
pip install torch torchvision --index-url https://download.pytorch.org/whl/cu121
pip install transformers accelerate safetensors
```

CUDA/PyTorch install line তোমার GPU/CUDA অনুযায়ী বদলাতে হবে। CPU-তে segmentation চলতে পারে, তবে ধীর হবে. Blender আলাদা ইনস্টল থাকতে হবে.

TripoSR প্রথমবার নামিয়ে dependency বসিয়ে পুরো pipeline চালাও:

```bash
python run_pipeline.py --image my_monster.png --bootstrap --semantic --blender blender --out output
```

আগে TripoSR setup করা থাকলে `--bootstrap` বাদ দাও। শুধু segmentation masks চাইলে:

```bash
python kaggle/semantic_segment.py --image my_monster.png --out output/semantic
```

## Output
- `output/triposr/` — TripoSR model output
- `output/semantic/*.png` — part masks
- `output/semantic/semantic_parts.json` — detection report
- `output/*_rigged.blend` — V16 rig project
- `output/*_animation.mp4` — rendered animation
- `output/*_rigged_semantic.blend` — projected `SEM_*` vertex groups-সহ Blender file

## গুরুত্বপূর্ণ সীমাবদ্ধতা — আগে পড়ুন
- এটি **সম্পূর্ণ নির্ভুল 3D semantic segmentation নয়**। Grounding DINO/SAM কেবল দৃশ্যমান 2D অংশের mask দেয়।
- Blender helper mask-কে mesh-এর সামনের X-Z projection-এ map করে। এটি depth/backside/occluded anatomy বুঝতে পারে না এবং overlap হতে পারে।
- V16-এর মূল rig/render script semantic groups-কে স্বয়ংক্রিয়ভাবে production-quality bones/weights-এ রূপান্তর করে না। Semantic groups হলো correction/inspection-এর ভিত্তি; Blender-এ পরীক্ষা ও সংশোধন জরুরি।
- TripoSR একক ছবি থেকে hidden side বা পৃথক articulated geometry নিশ্চিত করতে পারে না। একই mesh-এ জোড়া চোখ/মুখ/হাত আলাদা করে rig করতে manual sculpt/segmentation বা multi-view input লাগতে পারে।
- `--semantic`-এ extra model weights প্রথমবার Hugging Face থেকে download হবে; ইন্টারনেট ও পর্যাপ্ত RAM/VRAM লাগবে।

অর্থাৎ V17 স্বয়ংক্রিয়ভাবে masks ও correction groups তৈরি করে, কিন্তু ভুল mask বা deformation হলে Blender-এ ঠিক করার জন্যই report ও আলাদা groups রাখা হয়েছে।
