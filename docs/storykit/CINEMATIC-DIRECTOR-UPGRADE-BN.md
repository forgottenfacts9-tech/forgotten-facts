# Cinematic Director Upgrade — JSON to Video

এই আপগ্রেডটি `short_film` JSON-to-Video pipeline-এ কাজ করে।

## কী স্বয়ংক্রিয় হয়েছে

- `normalizeProject()`-এর সময় `cinematicDirector.ts` প্রতিটি Scene-এর অনুপস্থিত Camera Move, Camera Angle, Shot Type, Lighting, Composition, Focus ও Layout পূরণ করে।
- JSON-এ আগে থেকে দেওয়া direction থাকলে সেটি অক্ষত থাকে।
- `short_film` renderer-এ আগে Camera Move ইচ্ছাকৃতভাবে বন্ধ ছিল; এখন push/pull, pan, track, crane/tilt এবং camera angle-এর সূক্ষ্ম framing প্রয়োগ হয়।
- close-up / wide shot অনুযায়ী সীমিত zoom এবং composition/layout shift প্রয়োগ হয়; অতিরিক্ত crop এড়াতে short-film মানগুলো সংযত রাখা হয়েছে।
- প্রতিটি Scene-এর `musicMood` স্বয়ংক্রিয়ভাবে নির্ধারিত হয় (যদি JSON-এ না দেওয়া থাকে)। Mood পরিবর্তনের সময় 1.35 সেকেন্ডের crossfade দিয়ে আলাদা generated music bed মেশানো হয়।
- বিদ্যমান StoryKit pose/prop/FX থেকে Foley ও SFX পরিকল্পনা আগের মতোই চলে; একই Scene-এ একই ধরনের impact/transition sound অকারণে দ্বিগুণ হওয়ার ঝুঁকি কমানো হয়েছে।
- `kit:validate` রিপোর্টে কত Scene-এ Cinematic Direction প্রয়োগ হয়েছে এবং কোন কোন Scene Music Mood ব্যবহৃত হয়েছে তা দেখা যায়।

## JSON-এ ঐচ্ছিক Manual Override

যেকোনো Scene-এ এগুলো দেওয়া যায়:

```json
{
  "cameraMove": "push_in",
  "cameraAngle": "low_angle",
  "shotType": "close_up",
  "lighting": "soft_cold_key_low_fill_rim_light",
  "composition": "subject_rule_of_thirds_with_foreground_depth",
  "focus": "shallow_subject_focus_soft_background",
  "layout": "cinematic_closeup",
  "musicMood": "melancholic_am"
}
```

নির্দিষ্ট Scene-এ এই fields দিলে Automatic Director সেগুলো overwrite করবে না।

## সীমাবদ্ধতা

- Camera, layout, lighting overlay, transitions ও generated music এই pipeline-এ প্রয়োগ হয়।
- Character body acting এখনো `storyKit.ts`-এর বিদ্যমান pose animation-এর ওপর নির্ভর করে। নতুন skeletal motion/hand acting/face rig এই আপগ্রেডে তৈরি হয়নি।
- Lighting হচ্ছে composited cinematic overlay; এটি AI দিয়ে নতুন 3D light/shadow বা নতুন background render করে না।
- Scene-wise music হলো procedural generated soundtrack, licensed commercial recording নয়।
- SFX availability নির্ভর করে kit mapping এবং downloaded WAV assets-এর ওপর; `out/sfx-plan.md`-এ প্রতিটি Scene-এর Sound Plan যাচাই করা যায়।

## Validation

```bash
npm run test:storykit
npm run lint
npx tsx scripts/ci-kit-validate.ts films/your-film.json --report out/kit-validation.json --write
```

GitHub Actions-এর `DayOne Studio - JSON to Video (Kit + Kit Sound)` workflow-এ আগের মতো JSON দিন। Validation step direction ও per-scene music fields JSON-এ লিখে দেবে; তারপর audio render ও Remotion render হবে।
