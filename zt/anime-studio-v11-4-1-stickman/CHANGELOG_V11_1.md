# V11.1 — Character Consistency + Hindi Voice/Lip Sync
- Added LoRA configs and trigger tokens for Hina, Ren and Mei.
- LoRA training now requires at least 8 real approved reference images; removed self-generated fallback training.
- Strictly fail when requested LoRA weights are missing.
- Hindi Edge TTS output validation and stable voice selection; gTTS fallback is opt-in only.
- Lip-sync adapter supports video-file or video-URL responses, explicit required mode and actionable errors.
- Added Bengali setup guide for reference images, LoRA training, voice settings and MuseTalk-compatible endpoint.
