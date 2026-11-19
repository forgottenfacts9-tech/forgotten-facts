# Hindi setup (GitHub → Kaggle → FFmpeg) — V14

इस repo में **दो workflow** हैं:

| Workflow | Script | वीडियो की लंबाई | कब चलता है |
|---|---|---|---|
| **Render SHORT video (30-60 sec)** | `scripts/short.json` | 30–60 सेकंड | `scripts/short.json` push करने पर, या Actions → Run workflow |
| **Render LONG video (7-10 min)** | `scripts/long.json` | 7–10 मिनट | `scripts/long.json` push करने पर, या Actions → Run workflow |

## Runner चुनें: kaggle (डिफ़ॉल्ट) या github
Actions → workflow → **Run workflow** में `runner` का विकल्प आता है:

| runner | क्या होता है | कब चुनें |
|---|---|---|
| `kaggle` (डिफ़ॉल्ट) | प्रोजेक्ट का zip notebook के अंदर रखकर Kaggle पर push होता है; GPU उपलब्ध होने पर script-specific AI backgrounds बनते हैं। Kaggle पर `git clone` नहीं होता, इसलिए repo private रह सकता है। | AI backgrounds के लिए यही चुनें। |
| `github` | TTS, Chromium render, FFmpeg GitHub runner पर चलते हैं; AI background stage नहीं चलता और procedural vector backgrounds इस्तेमाल होते हैं। | Kaggle secrets/GPU उपलब्ध न हों। |

ক্যারেক্টার role/type এবং প্রতিটি scene-এর Kaggle background সেট করার বাংলা নির্দেশনা: [CHARACTER_AND_BACKGROUND_WORKFLOW_BN.md](docs/CHARACTER_AND_BACKGROUND_WORKFLOW_BN.md)।

स्क्रिप्ट फ़ाइल push करने पर workflow अपने-आप `kaggle` runner से चलता है।
हर run के अंत में log में हर चरण का समय और render की गति (frames/s) छपती है; इससे आप लंबे वीडियो का समय पहले से जोड़ सकते हैं।

## एक बार का setup
1. GitHub repo बनाएँ और यह पूरा project push करें (private चलेगा)।
2. **Kaggle डिफ़ॉल्ट चलाने के लिए आवश्यक:** Settings → Secrets and variables → Actions में `KAGGLE_USERNAME` और `KAGGLE_API_TOKEN` (नया `KGAT_...` token) **या** `KAGGLE_KEY` (पुरानी key) रखें, और Kaggle account में phone verification कर लें।
3. GitHub → Actions → **Render SHORT video** → Run workflow (`runner=kaggle`) से पहला test चलाएँ।
4. पूरा होने पर Actions run के **Artifacts** में `stickman-video-short` (या `-long`) मिलेगा: `final_stickman_video.mp4`, `thumbnail.jpg`, `youtube-metadata.txt`, `storyboard.md`, `package-lock.json`।
5. पहले सफल run के बाद artifact का `package-lock.json` repo में commit करें, ताकि `hyperframes` का version pin हो जाए और बाद में अचानक न बदले।

## रोज़ का काम
- Script बदलें → push करें → संबंधित workflow अपने-आप चलेगा।
- Push से पहले `npm run check` चलाएँ: यह बताता है कि अनुमानित लंबाई सीमा में है या नहीं।
- शब्द-सीमा का अंदाज़ा: ~2.05 शब्द प्रति सेकंड (असली Hindi TTS से मापा: 106 शब्द ≈ 52 सेकंड)। Short ≈ 65–120 शब्द, Long ≈ 870–1,230 शब्द।

## Hindi-specific
- डिफ़ॉल्ट TTS voice: `hi-IN-MadhurNeural` (`TTS_VOICE` से बदलें; `hi-IN-SwaraNeural` महिला voice है)। रफ़्तार `TTS_RATE` (डिफ़ॉल्ट `-8%`) से बदलती है।
- Captions, thumbnail और subtitles के लिए Noto Sans Devanagari; `tools/setup_hindi_font.sh` इसे लाता है।
- Lip-sync के लिए `ESPEAK_VOICE=hi`। Lip-sync अनुमानित है, publish से पहले वीडियो देख लें।
- Music/SFX: repo की `mystery`/`tension` tracks और bundled SFX सिर्फ़ synthetic test placeholders हैं—final publish audio नहीं। `tools/make_placeholder_audio.sh` केवल **ग़ायब** फ़ाइलें बनाता है; अपनी original/licensed audio उसी नाम से `assets/` में रखें, वह overwrite नहीं होगी। Publish से पहले source/license record रखें।

## अगर कोई गेट fail हो
- `... narration is Xs, outside A-Bs`: script छोटा/लंबा करें, या `TTS_RATE` बदलें। Browser render शुरू होने से पहले ही रुक जाता है, इसलिए समय बर्बाद नहीं होता।
- `runner=github`: log सीधे Actions पेज पर दिखता है। `runner=kaggle`: Kaggle log `kaggle_output/<profile>/` के अंदर artifact में रहता है (fail होने पर भी)।
