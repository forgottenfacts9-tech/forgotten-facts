# V6 – Full-body Acting & Lip-sync Integration

- Added provider-neutral dedicated AI video generation adapter (`story/ai_video.py`).
- Added phoneme lip-sync adapter using the exact generated character voice track.
- Added portable acting/gesture cue manifest for Blender rigs and external animation services.
- Wired optional AI video and lip-sync secrets into short/long GitHub Actions workflows.
- Kept deterministic 2.5D fallback when no compatible provider endpoint is configured.
- Added Bengali setup guide and REST API contract.

Note: full-body generation and lip-sync require a compatible external service endpoint; native 3D rigging requires rigged character assets.
