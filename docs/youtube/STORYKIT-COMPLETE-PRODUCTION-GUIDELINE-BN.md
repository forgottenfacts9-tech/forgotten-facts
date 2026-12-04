# StoryKit — সম্পূর্ণ Production & YouTube Readiness Guideline

## স্থায়ী Creative Identity
- একই locked main character (`hero`), `cinema_noir` base art theme, character design, animation identity, rendering quality এবং editing identity বজায় থাকবে। Gemini/Workflow UI থেকে character বা art theme ঘোরানো যাবে না।
- 16:9 ও 9:16 output সমর্থিত; 9:16-এ portrait composition/crop পরীক্ষা করতে হবে।
- Intro/outro বা recurring branding একই থাকতে পারে; গল্পের মূল বিষয়বস্তু যেন প্রতিটি ভিডিওতে স্বতন্ত্র হয়।

## স্থায়ী Audio Rule (অপরিবর্তনীয়)
- শুধু background music, non-verbal ambience এবং scene/clip অনুযায়ী sound effects।
- কোনো voiceover, narration, dialogue, spoken words, TTS, voice track বা intelligible crowd speech নয়।
- Ambience loop event-এ `durationSec` ও `loop: true` ব্যবহার করা যায়।

## Gemini JSON Contract
প্রজেক্ট-স্তরে: `title`, `storyPremise`, `centralInsight`, `editorialPerspective`, `viewerValue`, `storyArc`, `sourceNotes`, `aspectRatio`, `style: short_film`, `musicMood`, `scenes`।

প্রতিটি scene-এ: StoryKit `kit`, `storyBeat`, `visualDescription`, `locationDetail`, `atmosphere`, `lighting`, `cameraAngle`, `cameraMove`, `continuityNotes`, `durationSec`, `headline`, `subtext`, `transition`, `audioEvents`, `clips`।

প্রতিটি clip-এ: `durationSec`, `shotType`, `visualDescription`, `action`, `cameraAngle`, `cameraMove`, `lighting`, `composition`, `focus`, `cameraZoom`, `transition`, `kit` selection এবং `audioEvents`। প্রয়োজন অনুযায়ী প্রতি scene-এ বহু clip রাখা যায়; importer সর্বোচ্চ 100 clip গ্রহণ করে, renderer clip duration parent scene-এর timeline-এ proportional fit করে।

`creatorPerspective` কেবল ব্যবহারকারীর দেওয়া `PERSONAL_ANGLE` থেকে পূরণ হবে। Gemini-র নিজস্ব বিশ্লেষণ `editorialPerspective`-এ থাকবে; AI-লেখা বিশ্লেষণকে নির্মাতার ব্যক্তিগত অভিজ্ঞতা বলে দাবি করা যাবে না।

## Rendering & Audio
- Renderer clip-level kit, layout, accent, visual theme, camera zoom, pan/track/tilt/push/pull movement এবং lighting mood overlay প্রয়োগ করে।
- `cameraAngle`, `shotType`, `composition`, `focus`, `visualDescription` JSON-এ retained direction; সব নির্দেশনা স্বয়ংক্রিয়ভাবে নতুন artwork তৈরি করে না। বর্তমানে visual asset StoryKit-এর built-in sets/poses/faces/props/FX থেকেই আসে।
- CI soundtrack-এ procedural score + available recorded WAV SFX + deterministic fallback cues মিশে একটিমাত্র soundtrack তৈরি হয়।
- Mixkit asset build-time-এ download হয়; raw audio files ZIP-এ পুনর্বিতরণ করা হয় না। লাইসেন্স শর্ত এবং source manifest সংরক্ষণ করুন। Speech-containing/crowd-talking assets ব্যবহার করা যাবে না। বর্তমানে runtime fetch list-এ footsteps, rain, crickets, forest/birds এবং technology ambience আছে; অন্য animal/crowd categories-এর জন্য যাচাইকৃত non-verbal asset list যোগ করতে হবে।

## Originality & Policy Preflight
- `storyPremise`, `centralInsight`, `editorialPerspective`, `viewerValue`, complete story arc যাচাই করুন।
- Scene/clip specificity, repeated story beats, headline/action repetition, approved-film overlap পরীক্ষা করুন।
- historical/scientific factual claims-এর sourceNotes-এ claim, source title ও HTTPS URL দিন; প্রতিটি source মানুষ খুলে যাচাই করবেন। AI-generated source URL-কে verified ধরে নেওয়া যাবে না।
- reused footage/assets, copyright/licence, advertiser-friendly context, thumbnail/title/description এবং realistic synthetic-media disclosure মানুষকে যাচাই করতে হবে।
- `scripts/ci-policy-audit.mjs <film.json>` pre-render JSON checks চালায়; এটি YouTube reviewer বা monetization predictor নয়।
- YouTube policy বদলাতে পারে; প্রকাশের আগে YouTube Studio Earn এবং official current policy মিলিয়ে নিন।

## Previous-film archive
শুধু creator-approved বা published project JSON `films/archive/`-এ commit করুন। Gemini-generated drafts archive-এ auto-add হয় না। Similarity score কেবল approximate text overlap; public YouTube-wide search নয়।

## Final QC
- `npm run test:storykit`
- `npm run lint`
- `npm run build`
- `node scripts/ci-policy-audit.mjs films/<project>.json`
- final MP4-এ H.264 video, audio stream, duration, aspect ratio, full decode এবং শুনে/দেখে human QC করুন।
- YouTube upload-এ title, description, thumbnail, audience setting এবং required synthetic-content disclosure manually complete করুন।

## Limitations
কোনো automated system YouTube monetization নিশ্চিত করতে পারে না। Gemini API key, internet access for licensed asset download, and GitHub Actions secrets are external requirements. StoryKit's current renderer uses its existing vector/set/pose asset system; detailed text prompts alone do not generate photorealistic/new backgrounds or fully new animation artwork.
