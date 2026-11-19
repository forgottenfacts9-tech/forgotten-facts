> **Hindi version (V14 engine):** GitHub, Kaggle और FFmpeg के लिए setup देखें [HINDI_SETUP.md](HINDI_SETUP.md)।

# Ink Explainer Studio Complete — V14 (Hindi, Short + Long)

## Two profiles, two workflows (introduced in V8)

| Profile | Script | Target length | Render command | GitHub workflow |
|---|---|---|---|---|
| `short` | `scripts/short.json` | 30–60 sec | `npm run render:short` | **Render SHORT video** |
| `long` | `scripts/long.json` | 7–10 min | `npm run render:long` | **Render LONG video** |

Each workflow asks for a `runner` when started by hand: `kaggle` is now the default so the notebook generates scene-specific AI backgrounds; `github` remains selectable and uses procedural vector backgrounds. Script-push runs also default to Kaggle. Configure `KAGGLE_USERNAME` plus `KAGGLE_API_TOKEN` (or legacy `KAGGLE_KEY`) in GitHub Actions secrets before using the Kaggle default. Limits live in `config/profiles.json`. `npm run check` verifies offline that both scripts validate and that their estimated runtime fits the window; it also checks the prompt catalog count. The renderer also checks the **real** narration length right after TTS and stops *before* the expensive browser render if it is outside the window.

An original, JSON-first illustrated 2D cartoon explainer production pipeline. No OpenAI API, OpenAI-compatible API, paid story API, or story-generation key is required. You prepare/research `scripts/short.json` / `scripts/long.json`; the pipeline turns it into a storyboard, illustrated SVG character animation, Edge-TTS narration, FFmpeg audio mix, subtitles, MP4, thumbnail and metadata.

## Video prompt catalog

`prompts/video_prompt_catalog.json` contains exactly 10 Short and 10 Long history-explainer prompt briefs. List or assemble a copy-ready prompt with `python tools/show_video_prompt.py short` / `python tools/show_video_prompt.py long`, then add a prompt ID (for example, `short-01-fire`) to print the full prompt and output contract. These are script-generation prompts, not finished scripts; fact-check the returned JSON before rendering. See [the Bengali usage guide](docs/VIDEO_PROMPTS_BN.md).

## V7 merge upgrades

- Combines the V6 production pipeline (JSON validation, storyboard, multi-actor scenes, Edge-TTS, subtitles, FFmpeg mastering, thumbnails and final QC) with the original Stickman Pipeline's full motion-capture clip library.
- V6 facial expressions, joints, hands, environments, props, weather and multi-actor support are retained.
- Deterministic, seek-safe shake transitions replace random per-frame jitter.
- Motion clips are catalogued in `composition/ink-theater/mocap/catalog.json`. Example beat: `{"action":"mocap","clip":"walk","dur":4}`.
- Scene backgrounds now accept `habitation` keys such as `jericho_settlement`, `mesopotamian_city`, `indus_city` and `lothal_port`; editable English prompt templates live in `tools/generate_ai_backgrounds.py`.
- `composition.shot` selects establishing/action/detail/interior framing, while `composition.actor_positions` places each character on the 1920×1080 stage. `actorBeats` walk/run/sprint actions also move the actor across the shot; the saber-toothed animal has its own four-leg walk/run/jump/attack cycle.

## V6 upgrades over V5

- Stronger JSON validation: unique actor IDs, action/weather allowlists, positive beat durations, duration bounds and target runtime metadata.
- Expanded action vocabulary and procedural locomotion/action shorthand: march, haul, injured walk, rowing/sailing, attack/defend/throw/shoot/build/sit/stand/land/talk. These are stylized 2D cycles/poses, not mocap or physics.
- Weather/atmosphere layers for rain, snow, embers, dust and wind; existing environment and camera presets retained.
- Continuity-aware storyboard report, exact duplicate narration detection, scene timeline and runtime estimate.
- Optional eSpeak NG IPA-based estimated viseme cues, with deterministic fallback; Edge TTS still provides word boundaries only. Intra-word phoneme timing is estimated, not guaranteed studio-grade lip sync.
- FFmpeg end-to-end render orchestrator with stage logging, one retry for transient TTS/browser/mux failures, explicit stream mapping, faststart MP4 and final QC gate.
- Final QC checks MP4 decode integrity, video/audio streams, 1920x1080, target 24/30 fps, duration inside the active profile window (short 30–60 s, long 7–10 min; `--allow-short` skips it for smoke tests), black-frame warnings and audio clipping.
- Added V6 unit tests.

## Requirements

- Python 3.10+; Node.js 22+; FFmpeg + ffprobe.
- Python: `edge-tts`, `pillow`. Optional `espeak-ng` improves IPA-informed viseme selection.
- npm packages install from the network on first run; HyperFrames needs Chromium/Playwright-compatible dependencies. Edge TTS requires internet. Story JSON validation and storyboard generation are offline.

## Run on Kaggle/Linux

```bash
sudo apt-get update -qq && sudo apt-get install -y ffmpeg espeak-ng libraqm0 libfribidi0
npm install
pip install edge-tts pillow
bash tools/setup_hindi_font.sh
bash tools/make_placeholder_audio.sh   # only creates missing files
npm test
npm run check
npm run render:short     # or: npm run render:long
```

Each render enforces its profile's duration window on the storyboard estimate, on the real narration, and on the final MP4.

## JSON contract

```json
{
  "title": "How Humans Survived the Ice Age",
  "description": "An educational history explainer.",
  "tags": ["history", "human evolution"],
  "target_duration_minutes": 10,
  "style": "Ice Age",
  "actors": [{"id":"hunter","x":720,"color":"#202020","scale":1.0}],
  "scenes": [{
    "narration": "A researched narration paragraph goes here.",
    "caption": "THE ICE AGE",
    "environment": "ice_age",
    "weather": "snow",
    "camera": "tracking",
    "beats": [{"action":"walk","dur":4},{"action":"point","dur":1}],
    "props": [{"type":"spear","x":1200,"y":720}],
    "sfx_events": [{"name":"footstep","at":0.8,"volume":0.35}],
    "music": "mystery",
    "continuity": {"character_ids":["hunter"]}
  }]
}
```

Supported environments/cameras/actions are validated in `tools/generate_story.py`. The action system is intentionally stylized; unsupported or physically complex interactions should be staged as multiple beats and props.

## Audio assets

```text
assets/music.mp3
assets/music/mystery.mp3
assets/music/tension.mp3
assets/sfx/footstep.mp3
assets/sfx/impact.mp3
assets/sfx/whoosh.mp3
assets/sfx/wind.mp3
assets/sfx/rain.mp3
assets/sfx/fire.mp3
```

`mystery.mp3`, `tension.mp3` and the listed SFX files are bundled synthetic test placeholders, not a production score or curated sound library. Replace them with original/properly licensed audio before publishing. FFmpeg groups adjacent same-track scenes into a continuous bed, times effects, ducks music under narration, and normalizes/limits the mix.

## Long-form target

Hindi at TTS rate −8% runs at about 2.05 words per second: roughly 65–120 words for a 30–60 sec short, and 870–1,230 words (24+ scenes) for a 7–10 min long video. The gates use a storyboard estimate first, then the actual generated voice duration. A script outside its window fails by design.

## Important limitations — read before publishing

- This is a procedural 2D SVG/browser animation system, not 3D, motion capture, or a full physics simulator. Object collisions and complex character-object contact are not physically solved.
- Action names such as fight, hunt, eat, throw and build are stylized animation shorthand/poses, not fully choreographed action simulations. Use staged beats and prop placement.
- Kaggle can generate a separate script-aware illustrated background plate for every scene. GitHub/vector fallback uses procedural environments and explicit SVG evidence props; it does not render `visual_prompt` text as a picture, and the pipeline now warns when those plates are skipped or missing. Generated art and vector fallback are illustrative, not historically exact reconstructions.
- Persistent scene headlines live in a top safe zone; burned-in subtitles are grouped into readable phrases at the bottom, while word timings remain separate for lip-sync.
- Optional eSpeak NG IPA is used to choose viseme categories, but timing inside each word is estimated because Edge TTS exposes word boundaries rather than exact phoneme timestamps. Human review remains necessary.
- Story research and fact-checking are not automated. Prepare a sourced, accurate JSON script yourself; no API key is used.
- Technical QC checks file integrity, streams, duration, dimensions, frame rate, black-frame warnings and clipping. It does not certify story accuracy, visual quality, subtitle readability, lip-sync, music/SFX balance or licensing. Review the complete Kaggle Chromium render before publishing; the `TECHNICAL_QC_PASS.txt` marker is not a publish approval.

## Pipeline

`scripts/<profile>.json → validation → storyboard/timeline → Edge TTS + word boundaries → estimated visemes → procedural SVG composition → HyperFrames/Chromium render → FFmpeg audio mix + mux → final QC → thumbnail + metadata`

## Merged motion clips

Use `mocap` beats with clip names from `composition/ink-theater/mocap/catalog.json`: `walk`, `run`, `jump`, `wave`, `climb`, `march`, `shuffle`, `sit`, `twist`, `dance_spin`, `dance_glide`, `kick`. The clip data is local; no motion API key is needed.


## User Character Sheet / visual lock (V9 foundation)

`assets/character-sheet-reference.png` is the character sheet supplied by the project owner. The V14 SVG rig now renders visible role-specific outfits and face details in its bold-outline, round-head style; it supports `modern_narrator`, `ancient_human`, `cave_man`, `hunter`, `dangerous_animal`, `old_man`, `boy`, and `girl`. Set `characterType` on each actor in the script JSON. The animal role renders a saber-toothed cat-style vector character with independent walk/run/jump/attack beats. Details and examples: [docs/CHARACTER_AND_BACKGROUND_WORKFLOW_BN.md](docs/CHARACTER_AND_BACKGROUND_WORKFLOW_BN.md).

Kaggle kernel metadata now requests GPU (`enable_gpu: true`) and the notebook reports CUDA/GPU/VRAM before rendering. GPU presence depends on Kaggle account quota and accelerator availability.

### Kaggle open-weight scene images and motion plates

The Kaggle render notebook defaults to `stable-diffusion-v1-5/stable-diffusion-v1-5` for one scene-specific illustrated background per script scene and `Wan-AI/Wan2.1-T2V-1.3B-Diffusers` for optional animated cutaways. `ENABLE_AI_BACKGROUNDS=1` is enabled in the Kaggle notebook; every prompt is built from that scene's `visual_prompt` (preferred), environment, props, caption/narration and script title. Generated PNGs are composited behind the SVG cast. Prompt/model/settings fingerprints invalidate stale background images when a scene changes. Both models run through Diffusers on Kaggle CUDA; generated Wan frames are synchronized to the HyperFrames timeline and layered below the consistent SVG characters. If Kaggle has no CUDA GPU, the image stage skips and procedural vector backgrounds remain available. The image model uses CreativeML OpenRAIL-M terms; the video model card lists Apache-2.0. Check the current model cards and output rights before publishing. Older SDXL Turbo and Stable Video Diffusion defaults are no longer used by this render path because their commercial-use terms require extra care.

For best scene matching, add an English `visual_prompt` to each scene describing the location, time, key objects and composition. Set `ai_video: true` and add a concise English `video_prompt` only to the few scenes that need motion. The notebook enables at most two AI-video scenes by default (`MAX_AI_VIDEO_SCENES`); set `ENABLE_AI_VIDEO=0` to disable it. The video model produces short illustrated environment plates, not a complete character animation. If CUDA, Internet, or model downloads are unavailable, the pipeline keeps the static AI/vector background and the SVG rig.

Example scene fields:
```json
{
  "visual_prompt": "A high-angle view of an ancient mud-brick city, temple platform and narrow streets; no people in the background.",
  "ai_video": true,
  "video_prompt": "A gentle camera drift across an ancient mud-brick city at sunrise, smoke drifting above the homes, empty background plate."
}
```

### Hindi CTC lip-sync
The final scene audio is now forced-aligned against the Hindi narration transcript with `Harveenchadha/vakyansh-wav2vec2-hindi-him-4200` (MIT; 16 kHz input). CTC token timestamps are mapped to broad Hindi viseme groups and applied to a dedicated V14 speech-mouth SVG path, so emotional mouth expressions do not overwrite speech shapes. Set `LIPSYNC_MODEL` to select the model; `LIPSYNC_STRICT=1` makes model/alignment errors fatal, while the default falls back to word-timed grapheme cues if weights or Internet are unavailable. This improves timing but is not perfect phoneme ground truth; inspect the generated sync before publishing. Details and source links: `docs/LIPSYNC_RESEARCH_SOURCES_BN.md`.

## V10 Full-Body Animation Upgrade

See `V10_RELEASE_NOTES_BN.md` for the expanded articulated puppet rig, 50 reusable procedural motion clips, character/prop interaction helpers, supported beat names, and current limitations.

## V11: Kaggle AI video cutaways

See `docs/STYLE_GAP_FIX_BN.md` for the integrated scene pipeline and current model guidance. Optional AI video scenes are selected with `ai_video: true`; the renderer samples their numbered Wan frames on the same timeline as the characters and narration. It does not replace the articulated SVG character rig, and only a small number of short background plates should be generated per episode to control runtime.

For production-grade full-body artwork rigging, export the character sheet into aligned transparent body-part layers and fill `config/characters/layered-character-template.json`. A flattened character sheet cannot supply independently animated elbows, knees, fingers, clothing layers, or occlusion by itself.


## V12 Character Rig Preparation
See `docs/CHARACTER_RIG_PREPARATION.md` for the eight extracted reference crops, per-character manifests and Kaggle cutout utility. These are preparation assets; independent limb layers still require reconstruction.

## V14 Articulated Rig
See `V14_RELEASE_NOTES_BN.md`. The composition demo now instantiates `InkPuppet.createV14()` so AnimationDirector and Mocap pose data drive the V13 articulated SVG rig.
