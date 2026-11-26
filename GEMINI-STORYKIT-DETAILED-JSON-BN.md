# Gemini → StoryKit: সম্পূর্ণ ডিটেইলড JSON

এই আপডেটে Gemini generation prompt ও structured response schema বিস্তৃত করা হয়েছে। App-এর `/api/generate-film` এবং GitHub Actions-এর `scripts/ci-ai-script.ts`—দুই জায়গাতেই একই ধরনের detailed scene/clip JSON চাওয়া হয়।

## প্রতিটি Scene-এ
- `storyBeat`, `visualDescription`, `locationDetail`, `atmosphere`
- `lighting`, `cameraAngle`, `cameraMove`, `continuityNotes`
- headline, highlightWord, subtext, duration, transition, zoom, theme
- StoryKit-এর template, set, pose, face, FX, prop, character, position, flip, scale, band, cast, day, villain text, caption ও caption position
- Scene-level `audioEvents`

## প্রতিটি Scene-এর ভিতরে 2–5টি Clip
প্রতিটি clip-এ duration, shot type, visual description, action, camera angle/move, lighting, composition, focus, zoom, transition, সম্পূর্ণ StoryKit selection এবং clip-level audio events চাওয়া হয়। Clip audio events scene timeline-এ offset করে `FilmScene.audioEvents`-এ একত্র করা হয়, যাতে বর্তমান CI audio mixer সেগুলো ব্যবহার করতে পারে।

## SFX ID যাচাই
Gemini-কে `soundId` হিসেবে শুধু `src/engine/sfxSelector.ts`-এর `SFX_LIBRARY`-তে থাকা exact ID ব্যবহার করতে বলা হয়। অজানা ID বাদ দেওয়া হয়, যাতে ভুল sound ID দিয়ে audio mix নষ্ট না হয়।

## সীমাবদ্ধতা
StoryKit বর্তমানে নির্দিষ্ট vector set/pose/face/FX/prop render করে। `visualDescription`, `lighting`, `cameraAngle`, `composition` ইত্যাদি বিস্তারিত JSON-এ সংরক্ষিত director notes; এগুলো নিজে থেকে নতুন photorealistic background বা artwork তৈরি করে না। বাস্তব render-এ বর্তমানে সরাসরি প্রয়োগ হয় StoryKit-এর supported set/pose/face/FX/prop/cast, clip duration, zoom এবং transition।


## StoryKit audio policy
StoryKit is a silent cinematic format: it does not generate or play speech, dialogue, narration, voiceover, or TTS. The soundtrack contains background music, environmental ambience, and scene/clip sound effects only.


## Strict Mode: মাস-প্রোডাক্ট / টেমপ্লেট কনটেন্ট বন্ধ + সম্পূর্ণ ডিটেইলড JSON

নতুন ফাইল: `src/engine/geminiStrictPolicy.ts` (App `server.ts` ও CI `scripts/ci-ai-script.ts` দুটোই ব্যবহার করে)।

### ১) Gemini-কে কী বলা হয়
- System instruction ও prompt-এ নিষিদ্ধ তালিকা: topic-শব্দ বদলানো generic টেমপ্লেট, stock arc (ঘুম থেকে ওঠা → সংগ্রাম → সাফল্য), ক্লিশে ("never give up" ইত্যাদি), একই রকম scene/clip/headline, filler clip, বানানো fact/statistics/ব্যক্তিগত গল্প, speech/narration।
- বাধ্যতামূলক: topic-নির্দিষ্ট premise, non-obvious insight, কমপক্ষে ৩টি topic-নির্দিষ্ট উপাদান, পূর্ণ storyArc, concrete viewerValue।
- নতুন বাধ্যতামূলক JSON ফিল্ড `uniquenessProof`: `uniqueHook`, `whyNotGenericTemplate`, `topicSpecificElements`, `patternsAvoided`, `couldBeReusedForAnyTopic` (অবশ্যই `false`), `humanEditorialActionsRequired`।

### ২) Output-এর পর কঠোর যাচাই (hard gate)
`validateStrictFilmJson()` নিচের সব যাচাই করে:
- প্রতিটি ফিল্ডের ন্যূনতম দৈর্ঘ্য (খালি, placeholder, "TBD", "etc." বাতিল)
- scene সংখ্যা ঠিক অনুরোধ অনুযায়ী; প্রতি scene-এ ন্যূনতম ২টি clip; সব `kit*` ফিল্ড উপস্থিত
- দুই scene-এর storyBeat অতি-মিল (overlap ≥ 55%), headline পুনরাবৃত্তি, clip action পুনরাবৃত্তি, পরপর একই layout
- ক্লিশে বাক্য, speech/narration/voiceover উল্লেখ বা voice-সম্পর্কিত key
- `historical_case` ফরম্যাটে অন্তত ১টি https `sourceNotes`
- `uniquenessProof` সম্পূর্ণ ও `couldBeReusedForAnyTopic === false`

ব্যর্থ হলে সব সমস্যা Gemini-কে পাঠিয়ে সর্বোচ্চ ২ বার repair করানো হয় (`STRICT_LIMITS.maxRepairAttempts`)। তারপরও ব্যর্থ হলে:
- App: HTTP `422` + সমস্যার তালিকা
- CI: `exit 2` (workflow ব্যর্থ, কোনো ভিডিও render হয় না)

### ৩) নিজের পুরনো ভিডিওর সঙ্গে মিল
`films/archive`-এর approved ফিল্মের সঙ্গে text overlap ≥ 32% হলে reject (App: `409`, CI: `exit 3`)। শুধু ম্যানুয়াল রিভিউয়ের পর `ALLOW_SIMILAR_FILMS=1` দিয়ে পার করা যাবে।

### ৪) থ্রেশহোল্ড বদলাতে
সব সংখ্যা `STRICT_LIMITS`-এ এক জায়গায়। কঠোরতা বাড়াতে/কমাতে শুধু সেখানে বদলান।

### সীমাবদ্ধতা (সৎ কথা)
- এটি editorial/production self-check। YouTube-এর ব্যক্তিগত রিভিউ সিদ্ধান্ত অনুমান বা নিশ্চিত করা যায় না।
- `uniquenessProof` Gemini-র নিজের ঘোষণা; তাই `humanEditorialActionsRequired` অনুযায়ী প্রকাশের আগে মানুষের রিভিউ, fact-check ও নিজস্ব সংযোজন জরুরি।
- একই channel থেকে একই ধাঁচে অনেক ভিডিও বের করলে (শুধু topic বদলে) validator সেটা পুরোপুরি ধরতে পারে না। প্রতিটি ভিডিওতে আসল সম্পাদকীয় কাজ আপনাকেই যোগ করতে হবে।
