# Lovely Loops V12 — Image থেকে AI Motion Plan

এই আপডেটে একটি **image-analysis → motion-plan → Wan prompt** ধাপ যোগ হয়েছে। তুমি Monster-এর ছবি দিলে Vision-Language Model ছবিতে দৃশ্যমান অংশগুলো শনাক্ত করে সম্ভাব্য নিরাপদ মুভমেন্টের খসড়া এবং Wan Image-to-Video prompt বানাবে। এরপর prompt ComfyUI/Wan workflow-তে ব্যবহার করবে।

## Kaggle-এ চালানো

1. Kaggle Notebook-এ GPU চালু করো এবং Internet enable করো (মডেল প্রথমবার ডাউনলোড হবে)।
2. তোমার ছবি `/kaggle/working/my_monster.png` নামে রাখো, অথবা path বদলাও।
3. একটি cell-এ চালাও:

```bash
!pip install -q -U transformers accelerate qwen-vl-utils
!python kaggle/auto_motion_plan.py --image /kaggle/working/my_monster.png --out /kaggle/working/motion_plan
```

4. `motion_plan/motion_plan.json`-এ ছবির বিশ্লেষণ ও `safe_motion_candidates` দেখো।
5. `motion_plan/wan_prompt.txt` ComfyUI Wan Image-to-Video positive prompt-এ ব্যবহার করো। Negative prompt-এর নমুনা `ai_motion/COMFYUI_PROMPT_TEMPLATE.txt`-এ আছে।
6. প্রথমে ৫ সেকেন্ডের কম motion-strength test করো। ভালো হলে resolution/length বাড়াও।

## কী স্বয়ংক্রিয়, কী নয়

- স্বয়ংক্রিয়: দৃশ্যমান বৈশিষ্ট্যের AI বিশ্লেষণ, সম্ভাব্য movement suggestion, prompt তৈরি।
- ComfyUI/Wan model, node setup ও weights আলাদাভাবে ইনস্টল করতে হবে; ZIP-এ ভারী model weights নেই।
- এটি স্বয়ংক্রিয়ভাবে pixel-perfect segmentation বা Blender bone rig তৈরি করে না। AI বিশ্লেষণে ভুল হতে পারে—JSON দেখে prompt সম্পাদনা করো।
- Wan I2V পুরো ছবিকে animate করে; আলাদা হাত/চোখের নির্ভুল independent control নিশ্চিত নয়। সত্যিকারের আলাদা articulation-এর জন্য Blender-এ segmentation + custom rig/weight painting দরকার।

## পরিচয় ধরে রাখার নিয়ম

Prompt-এ character-এর রং, silhouette, চোখ/হাতের সংখ্যা, মুখ ও markings অপরিবর্তিত রাখতে বলো। একবারে ২–৩টি movement-এর বেশি দিও না। অস্বাভাবিক morphing হলে motion strength কমাও।

## মডেল ও রিসোর্স

Vision model: `Qwen/Qwen2.5-VL-3B-Instruct` (প্রথম রানেই Hugging Face থেকে নামবে)। Kaggle GPU memory/Internet/Quota অনুযায়ী চলা নির্ভর করবে। Wan checkpoint ও ComfyUI আলাদাভাবে সেটআপ করতে হবে।
