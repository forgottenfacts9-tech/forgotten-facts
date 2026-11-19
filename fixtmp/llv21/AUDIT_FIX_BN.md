# Audit fixes (Final Audited -> Fixed)

1. **kaggle_clips/make_clips.py**: 480x832x169 সবসময় Kaggle T4-তে CUDA out-of-memory দেয় (attention ~17 GB)। এখন (352x640x97) থেকে শুরু করে ব্যর্থ হলে নিজে ছোট মাপে (320x576x97, 288x512x89, 256x448x89) আবার চেষ্টা করে। loop master-এর জন্য ন্যূনতম ৮৪ ফ্রেম লাগে, তাই সব মাপে ≥৮৯ ফ্রেম রাখা হয়েছে।
2. **v32_end_to_end.yml**: `clips_per_image`/`steps` ইনপুট Kaggle স্ক্রিপ্টে বসানোর লাইনটা চুপচাপ কিছু করত না (ডিফল্ট মান না মেলায়)। এখন regex দিয়ে ঠিকভাবে বসে।
3. **v32_end_to_end.yml**: ভোর ৫টা পর্যন্ত অপেক্ষার `sleep` ধাপ Actions মিনিট খরচ করত (Private রিপোতে দিনে কয়েক ঘণ্টা)। এখন ঐচ্ছিক: Variable `WAIT_UNTIL_5AM=true` দিলে তবেই অপেক্ষা করে। আপলোড Private-ই, তাই অপেক্ষা না করাই ভালো।

যা এখনো যাচাই হয়নি: Kaggle-এ আসল LTX চালানো, YouTube আপলোড, shedule চালানো।
