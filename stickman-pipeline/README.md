> **Hindi version (V8):** GitHub, Kaggle और FFmpeg के लिए setup देखें [HINDI_SETUP.md](HINDI_SETUP.md)।

# Ink Explainer Studio Complete — V8 (Hindi, Short + Long)

## V8: two profiles, two workflows

| Profile | Script | Target length | Render command | GitHub workflow |
|---|---|---|---|---|
| `short` | `scripts/short.json` | 30–60 sec | `npm run render:short` | **Render SHORT video** |
| `long` | `scripts/long.json` | 7–10 min | `npm run render:long` | **Render LONG video** |

Each workflow asks for a `runner` when started by hand: `github` (default, renders on the Actions machine) or `kaggle`. Limits live in `config/profiles.json`. `npm run check` verifies offline that both scripts validate and that their estimated runtime fits the window. The renderer also checks the **real** narration length right after TTS and stops *before* the expensive browser render if it is outside the window.

An original, JSON-first illustrated 2D cartoon explainer production pipeline. No OpenAI API, OpenAI-compatible API, paid story API, or story-generation key is required. You prepare/research `scripts/short.json` / `scripts/long.json`; the pipeline turns it into a storyboard, illustrated SVG character animation, Edge-TTS narration, FFmpeg audio mix, subtitles, MP4, thumbnail and metadata.

## V7 merge upgrades

- Combines the V6 production pipeline (JSON validation, storyboard, multi-actor scenes, Edge-TTS, subtitles, FFmpeg mastering, thumbnails and final QC) with the original Stickman Pipeline's full motion-capture clip library.
- V6 facial expressions, joints, hands, environments, props, weather and multi-actor support are retained.
- Deterministic, seek-safe shake transitions replace random per-frame jitter.
- Motion clips are catalogued in `composition/ink-theater/mocap/catalog.json`. Example beat: `{"action":"mocap","clip":"walk","dur":4}`.

## V6 upgrades over V5

- Stronger JSON validation: unique actor IDs, action/weather allowlists, positive beat durations, duration bounds and target runtime metadata.
- Expanded action vocabulary and procedural locomotion/action shorthand: march, haul, injured walk, rowing/sailing, attack/defend/throw/shoot/build/sit/stand/land/talk. These are stylized 2D cycles/poses, not mocap or physics.
- Weather/atmosphere layers for rain, snow, embers, dust and wind; existing environment and camera presets retained.
- Continuity-aware storyboard report, exact duplicate narration detection, scene timeline and runtime estimate.
- Optional eSpeak NG IPA-based estimated viseme cues, with deterministic fallback; Edge TTS still provides word boundaries only. Intra-word phoneme timing is estimated, not guaranteed studio-grade lip sync.
- FFmpeg end-to-end render orchestrator with stage logging, one retry for transient TTS/browser/mux failures, explicit stream mapping, faststart MP4 and final QC gate.
- Final QC checks MP4 decode integrity, video/audio streams, 1920x1080, target 24/30 fps, duration 9–15 min (unless smoke-test override), black-frame warnings and audio clipping.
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

Supply only audio you own or are licensed to use. Music/SFX are not bundled. FFmpeg handles timed effects, looping, fades, narration side-chain ducking, loudness normalization and limiting.

## Long-form target

Hindi at TTS rate −8% runs at about 2.05 words per second: roughly 65–120 words for a 30–60 sec short, and 870–1,230 words (24+ scenes) for a 7–10 min long video. The gates use a storyboard estimate first, then the actual generated voice duration. A script outside its window fails by design.

## Important limitations — read before publishing

- This is a procedural 2D SVG/browser animation system, not 3D, motion capture, or a full physics simulator. Object collisions and complex character-object contact are not physically solved.
- Action names such as fight, hunt, eat, throw and build are stylized animation shorthand/poses, not fully choreographed action simulations. Use staged beats and prop placement.
- Environments are procedural vector scenes with atmosphere overlays, not detailed hand-painted backgrounds or historically exact reconstructions.
- Optional eSpeak NG IPA is used to choose viseme categories, but timing inside each word is estimated because Edge TTS exposes word boundaries rather than exact phoneme timestamps. Human review remains necessary.
- Story research and fact-checking are not automated. Prepare a sourced, accurate JSON script yourself; no API key is used.
- The V6 code and unit/preflight tests can be checked in this environment, but the complete Kaggle Chromium render, 10–15 minute soak test, and final visual quality cannot be certified until run in your Kaggle session. A QC pass is a publish candidate, not a substitute for watching the video.

## Pipeline

`scripts/<profile>.json → validation → storyboard/timeline → Edge TTS + word boundaries → estimated visemes → procedural SVG composition → HyperFrames/Chromium render → FFmpeg audio mix + mux → final QC → thumbnail + metadata`

## Merged motion clips

Use `mocap` beats with clip names from `composition/ink-theater/mocap/catalog.json`: `walk`, `run`, `jump`, `wave`, `climb`, `march`, `shuffle`, `sit`, `twist`, `dance_spin`, `dance_glide`, `kick`. The clip data is local; no motion API key is needed.


## User Character Sheet / visual lock (V9 foundation)

`assets/character-sheet-reference.png` is the supplied visual reference. The vector character rig uses a consistent round white head, bold black outline, prehistoric tunic, facial expressions and role-specific costume colors. Character role defaults: `hero` = ancient human, `guide` = modern narrator; set `characterType` on any actor to `modern_narrator`, `ancient_human`, `cave_man`, `hunter`, `old_man`, `boy`, or `girl`. The reference is retained in the package for future asset/rig refinement.

Kaggle kernel metadata now requests GPU (`enable_gpu: true`) and the notebook reports CUDA/GPU/VRAM before rendering. GPU presence depends on Kaggle account quota and accelerator availability.

### Optional Kaggle AI background generation

The Kaggle notebook installs Diffusers and uses the open-weight `stabilityai/sdxl-turbo` text-to-image model on the attached CUDA GPU to create environment artwork for each scene already present in your JSON. It does not generate stories or split scenes. If CUDA/model download is unavailable, the pipeline safely falls back to its built-in vector environment artwork. Set `ENABLE_AI_BACKGROUNDS=0` to disable AI background generation. Review the model card/license and Kaggle usage limits before production use.


## V10 Full-Body Animation Upgrade

See `V10_RELEASE_NOTES_BN.md` for the expanded articulated puppet rig, 50 reusable procedural motion clips, character/prop interaction helpers, supported beat names, and current limitations.

## V11: Reference-guided AI motion shots

See `docs/V11_CHARACTER_ANIMATION_BN.md`. Optional Kaggle GPU shot generation:
`pip install -r requirements-ai-motion.txt` then run `tools/generate_ai_motion.py` with a single-character reference crop and a manually supplied shot prompt. This adds SDXL + IP-Adapter reference-conditioned keyframes and Stable Video Diffusion XT image-to-video. It does not replace the existing SVG puppet renderer and does not claim perfect character identity across generated frames.

For production-grade full-body artwork rigging, export the character sheet into aligned transparent body-part layers and fill `config/characters/layered-character-template.json`. A flattened character sheet cannot supply independently animated elbows, knees, fingers, clothing layers, or occlusion by itself.


## V12 Character Rig Preparation
See `docs/CHARACTER_RIG_PREPARATION.md` for the eight extracted reference crops, per-character manifests and Kaggle cutout utility. These are preparation assets; independent limb layers still require reconstruction.

## V14 Articulated Rig
See `V14_RELEASE_NOTES_BN.md`. The composition demo now instantiates `InkPuppet.createV14()` so AnimationDirector and Mocap pose data drive the V13 articulated SVG rig.
