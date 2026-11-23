# DayOne Code Studio

Video studio (React + Vite) and GitHub Actions pipeline that renders MP4 films. English narration only.

## Make a video (no local setup, GitHub Actions only)

1. Add repository secrets: `GEMINI_API_KEY`, and for your cloned voice `KAGGLE_USERNAME` + `KAGGLE_KEY` (or `KAGGLE_API_TOKEN`).
2. Put a 5–15 s recording of your own voice in `voice-samples/reference.wav`.
3. Run **Co-Authored Film Pipeline** with `draft_json_for_human_review`. Download `ai-generated.json`.
4. Edit the script in your own words, save it as `films/my-video.json`, push.
5. Run **Trigger Kaggle F5-TTS Kernel** with `film_file = films/my-video.json` and `render_mp4 = true`.
   It clones your voice on a free Kaggle GPU, mixes voice + music + SFX and renders the final MP4 (artifact `dayone-film-cloned-voice`).

Other workflows: **Render film** (music + SFX, optional stock Gemini voice) and **CI verify**.

## Run the studio locally

```
npm install
cp .env.example .env.local   # set GEMINI_API_KEY
npm run dev
```
