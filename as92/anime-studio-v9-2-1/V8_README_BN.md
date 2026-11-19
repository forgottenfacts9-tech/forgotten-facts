# Story Pipeline V8 — 3D Character & Cinematic Director

V8 V7-এর উপর তৈরি একটি upgrade। আগের LTX-Video Kaggle workflow, story builder, Hindi TTS, sound, subtitles, upload workflows অক্ষত রাখা হয়েছে। নতুন অংশগুলো Blender/FFmpeg-ভিত্তিক production tools।

## নতুন সুবিধা
1. **Automatic humanoid rigging (starter)** — Blender script humanoid skeleton তৈরি করে এবং `ARMATURE_AUTO` দিয়ে automatic weights চেষ্টা করে। T/A-pose, একটিমাত্র পরিষ্কার humanoid mesh-এ সবচেয়ে ভালো। অদ্ভুত creature, বহু-হাত, tentacle, furry বা non-humanoid mesh-এ নিখুঁত auto-rig নিশ্চিত নয়; ব্যর্থ হলে manual weight paint/rig দরকার।
2. **Walk/Run** — procedural cyclic starter gait actions; mocap/film-quality নয়, চরিত্রের অনুপাত অনুযায়ী tune করতে হবে।
3. **Facial expression / eye tracking** — বিদ্যমান shape-key নাম থাকলে emotion cues; `Eye.L`, `Eye.R` নামে eye objects থাকলে gaze target constraints। Shape keys বা eye meshes না থাকলে এগুলো নিজে তৈরি হয় না।
4. **Lip sync** — Rhubarb Lip Sync-এর mouth-cue JSON import করে viseme shape keys keyframe করে। Audio থেকে cue JSON বানাতে Rhubarb executable আলাদাভাবে চালাতে হবে। শুধু narration text থেকে নিখুঁত phoneme timing অনুমান করা হয় না।
5. **Character interaction** — scene director একাধিক চরিত্র শনাক্ত করে face-each-other/gaze target cue তৈরি করে। এটি staging metadata; Blender scene-এ character placement/animation asset থাকতে হবে।
6. **Cinematic camera** — scene director shot hints সংরক্ষণ করে; Blender helper-এ close/medium/wide/low-angle/detail lens, distance ও depth-of-field presets আছে। target object নির্বাচন করে camera তৈরি করা যায়; cinematic lighting এখনও scene asset-এ সেট করতে হবে।
7. **Automatic scene edit** — EDL JSON থেকে FFmpeg shot normalize ও concatenate করে। বর্তমানে reliable hard-cut first pass; transition metadata সংরক্ষিত, সব transition effect স্বয়ংক্রিয়ভাবে প্রয়োগ করে না।

## শুরু

```bash
python tools/prepare_v8.py story/short/s01.json --out work/v8
```

এতে Film Doctor, storyboard validation, V7 LTX plan, acting manifest ও V8 scene director JSON তৈরি হবে।

## Blender rigging

Blender 4.x-এ humanoid mesh `HeroMesh` নামে খুলে:

```bash
blender -b character.blend --python blender/v8_character_pipeline.py -- --mesh HeroMesh --rig HeroRig --mode rig
```

Walk/Run action, gaze controller, cinematic camera (যেমন `--camera-target MiraRoot --shot close`) তৈরি করতে:

```bash
blender -b character.blend --python blender/v8_character_pipeline.py -- --mesh HeroMesh --rig HeroRig --mode animate --camera-target MiraRoot --shot close
```

Rigging-এর আগে mesh T/A pose-এ, origin floor-এ, scale apply করা এবং mesh clean রাখা জরুরি। Blender automatic weights solver failure হলে weight paint করতে হবে।

## Accurate lip sync

Rhubarb Lip Sync দিয়ে dialogue audio-এর mouth-cue JSON বানিয়ে (Rhubarb-এর নিজস্ব CLI syntax/version অনুযায়ী) তারপর cue JSON-কে V8 format-এ convert করুন:

```bash
python story/v8/lipsync.py rhubarb_output.json work/v8/lipsync.json
```

Blender-এ mesh-এর shape keys-এ `viseme_aa`, `viseme_oh`, `viseme_ee`, `viseme_ih`, `viseme_uh`, `viseme_ff`, `viseme_th`, `viseme_ch`, `viseme_rest` অথবা alias names থাকতে হবে। Rhubarb phonetic recognition audio-নির্ভর; ভাষা/উচ্চারণে ভুল হলে cue edit করতে হবে।

## Automatic edit EDL

`work/v8/edit_edl.json` উদাহরণ:

```json
{"scenes":[{"clip":"work/scene01.mp4","in":0,"duration":4.5,"transition":"cut"},{"clip":"work/scene02.mp4","in":0.2,"duration":5,"transition":"dissolve"}]}
```

```bash
python story/v8/cinematic_edit.py work/v8/edit_edl.json work/v8/final_v8.mp4
```

## বাস্তব সীমাবদ্ধতা

V8 হলো automation framework, one-click Hollywood character animation নয়। Blender-এ rig/weights, face shape keys, eye meshes, character assets ও camera/light setup থাকতে হবে। V8 কোড syntax ও JSON pipeline পরীক্ষা করা হয়েছে; Blender runtime, Kaggle GPU inference, Rhubarb audio recognition এবং সম্পূর্ণ YouTube upload end-to-end এই প্যাকেজ তৈরির সময় চালিয়ে যাচাই করা হয়নি। Kaggle-এ GPU session/quota লাগবে; GitHub Actions CPU-তে LTX inference দ্রুত/নিশ্চিত নয়।

## V8.1 Advanced Creature & Film Tools (নতুন)

### ১) অস্বাভাবিক Monster Rig
Humanoid ছাড়াও `multiarm`, `tentacle`, `spider` profile দিয়ে অতিরিক্ত arm/tentacle bone chain তৈরি করা যায়। উদাহরণ:

```bash
blender -b monster.blend --python blender/v8_creature_rigging.py -- --mesh MonsterMesh --rig MonsterRig --profile tentacle --tentacles 8 --segments 6 --animate
```

বহু-হাতের জন্য:

```bash
blender -b monster.blend --python blender/v8_creature_rigging.py -- --mesh MonsterMesh --rig MonsterRig --profile multiarm --extra-arms 4 --tentacles 4 --animate
```

এটি mesh-এর bounding box ধরে procedural skeleton বসায় এবং Blender automatic weights চালায়। বিশেষ anatomy, পাতলা tentacle বা overlapping limbs-এ weight paint cleanup লাগতে পারে; generated rig কোনো mesh-এর anatomy নিজে বুঝে নিখুঁতভাবে rig করে না।

### ২) Organic tentacle / extra-arm motion
`--animate` দিলে tentacle segment ও extra-arm bone-এ cyclic organic motion keyframe হয়। এটি procedural loop; motion-capture নয়।

### ৩) Facial expression, eye tracking ও lip sync
আগের Blender pipeline-এর expression ও gaze controller রাখা হয়েছে। Facial expression-এর জন্য face mesh-এ অর্থপূর্ণ shape keys (যেমন `mouthSmileLeft`, `jawOpen`, `eyeWideLeft`) থাকা চাই। Eye tracking-এর জন্য `Eye.L`, `Eye.R` নামে পৃথক eye objects চাই। সফটওয়্যার কোনো সাধারণ mesh থেকে সঠিক চোখ/মুখের topology নিজে বানাতে পারে না।

Rhubarb JSON-কে V8 cue JSON-এ রূপান্তর:

```bash
python story/v8/lipsync.py rhubarb_output.json work/v8/lipsync.json
```

তারপর Blender script-এ `--lipsync work/v8/lipsync.json` দিন। Smooth ramp keyframe যোগ হয়েছে। সঠিকতা Rhubarb-এর ভাষা/অডিও শনাক্তকরণ এবং shape-key mapping-এর ওপর নির্ভরশীল।

### ৪) Character interaction ও camera
`scene_director.json`-এ দুই বা একাধিক চরিত্রের blocking, face-each-other cue, gaze target, emotion, camera shot/move ও edit transition cue যোগ হয়েছে। বাস্তব interaction-এর জন্য প্রতিটি চরিত্রের mesh/rig/root object একই Blender scene-এ থাকতে হবে।

### ৫) Cinematic transition সহ Automatic Editing
EDL-এ `cut`, `fade`, `dissolve`, `wipeleft`, `wiperight`, `slideleft`, `slideright`, `circleopen`, `smoothleft`, `radial` transition ব্যবহার করা যায়। উদাহরণ:

```json
{"scenes":[{"clip":"work/scene01.mp4","in":0,"duration":4.5,"transition":"cut"},{"clip":"work/scene02.mp4","in":0,"duration":5,"transition":"dissolve","transition_duration":0.7}]}
```

```bash
python story/v8/cinematic_edit.py work/v8/edit_edl.json work/v8/final_v8.mp4
```

এখন EDL transition বাস্তবে FFmpeg `xfade` দিয়ে প্রয়োগ হয়; cut-এ concat হয়। Input clips আগে render করা থাকতে হবে এবং FFmpeg build-এ xfade filter থাকতে হবে।

### ৬) Asset Preflight

```bash
python tools/prepare_v8.py story/short/s01.json --out work/v8
```

এখন `asset_requirements.json`-ও তৈরি হবে; কোন চরিত্রের mesh, rig, face keys, eye objects, scene clips লাগবে তা দেখাবে। এটি checklist, asset auto-download নয়।

## যাচাইয়ের সীমা
Python syntax ও JSON preparation পরীক্ষা করা যায়; Blender-এর ভেতরে actual bind/weights, motion quality, Rhubarb audio recognition, FFmpeg xfade render এবং Kaggle GPU output আলাদাভাবে বাস্তব asset দিয়ে পরীক্ষা করতে হবে। Tentacle/multi-arm auto-rig experimental starter।
