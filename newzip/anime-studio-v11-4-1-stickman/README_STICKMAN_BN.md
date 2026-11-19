# Anime Studio V11.4 — Stickman Story মোড 🎬

ইউটিউবের "Max cro / Angrow-g" ধাঁচের স্টিকম্যান 2D গল্পের ভিডিও বানানোর জন্য নতুন মোড। **GPU, Kaggle বা AI-ইমেজ কোটা লাগে না** — ক্যারেক্টার, ব্যাকগ্রাউন্ড, অ্যানিমেশন, ভয়েস, ক্যাপশন, মিউজিক সব কোড নিজেই বানায়। পুরোনো Anime মোড (`short/long/teaser` workflow) যেমন ছিল তেমনই আছে।

## যা যা পাবে
- ২০টা অ্যাকশন (হাঁটা, দৌড়, হাত নাড়া, ভাবা, হাসি, কান্না, লাফ, নাচ, ঘুষি, কাজ, খাওয়া, অজ্ঞান হওয়া...) আর ৬টা ইমোশন।
- ক্যারেক্টার-প্রতি আলাদা ভয়েস (ছেলে/মেয়ে/বুড়ো), মুখ নড়ে ভয়েসের আওয়াজ অনুযায়ী (লিপ-ফ্ল্যাপ)।
- ১৫ ধরনের ব্যাকগ্রাউন্ড × ৫ রকম সময় (দিন/সন্ধ্যা/রাত/ভোর/মেঘলা), আগুন, বৃষ্টি, বরফ, ঝলকানি।
- ক্যামেরা জুম/প্যান/কাঁপুনি, বড় পপ-আপ লেখা ("NO JOBS?!"), হিন্দি/বাংলা ক্যাপশন, মিউজিক ও সাউন্ড ইফেক্ট, থাম্বনেইল।
- লম্বা ভিডিও (১৬:৯) আর Shorts (৯:১৬)।

## ৩ ধাপে ভিডিও বানাও
1. **গল্প লেখাও:** `STICKMAN_PROMPT_BN.md` খুলে প্রম্পটটা Claude-কে দাও (টপিক বদলে)। যে JSON আসবে সেটা `story/stickman/ep02.json` নামে সেভ করো। (উদাহরণ: `story/stickman/ep01.json`)
2. **GitHub-এ আপলোড করো** (পুরো প্রজেক্ট রিপোতে পুশ করো)।
3. **Actions → "Stickman Story - Video" → Run workflow** → `episode` এ `ep02` লেখো।
   - প্রথমে `fast=true` দিয়ে দ্রুত প্রিভিউ দেখো (ছোট রেজোলিউশন)।
   - ঠিক থাকলে `fast=false` দিয়ে ফুল HD বানাও।
   - শেষে **Artifacts** থেকে `final.mp4` আর `thumbnail.jpg` নামাও।
   - YouTube-এ অটো আপলোড চাইলে আগের মতো `CLIENT_ID`, `CLIENT_SECRET`, `REFRESH_TOKEN` secrets দিয়ে `upload=true` করো (প্রথমে `private`)।

## ফোন/পিসিতে সরাসরি চালাতে (Termux সহ)
```bash
pip install numpy Pillow edge-tts
# ffmpeg আর Noto fonts লাগবে (Termux: pkg install ffmpeg)
python stickman/build_video.py --episode story/stickman/ep01.json --validate-only   # শুধু চেক
FAST=1 python stickman/build_video.py --episode story/stickman/ep01.json            # দ্রুত প্রিভিউ
python stickman/build_video.py --episode story/stickman/ep01.json                   # ফুল ভিডিও -> work/final.mp4
```
ইন্টারনেট না থাকলে ভয়েস হবে না (ভিডিও নিঃশব্দ সময়ে বানাবে ও warning দেবে)।

## JSON ফরম্যাট (সংক্ষেপে)
| জায়গা | মান |
|---|---|
| `format` | `long` (1920×1080) / `short` (1080×1920) |
| `language` | `hi`, `bn` (ভারত), `bn-BD` (বাংলাদেশ), `en` |
| `characters.<নাম>` | `hair`, `hair_color`, `outfit`, `outfit_color`, `head_color`, `beard`, `glasses`, `limb_style` (stick/skin), ভয়েসের জন্য `gender` / `voice` / `rate` / `pitch` |
| scene `bg` | field forest village prehistoric jungle desert egypt city castle snow beach mountain room cave space |
| scene `time` | day sunset night dawn gloomy |
| scene `camera` | static zoom_in zoom_out pan_left pan_right shake |
| scene `mood` | calm warm sad tense wonder action (মিউজিক বদলায়) |
| scene `narration` / `lines` | একজন বললে `narration` (+`speaker`), কথোপকথন হলে `lines: [{speaker, text}]` |
| scene `popup` | বড় হলুদ লেখা, `popup_at`, `popup_dur` |
| scene `objects` | `{type: campfire/rock/bush/tree/house/sign/bone/treasure, x}` |
| scene `fx` | rain snow sparkle dark |
| scene `sfx` | `"pop"` অথবা `["thud", {"kind":"win","at":1.2}]` |
| scene `transition` | fade / flash |
| scene `bg_image` | নিজের ব্যাকগ্রাউন্ড ছবির পাথ (AI ব্যাকগ্রাউন্ড অটো — নিচের অংশ দেখো) |
| `chars[]` | `name x to_x action emotion prop face scale depth` |

ক্যারেক্টার যখন কথা বলে তখন `action` না দিলে নিজে থেকেই `talk` হয়; `to_x` দিলে হেঁটে যায়।

## 🖼️ AI ব্যাকগ্রাউন্ড — অটোমেটিক (V11.4)
পুরোনো Anime মোডের Kaggle মডেল (SDXL) দিয়ে প্রতি সিনের **ক্যারেক্টার ছাড়া** ব্যাকগ্রাউন্ড বানায়। শুধু ব্যাকগ্রাউন্ডের প্রম্পট যায়, তাই খরচ কম আর স্টাইল সব সিনে এক থাকে।

**চালাতে:** Actions → "Stickman Story - Video" → `ai_bg = true`। (আগের মতোই `KAGGLE_USERNAME` আর `KAGGLE_API_TOKEN` secrets লাগবে।)
- ছবি `story/stickman/<id>/bg/scene_01.png …` নামে রিপোতে সেভ হয়; **পরের রেন্ডারে আর Kaggle লাগে না।**
- একই `bg` + `time` এর সিনগুলো একটাই ছবি শেয়ার করে (সস্তা)।
- নতুন করে বানাতে `regen_bg = true`।
- Kaggle ফেল করলে ভিডিও থামে না — আঁকা ব্যাকগ্রাউন্ড দিয়ে বানিয়ে ফেলে (লগে ⚠️ দেখাবে)।
- `bg_image` লেখার দরকার নেই, `bg/scene_NN.png` থাকলেই নিজে থেকে ধরে।

**কাস্টমাইজ (JSON-এ):**
| ফিল্ড | কাজ |
|---|---|
| `bg_style` (এপিসোড) | পুরো এপিসোডের আর্ট-স্টাইল বদলায় |
| `bg_prompt` (সিন) | ওই সিনের ব্যাকগ্রাউন্ডে বাড়তি বর্ণনা, যেমন `"a giant tree house"` |
| `bg_image: false` (সিন) | ওই সিনে আঁকা ব্যাকগ্রাউন্ডই রাখো |
| `bg_image: "path"` (সিন) | নিজের ছবি ব্যবহার করো |
| `ai_bg: false` (এপিসোড) | পুরো ফিচার বন্ধ |

শুধু প্রম্পট চাইলে (Gemini/Leonardo-তে হাতে বানাতে): `python tools/prepare_stickman_bgs.py story/stickman/ep02.json --list`

## 🎬 আরও প্রাণবন্ত মুভমেন্ট (V11.4)
সব ফিল্ডই ঐচ্ছিক। উদাহরণ: `story/stickman/demo_motion.json`।

**ক্যারেক্টার ঢোকা-বেরোনো + squash-stretch** (`chars[]`-এর ভেতরে)
| ফিল্ড | মান |
|---|---|
| `enter` | `left` / `right` (হেঁটে ঢোকে), `drop` (ওপর থেকে পড়ে, মাটিতে চ্যাপ্টা হয়), `pop` (স্প্রিং-এর মতো ফুটে ওঠে) |
| `enter_at`, `enter_dur` | কখন (সেকেন্ড) ও কতক্ষণ ধরে ঢুকবে (ডিফল্ট ০ / ০.৭) |
| `exit` | `left` / `right` (দৌড়ে বেরোয়), `up` (ওপরে উড়ে যায়), `pop` (মিলিয়ে যায়) |
| `exit_at`, `exit_dur` | ডিফল্ট: সিনের শেষে |
| `squash` | `0` দিলে অটো squash-stretch বন্ধ, `1.5` দিলে আরও জোরালো (লাফ, ধাক্কা, নাচ, হাসি, কথার জোরে নিজে থেকেই হয়) |

**পাঞ্চলাইনে জুম** (সিনে): `"punch_zoom": {"at": "last_line", "zoom": 1.3, "focus": "ugo"}`
- `at`: সেকেন্ড, `"popup"`, অথবা `"last_line"` (শেষ সংলাপের শুরুতে)। `focus`: ক্যারেক্টারের নাম বা `[x, y]`। `hold`: কতক্ষণ ধরে রাখবে।
- জুমের সাথে হালকা কাঁপুনি ও "thud" সাউন্ড আসে (`punch_sfx: false` দিয়ে বন্ধ)।
- `popup` আছে এমন সিনে হালকা জুম নিজে থেকেই হয়; বন্ধ করতে `"punch_zoom": false`।

**Parallax (তিন স্তর)**: পেছনের ছবি সবচেয়ে ধীরে, অবজেক্ট মাঝারি, সামনের ঘাস/পাথরের সিলুয়েট সবচেয়ে দ্রুত সরে। ডিফল্ট চালু (হালকা ড্রিফট), `pan_left/pan_right` সিনে স্পষ্ট দেখা যায়।
- `"parallax": false` (সিন বা এপিসোড) বন্ধ করে, `"parallax": 2` জোরালো, `"parallax_dir": -1` উল্টো দিকে।
- সামনের সিলুয়েটের রং ব্যাকগ্রাউন্ডের মাটি থেকে নেওয়া হয়, তাই AI ছবির সাথেও মানায়।

**ইমোজি ও স্টিকার পপ-আপ** (সিনে): `"stickers": [{"kind": "exclaim", "over": "ugo", "at": 1.5, "dur": 1.4}]`
- `kind` (কোডে আঁকা, কপিরাইট-মুক্ত): `exclaim question heart sweat anger idea zzz star music laugh cry fire coin check cross sparkle`
- অথবা `"emoji": "😱"` (Noto Color Emoji ফন্ট লাগে — workflow-তে আছে; ফন্ট না থাকলে পরিচিত ইমোজি `kind`-এ বদলে যায়)।
- `over: "নাম"` দিলে ক্যারেক্টারের মাথার ওপর বসে, নইলে `x`, `y` (০–১)। `anim`: `pop` `bounce` `shake` `float`। `size` (ডিফল্ট 0.15)। প্রতিটার সাথে "pop" সাউন্ড বাজে (`sfx: false` বন্ধ করে)।

## সীমাবদ্ধতা (সৎভাবে)
- ক্যারেক্টার কোড দিয়ে আঁকা সিম্পল স্টিকম্যান; রেফারেন্স ভিডিওর মতো ডিটেইলড নয় (সেটা কাটআউট-অ্যানিমেশন আপগ্রেডের কাজ)। AI ব্যাকগ্রাউন্ড চালু করলে পেছনটা অনেক রিচ হয়।\n- AI ব্যাকগ্রাউন্ডের Kaggle অংশ এখানে (GPU/ইন্টারনেট ছাড়া পরিবেশে) চালিয়ে দেখা যায়নি — স্ক্রিপ্ট ও workflow-এর সিনট্যাক্স ও প্রম্পট-তৈরির অংশ টেস্ট করা, কিন্তু প্রথমবার `ai_bg=true` চালিয়ে লগ দেখে নিও। ব্যাকগ্রাউন্ডে ছবি মাটির রেখা ঠিক জায়গায় না এলে `bg_prompt` দিয়ে ঠিক করো।
- ভয়েস `edge-tts` (ফ্রি, ইন্টারনেট লাগে)। হিন্দি/বাংলার ভয়েস ভালো, তবে ElevenLabs-এর মতো আবেগী নয়।
- ১০ মিনিটের ভিডিও রেন্ডার হতে GitHub Actions-এ সাধারণত ২০-৪০ মিনিট লাগে।
- ইউটিউবে ভাইরাল হওয়া নির্ভর করে গল্প, হুক ও থাম্বনেইলের ওপর — টুল শুধু প্রোডাকশন সহজ করে।
