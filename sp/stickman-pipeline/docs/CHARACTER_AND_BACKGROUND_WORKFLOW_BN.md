# আপনার ক্যারেক্টার ও Kaggle ব্যাকগ্রাউন্ড workflow

## ক্যারেক্টার ব্যবহার

`assets/character-sheet-reference.png` হলো আপনার দেওয়া master character sheet। `assets/characters/`-এর reference crop-গুলো রেফারেন্স হিসেবে রাখা হয়েছে; ভিডিওতে চরিত্রগুলো এই ছবির flattened crop দিয়ে নয়, SVG articulated rig দিয়ে আঁকা হয়। এতে স্ক্রিপ্টের pose, হাঁটা, হাতের নড়াচড়া ও মুখের expression চালানো যায় এবং চরিত্রের visual identity scene জুড়ে একই থাকে।

প্রতিটি চরিত্র `scripts/short.json` বা `scripts/long.json`-এর `actors` array-তে দিন। `characterType` দিয়ে ধরন নির্ধারণ করুন:

- `modern_narrator` — আধুনিক narrator/guide-এর পোশাক
- `ancient_human` — প্রাচীন মানব
- `cave_man` — cave man, গাঢ় পোশাক ও headband
- `hunter` — hunter, strap/headband ও spear
- `dangerous_animal` — reference sheet-এর saber-toothed dangerous animal
- `old_man` — ধূসর চুল ও দাড়ি
- `boy` — ছেলে
- `girl` — লম্বা চুলসহ মেয়ে

`dangerous_animal`-এর চারটি পা, শরীর ও লেজের আলাদা animation আছে। তার `actorBeats`-এ `walk`, `run`, `jump`, `attack` বা `fight` দিন; `mocap` ব্যবহার করলে `clip` হিসেবে `walk` বা `run` দিন। উদাহরণ: `{"action":"run","dur":3}`।

```json
{
  "characters": ["tiger"],
  "actorBeats": {
    "tiger": [
      {"action":"run", "dur":3},
      {"action":"attack", "dur":0.6}
    ]
  }
}
```

উদাহরণ:

```json
"actors": [
  {"id":"guide", "x":1280, "scale":1, "characterType":"modern_narrator"},
  {"id":"hunter", "x":700, "scale":1, "characterType":"hunter"},
  {"id":"tiger", "x":980, "scale":1.05, "characterType":"dangerous_animal"}
]
```

কোনো `characterType` না দিলে actor ID (যেমন `guide`, `hunter`, `old_man`, `girl`, `animal`) দেখে type অনুমান করা হয়; অন্যথায় `ancient_human` ব্যবহৃত হয়। প্রতি scene-এ `characters` বা `continuity.character_ids` দিয়ে কোন cast দেখা যাবে তা ঠিক করুন।

## স্ক্রিপ্ট অনুযায়ী Kaggle background

Kaggle notebook render চলার সময় `ENABLE_AI_BACKGROUNDS=1` থাকে। CUDA GPU পাওয়া গেলে `tools/generate_ai_backgrounds.py` প্রতিটি script scene-এর জন্য আলাদা 16:9 illustrated background তৈরি করে `assets/generated/scene_000.png`-এর মতো নামে রাখে; composition builder সেই ছবিকে সংশ্লিষ্ট scene-এর পেছনে বসায়। চরিত্রগুলো SVG rig থেকে আলাদা layer-এ থাকে, তাই background model চরিত্রের চেহারা বদলায় না।

সবচেয়ে নির্ভুল scene matching-এর জন্য প্রতিটি scene-এ ইংরেজিতে `visual_prompt` দিন—এতে স্থান, সময়, দৃশ্যমান স্থাপনা/বস্তু ও composition লিখুন; চরিত্র বা লেখা background-এ চাইলে না উল্লেখ করাই ভালো। যেমন:

```json
{
  "environment":"ancient_village",
  "visual_prompt":"A heavy wooden cart with solid wooden wheels beside mud-brick huts at sunrise; open foreground, no people.",
  "narration":"..."
}
```

`visual_prompt` না থাকলে generator `environment`, `caption`, narration, props, script title-সহ উপলব্ধ scene fields থেকে fallback prompt বানায়। একই scene-এর script/prompt/model/settings বদলালে পুরোনো AI image fingerprint মেলে না এবং নতুন image তৈরি হয়। Kaggle-এ GPU/dependency না থাকলে AI image stage skip হতে পারে; vector fallback `visual_prompt`-কে ছবি বানায় না, তাই renderer এখন warning দেয়। Wheel/cart-এর মতো জরুরি evidence-এর জন্য scene `props`-এ supported SVG object-ও দিন।

### বাসস্থানের style ও shot composition

প্রতি scene-এ `habitation` দিয়ে স্থাপত্য নির্বাচন করুন। prompt catalog `tools/generate_ai_backgrounds.py`-এর `HABITATION_PROMPTS`-এ আছে: যেমন `nomadic_camp`, `early_village`, `jericho_settlement`, `mesopotamian_city`, `uruk`, `indus_city`, `indus_grid`, `indus_drainage`, `lothal_port`, `fortified_city` ও `abandoned_city`। নতুন নাম দিলে সেটি সরাসরি prompt text হিসেবে যোগ হবে; পুনর্ব্যবহারযোগ্য style হলে catalog-এ নির্দিষ্ট বর্ণনা যোগ করুন।

`composition.shot`-এর মান `establishing`, `wide_action`, `medium_action`, `close_detail` বা `interior` হতে পারে। এটি AI background prompt-এ স্থাপত্যের দূরত্ব ও foreground ফাঁকা রাখার নির্দেশ যোগ করে। `composition.actor_positions`-এ visible actor-এর `x`, `y` (1920×1080 canvas pixel) ও `scale` দিয়ে character-কে ওই shot-এ বসান। `camera`-এর pan/tracking/push-in এখন পুরো scene জুড়ে চলে; `overhead`-এর অনুভূতি AI background-এর top-down visual prompt দিয়েও নির্দিষ্ট করুন—2D camera transform নিজে perspective বদলায় না। নিচের উদাহরণে Jericho-ধাঁচের প্রাচীর/টাওয়ার পেছনে থাকে, আর hero সামনের খোলা জায়গায় হাঁটে:

```json
{
  "environment": "ancient_village",
  "habitation": "jericho_settlement",
  "composition": {
    "shot": "establishing",
    "habitation_depth": "midground",
    "actor_positions": {"hero": {"x": 1230, "y": 640, "scale": 0.74}}
  },
  "characters": ["hero"],
  "actorBeats": {
    "hero": [{"action":"walk", "dur":2, "distance":82, "direction":"right"}]
  },
  "visual_prompt": "Stone tower and wall visible beyond the settlement path; leave clear foreground."
}
```

`walk`, `run`, `sprint`, `march`, `sneak`, `shuffle`, `carry`, `haul` ও `flee`-এর gait animation actor-এর type অনুযায়ী চলে এবং `distance` পিক্সেল ধরে scene-এ translate হয়; `direction` হবে `left` বা `right`। Mocap walk/run শেষ হলে pose neutral-এ settle করে; `dangerous_animal`-এর চার পা/লেজও gait শেষে neutral হয়। Face pose-এ eye/brow state এবং `blink` beat render হয়। Supported prop types validator-এ তালিকাভুক্ত; যেমন `tablet`, `log`, `load`, `wheel`, `cart`, `ox_cart`, `bicycle` ও `airplane`। নতুন prop type দিলে compositor এবং validator—দুই জায়গাতেই সমর্থন যোগ করুন; অজানা type এখন preflight-এ fail করবে।

## চালানোর নিয়ম

1. `actors` এবং প্রতি scene-এর `habitation`, `composition`, `actorBeats`, `visual_prompt`/`environment` আপডেট করুন।
2. `npm run check` এবং `npm test` চালিয়ে JSON ও tests যাচাই করুন।
3. Kaggle GPU-তে GitHub Actions workflow-এর `runner=kaggle` দিয়ে render চালান।
4. Kaggle log-এ “Generated … script-matched background(s)” অথবা matching background cache status দেখুন; final video প্রকাশের আগে দৃশ্যগুলো দেখে নিন।

## Voice, music ও sound effects

বর্তমান দুই script-এর narration Hindi (`hi-IN`); default Edge TTS voice `hi-IN-MadhurNeural`, default rate `-8%`। প্রতিটি scene-এর voice আলাদা তৈরি হয়, word-boundary থেকে subtitles ও lip-sync timing map করা হয়। Bengali narration চাইলে narration text-ও Bengali হতে হবে এবং `TTS_VOICE`-এ উপযুক্ত Bengali voice দিতে হবে—শুধু voice বদলালে Hindi text অনুবাদ হবে না।

`music` field scene অনুযায়ী `mystery` বা `tension` cue বেছে নেয়; পাশাপাশি থাকা একই track এখন scene কাটে restart না হয়ে continuous bed হিসেবে চলে। Voice-এর নিচে music duck হয়, SFX `sfx_events[].at`-এ বসে। Bundled music/SFX হলো synthetic tone/noise test placeholders—publish-ready নয়; original/licensed track/effects দিয়ে replace করে source/license record রাখুন। Subtitle এখন এক-একটি শব্দ নয়, word timings থেকে ছোট phrase-এ group হয়; lip-sync-এর জন্য word boundaries আলাদা থাকে। Scene headline উপরে, subtitles নিচে থাকে। Final audio AAC 48 kHz stereo-তে export হয়।

Automated technical QC file decode, stream, duration, frame size/rate ও clipping যাচাই করে; story accuracy, visual composition, subtitle readability, lip-sync, audio balance বা media license নিশ্চিত করে না। Final short/long render পুরোটা দেখে এবং audio শুনে editorial review সম্পন্ন করুন।
