# ZIP pipeline পর্যালোচনা ও সংশোধন

## কেন আগের ফল চ্যানেলের মতো হচ্ছিল না

চ্যানেলের সাম্প্রতিক ভিডিও ও একটি নমুনা ভিডিও দেখে যে বৈশিষ্ট্যগুলো গুরুত্বপূর্ণ মনে হয়েছে: কয়েক সেকেন্ড পরপর নতুন দৃশ্য, পরিষ্কার হাতে-আঁকা 2D অবজেক্ট, সহজ চরিত্র, তুলনা/ডায়াগ্রাম, এবং গুরুত্বপূর্ণ শব্দের ছোট title card। এটি high-level style analysis—আপনার pipeline-কে নিজস্ব ink-explainer treatment-এ উন্নত করা হয়েছে, channel-owner-এর exact clone করার জন্য নয়। [চ্যানেল][1] [নমুনা ভিডিও][2]

ZIP-এর `scripts/short.json` হলো প্রায় ৫২ সেকেন্ডের ৭-দৃশ্যের sample। চ্যানেলের long-form video-এর তুলনায় এটি অনেক ছোট; `--profile long` নিলে storytelling দৈর্ঘ্য বেশি কাছাকাছি হবে। `long.json`-এ ২৯টি scene এবং প্রায় ৮.৬ মিনিটের narration আছে।

আগের Kaggle notebook AI background বানালেও prompt মূলত environment-এর নাম থেকে তৈরি হতো; scene-এর নির্দিষ্ট গল্প, শহর, বস্তু বা shot description ভালোভাবে কাজে লাগত না। আরও বড় সমস্যা ছিল AI-video helper আলাদা command হিসেবে ছিল, render pipeline সেটি চালাত না, এবং তার output composition-এ বসানো হতো না। Builder প্রতিটি actor-কে সব scene-এ দেখাত, ফলে দৃশ্য বদলালেও একই cast সবসময় পর্দায় থাকত।

## কী সংশোধন করা হয়েছে

`tools/generate_ai_backgrounds.py` এখন scene-এর `visual_prompt`, পুরোনো `background_prompt`/`image_prompt`, caption, narration ও props থেকে prompt তৈরি করে। Default image model হলো `stable-diffusion-v1-5/stable-diffusion-v1-5`; background plate-এ মানুষ/চরিত্র বাদ রাখার নির্দেশ দেয়, যাতে foreground character-এর পরিচয় vector rig-এ স্থির থাকে। Resolution ও inference settings Kaggle environment variables দিয়ে বদলানো যায়।

`tools/generate_ai_motion.py` এখন Wan 2.1 T2V 1.3B ব্যবহার করে। `ai_video: true` চিহ্নিত নির্বাচিত scene-এর frame sequence তৈরি হয়। Builder frame-গুলোকে GSAP timeline-এ বসায়, যাতে HyperFrames render-এ frame change narration timing-এর সঙ্গে synchronized হয়। Video plate চরিত্রের rig-এর নিচে থাকে; চরিত্রের ধারাবাহিকতার জন্য puppet-ই সামনে থাকে। Default-এ সর্বোচ্চ দুইটি AI-video scene তৈরি হয়।

Scene অনুযায়ী চরিত্র দেখানো/লুকানোর জন্য এখন `characters`, `continuity.character_ids`, অথবা `actorBeats`-এর actor IDs পড়া হয়। Narration-এর speaker প্রথম দৃশ্যমান actor বা `speaker` field থেকে ঠিক হয়। Long sample-এ তিনটি নির্দিষ্ট English visual prompt ও দুইটি AI-video flag যোগ করা হয়েছে; short sample-এ একটি করে উদাহরণ আছে।

## Kaggle-এ ব্যবহার

`kaggle/stickman-render.ipynb`-এ Internet ও GPU চালু রেখে notebook চালান। Notebook default-এ AI image ও AI video stage enable করে; video generation-এর জন্য scene-এ `ai_video: true` থাকা দরকার। প্রথমবার Hugging Face weights নামাতে Internet ও disk space লাগবে। GPU quota না থাকলে generator নিরাপদে skip করে এবং vector/static fallback চলতে পারে।

নিজস্ব script-এ প্রতিটি scene-এর জন্য English prompt দিন। `visual_prompt` নির্দিষ্ট AI image plate তৈরি করে; `video_prompt` শুধু নির্বাচিত moving plate-এ ব্যবহার করুন, যাতে runtime কম থাকে। `ENABLE_AI_BACKGROUNDS=0` static AI plate বন্ধ করে; `ENABLE_AI_VIDEO=0` Wan বন্ধ করে; `MAX_AI_VIDEO_SCENES` video scene-এর সর্বোচ্চ সংখ্যা বদলায়; `AI_VIDEO_FRAMES` frame count নিয়ন্ত্রণ করে।

```json
{
  "caption": "নদীর পাশে প্রথম শহর",
  "environment": "river",
  "characters": ["hero"],
  "visual_prompt": "An early river settlement with mud-brick homes, grain stores and a temple platform; empty background, no people.",
  "ai_video": true,
  "video_prompt": "A slow illustrated pan across an early river settlement at sunrise, smoke drifting above mud-brick homes, no people."
}
```

## License ও সীমাবদ্ধতা

Stable Diffusion 1.5 model card-এ CreativeML OpenRAIL-M license দেখানো হয়েছে; এটি open-weight হলেও ব্যবহারে শর্ত আছে। Wan 2.1 T2V 1.3B Diffusers model card-এ Apache-2.0 এবং 480p/consumer-GPU guidance উল্লেখ করা হয়েছে। আগের SDXL Turbo model card-এ commercial use-এর জন্য Stability AI license-এ নির্দেশ দেয়। তাই পুরোনো defaults-কে সরাসরি “commercially free” বলা যেত না। Monetized channel-এ ব্যবহারের আগে model terms, asset/music rights, platform rules, এবং output rights নিজে যাচাই করুন. [SD 1.5 card][3] [Wan card][4] [SDXL Turbo card][5]

Wan output সংক্ষিপ্ত illustrated background plate—সম্পূর্ণ animated character scene নয়। তারিখ, বৈজ্ঞানিক দাবি, চরিত্রের অঙ্গ/মুখ, continuity ও AI output মানব-পর্যালোচনা করুন। এই ZIP review-এ Kaggle GPU inference চালানো হয়নি; runtime ও final MP4 quality এখানে দাবি করা হচ্ছে না।

## Lip-sync উন্নতি

Kaggle render এখন Edge TTS-এর তৈরি প্রতিটি scene audio-র সঙ্গে সেই scene-এর Hindi narration transcript CTC forced-align করে। Vakyansh Hindi wav2vec2 থেকে পাওয়া token-frame timing-কে broad mouth viseme-এ রূপান্তর করা হয়। V14 rig-এ speech-এর জন্য আলাদা SVG mouth path আছে; ফলে pose/expression update কথা বলার mouth shape-কে মুছে দেয় না। CTC alignment না চললে পুরোনো Edge word timing থেকে grapheme-based fallback থাকে। Model weights প্রথমবার Hugging Face থেকে নামাতে Internet দরকার। [Vakyansh model card][6] [CTC alignment method][7]

এটি আগের “প্রতি শব্দ সমান ভাগ করে অক্ষর চালানো” পদ্ধতির চেয়ে অনেক বেশি audio-based timing দেয়, কিন্তু CTC grapheme alignment-কে নিখুঁত phoneme ground truth বলা যায় না। উচ্চারণ, বিশেষ নাম এবং numerals-এর জন্য final preview মানব-পর্যালোচনা করুন। এই পরিবেশে Kaggle model weights download/GPU inference চালানো হয়নি।

## যাচাই করা ফল

Python unit suite-এর ৪৪টি test pass করেছে; script duration check-এ short ৫১.৭ সেকেন্ড এবং long ৫১৮.৫ সেকেন্ড পাওয়া গেছে। `node --check` এবং Python compile check-ও pass করেছে। এই checks model download, Kaggle GPU inference, browser render বা final MP4-এর visual quality পরীক্ষা করে না; Kaggle-এ preview render দেখে নিন।

[1]: https://www.youtube.com/@Inkexplainer96 "Ink Explainer channel page"
[2]: https://www.youtube.com/watch?v=xmQk_oLVau0 "Reference sample video"
[3]: https://huggingface.co/stable-diffusion-v1-5/stable-diffusion-v1-5 "Stable Diffusion v1-5 model card"
[4]: https://huggingface.co/Wan-AI/Wan2.1-T2V-1.3B-Diffusers "Wan 2.1 T2V 1.3B Diffusers model card"
[5]: https://huggingface.co/stabilityai/sdxl-turbo "SDXL Turbo model card"

[6]: https://huggingface.co/Harveenchadha/vakyansh-wav2vec2-hindi-him-4200 "Vakyansh Hindi wav2vec2 model card"
[7]: https://docs.pytorch.org/audio/stable/tutorials/forced_alignment_tutorial.html "PyTorch Audio CTC forced alignment tutorial"
