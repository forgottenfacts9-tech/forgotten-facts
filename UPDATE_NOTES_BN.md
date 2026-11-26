# Forgotten Facts — SFX Update

## কী আপডেট হয়েছে
- Scene headline, subtext, story beat এবং StoryKit data থেকে স্বয়ংক্রিয় SFX category নির্বাচন।
- ২৪টি starter sound-design profile: cinematic impact, explosion, combat, door, thunder, transition, wind, vehicle, footsteps, clock, typing, heartbeat, notification, success, magic, ending, animal roar, water, fire, machine, action impact, paper reveal, crowd, horror sting।
- `audioEvents` দিয়ে একটি scene-এ একাধিক SFX এবং নির্দিষ্ট সময়/gain দেওয়া যায়।
- লাইসেন্স-অনুমোদিত WAV `public/audio/sfx/`-এ রাখলে CI soundtrack render সেটি ব্যবহার করবে; ফাইল না থাকলে procedural fallback তৈরি হবে।
- Background music, ambience, SFX, reverb ও limiter রাখা হয়েছে; speech/voiceover সম্পূর্ণ বন্ধ।
- পুরোনো `sfxCue` JSON compatibility রাখা হয়েছে।
- Studio preview ও browser export-এ scene text অনুযায়ী cue preview নির্বাচন যুক্ত হয়েছে।

## গুরুত্বপূর্ণ সীমাবদ্ধতা
এই ZIP-এ হাজার হাজার রেকর্ড করা SFX নেই। মূল ZIP-এ এমন অডিও লাইব্রেরি ছিল না, তাই লাইসেন্স ছাড়া বাইরের অডিও ঢোকানো হয়নি। চার ধরনের procedural sound family (boom/whoosh/tick/chime) দিয়ে fallback চলে। বাস্তব footsteps, animal, rain, crowd ইত্যাদি WAV যোগ করলে selector সেগুলোর নির্দিষ্ট ফাইল চালাতে পারবে।

## দ্রুত ব্যবহার
1. `public/audio/sfx/README.md` পড়ুন।
2. অনুমোদিত PCM WAV ফাইল যোগ করুন।
3. `src/engine/sfxSelector.ts`-এর সংশ্লিষ্ট entry-তে `file: 'audio/sfx/your-file.wav'` যোগ করুন।
4. GitHub Actions render চালান।

## যাচাই
- Film JSON এবং নতুন library JSON parse validation সফল।
- npm dependency install পরিবেশে timeout হওয়ায় TypeScript lint/build সম্পন্ন করা যায়নি।

## Gemini StoryKit Detailed JSON Update
- Gemini prompt ও JSON response schema-তে scene-level narrative/visual/camera/lighting/continuity details যোগ হয়েছে।
- প্রতিটি scene-এ 2–5টি পৃথক detailed clip চাওয়া হয়; clip-এ shot type, action, camera, lighting, composition, focus ও StoryKit fields থাকে।
- StoryKit template, cast, scale, band, day label, silent on-screen thought text এবং caption fields Gemini থেকে নেওয়া হয়।
- Scene ও clip-level SFX events-এ exact SFX_LIBRARY IDs বাধ্যতামূলক; clip timing scene timeline-এ offset করা হয়।
- একই detailed schema interactive app endpoint এবং CI script—দুই জায়গায় প্রয়োগ করা হয়েছে।


## Final integrated StoryKit production update
- Gemini generation now emits `short_film` JSON, separates AI editorial interpretation from creator-supplied personal perspective, retains detailed per-clip direction, and accepts up to 100 clips per scene.
- Renderer receives clip-level layout, theme, accent, camera movement, lighting and visual direction. Browser timeline preview changes SFX at clip boundaries and can play local licensed WAV assets when present.
- CI soundtrack supports clip-offset SFX events and looping ambience beds. Voice/dialogue/narration/TTS remain excluded.
- Mixkit downloader excludes crowd-talking/voice-containing audio and records licence/source/hash metadata. Raw WAVs are not bundled; CI fetches them when network access is available and keeps procedural fallback effects if not.
- Added strict pre-render JSON/policy-structure audit, final MP4 QC, StoryKit structural tests, approved-film archive rules and a complete Bengali production guideline.
- YouTube eligibility, source truth, rights, advertiser-friendliness and realistic AI disclosure still require creator verification; no automated audit can guarantee YPP approval.
