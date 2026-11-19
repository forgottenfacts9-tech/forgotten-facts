# সর্বশেষ সংস্করণ: V29 — 

V29 setup: `START_HERE_V29_BN.md`।

# Lovely Loops V7 (Production) — বাংলা নির্দেশিকা

## দৈনিক ৩টি ভিডিও, সকাল ৫টা (ভারতীয় সময়)
- Workflow schedule: `30 23 * * *` UTC, অর্থাৎ Asia/Kolkata-তে সকাল ৫:০০। GitHub schedule কয়েক মিনিট দেরিতে শুরু হতে পারে; একদম ৫:০০-তে শুরু হওয়ার নিশ্চয়তা নেই।
- Schedule চালু করতে Repository variable `SCHEDULE_ENABLED=true` দিন।
- Schedule-এ `SCHEDULE_VIDEO_COUNT` না দিলে প্রতিদিন ৩টি ভিডিও ধারাবাহিকভাবে render ও YouTube-এ upload হবে। চাইলে `SCHEDULE_VIDEO_COUNT=1`, `2`, বা `3` দিন।
- তিনটি ভিডিও একই সময়ে তৈরি হবে না; সকাল ৫টার workflow শুরু হওয়ার পর একটির পর একটি তৈরি/আপলোড হবে। মোট সময় নির্ভর করবে Blender render ও YouTube upload-এর ওপর।
- Manual Run-এর default `video_count=1`; প্রথমে `dry_run=true` দিয়ে পরীক্ষা করুন।
- YouTube upload চালাতে `CLIENT_ID`, `CLIENT_SECRET`, `REFRESH_TOKEN` Secrets থাকতে হবে এবং OAuth refresh token-এ `youtube.upload` scope থাকতে হবে।
- Private repository-এর GitHub Actions মাসিক মিনিটের সীমা আছে। তিনটি ভিডিওর মোট render+workflow সময় সেই বরাদ্দ ছাড়ালে মাসের বাকি scheduled run ব্যর্থ/বন্ধ হতে পারে; আগে একটি ভিডিওর বাস্তব সময় মেপে নিন।


## V7-এ কী ঠিক করা হয়েছে (production hardening)
1. **ডুপ্লিকেট গার্ড এখন GitHub-এ কাজ করে:** history এখন repo-র `visual_history.json`-এ থাকে এবং সফল আপলোডের পরেই commit হয়। dHash এখন ২৫৬-বিট (`DUP_THRESHOLD`, ডিফল্ট ১২)। কাছাকাছি-একই হলে নতুন seed-এ সর্বোচ্চ `MAX_ATTEMPTS` (ডিফল্ট ৩) বার আবার রেন্ডার করে।
2. **শিডিউল নিরাপদ:** দৈনিক cron সকাল ৫টা (ভারতীয় সময়); চালু করতে Repository variable `SCHEDULE_ENABLED=true` দিন। শিডিউল রানের ডিফল্ট: 72 frames, 24 samples, `private`। বদলাতে variable: `SCHEDULE_FRAMES`, `SCHEDULE_SAMPLES`, `SCHEDULE_PRIVACY`। timeout ৩৬০ মিনিট (৬ ঘণ্টা); schedule-এ ডিফল্ট ৩টি ভিডিও ধারাবাহিকভাবে তৈরি/আপলোড হয়।
3. **story = রেন্ডার = SEO:** scene এখন একবারই seed থেকে বাছা হয় এবং Blender, `story.json` ও title/description তিনটিতেই একই scene যায়।
4. **আপলোড মজবুত:** secret না থাকলে রেন্ডারের আগেই থেমে যায়; YouTube 5xx/নেটওয়ার্ক ত্রুটিতে ৫ বার retry; `used.json` ও history শুধু সফল আপলোডের পর আপডেট হয়; দুটি রান একসাথে চলে না (`concurrency`)।
5. **`selftest.py`:** Blender ছাড়াই story/SEO সীমা, FX, অডিও, duplicate guard এবং পুরো pipeline (নকল Blender দিয়ে) পরীক্ষা করে। workflow-এ প্রতিবার রেন্ডারের আগে চলে। হাতে চালাতে: `python selftest.py`।

**এখনো যা নিশ্চিত করা যায়নি:** আসল Blender রেন্ডার ও আসল YouTube আপলোড। প্রথম রানে (`dry_run=true`, `frames=24`) Blender-এর ভার্সন ও রেন্ডার-সময় নিজে দেখে নিন। এছাড়া YouTube-এর repetitive-content নীতি কোডে ঠিক করা যায় না।

### প্রথম চালুর ধাপ
1. সব ফাইল (hidden `.github` সহ) repo-তে দিন; Secrets-এ `CLIENT_ID`, `CLIENT_SECRET`, `REFRESH_TOKEN`।
2. Actions → Run workflow: `dry_run=true`, `frames=24` → `render-output` artifact দেখুন।
3. `dry_run=false`, `privacy=private`, `frames=72` → YouTube Studio-তে ভিডিও দেখুন।
4. সব ঠিক থাকলে variable `SCHEDULE_ENABLED=true` দিন।

এটি V2-এর ওপর V3 Advanced Monster Animation, V4 Procedural Story Planner এবং V5 Automatic Studio pipeline যোগ করা সংস্করণ।

## কী যোগ হয়েছে
- Blender procedural monster: cyclic body deformation/shape key, arms/feet swing, eye blink/look, mouth expression, tentacle movement।
- Cinematic camera motion এবং solo/duo/chase/transform/birth/consume scene mode।
- `story_engine.py`: Horror, Funny Horror, Cute Horror-এর জন্য প্রতিবার seed-ভিত্তিক নতুন micro-story, ৫টি shot beat, camera cue ও SFX cue।
- `audio_engine.py`: সম্পূর্ণ code-generated original sound cues; কোনো third-party audio asset নেই।
- `duplicate_guard.py`: thumbnail dHash দিয়ে কাছাকাছি visual পুনরাবৃত্তি ধরার প্রাথমিক ব্যবস্থা। এটি কেবল thumbnail similarity check, সম্পূর্ণ ভিডিও/কপিরাইট যাচাই নয়।
- `work/thumbnail.png`, `work/story.json` এবং MP4 Artifact।
- YouTube title/description/tags story থেকে তৈরি; OAuth upload আগের মতো YouTube Data API দিয়ে।


## V6-এ নতুন যা যোগ হয়েছে

### 1) `fx_engine.py` — প্রতি রেন্ডারে আলাদা ভিজ্যুয়াল লুক (FFmpeg)
seed থেকে প্রতিবার আলাদা: কালার গ্রেড (cold_dread / toxic_green / blood_warm / candy_pop / faded_tape), ভিনিয়েট, ধীর zoom + pan, VHS লুক (RGB শিফট, স্ক্যানলাইন, নয়েজ, হালকা ব্লার) এবং ছোট টাইমড গ্লিচ বার্স্ট। zoom/pan পুরো লুপে ঠিক এক চক্র ঘোরে, তাই শেষ ফ্রেম থেকে প্রথম ফ্রেমে সিম নষ্ট হয় না।
- `FX_LEVEL=off|light|medium|heavy` (ডিফল্ট `medium`)। Actions-এ `fx_level` ইনপুট।
- কোন লুক বসল তা `work/fx.json`-এ থাকে (same seed = same look)।

### 2) `audio_engine.py` — ড্রোন, র‍্যান্ডম SFX, পিচ/স্পিড
- `make_drone()`: seed-ভিত্তিক ক্রিপি ড্রোন (ডিটিউনড সাব টোন, বাতাসের মতো নয়েজ, দূরের rumble)।
- `random_events()`: story-র SFX cue-র সাথে অতিরিক্ত cue (whisper, creak, drip ইত্যাদি), এলোমেলো ক্রম ও সময়।
- voice-over-এর pitch/speed সামান্য র‍্যান্ডম (`espeak-ng -p/-s`), SFX লেয়ারে FFmpeg পিচ/টেম্পো শিফট।
- `AUDIO_FX=false` দিলে বন্ধ।

### 3) `seo_engine.py` — মেটাডেটা জেনারেটর
rendered story (genre, hook, scene, beats) থেকে title, description, hashtag ও tag তৈরি করে, তাই লেখা ভিডিওর সাথে মেলে। সীমা মানা হয়: title ≤ 100, tags ≤ 480 অক্ষর, hashtag ≤ 10। `work/seo.json`-এ dry-run-এও দেখা যায়।
- **লাইভ ট্রেন্ড ডেটা নেই** (কোনো API ব্যবহার হয় না)। চলতি ট্রেন্ডিং কীওয়ার্ড নিজে `seo_keywords.json`-এ বা `EXTRA_TAGS` (কমা-সেপারেটেড) এ বসাও। শুধু সত্যিই ভিডিওর সাথে প্রাসঙ্গিক শব্দ দাও।

## V6 নিয়ে সৎ কথা
এই ইফেক্টগুলো ভিডিওকে দৃশ্যত ও শ্রাব্যভাবে বৈচিত্র্যময় করে, কিন্তু ইউটিউবকে "ধোঁকা দেওয়ার" গ্যারান্টি দেয় না। ইউটিউব ফ্রেমের চেয়ে বেশি দেখে: ফিঙ্গারপ্রিন্টিং ফিল্টার সহ্য করতে পারে, আর "repetitive / mass-produced content" নীতি মূলত দেখে ভিডিওগুলো আসলেই আলাদা ও মূল্যবান কিনা, শুধু ফিল্টার বদলানো হয়েছে কিনা নয়। সবচেয়ে ভালো ফল আসে যখন seed, scene, story আসলেই বদলায় (যা এই প্রজেক্ট করে) এবং আপলোডের সংখ্যা যুক্তিসঙ্গত রাখা হয়। প্রথমে `private` + `dry_run` দিয়ে দেখে নাও।

## GitHub Actions-এ চালানো
1. ZIP extract করে repository-তে সব ফাইল upload/replace করো। `.github/workflows/auto_upload.yml`-সহ hidden folder-টি রাখতে হবে।
2. GitHub → Actions → Auto Upload Loop → Run workflow।
3. প্রথমে `dry_run=true`, `privacy=private`, `frames=24`, `scene_mode=solo`, `genre=auto`, `monster_style=mixed` রাখো।
   - `monster_style=glossy_slime` দিলে reference ছবির মতো উজ্জ্বল চকচকে slime material হবে।
   - `monster_style=horror` দিলে গাঢ় horror-fantasy রং হবে।
   - `monster_style=mixed` দিলে প্রতিটি seed-এ দুই family-এর একটি বেছে নেবে।
4. Artifact থেকে `render-output`, `thumbnail.png`, `story.json` পরীক্ষা করো।
5. সব ঠিক থাকলে পরেরবার `dry_run=false` এবং `privacy=private` দিয়ে upload পরীক্ষা করো। পরে নিজে দেখে Public করো।

## Secrets
Repository Settings → Secrets and variables → Actions-এ `CLIENT_ID`, `CLIENT_SECRET`, `REFRESH_TOKEN` রাখো। Secret কখনো কোডে লিখবে না। OAuth refresh token-এ `youtube.upload` scope থাকতে হবে।

## গুরুত্বপূর্ণ সীমাবদ্ধতা
- GitHub-hosted runner সাধারণত CPU render করে; 3D high-quality render ধীর হতে পারে। `frames=24` কেবল smoke test, 144 frames-এ অনেক বেশি সময় লাগবে। timeout/usage quota প্রযোজ্য। Kaggle GPU নিজে থেকে চালু হয় না।
- Story planner এখন local procedural template-based; কোনো LLM API ব্যবহার করে না। ফলে story নতুনভাবে সাজায়, কিন্তু মানুষের মতো গভীর scriptwriting নয়।
- এই ZIP-এর Blender character generator procedural blob/monster base ব্যবহার করে; ছবির সব আলাদা species (যেমন বাস্তব furry fur groom, detailed spider rig, ghost cloth simulation) আলাদা model হিসেবে এখনো তৈরি করা হয়নি। Body shape key, appendage movement, facial cues ও camera motion আছে; পূর্ণ skeletal rig, muscle simulation, realistic fluid/soft-body physics, phoneme-accurate lip-sync এখনো নেই।
- Glossy look material/shader-ভিত্তিক; বাস্তব তরল পদার্থের simulation নয়।
- Birth/consume scene stylized/non-graphic animation।
- dHash কেবল frame/thumbnail-ভিত্তিক duplicate flag; এটি Content ID বা copyright clearance নয়।
- নিজস্ব procedural assets/audio ব্যবহার কপিরাইট ঝুঁকি কমায়, কিন্তু ১০০% claim-free/monetization guarantee দেয় না। YouTube repetitive/mass-produced content নীতিও মানতে হবে।

## Visual style quick reference
- `mixed` — default; glossy slime ও horror palette-এর মধ্যে deterministic নির্বাচন।
- `glossy_slime` — উজ্জ্বল saturated palette, কম roughness ও clear coat।
- `horror` — গাঢ় palette ও তুলনামূলক matte surface।

## Local test
`python selftest.py`

প্রথমে `dry_run=true`-তেই পরীক্ষা করো।

---

## Lovely Loops V9 — Advanced Surreal 3D

নতুন V9 procedural surreal 3D scene engine যোগ হয়েছে। বিস্তারিত বাংলা নির্দেশনা, ২০টি preset এবং নিরাপদ প্রথম test-এর জন্য `README_V9_BN.md` দেখুন। GitHub Actions-এ `visual_mode=surreal` দিলে V9 engine চলবে; `classic` দিলে পুরোনো V7 monster engine চলবে।

## V15 — Mesh Part Segmentation + Rigging

নতুন V15 পরীক্ষার জন্য `README_V15_BN.md` দেখো। এটি disconnected mesh island আলাদা করে per-part control bone তৈরি করে। Fused mesh-এর semantic eye/mouth/limb recognition এখনো নিশ্চিত নয়।


## V30 Update — Native 7-second clip
Use `START_HERE_V30_BN.md`. V30 generates 169 LTX frames at 24 FPS and packages one native ~7-second clip without repeating the source.


## V31 — Professional Loop Mastering

সর্বশেষ loop workflow, সেটআপ ও সীমাবদ্ধতার জন্য `README_V31_BN.md` দেখুন।
