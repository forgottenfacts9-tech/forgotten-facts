# DayOne Code Studio

Video studio (React + Vite) and GitHub Actions pipeline that renders MP4 films. English narration only.

## Make a video (no local setup, GitHub Actions only)

1. Add repository secrets: `GEMINI_API_KEY`, and for your cloned voice `KAGGLE_USERNAME` + `KAGGLE_KEY` (or `KAGGLE_API_TOKEN`).
2. Put a 5–15 s recording of your own voice in `voice-samples/reference.wav`.
3. Run **Co-Authored Film Pipeline** with `draft_json_for_human_review`. Download `ai-generated.json`.
4. Edit the script in your own words, save it as `films/my-video.json`, push.
5. Run **Trigger Kaggle F5-TTS Kernel** with `film_file = films/my-video.json` and `render_mp4 = true`.
   It clones your voice on a free Kaggle GPU, mixes voice + music + SFX and renders the final MP4 (artifact `dayone-film-cloned-voice`).

Other workflows: **Render film** (music + SFX, optional stock Gemini voice) and **CI verify**.

## Story kit (characters & animation)

All characters, sets, poses, faces, props and effects come from `src/engine/storyKit.ts` (v4: 61 sets, 84 poses, 19 faces, 8 characters, 55 fx).
Each scene in the film JSON names kit pieces; `renderKit()` animates them, both in the studio and in the Remotion render:

```json
"kit": { "set": "desk", "pose": "typing", "face": "focused", "prop": "laptop", "fx": ["warm_tint", "vignette"],
         "character": "hero", "pos": "center", "flip": false }
```

`character` can also be set once per film (`"character": "girl"`); a scene's `kit.character` overrides it. Extra figures go in `kit.cast`.
To add poses/sets/characters, edit `storyKit.ts` only. The AI script writer picks from the same lists (`src/engine/kitPrompt.ts`).

## Short-film style (silent animated short)

Set `"style": "short_film"` in the film JSON (see `films/short-film-sample.json`) to get a dark, silent animated short instead of headline cards:

- only the storyKit scene is shown; text comes from the kit (`kit.day` = "DAY 64" counter, `kit.villain` = red inner-voice line, `kit.caption` = bottom/top line, `|` bolds the second part)
- `kit.band: true` gives the character the red headband (the "committed" look)
- no narration, headline cards, cinema bars, grain, progress bar, watermark or camera shake; music + SFX only
- soundtrack: soft chord pad + bell motif, designed SFX (boom, whoosh, tick-tock, chime) with shared reverb, music ducking under SFX, mastered to about -17 dB RMS. A soft swish is added on plain hard cuts; set `SF_CUT_WHOOSH=0` to turn it off
- 9:16: the 16:9 kit scene is shown uncropped (so no set props are cut), the empty top/bottom is filled with a blurred copy of the scene, and day label / inner voice / caption are drawn as large text in that space
- `headline`, `highlightWord`, `subtext`, `narration` stay in the JSON as empty strings

```
npx tsx scripts/ci-audio.ts --film films/short-film-sample.json
npx tsx scripts/ci-render.ts --film films/short-film-sample.json
```

### Auto Short Film workflow

Actions -> **DayOne Studio - Auto Short Film (topic to MP4)**. Inputs: topic, optional `personal_angle` (your own real detail), `story_shape`, scenes, music mood, character, aspect ratio, resolution.

`story_shape` picks one of four different skeletons (`auto` = random each run):
`inner_struggle` (DAY counter, inner voice, headband arc), `dark_humor` (deadpan escalation, no inspirational ending), `symbolic` (one abstract idea as a visual journey), `one_day` (clock-time labels through a single day). Review `films/ai-short-film.json` from the artifact before publishing, and add your own angle: channels of near-identical templated videos risk YouTube monetization limits.

## Run the studio locally

```
npm install
cp .env.example .env.local   # set GEMINI_API_KEY
npm run dev
```
