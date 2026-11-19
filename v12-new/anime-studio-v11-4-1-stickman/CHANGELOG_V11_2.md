# V11.2 Final Integration Hardening
- Fixed LoRA workflow character defaults/options (Hina/Ren/Mei; removed stale Mira defaults).
- LoRA training now enforces 8–20 valid user-approved references and refuses to publish unless all three preview images validate.
- Added character asset preflight and live Hindi Edge TTS voice smoke test.
- Added lip-sync API health check and returned-video stream/duration validation.
- Strict lip-sync mode now fails before expensive rendering if its endpoint is unavailable.
- Added Bengali setup guide and production limitations.
