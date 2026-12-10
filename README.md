# DayOne Code Studio

Video studio (React + Vite) and GitHub Actions pipeline that renders MP4 films. Silent cinematic animation with background music, ambience and SFX only.

## Make a silent cinematic video (GitHub Actions)

1. Add the `GEMINI_API_KEY` repository secret. No voice sample, TTS key, or Kaggle voice credentials are required.
2. Run **Co-Authored Film Pipeline** to generate a detailed silent visual JSON with Gemini.
3. Review/edit the JSON in StoryKit: scenes, clips, character actions, camera, backgrounds, music mood and SFX.
4. Save it under `films/*.json` and push, or choose it in the **YouTube Ready Full Production** workflow.
5. Download the rendered MP4 artifact. Its audio contains background music, ambience and scene/clip SFX only.

The app and render pipeline do not expose speech, dialogue, narration, voiceover, voice cloning, transcription or text-to-speech features.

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

- only the storyKit scene is shown; text comes from the kit (`kit.day` = "DAY 64" counter, `kit.villain` = short on-screen thought caption, `kit.caption` = bottom/top line, `|` bolds the second part)
- `kit.band: true` gives the character the red headband (the "committed" look)
- no narration, headline cards, cinema bars, grain, progress bar, watermark or camera shake; music + SFX only
- soundtrack: soft chord pad + bell motif, designed SFX (boom, whoosh, tick-tock, chime) with shared reverb, mastered to about -17 dB RMS. A soft swish is added on plain hard cuts; set `SF_CUT_WHOOSH=0` to turn it off
- 9:16: the 16:9 kit scene is shown uncropped (so no set props are cut), the empty top/bottom is filled with a blurred copy of the scene, and day label / thought caption / caption are drawn as large text in that space
- `headline`, `highlightWord`, and `subtext` stay empty in this short-film mode

```
npx tsx scripts/ci-audio.ts --film films/short-film-sample.json
npx tsx scripts/ci-render.ts --film films/short-film-sample.json
```

### Auto Short Film workflow

Actions -> **DayOne Studio - Auto Short Film (topic to MP4)**. Inputs: topic, optional `personal_angle` (your own real detail), `story_shape`, scenes, music mood, character, aspect ratio, resolution.

`story_shape` picks one of four different skeletons (`auto` = random each run):
`inner_struggle` (DAY counter, silent thought caption, headband arc), `dark_humor` (deadpan escalation, no inspirational ending), `symbolic` (one abstract idea as a visual journey), `one_day` (clock-time labels through a single day). Review `films/ai-short-film.json` from the artifact before publishing, and add your own angle: channels of near-identical templated videos risk YouTube monetization limits.

## Run the studio locally

```
npm install
cp .env.example .env.local   # set GEMINI_API_KEY
npm run dev
```

## Automatic scene sound design (updated)

The renderer now includes a semantic SFX selector (`src/engine/sfxSelector.ts`). It analyzes each scene's headline, subtext, story beat, visual description and StoryKit data, then selects a matching sound category (for example footsteps, combat, weather, vehicles, technology, animals, transitions, cinematic impact, notification and ending). Existing `sfxCue` values still work for older JSON projects. You can also add precise multi-cue timing with `audioEvents`:

```json
{
  "audioEvents": [
    { "soundId": "footstep", "atSec": 0.4, "gain": 0.35 },
    { "soundId": "cinematic_impact", "atSec": 2.1, "gain": 0.8 }
  ]
}
```

The CI soundtrack renderer loads a configured licensed WAV from `public/audio/sfx/` when present; otherwise it synthesizes the corresponding fallback cue. Background music, ambience, SFX, reverb and limiting are retained; speech and TTS are disabled. See `public/audio/sfx/README.md` and `SOURCES.md` before adding external recordings.

**Asset note:** this update adds the selector, catalog and render integration, not thousands of recorded sound files. The ZIP contains no third-party sound recordings; only the built-in synthesized effects are immediately playable. External WAVs must be added with suitable licenses.
## Real recorded sound effects

Before rendering locally, run `python3 scripts/download-mixkit-sfx.py`. GitHub Actions render workflows download the Mixkit Free-License WAV assets automatically. The raw SFX files are not bundled in this source ZIP because Mixkit prohibits redistributing them as standalone source/template assets; they are fetched into the private render workspace and incorporated into the finished video.


## StoryKit audio policy
StoryKit is a silent cinematic format: it does not generate or play speech, dialogue, narration, voiceover, or TTS. The soundtrack contains background music, environmental ambience, and scene/clip sound effects only.


## StoryKit Originality & Viewer Value

See [ORIGINALITY-AND-VIEWER-VALUE-BN.md](./ORIGINALITY-AND-VIEWER-VALUE-BN.md) for the Gemini originality fields, silent-film constraints, previous-film archive, and editorial self-audit. The same recurring character and consistent art/animation identity are preserved; the story substance and viewer takeaway must be distinct. The audit is not a YouTube monetization guarantee.


## StoryKit silent-film production and compliance

- Full production rules: `STORYKIT-COMPLETE-PRODUCTION-GUIDELINE-BN.md`.
- One-time external setup and honest limitations: `docs/FINAL-PRODUCTION-STATUS-BN.md`.
- Fetch speech-free recorded SFX for local preview: `npm run sfx:download` (requires internet + FFmpeg for MP3 conversion).
- Run structural checks: `npm run test:storykit`.
- Run project preflight: `npm run audit:film -- films/your-film.json` (strict generated JSON: append `--strict`).
- Run final media validation: `python3 scripts/ci-media-qc.py out/final.mp4 9:16 1080p`.
- Voice, dialogue, narration and TTS are not part of StoryKit; soundtrack is music, non-verbal ambience and SFX only.
- Only creator-approved/published JSON belongs in `films/archive/`; Gemini drafts are not auto-archived.


## YPP compliance

See `docs/YPP-COMPLIANCE-MATRIX-BN.md` for which monetization rule is enforced by code and which still needs the creator. The YouTube-ready workflow now requires `human_review_confirmed`, runs the strict audit (with archive-overlap and advertiser-sensitive checks) and bundles the pre-upload checklist with the export.

## JSON to video (kit + kit sound)

Run the **JSON to Video (Kit + Kit Sound)** workflow with a film JSON: visuals come from `storyKit.ts`, sound effects are picked from the same kit data (`src/engine/kitSfx.ts`). See `JSON-TO-VIDEO-KIT-WORKFLOW-BN.md`.

---

## 🌀 LoopFactory (batch loop videos)

GitHub → **Actions → "LoopFactory - Batch Loop Videos" → Run workflow**।
`count`, `start_seed`, `resolution` দিন; শেষ হলে run পেজের নিচে **Artifacts** থেকে zip নামান।
বিস্তারিত: `tools/loopfactory/README-BN.md`
