# ২০টি ভিডিও স্ক্রিপ্ট-জেনারেশন JSON prompt

`prompts/video_prompt_catalog.json`-এ **১০টি Short ও ১০টি Long** ভিডিওর prompt brief রাখা হয়েছে। এগুলো সম্পূর্ণ narration/script বা ready-to-render video নয়; কোনো LLM-কে দিয়ে pipeline-এর script JSON তৈরি করানোর জন্য। সব brief-এ Hindi (`hi-IN`) narration চাওয়া হয়েছে, কারণ বর্তমান sample scripts-এর ভাষা Hindi। বিষয়গুলো history/archaeology-ভিত্তিক; factual claim, সাল ও ব্যাখ্যা যাচাই করার নির্দেশ prompt-এ আছে।

## Prompt বাছাই ও কপি করা

প্রথমে ID-গুলো দেখুন:

```bash
python tools/show_video_prompt.py short
python tools/show_video_prompt.py long
```

একটি সম্পূর্ণ assembled prompt বের করতে:

```bash
python tools/show_video_prompt.py short short-01-fire
python tools/show_video_prompt.py long long-07-indus-water-cities
```

প্রিন্ট হওয়া prompt-টি পছন্দের LLM-এ দিন। LLM-কে শুধু একটি script JSON ফেরত দিতে বলা আছে; ফলটি `scripts/`-এ নতুন `.json` ফাইল হিসেবে সংরক্ষণ করুন। Prompt brief-এ অনিশ্চিত তথ্যকে নিশ্চিতভাবে না বলা, `source_notes` যোগ করা, English `visual_prompt`, supported action/prop ব্যবহার এবং renderer-এর output contract মানার নির্দেশ রয়েছে।

## যাচাই

Catalog-এ ঠিক ১০টি করে prompt আছে কি না:

```bash
python tools/check_video_prompt_catalog.py
```

উৎপন্ন story JSON-এর structure যাচাই:

```bash
python tools/generate_story.py --input scripts/my-new-story.json --output work/my-new-story.validated.json
```

তারপর story-টি profile duration ও scene checks-এ যাচাই করে build/render করুন। AI prompt catalog নিজে LLM বা Kaggle call করে না; script লেখা/যাচাই করার পর আলাদাভাবে Kaggle render চালাতে হবে।

## সময় ও দৈর্ঘ্য

- **Short:** ৩০–৬০ সেকেন্ড, লক্ষ্য narration ৯৫–১১৫ শব্দ, ৫–৭টি scene।
- **Long:** ৭–১০ মিনিট (৪২০–৬০০ সেকেন্ড), লক্ষ্য narration ৯৫০–১,২৫০ শব্দ, ২৪–৩০টি scene।

LLM-এর তৈরি script final নয়—বিশেষত তারিখ, প্রত্নতাত্ত্বিক ব্যাখ্যা, source_notes, Hindi narration, scene timing ও visual prompt মানুষ দিয়ে যাচাই করে তবেই render করুন।