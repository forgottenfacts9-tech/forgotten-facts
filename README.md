# forgotten-facts — JSON to Video

একটাই workflow: **Actions → "DayOne Studio - JSON to Video (Kit + Kit Sound)" → Run workflow**

Film JSON দিলে music + sound effect সহ MP4 তৈরি হয়। Gemini, TTS, Kaggle কিছু লাগে না।

## Input
- `film_file`: repo-র JSON path (default `films/short-film-sample.json`)
- `film_json`: পুরো JSON paste করলে সেটাই চলে (commit লাগে না)
- `kit_sound`: `kit` / `off`
- `aspect_ratio`: project-default / 9:16 / 16:9
- `fps`: project-default / 24 / 60
- `resolution`: 1080p / 4k
- `music_mood`: auto-by-scene (default) / project-default / নির্দিষ্ট একটি mood
- `publish_pack`: চালু (default) থাকলে ভিডিওর সঙ্গে একই run-এ thumbnail, title, description, hashtag, tag তৈরি হয়

## Output
Artifact `json-kit-video`: `json-kit-video.mp4`, `sfx-plan.md/json`, `kit-validation.json`
এবং `out/publish/`: `thumbnail-1/2/3.jpg` (1280x720), `title.txt`, `description.txt`, `hashtags.txt`, `tags.txt`, `publish-package.md/json`
(run-এর Summary পাতাতেও একই লেখা copy করার মতো দেখা যায়)

## Publish block (ঐচ্ছিক)
Film JSON-এ `publish` দিলে সেই লেখাই ব্যবহার হয়; না দিলে film-এর title ও scene caption থেকে বানানো হয়:
```json
"publish": {
  "title": "...",
  "description": "...",
  "hashtags": ["motivation", "nevergiveup"],
  "tags": ["motivational story"],
  "thumbnailText": "LAST PLACE\n100 TIMES\nRACE 101",
  "thumbnailScenes": ["m01-hook", "m21-past", "m22-first"]
}
```

## ফাইল কাঠামো
```
.github/workflows/   GitHub Actions (মূল: json-kit-video.yml)
docs/
  CHANGELOG-BN.md    সব আপডেট-নোট এক জায়গায়
  storykit/          StoryKit / workflow / JSON / template গাইড
  youtube/           YouTube মনিটাইজেশন, checklist, YPP compliance
films/               film JSON (drafts/ = অসম্পূর্ণ খসড়া, archive/ = approved গল্প)
public/audio/sfx/    SFX তালিকা ও license (raw audio runner-এ download হয়)
scripts/             validate, audio, render, QC, publish pack, SFX download
src/engine/          storyKit (v7: 92 sets, 100 poses), kitSfx, sfxSelector, cinematicDirector, kitNormalize, kitGuard, codeGenerator
src/types/film.ts    JSON-এর type
voice-samples/       F5-TTS reference voice
```

## Local-এ চেক
```bash
npm install
npx tsx scripts/ci-kit-validate.ts films/short-film-sample.json
npx tsx scripts/ci-audio.ts --film films/short-film-sample.json --public-dir .remotion-ci/public
```
