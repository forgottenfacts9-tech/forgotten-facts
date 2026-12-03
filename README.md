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

## Output
Artifact `json-kit-video`: `json-kit-video.mp4`, `sfx-plan.md/json`, `kit-validation.json`

## ফাইল কাঠামো
- `.github/workflows/json-kit-video.yml` — workflow
- `scripts/` — validate, audio, render, QC, SFX download
- `src/engine/` — storyKit (v5: 79 sets), kitSfx, sfxSelector, cinematicDirector, kitNormalize, kitGuard, codeGenerator
- `src/types/film.ts` — JSON-এর type
- `films/` — film JSON
- `public/audio/sfx/library.json` — SFX তালিকা ও license (raw audio runner-এ download হয়)

## Local-এ চেক
```bash
npm install
npx tsx scripts/ci-kit-validate.ts films/short-film-sample.json
npx tsx scripts/ci-audio.ts --film films/short-film-sample.json --public-dir .remotion-ci/public
```
