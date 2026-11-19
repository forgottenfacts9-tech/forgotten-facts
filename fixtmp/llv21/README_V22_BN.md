# Lovely Loops V22 — Original 3D Creature Animation Upgrade

V22 হলো V21-এর উপর একটি compatibility-preserving upgrade। লক্ষ্য: নিজস্ব procedural 3D creature, independently animated eyes, articulated multi-arm motion, breathing/sway, jaw/tongue performance, transformation-aura accents এবং cinematic portrait rendering। কোনো অন্য চ্যানেলের চরিত্র/ভিডিও কপি করা হয় না।

## কী পরিবর্তন হয়েছে

- `surreal_scene.py`: V22 jaw rig, tongue, fangs, transformation aura/core যোগ হয়েছে।
- Eye glance, blink, arm swing এবং body breathing-এর motion intensity নিয়ন্ত্রণযোগ্য।
- `main.py`: `V22_MOTION_INTENSITY` ও `V22_TRANSFORMATION` environment settings যোগ হয়েছে।
- Scheduled workflow-এ `LOOP_SOURCE=blender` নির্দিষ্ট করা হয়েছে, যাতে পুরোনো `clips/` ফোল্ডারে থাকা AI clip থাকলেও প্রতিদিনের মূল render procedural Blender 3D পথ ব্যবহার করে।
- V21-এর story/audio/FX/SEO/duplicate-check/YouTube upload ব্যবস্থা রাখা হয়েছে।

## চালানোর পদ্ধতি

### GitHub Actions
1. ZIP extract করে repository-র root-এর ফাইলগুলো আপডেট করো।
2. GitHub Actions → **Auto Upload Loop** → Run workflow।
3. প্রথম পরীক্ষা: `dry_run=true`, `video_count=1`, `frames=24`, `samples=16`।
4. Render output পরীক্ষা করে তারপর `dry_run=false`, `privacy=private` দিয়ে ১টি ভিডিও upload পরীক্ষা করো।
5. সব ঠিক হলে Repository Settings → Secrets and variables → Actions → Variables-এ `SCHEDULE_ENABLED=true` দাও।

### ঐচ্ছিক Variables
- `V22_MOTION_INTENSITY=1.0` (সাধারণত 0.5–1.5)
- `V22_TRANSFORMATION=true`
- `SCHEDULE_FRAMES=96` (প্রথম scheduled পরীক্ষা; 192 হলে 8 সেকেন্ড @24fps)
- `SCHEDULE_SAMPLES=16` বা `24`

## গুরুত্বপূর্ণ সীমাবদ্ধতা — সৎ অবস্থা

- এই V22 হলো **procedural Blender 3D upgrade**, সম্পূর্ণ AI text-to-3D character rigging system নয়। Master creature-এর torso, face, eyes, jaw, eight arms, orbiting props এবং aura Blender object-level rig দিয়ে animate হয়।
- Transformation aura/energy effect যোগ হয়েছে; সম্পূর্ণ body-mesh এক প্রাণী থেকে অন্য প্রাণীতে topology-changing morph এখনো নেই। সেটি আলাদা advanced morph/shape-key system হিসেবে পরের ধাপে করতে হবে।
- LTX-Video Kaggle pipeline আগের মতো ঐচ্ছিক/আলাদা; এর runtime ও quality এখনো এই ZIP-এ end-to-end যাচাইকৃত নয়।
- AI-imported GLB (TripoSR ইত্যাদি) সাধারণত skeletal rig দেয় না। Imported GLB-তে এখনো gentle whole-object motion হয়, procedural master-এর মতো স্বাধীন চোখ/হাত নয়।
- GitHub-hosted CPU Blender render ৩টি 1080x1920 ভিডিও প্রতিদিন নির্ভরযোগ্যভাবে শেষ করবে—এমন নিশ্চয়তা নেই। প্রথমে 24/96 frame ও কম samples দিয়ে benchmark করো। GitHub Actions free-minute/timeout সীমা প্রযোজ্য।
- এই পরিবেশে Blender binary নেই, তাই Blender render বাস্তবে চালিয়ে যাচাই করা যায়নি। Python syntax ও repository self-test চালানো হয়েছে; প্রথম GitHub Actions dry-run-ই হবে Blender integration test।
- YouTube upload-এর আগে OAuth secrets ঠিক আছে কিনা এবং YouTube synthetic-content disclosure প্রযোজ্য কিনা যাচাই করো।

## Originality

শুধু broad genre/style traits (colorful surreal horror-fantasy, glossy materials, expressive creatures, cinematic motion) ব্যবহার করো। অন্য চ্যানেলের নির্দিষ্ট চরিত্র, দৃশ্য, audio, title, thumbnail বা animation sequence পুনরুৎপাদন করো না।
