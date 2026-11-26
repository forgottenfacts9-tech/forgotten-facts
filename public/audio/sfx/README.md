# Real recorded SFX (Mixkit)

The render workflows attempt to fetch a small speech-free set of recorded WAV effects into the private CI workspace:

```bash
python3 scripts/download-mixkit-sfx.py
```

Current asset categories: footsteps, rain, night insects/crickets, forest/birds ambience, and technology ambience. Crowd-talking and office recordings with possible intelligible speech are intentionally excluded to preserve the StoryKit no-voice rule.

If an asset cannot be downloaded, the render can continue using deterministic procedural fallback cues. Check `download-manifest.json` in the CI workspace for each download status, URL and SHA-256.
