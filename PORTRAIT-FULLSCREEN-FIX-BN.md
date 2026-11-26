# 9:16 Full-Screen Fix (বাংলা)

এই আপডেটে 9:16 Portrait ভিডিওর Preview এবং Export—দুটিতেই StoryKit-এর 16:9 artwork `cover` framing-এ দেখানো হয়। ফলে আগের মতো 16:9 দৃশ্যকে ছোট করে মাঝখানে বসিয়ে ওপর-নিচে বড় ফাঁকা জায়গা থাকে না।

## কী পরিবর্তন হয়েছে
- Canvas preview-তে 9:16 হলে StoryKit artwork frame-এর পুরো উচ্চতা পূরণ করে।
- Remotion/CI export-এ 9:16 হলে stage-টি output height অনুযায়ী বড় হয় এবং কেন্দ্র থেকে crop হয়।
- 16:9 landscape rendering আগের মতোই থাকে।
- Portrait crop-এ artwork-এর ডান-বাম প্রান্ত কাটা যেতে পারে; তাই চরিত্র ও জরুরি prop-গুলো JSON/StoryKit scene-এর কেন্দ্রের কাছাকাছি রাখুন।
- Export settings-এ Aspect Ratio `9:16` নির্বাচন করুন অথবা CI-তে `ASPECT_RATIO=9:16` দিন।

## Output dimensions
- 1080p portrait: 1080 × 1920
- 4K portrait: 2160 × 3840

## Validation
Source-level patch ও ZIP integrity পরীক্ষা করা হয়েছে। এই workspace-এ `node_modules` নেই এবং `vite/client` type definitions অনুপস্থিত, তাই সম্পূর্ণ TypeScript/build/render test চালানো যায়নি।
