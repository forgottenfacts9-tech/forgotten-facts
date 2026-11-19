# Story Pipeline V7 — LTX + 3D Acting Foundation

V7 হলো V2-এর মূল pipeline এবং V6-এর সব ফাইল/সুবিধা রেখে তৈরি incremental upgrade। বিদ্যমান Kaggle LTX-Video stage `Lightricks/LTX-Video` অপরিবর্তিত রাখা হয়েছে; নতুন করে দ্বিতীয় video engine বসানো হয়নি।

## V7-তে নতুন

1. `story/v7/ltx_plan.py` — episode JSON থেকে scene-wise LTX plan export করে (motion prompt, duration, character, acting, camera, chaining)। এটি existing Kaggle LTX workflow-কে feed করার planning artifact; নিজে GPU job চালায় না।
2. `tools/prepare_v7.py` — Film Doctor + storyboard validation চালিয়ে LTX plan ও acting manifest তৈরি করে।
3. `story/v7/viseme_timeline.py` — Blender facial rig-এর জন্য approximate viseme cue JSON তৈরি করে। এটি প্রকৃত phoneme alignment নয়; production sync-এর জন্য forced aligner/Wav2Lip/MuseTalk দরকার।
4. `blender/v7_rig_template.py` — Blender-এ humanoid armature template ও neutral idle action তৈরি করে। এটি arbitrary mesh auto-rig/auto-weight করে না; mesh bind, weight painting, facial shape keys এবং animation retarget আলাদা কাজ।
5. V2-এর workflows, Kaggle image+LTX pipeline, LoRA, voice, music/SFX, editing, upload, V6 AI adapter ও acting manifest রাখা হয়েছে।

## ব্যবহার

Repository root থেকে:

```bash
pip install -r requirements.txt
python tools/prepare_v7.py story/short/s01.json --out work/v7
python story/v7/viseme_timeline.py "नमस्ते, मैं मीरा हूँ।" 2.8 work/v7/mira_visemes.json --speaker mira
```

Blender ইনস্টল থাকা মেশিনে:

```bash
blender -b --python blender/v7_rig_template.py -- --out work/v7_humanoid_rig.blend
```

তারপর GitHub Actions-এর আগের Short/Long Pipeline ব্যবহার করুন। Kaggle workflow-তেই বর্তমান LTX image-to-video generation চলে। প্রথমে `DRY_RUN=true`/private test রাখুন; sample video দেখে তারপর production upload দিন।

## প্রয়োজনীয় configuration ও সীমাবদ্ধতা

- LTX-Video মডেল ডাউনলোড ও inference-এর জন্য Kaggle GPU/VRAM, Internet এবং Kaggle session সময় প্রয়োজন। এটি Hugging Face-এর ফ্রি hosted GPU নয়।
- Full-body acting-এর জন্য reference character image থেকে LTX motion generation সম্ভব হলেও identity/limb consistency নিশ্চিত নয়। Rig-driven deterministic acting চাইলে actual mesh, armature, skin weights ও retargeted motion clips লাগবে।
- V7 rig script শুধু skeleton template বানায়; নিজে থেকে character mesh তৈরি বা bind করে না।
- Viseme JSON approximate timing; নিখুঁত lip sync দাবি করে না। Existing V6 `AI_VIDEO_API_URL`/`LIP_SYNC_API_URL` adapter optional রাখা হয়েছে; compatible endpoint না থাকলে তা execute হবে না।
- Edge TTS male/female Hindi voices আগের মতোই `series_bible.json`-এর voice casting অনুসরণ করে।
- Paid API বাধ্যতামূলক নয়; তবে free hosted inference quota/availability পরিবর্তনশীল।

## Validation

```bash
python -m compileall -q story tools
python tools/prepare_v7.py story/short/s01.json --out work/v7
```

Blender script পরীক্ষা করতে Blender runtime লাগবে; Kaggle GPU inference এবং YouTube upload আলাদাভাবে live environment-এ যাচাই করতে হবে।
