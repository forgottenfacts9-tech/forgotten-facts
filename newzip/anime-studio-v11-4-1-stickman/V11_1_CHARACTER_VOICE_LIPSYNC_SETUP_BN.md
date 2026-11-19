# Character Consistency, LoRA ও Hindi Voice/Lip Sync Setup (Final Integration)

## ১. Character LoRA (প্রতি চরিত্রে একবার)

1. `story/lora_refs/hina/`, `story/lora_refs/ren/`, `story/lora_refs/mei/` ফোল্ডারে সংশ্লিষ্ট চরিত্রের **৮–২০টি অনুমোদিত reference image** রাখুন। একই চরিত্রের মুখ, চুল, পোশাক ও বয়স যেন সব ছবিতে একই থাকে।
2. GitHub → Actions → **Train Character LoRA** → `hina` নির্বাচন করে Run করুন। পরে `ren` ও `mei`-এর জন্য একইভাবে একবার করে চালান।
3. Training সফল হলে LoRA ফাইলগুলো private Kaggle dataset `story-characters-lora`-তে জমা হবে।
4. Anime Shorts/Long workflow চালানোর সময় `use_lora=true` দিন। Workflow dataset থেকে LoRA লোড না হলে কাজ থামবে; ভুল করে LoRA ছাড়া render করবে না।
5. Training output-এ তিনটি validation image না তৈরি হলে LoRA publish হবে না।

**গুরুত্বপূর্ণ:** ৮–২০টি আসল reference image ছাড়া প্রকৃত character LoRA তৈরি করা যায় না। ZIP-এ কোনো কৃত্রিম/ভুয়া trained weight দেওয়া নেই। Character identity consistency বাড়ে, শতভাগ নিখুঁত হয় না।

## ২. Hindi Voice

Shorts/Long workflow এখন video build-এর আগে `tools/test_hindi_voices.py` চালায়। এটি Edge TTS-এ Hina, Ren, Mei ও Narrator-এর configured Hindi voice বাস্তবে synthesize করে এবং ffprobe দিয়ে audio পরীক্ষা করে। কোনো voice unavailable হলে render শুরু হওয়ার আগেই workflow ব্যর্থ হবে।

Default voice mapping `story/series_bible.json`-এ: Hina/Mei = `hi-IN-SwaraNeural`; Ren/Narrator = `hi-IN-MadhurNeural`। Internet connection প্রয়োজন। Edge TTS একটি online service; এর availability/terms তৃতীয় পক্ষ নিয়ন্ত্রণ করে।

## ৩. Hindi Lip Sync

Lip-sync adapter এখন compatible API-এর `/health` এবং `/lipsync` endpoint পরীক্ষা করে; returned MP4-তে video stream ও valid duration আছে কি না যাচাই করে।

GitHub repository → Settings → Secrets and variables → Actions-এ এই secret দিন:

- `LIP_SYNC_API_URL` = GPU-তে চালু থাকা MuseTalk-compatible API-এর base URL (যেমন `https://your-service.example`)
- `AI_VIDEO_API_TOKEN` = API-তে authentication থাকলে token

API contract:
- `GET /health` → JSON `{"ready": true}`
- `POST /lipsync` → multipart fields `video` (MP4), `audio` (MP3), `speaker`, `sync_mode=phoneme`, `preserve_identity=true`
- Response: MP4 bytes অথবা JSON `{"video_url": "https://.../result.mp4"}`

Workflow input `require_lip_sync=true` করলে service health check ব্যর্থ হলে বা কোনো speaking scene lip-sync না হলে পুরো render fail করবে; `false` হলে lip-sync unavailable হলে original AI clip থাকবে।

**বাস্তব সীমাবদ্ধতা:** MuseTalk-এর official project-এ multilingual audio conditioning আছে, তবে তাদের প্রকাশিত language examples-এ Hindi-এর নির্দিষ্ট guarantee নেই; anime-style faces-এ face detection-ও সবসময় কাজ নাও করতে পারে। তাই Hindi+anime result sample দিয়ে যাচাই না করে perfect lip-sync দাবি করা যাবে না। GPU inference service চালু থাকতে হবে; Kaggle free session স্থায়ী API host নয়।

## ৪. Preflight Commands

```bash
python tools/check_character_assets.py
python tools/test_hindi_voices.py
python -m unittest discover -s tests -v
```

LoRA-required check (trained weights Kaggle dataset-এ attached থাকা অবস্থায় Kaggle environment-এ চালাতে হবে):

```bash
python tools/check_character_assets.py --require-lora
```
