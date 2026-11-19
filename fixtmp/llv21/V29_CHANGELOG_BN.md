# Lovely Loops V29 — End-to-End Kaggle → QC → YouTube Private

## নতুন
- Kaggle GPU kernel dispatch এবং status polling এক workflow-এ।
- Kaggle output থেকে প্রথম MP4 নির্বাচন করে 1080×1920, 24 FPS, 12s MP4 বানানো।
- ffprobe দিয়ে codec stream, resolution, duration, file size validation।
- Thumbnail ও QC JSON report।
- OAuth refresh token দিয়ে YouTube-এ **শুধু Private** upload।
- Final MP4, thumbnail, QC report, upload report GitHub-এ ফেরত/Artifact backup।
- পুরোনো V28 workflow manual fallback হিসেবে রাখা; তার schedule সরানো হয়েছে।

## গুরুত্বপূর্ণ সীমাবদ্ধতা
- 4s LTX clip তিনবার repeat করে 12s করা হয়; seamless loop নিশ্চিত নয়।
- এটি AI image-to-video pipeline; Blender-এর fully rigged professional 3D pipeline নয়।
- Kaggle launch, GPU quota, model download, YouTube API quota/OAuth, GitHub schedule বাস্তব অ্যাকাউন্টে পরীক্ষা করা হয়নি।
- প্রথমবার `dry_run=true` দিয়ে QC পরীক্ষা; তারপর secrets ঠিক থাকলে manual `dry_run=false` দিয়ে Private upload পরীক্ষা করুন।
- GitHub schedule 23:00 India time-এ শুরু হয়; Kaggle ধীর হলে সকাল 05:00-র পরেও শেষ হতে পারে।
