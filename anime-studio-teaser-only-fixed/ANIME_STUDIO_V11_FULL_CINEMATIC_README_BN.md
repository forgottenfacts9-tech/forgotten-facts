# Anime Studio V11 — Full Cinematic Upgrade

## লক্ষ্য
Original Japanese cinematic anime: 2D anime character + Blender-এ বাস্তব 3D CGI environment + AI image-to-video animation + Hindi dialogue/audio. কোনো নির্দিষ্ট সিনেমা/চ্যানেলের চরিত্র, গল্প, ফুটেজ বা ফ্রেম কপি নয়।

## V11-এ যোগ হয়েছে
1. **Cinematic Director** — shot type, lens, camera move, lighting, color grade, depth ও acting cue প্রতি scene-এ পরিকল্পনা করে।
2. **Continuity Guard** — character bible, scene cast, speaker/voice ও narration preflight; ভুল থাকলে ব্যয়বহুল Kaggle run-এর আগেই থামায়।
3. **Character Lock Prompting** — মুখ, চুল, পোশাক, props ও screen direction ধরে রাখার নির্দেশনা প্রতিটি animation prompt-এ যোগ হয়। LoRA থাকলে আগের workflow-এ সেটি ব্যবহার করা যায়।
4. **Blender 3D Environment** — V10.1-এর procedural geometry, camera, light ও 3D render অপরিবর্তিতভাবে থাকে।
5. **AI Motion Direction** — LTX prompt-এ acting, mood, shot ও camera movement যায়।
6. **Final Quality Gate** — final MP4-এর video/audio stream, aspect ratio, frame rate ও duration পরীক্ষা করে।
7. **Production Reports** — `work/cinematic_shot_plan.json`, `work/quality_report.json` ও `work/acting_manifest.json`।

## Output target
- Long: 5–10 min, 16:9, 1920×1080, 24 fps.
- Shorts: 30–60 sec, 9:16, 1080×1920, 24 fps.

## Run
GitHub Actions → Anime Story Pipeline (long) অথবা Anime Shorts Pipeline → `Run workflow`। প্রথমবার `dry_run=true`, `skip_images=false`, `animate_all=true`, privacy `private` রাখবে। Kaggle secrets আগের মতোই লাগবে।

## গুরুত্বপূর্ণ বাস্তব সীমা
- V11 হলো সম্পূর্ণ উন্নত pipeline/automation package, studio-grade output-এর নিশ্চয়তা নয়।
- Character image এখনো SDXL-এর 2D-style artwork; প্রতিটি চরিত্রের জন্য প্রকৃত rigged 3D character model তৈরি হয়ে যায়নি। Blender 3D environment-ই সত্যিকারের geometry-based render।
- LTX-Video image-to-video generation; frame-by-frame hand-drawn cel animation নয়। Face/hand drift, motion artifacts হতে পারে। Character LoRA ও একই reference সহ consistency উন্নত হয়, নিশ্চিত হয় না।
- 1080p final export মানে native 1080p AI generation নয়; বর্তমান Kaggle T4-friendly pipeline lower-resolution AI clip থেকে 1080p upscale করে।
- LTX-2.5 হলো নতুন প্রজন্মের মডেল; official docs-এ ComfyUI workflow, synchronized audio/video ও 4K modes উল্লেখ আছে। কিন্তু পুরোনো Diffusers `LTXImageToVideoPipeline`-এর সঙ্গে drop-in compatible ধরে নেওয়া নিরাপদ নয়। তাই V11-এ বর্তমান tested legacy LTX backend রাখা হয়েছে; LTX-2.5 migration আলাদা বাস্তব GPU test ছাড়া জোর করে চালু করা হয়নি। দেখো: https://docs.ltx.io/models এবং https://docs.ltx.io/open-source-model/usage-guides/image-to-video
- Kaggle quota, internet, Blender installation, GPU availability ও model download সফল হতে হবে। প্রথম production run-এর আগে test করতে হবে।
- Lip-sync service কেবল configured থাকলে চলে; না থাকলে dialogue voice থাকবে, কিন্তু নিখুঁত phoneme-level mouth sync নিশ্চিত নয়।
- Quality gate output dimensions/duration/streams যাচাই করে; aesthetic quality বিচার করতে পারে না।

## Tests
`python -m compileall -q story tools blender`
`python story/v11/continuity_guard.py story/short/s01.json`
`python story/v11/cinematic_director.py story/short/s01.json --out /tmp/shot-plan.json`

V11.0.0 — Full Cinematic Upgrade.
