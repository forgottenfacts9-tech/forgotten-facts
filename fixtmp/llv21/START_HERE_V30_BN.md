# V30 চালু করার বাংলা নির্দেশনা

## কী পরিবর্তন হয়েছে
- LTX-Video এখন 169 frames তৈরি করবে, যা 24 FPS-এ প্রায় 7 সেকেন্ড।
- FFmpeg আর 4-সেকেন্ডের clip তিনবার repeat করবে না।
- একটিমাত্র native AI clip থেকে 7s, 1080×1920, 24 FPS MP4 তৈরি হবে।
- ইনপুট 6.8 সেকেন্ডের কম হলে Workflow ব্যর্থ হবে; ভুল করে repeat করবে না।

## পরীক্ষা
1. Repository-তে V30 ZIP-এর ফাইল আপডেট করুন।
2. GitHub → Actions → **V30 - Native 7s Kaggle GPU to YouTube Private** খুলুন।
3. প্রথমে `clips_per_image=1`, `steps=8`, `dry_run=true` দিয়ে Manual Run করুন।
4. Artifact-এর `v30_final.mp4` এবং `v30_qc.json` পরীক্ষা করুন।
5. QC-তে duration প্রায় 7.0s, resolution 1080×1920 এবং `repeated_source_clip: false` থাকা উচিত।
6. সব ঠিক থাকলে আলাদা Manual Run-এ `dry_run=false` দিয়ে YouTube Private Upload পরীক্ষা করুন।

## সতর্কতা
169 frames তৈরি করা 97 frames-এর তুলনায় বেশি GPU সময় ও VRAM নিতে পারে। Kaggle session/quota এবং LTX model compatibility বাস্তবে পরীক্ষা করতে হবে। Native 7-second clip মানেই perfect seamless loop নয়।
