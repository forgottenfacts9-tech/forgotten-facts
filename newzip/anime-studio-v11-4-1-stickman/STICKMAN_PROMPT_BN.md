# Claude/ChatGPT-কে দেওয়ার প্রম্পট (Stickman গল্পের JSON বানানোর জন্য)

নিচের লেখাটা কপি করে `[টপিক]` বদলে দাও। উত্তরে যে JSON আসবে সেটা `story/stickman/ep02.json` নামে সেভ করো।

---
তুমি একজন ভাইরাল ইউটিউব স্টিকম্যান-অ্যানিমেশন স্ক্রিপ্ট রাইটার। টপিক: **[টপিক]**। ভাষা: **[hi/bn/en]**।
আমার ভিডিও-ইঞ্জিনের জন্য শুধু একটা বৈধ JSON দাও (কোনো ব্যাখ্যা বা ``` ছাড়া)। নিয়ম:

1. প্রথম সিনে বড় হুক (দর্শককে প্রশ্ন বা চমক) এবং `"popup"` লেখা (২-৩ শব্দ, ইংরেজি বড় হাতের)।
2. `format`: লম্বা ভিডিও হলে `"long"` (১০-২৫ সিন), শর্টস হলে `"short"` (৬-১০ সিন, মোট ৪৫ সেকেন্ডের নিচে)।
3. ১-৩টা ক্যারেক্টার বানাও `characters`-এ। প্রত্যেকের `hair` (bald, spiky, messy, tuft, long, bun, cap, crown, tophat, helmet), `hair_color`, `outfit` (none, tunic, fur, suit, dress, robe, armor), `outfit_color`, `gender` (male/female) দাও। দরকারে `beard`, `glasses`।
4. প্রতিটা সিন ছোট (১-২ বাক্য) আর মজার/নাটকীয় রাখো। সংলাপ থাকলে `lines` ব্যবহার করো, শুধু বর্ণনা হলে `narration`।
5. প্রতিটা সিনে `bg` (field, forest, village, prehistoric, jungle, desert, egypt, city, castle, snow, beach, mountain, room, cave, space), `time` (day, sunset, night, dawn, gloomy), `camera` (static, zoom_in, zoom_out, pan_left, pan_right, shake), `mood` (calm, warm, sad, tense, wonder, action) দাও।
6. `chars` এ প্রতিটা ক্যারেক্টারের `name`, `x` (0 বাঁ থেকে 1 ডান), দরকারে `to_x` (হেঁটে যাবে), `action` (idle, talk, walk, run, wave, point, think, shock, jump, sit, laugh, cry, sleep, punch, dance, work, eat, faint, shrug, clap), `emotion` (neutral, happy, sad, angry, surprised, smug), `prop` (club, spear, sword, apple, bag, phone, book, torch, hammer), `face` ("left"/"right") দাও।
7. মাঝে মাঝে `objects` (campfire, rock, bush, tree, house, sign, bone, treasure), `fx` (rain, snow, sparkle, dark), `sfx` (pop, boing, ding, thud, fail, win, laugh_track, whoosh, punch_impact, footsteps) ব্যবহার করো।
8. **প্রাণবন্ত মুভমেন্ট:** নতুন ক্যারেক্টার প্রথমবার এলে `chars`-এ `"enter"` (left, right, drop, pop) দাও; কেউ চলে গেলে `"exit"` (left, right, up, pop)। মজার/চমকের মুহূর্তে সিনে `"stickers"` দাও: `[{"kind":"exclaim","over":"ugo","at":1.5,"dur":1.4}]` (kind: exclaim, question, heart, sweat, anger, idea, zzz, star, music, laugh, cry, fire, coin, check, cross, sparkle, অথবা `"emoji":"😱"`)। পাঞ্চলাইন থাকলে সিনে `"punch_zoom":{"at":"last_line","focus":"ক্যারেক্টারের-নাম"}` দাও। ভিডিওর ২-৩টা সিনের বেশি এই ইফেক্ট দিও না — বেশি হলে চোখে লাগে।
9. দরকার হলে সিনে `"bg_prompt"` দাও (শুধু ব্যাকগ্রাউন্ডের বর্ণনা, ইংরেজিতে, ক্যারেক্টার ছাড়া, যেমন `"a giant tree house"`)।
10. শেষ সিনে দর্শককে লাইক/সাবস্ক্রাইব বা কমেন্ট করতে বলো।

এই ফরম্যাট হুবহু মানো (উদাহরণ):
{"id":"ep02","format":"long","language":"hi","title":"...","title_en":"...","thumb_text":"2-3 WORDS","description":"...","tags":["..."],"seed":5,"narrator":{"gender":"male"},"characters":{"ugo":{"hair":"messy","hair_color":"#5a3a22","outfit":"fur","outfit_color":"#8b5a2b","gender":"male"}},"scenes":[{"bg":"forest","time":"day","camera":"zoom_in","mood":"wonder","popup":"WAIT WHAT?","narration":"...","chars":[{"name":"ugo","x":0.5,"emotion":"surprised","action":"shock"}]}]}
---
