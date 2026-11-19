# V13 যাচাই ও সংশোধন রিপোর্ট

## করা সংশোধন
- `tools/build-composition.js`-এর generated HTML template-এ `character-rig-v13.js` script যুক্ত করা হয়েছে। আগে composition builder নতুন HTML তৈরি করলে V13 rig script বাদ পড়ে যেত, ফলে engine লোড হতো না।
- `tests/test_v13_rig.py`-এ regression check যোগ করা হয়েছে, যাতে ভবিষ্যতে builder template থেকে rig script বাদ গেলে test ব্যর্থ হয়।
- v8-এর সঙ্গে তুলনা করে দেখা হয়েছে: v13-এ v8-এর music, SFX, profiles, scripts, workflow এবং Kaggle notebook প্রয়োজনীয় ফাইলগুলো ইতিমধ্যে রয়েছে; তাই অপ্রয়োজনীয় পুরোনো ফাইল overwrite করা হয়নি।

## যাচাইয়ের ফল
- Python tests: 29 passed, 2 subtests passed
- `node --check tools/build-composition.js`: PASS
- `node --check composition/ink-theater/character-rig-v13.js`: PASS
- `python tools/check_scripts.py`: short ও long script validation PASS
- Final MP4 QC: চালানো যায়নি/FAIL — কারণ ZIP-এ rendered `output/final_stickman_video.mp4` নেই। এটি source-code test failure নয়।

## এখনও বাকি / স্পষ্ট সীমাবদ্ধতা
- Rig script এখন generated composition-এ লোড হয়, কিন্তু বর্তমান `AnimationDirector`/`InkPuppet` action system-কে V13 articulated rig-এ সম্পূর্ণ migrate করা হয়নি। তাই existing render-এ পুরোনো puppet animation-ই ব্যবহৃত হবে।
- Browser/Chromium দিয়ে বাস্তব MP4 render এবং visual review এই পরিবেশে সম্পন্ন করা হয়নি।
- V13 procedural vector rig flattened reference sheet-এর pixel-perfect cutout নয়; hidden body parts আলাদাভাবে উদ্ধার করে না।
