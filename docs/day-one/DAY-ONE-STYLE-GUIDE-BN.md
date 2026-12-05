# Day One Films স্টাইলে ভিডিও বানানোর গাইড

Day One Films (@dayonefilmsofficial) নিজের চ্যানেল বর্ণনা করে: "Animated short films about discipline, struggle, ambition, and becoming better. New films regularly." এই প্রজেক্টের `short_film` মোড ঠিক এই ধরনের ছোট, নীরব (silent) animated গল্পের জন্য।

> নোট: এই গাইড চ্যানেলের বর্ণনা ও সাধারণ ফরম্যাট থেকে লেখা। চ্যানেলের নির্দিষ্ট ভিডিওর শট, গতি বা music সরাসরি দেখে নকল করা হয়নি। মূল ভিডিও থেকে কপি না করে নিজের গল্প বানানোই নিরাপদ ও টেকসই।

## ১. ফরম্যাট
- `style`: `short_film` (শুধু দৃশ্য, কোনো narration বা card নেই)
- `aspectRatio`: YouTube-এর জন্য `16:9`; Shorts-এর জন্য `9:16`
- মোট দৈর্ঘ্য: ২–৩ মিনিট (১২০–১৮০ সেকেন্ড), ২০–২৫টি দৃশ্য, প্রতি দৃশ্য ৬–৯ সেকেন্ড
- `musicMood`: গল্পের শুরু `melancholic_am`, মাঝে `tense_dm` / `emotional_build`, শেষে `hopeful_c` বা `epic_orchestral`

## ২. গল্পের কাঠামো (প্রতিটি ভিডিওর জন্য)
১. **Hook (প্রথম ৫ সেকেন্ড)**: একটা সমস্যা বা অবস্থা, যেমন ক্লান্ত মানুষ, ভাঙা ঘর, একা রাস্তা।
২. **কষ্টের অংশ**: বারবার ব্যর্থতা, কেউ খেয়াল করছে না, ছেড়ে দেওয়ার ইচ্ছা।
৩. **ছোট ছোট ধাপ**: "Day 1", "Day 100" এর মতো সংখ্যা দিয়ে সময় দেখানো।
৪. **টার্নিং পয়েন্ট**: একটা ছোট বদল বা অপ্রত্যাশিত মুহূর্ত।
৫. **শেষ দৃশ্য**: একটা পরিষ্কার বার্তা, যেমন "কাজটা মানুষের জন্য নয়, নিজের জন্য।"

## ৩. Caption লেখার নিয়ম
- প্রতি লাইন ছোট রাখুন; দুই লাইনের মাঝে `|` ব্যবহার করুন।
- প্রতি দৃশ্যে সর্বোচ্চ ২ লাইন।
- কথা কম, ছবি বেশি। দর্শক caption পড়ে যেন মূল দৃশ্যটা দেখতে পারে।
- একই শব্দ বারবার নয়; অনুভূতি বোঝাতে ছবি ব্যবহার করুন।

## ৪. ক্যামেরা ও ট্রানজিশন
- দুঃখের দৃশ্যে `cameraZoom: "out"`, গুরুত্বপূর্ণ মুহূর্তে `"in"`।
- পরিবর্তনের সময় `dip_black` বা `cross_dissolve`; হঠাৎ চমকের জন্য `hard_cut`।
- শেষ দৃশ্যে `wide_establishing` layout, যাতে দর্শক দূর থেকে চরিত্রকে দেখে।

## ৫. SFX
- `tick`: সময় চলে যাওয়া
- `whoosh`: রাস্তায় বা পরিবর্তনে নড়াচড়া
- `boom`: বড় মুহূর্ত
- `chime`: জয়, নতুন শুরু

## ৬. Publish
- Title: ছোট ও সরাসরি, ৩–৫ শব্দ, অনেক সময় শেষে full stop (যেমন "One More Scroll.")। ব্যাখ্যামূলক লম্বা শিরোনাম এড়ান।
- Thumbnail text: ৩টি ছোট লাইন, সংখ্যা ব্যবহার করুন (যেমন "1000 DAYS")।
- `thumbnailScenes`-এ সবচেয়ে শক্তিশালী ৩টি দৃশ্য দিন।
- Description-এ শেষে একটা প্রশ্ন রাখুন যাতে মন্তব্য আসে।

## ৭. দ্রুত শুরু
1. `films/day-one-style-template.json` খুলুন।
2. গল্পের বিষয়, দৃশ্য ও caption বদলান।
3. GitHub Actions → "DayOne Studio - JSON to Video (Kit + Kit Sound)" → Run workflow, `film_json`-এ JSON paste করুন।
4. Output-এর MP4 ও `out/publish/` থেকে thumbnail ও title নিন।

## ৮. বাদ দিন
- অন্য চ্যানেলের চরিত্র, সংলাপ, বা নির্দিষ্ট দৃশ্য নকল করবেন না।
- অবাস্তব "guaranteed success" বা আর্থিক প্রতিশ্রুতি লিখবেন না।
- প্রতিটি ভিডিওতে একটা নতুন গল্প রাখুন; একই কাঠামো বারবার হলে দর্শক ধরে ফেলে।

## ৯. চ্যানেল বিশ্লেষণ থেকে (vidIQ, public data, Dec 2026)
- Long-form ভিডিও সাধারণত ২:২০–৪:২০ মিনিট, বেশিরভাগ প্রায় ৩ মিনিট।
- সবচেয়ে ভালো পারফর্ম করেছে আসক্তি ও আত্মনিয়ন্ত্রণের বিষয়: লালসা, ফোন আসক্তি, discipline।
- দর্শক মন্তব্যে নিজের "Day 40", "Day 1" লেখে, অর্থাৎ ব্যক্তিগত সংগ্রামের গল্প বেশি টানে।
- গত ৩০ দিনে public view কমেছে (প্রায় -৫৩%)। কারণ public data থেকে বোঝা যায় না।
- Template-টি (`films/day-one-style-template.json`) এই ধারা মেনে বানানো: ২২টি দৃশ্য, প্রায় ২:৪০, বিষয় ফোন আসক্তি।

এটা এই চ্যানেলের ধরন থেকে নেওয়া একটা কাঠামো। অন্য চ্যানেলের চরিত্র, সংলাপ বা নির্দিষ্ট দৃশ্য কপি করবেন না।

## ১০. Music ও SFX (v3)
- প্রতিটি দৃশ্যের `musicMood` গল্পের মেজাজ অনুযায়ী বদলান: শুরু ও রাত `dark_ambient` / `melancholic_am`, চাপ `tense_dm`, ওঠানামা `emotional_build`, জয় ও ফেরা `hopeful_c` / `motivational_pulse`।
- SFX দিতে `audioEvents` ব্যবহার করুন: `soundId` (SFX library-র id), `atSec` (দৃশ্যের ভেতরে কখন), `gain`। একটা দৃশ্যে একাধিক event দেওয়া যায়; CI renderer সবগুলো চালায়।
- ব্যবহারযোগ্য id-গুলো `src/engine/sfxSelector.ts`-এর `SFX_LIBRARY`-তে আছে (যেমন `notification`, `typing`, `clock_tick`, `heartbeat`, `footsteps`, `door_slam`, `success`, `rain_ambience`)। অজানা id বাদ পড়ে যায়।


## ১২. বিশ্লেষণের সীমা
- এখন পর্যন্ত ৩০টি long-form ভিডিওর মধ্যে ২টি বিশ্লেষিত হয়েছে। বাকি ভিডিও পরে vidIQ credit দিয়ে দেখতে হবে।
- এই প্রজেক্ট silent থাকবে: কোনো narration বা voiceover নেই। Caption, music ও SFX-ই গল্প বহন করে।

## ১৩. চ্যানেলের তথ্য (vidIQ, ইতিমধ্যে সংগ্রহ করা, আর নতুন credit লাগেনি)
30টি long-form ভিডিওর তথ্য থেকে:
- দৈর্ঘ্য: সবচেয়ে কম ২:২৮, সবচেয়ে বেশি ৯:১২ (একটিমাত্র), বেশিরভাগ ২:৩০–৩:৩০।
- Publish সময়কাল: প্রায় দুই মাসে ৩০টি, অর্থাৎ সপ্তাহে প্রায় ৩–৪টি।
- সবচেয়ে বেশি view: "DISCIPLINE" (প্রায় ৬.৯ মিলিয়ন), "Lust Is Killing You." (প্রায় ৩.৩ মিলিয়ন), "DOPAMINE" (প্রায় ৬৬৩ হাজার), "Motivation Will Fail You." (প্রায় ৩৩৯ হাজার)।
- বিষয়ের ধরন: discipline, আসক্তি (লালসা, ফোন, গেমিং, dopamine), perfectionism, তুলনা, একাকীত্ব, আত্মসম্মান, অতিচিন্তা।
- শিরোনামের ধরন: ছোট, ১–৫ শব্দ, অনেক সময় শেষে full stop; অথবা "| An Animated Short Film" যুক্ত।

## ১৪. দ্বিতীয় template
- `films/five-more-minutes-discipline.json`: "DISCIPLINE" ভিডিওর শৈলী (অ্যালার্ম, snooze, দৌড়, মুষ্টিযুদ্ধ, সিঁড়ি, পাহাড়ের চূড়া) অনুসরণ করে বানানো। প্রায় ২:৪০, ২২টি দৃশ্য। Narration নেই।

## ১৫. সংখ্যার তুলনা (যাচাই করা)
- চ্যানেলের বিশ্লেষিত একটি ভিডিওতে প্রায় ১২টি timed sound ছিল।
- `day-one-style-template.json`: ৩৪টি timed sound, ২২টির মধ্যে ২২টি দৃশ্যে।
- `five-more-minutes-discipline.json`: ২৬টি timed sound, ২২টির মধ্যে ২১টি দৃশ্যে।
- সুতরাং SFX-এর সংখ্যা চ্যানেলের চেয়ে বেশি, কিন্তু শব্দগুলো library-র, চ্যানেলের নিজস্ব sound design নয়।
- চরিত্রের শৈলী ও narration এখনো আলাদা (এগুলো এই zip দিয়ে বদলানো যায় না)।

## ১৬. Flat-vector চরিত্র (v9)
- চরিত্রটি `src/engine/storyKit.ts`-এ `flat` নামে যুক্ত: গোল মাথা, বিন্দু চোখ, কমলা bean শরীর, মোটা লাইনের হাত-পা।
- Template দুটোতে `"character": "flat"` সেট করা। অন্য চরিত্র (hero, girl ইত্যাদি) আগের মতোই আছে।
- পোজ: stand, walk, run, sit, punch, climb। অন্য পোজ (যেমন trudge, sit_phone) কাছের একটিতে ম্যাপ হয়।
- যাচাই: `tsc` (storyKit.ts) পাস; `flat` দিয়ে আটটি পোজের SVG তৈরি ও বৈধ XML।
- যাচাই হয়নি: পূর্ণ video render (এখানে Node দিয়ে render workflow চলে না)। Workflow চালিয়ে ছবি দেখে নিন।
- `scripts/test-storykit.mjs` একটি পুরনো ব্যর্থতা দেখায় ("missing recorded ambience must get a procedural fallback")। আমার পরিবর্তনের আগের ফাইলেও একই ফল, তাই এটা এই পরিবর্তনের কারণে নয়।
- `public/characters/flat/` ও `scripts/flat-character/`: পোজের SVG preview ও জেনারেটর (স্বতন্ত্র, renderer এগুলো ব্যবহার করে না)।
- পূর্বের তথ্য সংশোধন: চরিত্র comic sprite sheet থেকে আসে না; `renderKit` SVG দিয়ে আঁকে। `comicSprites.ts` কোথাও ব্যবহৃত হয় না।
