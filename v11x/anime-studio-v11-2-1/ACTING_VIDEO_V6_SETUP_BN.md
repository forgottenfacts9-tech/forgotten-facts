# Story Pipeline V6 – Full-body Acting, 3D Rig & Lip-sync integration

এই আপগ্রেডে তিনটি বাস্তব integration point যোগ হয়েছে:

1. **Dedicated AI video provider adapter** – scene reference image + acting/motion prompt + character descriptions পাঠিয়ে full-body video clip তৈরি করে।
2. **Phoneme lip-sync adapter** – একই scene-এর generated voice audio ও AI video পাঠিয়ে মুখের নড়াচড়া sync করে।
3. **Acting manifest** – Blender/3D rig বা external animation service-এর জন্য scene-wise gesture, emotion, dialogue, speaker ও camera cue export করে `work/acting_manifest.json`।

## গুরুত্বপূর্ণ সীমা

এটি নিজে থেকে কোনো hosted AI video model বা Blender character mesh/rig তৈরি করে না। বাস্তব full-body animation ও lip-sync পেতে compatible service endpoint এবং character reference image/model দরকার। Endpoint না থাকলে pipeline আগের 2.5D renderer-এ fallback করবে; ভুয়া 3D animation দেখাবে না।

## API contract

GitHub repository → Settings → Secrets and variables → Actions-এ নিচের secrets যোগ করুন:

- `AI_VIDEO_API_URL`: আপনার AI video gateway-এর base URL
- `AI_VIDEO_API_TOKEN`: gateway token (যদি প্রয়োজন হয়)
- `LIP_SYNC_API_URL`: lip-sync gateway URL; ফাঁকা রাখলে `AI_VIDEO_API_URL/lipsync` ব্যবহার হবে

AI video gateway-এ থাকতে হবে:

- `POST {base}/generate` – JSON payload-এ `image_base64`, `prompt`, `negative_prompt`, `duration_seconds`, `characters`, `acting`, `camera`, `full_body_motion=true`, `preserve_reference_identity=true`। Response-এ সরাসরি `video_url` অথবা `job_id` দিতে হবে।
- `GET {base}/jobs/{job_id}` – job শেষ হলে `video_url`, চললে `status=processing`, ব্যর্থ হলে `status=failed` দিতে হবে।
- `GET video_url` – MP4 bytes ফেরত দিতে হবে।

Lip-sync gateway:

- `POST {base}/lipsync` multipart fields `video` (MP4), `audio` (MP3), `speaker`, `sync_mode=phoneme`, `preserve_identity=true` গ্রহণ করবে। JSON-এ `video_url` ফেরত দেবে।

সার্ভিসের provider-specific adapter/credentials আপনার পছন্দের provider অনুযায়ী gateway-তে বসাতে হবে। API token কখনো episode JSON বা source code-এ লিখবেন না।

## Scene JSON example

```json
{
  "speaker": "mira",
  "characters": ["mira", "baba"],
  "motion": "Mira walks toward camera, stops, turns her torso to Baba and speaks with a worried expression.",
  "acting": {"body_action": "walk_then_turn", "emotion": "worried", "gaze": "baba", "gesture": "right_hand_open"},
  "video_seconds": 6,
  "camera": {"shot": "medium_full_body", "movement": "slow_dolly_in"}
}
```

## Local validation

```bash
pip install -r requirements.txt
python story/acting_manifest.py story/short/s01.json work/acting_manifest.json
python -m py_compile story/ai_video.py story/acting_manifest.py story/episode_builder.py
```

## 3D rig workflow

For true controllable 3D acting, each character needs a rigged 3D asset (armature + facial blendshapes/shape keys). The exported acting manifest is the cue sheet to drive those rigs in Blender. This package does not claim to auto-rig arbitrary images or meshes. A Blender/Rigify asset-preparation stage is still required for a native 3D production pipeline.
