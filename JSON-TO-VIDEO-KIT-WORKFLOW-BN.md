# JSON থেকে সরাসরি ভিডিও (Kit + Kit Sound)

Workflow: **Actions → "DayOne Studio - JSON to Video (Kit + Kit Sound)" → Run workflow**

Gemini, TTS, Kaggle কিছু লাগে না। শুধু film JSON দিলেই MP4 হয়।

## কীভাবে চলে
1. **JSON** — repo-র কোনো `films/*.json` (`film_file`) অথবা পুরো JSON paste (`film_json`, paste করলে commit করতে হয় না)।
2. **Kit check** — প্রতিটি `set / pose / face / prop / fx / character` নাম kit-এ আছে কিনা দেখে। ভুল নাম থাকলে render শুরুর আগেই থামে এবং কাছাকাছি নাম বলে দেয় (`forrest` → `forest`)। না থামালে renderer চুপচাপ bedroom/stand দেখাত, সেটাই "background/character মিলছে না" সমস্যা।
3. **Kit থেকে sound** (`src/engine/kitSfx.ts`) — JSON-এ sound লিখতে হয় না। kit-এর নাম থেকে sound ঠিক হয়:

| Kit অংশ | Sound |
|---|---|
| `pose` walk/run/sprint/jog/climb/trudge/sneak/limp... | footstep, gait-এর গতির সাথে ঠিক মিলিয়ে (walk = প্রতি 0.35s) |
| `pose` punch/kick/stomp/lift/jump | hit/thud/clank, animation-এর peak-এ |
| `pose` typing/writing | key tap / pencil loop |
| `pose` victory/cheer/cower/sit_phone... | chime / sting / phone ping |
| `set` forest/field/park/graveyard/server_room/lab... | ambience bed (পাখি / ঝিঁঝিঁ / machine hum) |
| `fx` rain/lightning/shockwave/speed/glitch/heartbeat/confetti... | rain loop / thunder / impact / whoosh / key-glitch / heartbeat / chime |
| `prop` phone/book/trophy/key | ping / পাতা / chime / clank |
| `face` scared / surprised | heartbeat / hit |

   - JSON-এ নিজে `audioEvents` লিখলে সেটাই চলে, kit sound তখন ওই scene-এ বসে না।
   - `sfxCue: "boom"` ইত্যাদি থাকলে সেটা kit sound-এর উপরে accent হিসেবে থাকে।
   - clip-এর নিজের `kit` থাকলে প্রতিটি clip আলাদা sound পায়।
   - Recorded ambience (rain/birds/crickets/machine) Mixkit থেকে runner-এ download হয়। download না হলে ওই ambience বাদ যায়, বারবার-চলা fake sound বসে না। footstep/thud/key tap/heartbeat কোড থেকে বানানো, download লাগে না।
4. **Render** — Remotion দিয়ে MP4, তারপর ffprobe QC।

## Run শেষে যা পাবেন
Artifact `json-kit-video`:
- `json-kit-video.mp4`
- `sfx-plan.md / sfx-plan.json` — কোন scene-এ কোন kit অংশ থেকে কোন sound বসেছে (Job Summary-তেও দেখা যায়)
- `kit-validation.json`

## Inputs
- `kit_sound`: `kit` (default) বা `off` (শুধু music + JSON-এর audioEvents)
- `aspect_ratio`: project-default / 9:16 / 16:9
- `resolution`: 1080p / 4k
- `music_mood`: project-default অথবা চারটির একটি

## Local-এ চেক
```bash
npm run test:storykit
npx tsx scripts/ci-kit-validate.ts films/my-film.json
npx tsx scripts/ci-audio.ts --film films/my-film.json --public-dir .remotion-ci/public && cat out/sfx-plan.md
```


## Cinematic Director Upgrade

`short_film` JSON-এর জন্য Camera Move, Camera Angle, Shot Type, Lighting, Composition, Focus, Layout ও Scene-wise Music Mood অনুপস্থিত থাকলে স্বয়ংক্রিয়ভাবে পূরণ হবে। Manual JSON direction থাকলে সেটি অগ্রাধিকার পাবে। Scene-wise generated music-এর মধ্যে 1.35s crossfade থাকবে। বিস্তারিত ও সীমাবদ্ধতা: `CINEMATIC-DIRECTOR-UPGRADE-BN.md`।


## আপডেট: গতি, ক্যাশ, মুড ও ক্লিপ টাইমলাইন

- JSON-এর `clips` array-তে যতগুলো clip দেওয়া হবে, ঠিক ততগুলোই render হবে; ৩টি clip বাধ্যতামূলক নয়।
- প্রতিটি clip-এর `durationSec` এখন সরাসরি timeline duration নির্ধারণ করে। ২.৪ সেকেন্ডের clip ২.৪ সেকেন্ডই থাকবে; parent scene duration দিয়ে আর proportional করে ছোট-বড় করা হবে না।
- `transition: "cross_dissolve"` এবং `transitionOverlapSec` দিয়ে clip/scene-এর মধ্যে smooth overlap নিয়ন্ত্রণ করা যায়। 0.25–0.45s সাধারণত ভালো; দ্রুত action-এ কম overlap ব্যবহার করুন।
- প্রতিটি scene-এ আলাদা `musicMood` দেওয়া যায়। Mood options: `melancholic_am`, `hopeful_c`, `tense_dm`, `zen_pentatonic`, `motivational_pulse`, `epic_orchestral`, `emotional_build`, `dark_ambient`।
- GitHub Actions-এ npm packages, Remotion browser, downloaded SFX এবং deterministic soundtrack cache করা হয়। একই film JSON ও audio engine অপরিবর্তিত থাকলে soundtrack পুনরায় generate হবে না।
- Remotion render concurrency 2 করা হয়েছে; GitHub-hosted 2-core runner-এ এটি memory/speed-এর ভারসাম্য রাখে।

উদাহরণ clip:
```json
{"durationSec":4.2,"transition":"cross_dissolve","transitionOverlapSec":0.35,"kit":{"set":"desk","pose":"writing"},"action":"Writes one line, pauses, then continues."}
```
