# V7 Merge Edition — বাংলা নোট

এই ZIP-এ দুটি প্রকল্পের ভালো অংশ একত্র করা হয়েছে।

## কোন ZIP থেকে কী নেওয়া হয়েছে
- **Ink-Explainer-Studio-V6:** production pipeline — JSON validation, storyboard, multi-character scene, facial expression, hand/joint rig, environment/props/weather, Edge-TTS narration, subtitle, FFmpeg final MP4, thumbnail এবং QC.
- **stickman-pipeline:** motion-capture clip dataset — walk, run, jump, wave, climb, march, shuffle, sit, twist, dance, kick ইত্যাদি; সঙ্গে clip catalogue ও font asset.

## ভিডিও বানানোর ধাপ
1. `scripts/short.json` (30–60 সেকেন্ড) বা `scripts/long.json` (7–10 মিনিট)-এ researched narration ও scene beats লিখুন।
2. `npm test`
3. `npm run check` চালিয়ে দৈর্ঘ্য যাচাই করুন, তারপর `npm run render:short` দিয়ে ছোট ভিডিও বানিয়ে test করুন।
4. 7–10 মিনিটের ভিডিওর জন্য `npm run render:long` চালান।
5. Final MP4: `output/final_stickman_video.mp4`

## গুরুত্বপূর্ণ
- এটি Ink Explainer-এর হুবহু কপি নয়; একই ধরনের original stick-figure explainer format তৈরির toolkit।
- TTS ও npm/HyperFrames-এর জন্য internet এবং Kaggle/Linux-এ প্রয়োজনীয় dependency লাগবে।
- story, research, fact-checking ও beat নির্বাচন script-এ দিতে হবে।
- `walk`, `run`, `jump`, `wave`, `climb`, `march`, `shuffle`, `sit`, `twist`, `dance_spin`, `dance_glide`, `kick` clip names ব্যবহার করা যায়।
- ZIP-এ API key বা Kaggle secret নেই। Kaggle/GitHub credentials নিজের environment-এ নিরাপদে সেট করতে হবে।
- Full browser render এই packaging environment-এ চালানো হয়নি; tests ও syntax checks আলাদাভাবে যাচাই করা হবে। Production render করার আগে smoke test করুন।
