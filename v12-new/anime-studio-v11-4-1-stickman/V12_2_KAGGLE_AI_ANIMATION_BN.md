# Anime Studio V12.2 — Kaggle AI Animation Engine

এই আপগ্রেডে V11.4.1-এর পুরোনো pipeline মুছে ফেলা হয়নি। নতুন AI animation layer আলাদা করে যোগ করা হয়েছে।

## চারটি আলাদা রান
- `STYLE=stickman`, `FORMAT=short`
- `STYLE=stickman`, `FORMAT=long`
- `STYLE=detailed_cartoon`, `FORMAT=short`
- `STYLE=detailed_cartoon`, `FORMAT=long`

একবারে একটি style/format চালান। দুই style-এর master reference ও profile আলাদা; একটির prompt অন্যটিতে ব্যবহার করবেন না।

## মডেল/কম্পোনেন্ট
- Keyframe image: আপনার সংযুক্ত Image Generation API (provider-agnostic adapter)
- Character reference: আলাদা master reference image + style profile invariants
- Pose estimation: `controlnet-aux` OpenPose detector (DWPose backend দিয়ে বদলানো যায়)
- Pose-conditioned motion: AnimateDiff MotionAdapter + SD 1.5 OpenPose ControlNet
- Video export: Diffusers `export_to_video`; final assembly-তে FFmpeg ব্যবহার করা যাবে

## Kaggle setup
1. Kaggle Notebook-এ GPU accelerator চালু করুন; Internet অনুমতি দিন (মডেল প্রথমবার ডাউনলোডের জন্য)।
2. ZIP-টি Kaggle Dataset হিসেবে যোগ করুন বা notebook-এর extraction cell ব্যবহার করুন।
3. Kaggle Secrets-এ `IMAGE_API_URL` এবং প্রয়োজন হলে `IMAGE_API_KEY` যোগ করুন।
4. `jobs/<style>_<format>.json` তৈরি করুন। উদাহরণ:

```json
{
  "style": "stickman",
  "format": "short",
  "scenes": [
    {"id": "s01", "character": "main_human", "prompt": "A prehistoric hunter discovers fire in a cave"}
  ]
}
```

5. `kaggle/v12_animation_engine.py`-এর cell-গুলো ক্রমানুসারে চালান। `PROJECT`-কে আপনার Kaggle dataset path অনুযায়ী সেট করুন।

## Image API adapter contract
`IMAGE_API_URL`-এ POST JSON পাঠানো হয়: `prompt`, `width`, `height`, `style`, এবং ঐচ্ছিক `reference_image_base64`। Response-এ `image_base64`, `image_url`, অথবা OpenAI-style `data[0].b64_json` থাকতে হবে। আপনার API-এর request/response schema আলাদা হলে `ImageGenerationAPI.generate()`-এ শুধু adapter অংশটি মিলিয়ে নিন। API key কোডে লিখবেন না।

## গুরুত্বপূর্ণ সীমাবদ্ধতা
- IP-Adapter এখানে বাধ্যতামূলক dependency নয়; master reference keyframe API-তে পাঠানো হয়। Provider reference-image conditioning না নিলে adapter-এ সেটি যুক্ত করতে হবে।
- OpenPose detector হলো pose estimator, নিজে থেকে নতুন choreography বানায় না। Notebook-এর baseline pass প্রতি scene-এর pose map ধরে 16-frame clip বানায়; চলমান action চাইলে scene manifest-এ pose sequence/একাধিক keyframe যোগ করে frame-by-frame ControlNet conditioning করতে হবে।
- AnimateDiff diffusion-এর কারণে মুখ/পোশাকে drift হতে পারে। Character identity 100% নিশ্চিত নয়। Strict consistency-র জন্য approved keyframe/cutout rig animation-কে final source হিসেবে রাখুন এবং drift হওয়া clip বাতিল করুন।
- T4 16GB-এ SD1.5 AnimateDiff-ও ধীর/মেমরি-সীমাবদ্ধ হতে পারে। 512px-এর মধ্যে কাজ করুন, scene-by-scene render করুন, output Kaggle Dataset/Drive-এ সংরক্ষণ করুন। Long video একবারে render করবেন না।
- মডেলগুলোর লাইসেন্স ও commercial-use শর্ত YouTube monetization-এর আগে আলাদাভাবে যাচাই করুন।

## Output
`/kaggle/working/outputs/<style>_<format>/`-এ `keyframes/`, `poses/`, `clips/`, `asset_manifest.json` তৈরি হবে।
