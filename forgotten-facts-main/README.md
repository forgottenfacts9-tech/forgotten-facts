# Discipline: Automated Video Factory

A project that produces one motivational animated video per day, using a single locked character.

## Core rules
- The character is never regenerated with AI. Locked PNG cutouts from the source sheets are used in every video.
- AI is used for backgrounds (SDXL) and voice (TTS); the bundled ambient loop is original project audio.
- ffmpeg assembles the video: character placement, motion, text, scene joining and audio mixing.

## Folders
```
assets/source_sheets/  Original character sheets (kept for reference)
assets/poses/          Cut full-body poses (pose_arms_crossed.png, pose_run_punch.png, ...)
assets/faces/          Facial expressions (face_angry.png, ...). Used by the per-scene `face` option (frontal poses only).
assets/parts/          Hands, legs, etc. (part_hand_point.png, ...)
assets/effects/        Effects (fx_dash_red.png)
assets/fonts/          Hind Siliguri bilingual caption font (OFL)
queue/                 Video scripts as JSON (one file = one video): 001.json, 002.json
done/                  Published scripts are moved here
style.json             Shared visual and audio rules for the project
tools/                 Sprite extraction and contact sheet scripts
rigforge/              RigForge 2D rig/animation studio (browser app, see rigforge/README.md). Not uploaded to Kaggle.
kaggle/                Code that runs on Kaggle
.github/workflows/     Daily automated run
make.py                Renders a video from a queue JSON file
gen_assets.py          Generates backgrounds, voice and music (needs GPU)
```

## Roadmap status
- [ ] Step 1: GitHub and Kaggle accounts; verify the Kaggle phone number. Add the repository secrets `KAGGLE_USERNAME` and `KAGGLE_KEY`. The workflow fills in the repository URL and Kaggle username automatically; do not edit the `__GITHUB_REPOSITORY__` / `__KAGGLE_USERNAME__` placeholders.
- [x] Step 2: Sprites cut from the sheets. Re-run with `tools/extract_sprites.py`.
  - Poses: `poses/` (16), faces: `faces/` (9), parts: `parts/`, effects: `effects/`
  - Not yet available: sleeping or sitting-on-bed poses. These need new artwork (e.g. IP-Adapter).
  - No real walk-cycle frames exist in the sheets. The `walk` motion currently uses pose alternation and horizontal movement.
- [x] Step 3: Style and JSON format (`style.json`, `queue/001.json`, `queue/002.json`)
- [ ] Step 4: Test `gen_assets.py` (SDXL, TTS, MusicGen) on Kaggle. Not run in the build environment.
- [x] Step 5: Test render with `make.py` (37 seconds; visuals and audio mixing checked)
- [ ] Step 6: Run the GitHub Actions automation end to end (Secrets: `KAGGLE_USERNAME`, `KAGGLE_KEY`)
- [ ] Step 7: Add 5-7 scripts per week to `queue/`
- [x] Bengali captions: `assets/fonts/HindSiliguri-Regular.ttf` is bundled for Bengali and Latin captions. Other scripts should add an appropriate font to `assets/fonts/`.

## Run locally
```bash
pip install -r requirements.txt --break-system-packages
python make.py queue/001.json                 # renders with fallback background and no voice/music
python gen_assets.py queue/001.json           # needs a GPU (better on Kaggle)
python make.py queue/001.json                 # renders again, now with SDXL background, voice and music
```
Job-specific assets and video go to `output/001/` (for example `output/001/001.mp4`). Temporary frames and scene renders are deleted even if rendering fails. Set top-level `"aspect": "9:16"` for vertical Shorts/Reels output; default is `16:9`.

## Re-cutting sprites
```bash
python tools/extract_sprites.py assets/source_sheets/1000123634.png /tmp/out 0,0,0 25 800 9 black
python tools/extract_sprites.py assets/source_sheets/1000123782.png /tmp/out alpha 0 800 9 alpha
```
To see which number is which character, use `tools/contact.py` to build a labeled contact sheet.

## JSON format
```json
{
  "title": "Discipline - Day One",
  "lang": "en",
  "music_prompt": "dark cinematic motivational, slow piano, building drums",
  "scenes": [
    {"bg": "dark bedroom, moonlight through window, quiet night",
     "poses": ["pose_hands_pockets"], "motion": "breathe",
     "text": "Alarm: 5:00 AM", "voice": "Alarm rings at five in the morning.", "sec": 5}
  ]
}
```
- `motion`: `breathe`, `shake`, `walk`, `slide_in`, `zoom`, `pan`
- `poses`: if there is more than one, they alternate. `frame_sec` sets how long each pose shows (for example 0.5 for walking).
- `text_pos`: `top` or `bottom`. `char_h`: reference scale (default 480). It sets the head size (radius = 0.12 x `char_h`), so full-body height varies by pose; total height is capped at 85% of the frame.
- `voice`: the line to speak. `lang`: voice language (for example `en`, `bn`).
- `idle`: gentle breathing and sway, on by default. Set `false` to turn it off.
- `blink`: eyes close briefly every few seconds for supported frontal poses only; set `false` to turn it off.
- `face`: a face from `assets/faces/` (for example `face_happy`) replaces the head. Works only on frontal poses (`pose_hands_pockets`, `pose_arms_crossed`, `pose_stand_front_full`, `pose_run_punch`, `pose_aura_angry`); on other poses a warning is printed and the face is ignored. Leave it out to keep the pose's own face.
- `walk_legs`: swings the legs of front-facing poses from the hip. Defaults to true when `motion` is `walk`. Side-view poses have no gap between the legs, so they keep the pose-alternation walk instead.

## How the character is animated (no rig)
`animator.py` works from the pixels, so no skeleton file is needed:
- **Head detection:** finds the head circle in each pose automatically.
- **Face swap and blink:** the face sprite's head is scaled and pasted onto the pose's head. Blinking paints the eye area closed on a timer.
- **Leg walk:** finds the gap between the legs in front-facing poses and rotates each leg from the hip.
- **Breathing and sway:** a slow scale and rotation of the whole body.

## Known limits
- **Arms do not move on their own.** Arm swing would need the same kind of split as the legs. It is not built yet.
- **Side-view walking** uses pose alternation (a few drawn frames), not a real walk cycle.
- **Head detection** works on the current sheets. A new pose with an unusual head shape may need checking.
- **Face swap** can leave small edge artifacts where the collar meets the arm (seen on `pose_stop_hand`).
- **Blink** is a simple painted closed-eye line. It reads well at normal size, but it is not a fully drawn eye animation.
- Bengali voice uses gTTS `bn`; quality is limited. If gTTS fails for a requested line, asset generation stops rather than silently producing a voice-free video. Long voice lines are moderately time-compressed to fit (up to 1.35x); lines still too long cause a clear error instead of mid-sentence truncation. The unofficial endpoint may still rate-limit requests.
- Non-English on-screen text needs a matching font file in `assets/fonts/`. Font order: Hind Siliguri, Noto Sans Bengali (fallback), `font.ttf` (your own), DejaVu Sans Bold. Only Bengali and Latin are covered by the bundled fonts.

## Automation setup and licensing
- The GitHub workflow substitutes the GitHub repository and Kaggle username into the Kaggle runner/metadata before pushing the kernel. The GitHub Actions workflow uses the Kaggle secrets `KAGGLE_USERNAME` and `KAGGLE_KEY`.
- For a private GitHub repository, add a Kaggle kernel secret named `GITHUB_TOKEN` with read access to that repository. Public repositories need no token.
- A short original ambient loop is bundled at `assets/music/ambient.wav`, so videos have music without depending on non-commercial model weights. To use another track, provide a licensed `output/<job>/music.wav`.
- Narration is time-compressed to fit its scene (never cut off); keep spoken lines short. Music loops to the full video duration with fade-in/out.
- `music_prompt` is only used when MusicGen is enabled (`ALLOW_NONCOMMERCIAL_MUSICGEN=1`, off by default on Kaggle). Otherwise the bundled `ambient.wav` (or your own `output/<job>/music.wav`) is used.
- Failure policy in `gen_assets.py`: a failed background or music step falls back to a flat color / `ambient.wav`; a failed voice step stops the job.

## Warnings
- If `queue/` is empty, the workflow will fail, so keep scripts queued ahead of time.
- Runs are serialized (`concurrency`), so a manual run during the scheduled run waits instead of duplicating a video.
- Always include `no characters, no people` in background prompts, or SDXL may draw people.
- Schedules are estimates. The first run of steps 2 and 4 may take longer.
- Public repos with no activity for 60 days have their scheduled workflows disabled.
- Character sheets in a public repo are publicly visible. Use a private repo if you do not want that.
