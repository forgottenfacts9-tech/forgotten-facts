# Anime Studio V11.2.2 Complete Edition

এই সংস্করণটি দুটি সরবরাহ করা ZIP একত্র করে তৈরি। বিস্তৃত teaser package-এর সব ফাইল রাখা হয়েছে; একই path-এ ভিন্ন কনটেন্ট থাকলে `action-fixed` ZIP-এর সংস্করণকে মূল সংস্করণ হিসেবে নেওয়া হয়েছে। পুরোনো teaser সংস্করণগুলো `migration_conflicts/teaser_original/`-এ সংরক্ষিত।

## গুরুত্বপূর্ণ
- এটি merged source package; সম্পূর্ণ end-to-end ভিডিও রেন্ডার, Kaggle execution, বা YouTube upload বাস্তবে চালিয়ে যাচাই করা হয়নি।
- AI depth estimation-এর জন্য `transformers` ঐচ্ছিক dependency হিসেবে যোগ করা হয়েছে; মডেল ডাউনলোডে ইন্টারনেট ও অতিরিক্ত RAM/ডিস্ক লাগতে পারে।
- Blender, FFmpeg, Google OAuth credentials এবং Kaggle secrets আলাদাভাবে configure করতে হবে।

## Quick start
1. Python 3.10+ পরিবেশে `pip install -r requirements.txt` চালান।
2. `python tools/preflight_full.py` দিয়ে preflight চালান।
3. README_BN.md এবং ANIME_STUDIO_V11_FULL_CINEMATIC_README_BN.md পড়ুন।

## Merge policy
- Primary conflict winner: `anime-studio-v11-2-1-action-fixed.zip`
- Additional files: `anime-studio-v11-2-1-teaser.zip`
- Conflicting originals preserved in `migration_conflicts/teaser_original/`.
