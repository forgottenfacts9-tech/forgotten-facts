# Multi-clip scenes

A scene can now contain multiple visual shots. The scene duration remains the total time available for its visual timeline and sound effects; the renderer divides that duration between the requested clips and cuts to the next shot without waiting for the whole scene to finish.

Example inside any `films/*.json` scene:

```json
{
  "id": "scene-01",
  "kit": { "set": "desk", "pose": "stand", "face": "focused", "fx": [] },
  "headline": "Small actions change everything",
  "highlightWord": "change",
  "subtext": "The first step is often invisible.",
  "durationSec": 8,
  "sfxCue": "whoosh",
  "cameraZoom": "in",
  "clips": [
    {
      "durationSec": 2,
      "cameraZoom": "out",
      "kit": { "set": "bedroom", "pose": "sit", "face": "tired", "fx": ["night"] }
    },
    {
      "durationSec": 3,
      "cameraZoom": "in",
      "kit": { "set": "desk", "pose": "writing", "face": "focused", "fx": [] }
    },
    {
      "durationSec": 3,
      "cameraZoom": "in",
      "kit": { "set": "street", "pose": "walk", "face": "determined", "fx": ["golden_hour"] }
    }
  ]
}
```

- `clips` may contain as many shots as needed (AI-generated scripts create 2–4 by default; up to 8 are retained from AI output).
- Each clip may define `durationSec`, `kit`, `cameraZoom`, and `transition`.
- The clip durations are proportionally fitted to the parent scene's `durationSec`, so the soundtrack and visual cuts remain synchronized.
- The scene headline/subtext appears on the first shot only; subsequent shots are clean visual cutaways.
- Old JSON without `clips` continues to render as one shot per scene.
