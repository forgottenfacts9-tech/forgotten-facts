# Changelog / আপডেট নোট

## Audio upgrade (ambience + নতুন music layer)
- `scripts/ci-ambience.ts` (নতুন): set/fx দেখে ডাউনলোড ছাড়াই ৯ ধরনের ambience (বৃষ্টি, বাতাস, ঢেউ, আগুন, রাত, শহর, পানির নিচ, void, room tone) তৈরি করে।
- `scripts/ci-audio.ts`: প্রতি সিনে ambience bed যোগ হয় (gain 0.42; `SF_AMBIENCE=0` দিলে বন্ধ)। Felt Piano, Strings Swell ও Cinematic Pulse লেয়ার `renderMusicV2`-এ যোগ হয়েছে।
- `src/types/film.ts`: `MUSIC_MOOD_LABELS`-এ সব ৮টা mood (আগে ৪টা ছিল, তাই type-error ছিল)।
- `src/engine/audioEngine.ts`: ব্রাউজার প্রিভিউতে নরম detuned chord pad।

## storyKit v7 + 9:16 aspect
- `renderKit(scene, t, dur, aspect)`: `'9:16'` দিলে ৩০৪×৫৪০ ভার্টিক্যাল উইন্ডো তৈরি হয়, যা চরিত্রকে অনুসরণ করে; caption/villain/day লেখা সেই উইন্ডোর মাঝে বসে।
- `canvasRenderer` প্রজেক্টের `aspectRatio` অনুযায়ী নিজে aspect পাঠায় (cache key-তেও আছে)। `16:9` আউটপুট আগের সঙ্গে হুবহু এক।
- `codeGenerator` (Remotion কোড) এখনও ১৬:৯ স্টেজ + blurred cover ব্যবহার করে।

আগের আলাদা আলাদা আপডেট-নোটগুলো এক জায়গায় (পুরোনো থেকে নতুন ক্রমে নয়, বিষয় অনুযায়ী)।

## Forgotten Facts — SFX Update

### কী আপডেট হয়েছে
- Scene headline, subtext, story beat এবং StoryKit data থেকে স্বয়ংক্রিয় SFX category নির্বাচন।
- ২৪টি starter sound-design profile: cinematic impact, explosion, combat, door, thunder, transition, wind, vehicle, footsteps, clock, typing, heartbeat, notification, success, magic, ending, animal roar, water, fire, machine, action impact, paper reveal, crowd, horror sting।
- `audioEvents` দিয়ে একটি scene-এ একাধিক SFX এবং নির্দিষ্ট সময়/gain দেওয়া যায়।
- লাইসেন্স-অনুমোদিত WAV `public/audio/sfx/`-এ রাখলে CI soundtrack render সেটি ব্যবহার করবে; ফাইল না থাকলে procedural fallback তৈরি হবে।
- Background music, ambience, SFX, reverb ও limiter রাখা হয়েছে; speech/voiceover সম্পূর্ণ বন্ধ।
- পুরোনো `sfxCue` JSON compatibility রাখা হয়েছে।
- Studio preview ও browser export-এ scene text অনুযায়ী cue preview নির্বাচন যুক্ত হয়েছে।

### গুরুত্বপূর্ণ সীমাবদ্ধতা
এই ZIP-এ হাজার হাজার রেকর্ড করা SFX নেই। মূল ZIP-এ এমন অডিও লাইব্রেরি ছিল না, তাই লাইসেন্স ছাড়া বাইরের অডিও ঢোকানো হয়নি। চার ধরনের procedural sound family (boom/whoosh/tick/chime) দিয়ে fallback চলে। বাস্তব footsteps, animal, rain, crowd ইত্যাদি WAV যোগ করলে selector সেগুলোর নির্দিষ্ট ফাইল চালাতে পারবে।

### দ্রুত ব্যবহার
1. `public/audio/sfx/README.md` পড়ুন।
2. অনুমোদিত PCM WAV ফাইল যোগ করুন।
3. `src/engine/sfxSelector.ts`-এর সংশ্লিষ্ট entry-তে `file: 'audio/sfx/your-file.wav'` যোগ করুন।
4. GitHub Actions render চালান।

### যাচাই
- Film JSON এবং নতুন library JSON parse validation সফল।
- npm dependency install পরিবেশে timeout হওয়ায় TypeScript lint/build সম্পন্ন করা যায়নি।

### Gemini StoryKit Detailed JSON Update
- Gemini prompt ও JSON response schema-তে scene-level narrative/visual/camera/lighting/continuity details যোগ হয়েছে।
- প্রতিটি scene-এ 2–5টি পৃথক detailed clip চাওয়া হয়; clip-এ shot type, action, camera, lighting, composition, focus ও StoryKit fields থাকে।
- StoryKit template, cast, scale, band, day label, silent on-screen thought text এবং caption fields Gemini থেকে নেওয়া হয়।
- Scene ও clip-level SFX events-এ exact SFX_LIBRARY IDs বাধ্যতামূলক; clip timing scene timeline-এ offset করা হয়।
- একই detailed schema interactive app endpoint এবং CI script—দুই জায়গায় প্রয়োগ করা হয়েছে।


### Final integrated StoryKit production update
- Gemini generation now emits `short_film` JSON, separates AI editorial interpretation from creator-supplied personal perspective, retains detailed per-clip direction, and accepts up to 100 clips per scene.
- Renderer receives clip-level layout, theme, accent, camera movement, lighting and visual direction. Browser timeline preview changes SFX at clip boundaries and can play local licensed WAV assets when present.
- CI soundtrack supports clip-offset SFX events and looping ambience beds. Voice/dialogue/narration/TTS remain excluded.
- Mixkit downloader excludes crowd-talking/voice-containing audio and records licence/source/hash metadata. Raw WAVs are not bundled; CI fetches them when network access is available and keeps procedural fallback effects if not.
- Added strict pre-render JSON/policy-structure audit, final MP4 QC, StoryKit structural tests, approved-film archive rules and a complete Bengali production guideline.
- YouTube eligibility, source truth, rights, advertiser-friendliness and realistic AI disclosure still require creator verification; no automated audit can guarantee YPP approval.

---

## ZIP আপডেট — স্থির ক্যামেরা, Smooth Cut ও Day Progression

এই সংস্করণে JSON না বদলিয়েও renderer এবং AI-generated JSON pipeline-এ নিচের নিয়ম প্রয়োগ করা হয়েছে:

1. **Fixed camera:** সব scene/clip-এ `cameraZoom=static`, `cameraMove=locked_off`, `cameraAngle=eye_level` বাধ্যতামূলক। JSON-এ অন্য camera move থাকলেও export-এ তা প্রয়োগ হবে না।
2. **Smooth transitions:** clip-গুলোর default transition `cross_dissolve`; overlap কমপক্ষে 0.45s (প্রয়োজনে JSON-এ আরও বাড়ানো যাবে)।
3. **Day progression:** AI script prompt-এ `kitDay`-এর জন্য chronological day jump নির্দেশনা যোগ হয়েছে। একই continuous moment-এর clips একই দিন রাখতে পারবে; নতুন দিনে গেলে day label এগোবে। পুরোনো JSON-এর day value নিজে থেকে rewrite করা হয় না।
4. **Music:** এই ZIP-এ আলাদা licensed MP3 soundtrack ফাইল ছিল না। বিদ্যমান procedural music engine-ই scene-wise `musicMood` ও per-scene seed দিয়ে soundtrack তৈরি করে; এই প্যাচে নতুন বাহ্যিক music track যোগ করা হয়নি। সম্পূর্ণ নতুন বাস্তব MP3 track চাইলে সেগুলো আলাদা audio assets হিসেবে দিতে/যোগ করতে হবে।

`npm run build` এবং `npm run lint` দিয়ে যাচাই করুন।

---

## 9:16 Full-Screen Fix (বাংলা)

এই আপডেটে 9:16 Portrait ভিডিওর Preview এবং Export—দুটিতেই StoryKit-এর 16:9 artwork `cover` framing-এ দেখানো হয়। ফলে আগের মতো 16:9 দৃশ্যকে ছোট করে মাঝখানে বসিয়ে ওপর-নিচে বড় ফাঁকা জায়গা থাকে না।

### কী পরিবর্তন হয়েছে
- Canvas preview-তে 9:16 হলে StoryKit artwork frame-এর পুরো উচ্চতা পূরণ করে।
- Remotion/CI export-এ 9:16 হলে stage-টি output height অনুযায়ী বড় হয় এবং কেন্দ্র থেকে crop হয়।
- 16:9 landscape rendering আগের মতোই থাকে।
- Portrait crop-এ artwork-এর ডান-বাম প্রান্ত কাটা যেতে পারে; তাই চরিত্র ও জরুরি prop-গুলো JSON/StoryKit scene-এর কেন্দ্রের কাছাকাছি রাখুন।
- Export settings-এ Aspect Ratio `9:16` নির্বাচন করুন অথবা CI-তে `ASPECT_RATIO=9:16` দিন।

### Output dimensions
- 1080p portrait: 1080 × 1920
- 4K portrait: 2160 × 3840

### Validation
Source-level patch ও ZIP integrity পরীক্ষা করা হয়েছে। এই workspace-এ `node_modules` নেই এবং `vite/client` type definitions অনুপস্থিত, তাই সম্পূর্ণ TypeScript/build/render test চালানো যায়নি।

---

## StoryKit Final Production Status

This project contains the StoryKit silent-film workflow and automated pre-render audit. It does not provide YouTube monetization approval or replace human review.

### Required external setup
1. Add `GEMINI_API_KEY` to GitHub repository Actions secrets (one-time setup). Default text model is `gemini-3.8-flash`; fallback models are `gemini-3.6-flash` and `gemini-3.5-flash-lite`, subject to current project quota/availability.
2. Use a GitHub Actions runner with internet access and FFmpeg for runtime Mixkit downloads and final rendering.
3. Review Mixkit licence terms before using each downloaded asset; the downloader manifest records asset ids, hashes, URLs and download status.
4. Commit only approved/published project JSON into `films/archive/` for comparison.

### Important honesty notes
- The ZIP does not bundle raw Mixkit WAV assets; they are fetched at render time because raw stock audio redistribution is restricted.
- If asset download fails, the workflow can continue with synthesized fallback effects; check `public/audio/sfx/download-manifest.json` in the runner output if you need recorded assets.
- Crowd-talking/voice-containing sound assets are excluded to preserve the silent audio rule.
- AI-generated factual sources are suggestions until a human opens and verifies them.
- Camera, lighting and shot metadata are passed into the renderer, but new photorealistic backgrounds or completely new character animation cannot be created solely by text metadata; the current StoryKit asset library remains the source of visuals.

## Day One Films style pass
- Caption: huge bold rounded white card, punchline line in red, black outline, auto-fit width; day label big ("DAY 1.").
- Villain text: bold red glow; sits below the day label.
- Faces: big white eyes, dark eye-bags, sweat drop on strained faces. Red headband (`band: true`) restored.
- Idle breathing restored; camera stays locked; default framing is a medium shot (walking/group scenes stay wide).
- Clip transitions default to hard cuts / dip to black (`smoothClipTransitions: true` to re-enable cross-dissolve).
- New film: films/fear-an-animated-short-film.json (28 scenes x ~5 s, cards of 1-8 words).

## Storytelling pass (Day One Films structure)
- Captions/whispers keep their written case: white narration in sentence case, red lowercase whispers (`villain` text). Day label stays uppercase.
- New kit fields: `noChar: true` (card with no character) and `title: "PROOF"` (big title with red underline) for the outro card.
- New film films/proof-an-animated-short-film.json (26 scenes, 132 s). Structure to follow for every new film:
  1. Hook = status quo + the character's wound ("Every exam went the same." / "i'm just not smart.")
  2. One antagonist voice (red lowercase whispers) that escalates: excuse -> insult -> blocks the stairs -> shrinks to "...fine."
  3. Time shown by DAY counters + a silent montage (3 s scenes, no text).
  4. Rock bottom at the mirror, then a theme line ("not smart isn't who you are. It's what you never practiced.").
  5. Turn = an ACTION (tear the old paper, red headband on, "DAY 1"), not a feeling.
  6. Plant -> pay off: classroom/desk/mirror/headband/stairs all return; exam day = same room, same desk.
  7. Ending answers the hook, then a black title card with the moral.

## Character art pass
- Big round shaded head (x1.34, highlight + shadow), dark outline around every figure (`kout` filter), thicker body (hero thick 1.28).
- Captions default to the bottom so the large face is never covered; villain whispers are clamped inside the frame.
