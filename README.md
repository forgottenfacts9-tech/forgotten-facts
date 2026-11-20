# Forgotten Facts + RigForge 2D Studio

এই প্রজেক্টে `forgotten-facts-main`-এর সম্পূর্ণ পুরোনো pose-based pipeline `legacy-pipeline/`-এ archive করা হয়েছে; নতুন মূল character animation এখন RigForge 2D-এর exported master rig + mesh weights + animation library দিয়ে হয়।

## ব্যবহার

1. `queue/` ফোল্ডারে আপনার script JSON রাখুন। `queue/001-example-bengali.json` নমুনা।
2. GitHub repository-তে এই ZIP-এর ফাইলগুলো push করুন।
3. GitHub → Settings → Secrets and variables → Actions-এ দুটি secret দিন:
   - `KAGGLE_USERNAME`
   - `KAGGLE_KEY`
4. Kaggle account-এ GPU notebook চালানোর অনুমতি/সুবিধা থাকতে হবে।
5. GitHub Actions → **Script to Finished Video** → Run workflow চাপুন; অথবা queue JSON push করলে workflow শুরু হবে।
6. কাজ শেষ হলে Actions-এর artifact থেকে MP4 নিন। JSON `done/`-এ সরানো হবে।

## JSON-এ যা লিখবেন

প্রতিটি scene-এ:
- `animationId`: RigForge clip ID, যেমন `idle`, `walking`, `running`, `waving`, `pointing_right`, `jumping`, `face_happy`, `face_scared`, `talking_a`।
- `durationSec`: scene কত সেকেন্ড।
- `bg_prompt`: Kaggle SDXL-কে কী background আঁকতে হবে।
- `voice`: ওই scene-এর Bengali/English narration text।
- `lang`: ঐচ্ছিক TTS language code; global default `lang`।
- `sfx`: ঐচ্ছিক `whoosh`, `impact`, `step`, `click`।
- `sfxAt`: scene শুরু থেকে SFX কত সেকেন্ডে বাজবে।
- `backgroundImage`: ঐচ্ছিক নিজের তৈরি background image path।
- `musicFile`: ঐচ্ছিক নিজের licensed background music WAV/MP3 path; না দিলে bundled ambient track ব্যবহার হবে।

Character appearance সব scene-এ একই রাখতে `lockAppearance: true` রাখা হয়েছে। `rigPackagePath` বদলাবেন না, যদি না অন্য rig ব্যবহার করতে চান।

## Pipeline

Script JSON → Kaggle GPU SDXL backgrounds + TTS + procedural SFX → RigForge headless renderer (transparent character WebM per scene) → FFmpeg cinematic background motion + character composite → xfade scene transitions → narration + SFX + ducked background music → MP4 + FFmpeg decode QC.

## প্রয়োজনীয় বাস্তব সীমাবদ্ধতা

- Kaggle GPU/Internet session, Kaggle API secrets এবং GitHub Actions চালু না করলে cloud render হবে না।
- SDXL background generation GPU ও Kaggle quota-র উপর নির্ভর করে; ব্যর্থ হলে plain-color fallback হবে।
- `gTTS` internet-নির্ভর এবং Google-এর free TTS endpoint ব্যবহার করে; এটি offline TTS নয়।
- procedural SFX হলো হালকা generated whoosh/impact/step/click; পেশাদার Foley নয়। চাইলে `sfxFile` দিয়ে নিজের licensed WAV/MP3 দিন।
- RigForge-এর exported rig package-এ যে animation clip আছে কেবল সেগুলোই ব্যবহার করা যাবে। অজানা animation ID দিলে renderer fallback clip নিতে পারে; তাই sample-এর clip ID ব্যবহার করুন।
- voiceover-এ অতিরিক্ত দীর্ঘ লেখা দিলে scene-এর সময়ের সঙ্গে narration মিলবে না। প্রয়োজনে scene duration বাড়ান বা narration ছোট করুন।
- এই প্যাকেজটি কোড-স্তরে একত্র করা হয়েছে; এই পরিবেশে Kaggle account/secret/GPU runtime নেই, তাই end-to-end cloud render সম্পন্ন হয়েছে বলে দাবি করা হচ্ছে না।

## Local smoke test

Node.js, npm, Python 3.11, FFmpeg/FFprobe ইনস্টল করে:
```bash
npm install
python -m py_compile integrated_render.py gen_assets.py
npx tsx src/headless/renderCli.ts --verify-exports --rig-data public/rig-data
```
Kaggle-এ `kaggle/run.py` একই কাজ cloud GPU environment-এ চালায়।
