# V12.3 — Fixed Character Cutout + 2D Rig (বাংলা)

## কীভাবে কাজ করে
- `workflow_01_stickman_master.png` এবং `workflow_02_detailed_cartoon_master.png`-ই অপরিবর্তনীয় Master Sheet।
- `tools/extract_master_characters.py` ওই দুই Sheet থেকে ১৬টি আলাদা character sprite crop করে এবং edge-connected paper background transparent করে।
- প্রতিটি sprite-এর পাশে `.rig.json` থাকে। এই JSON-এ head/torso/arms/legs-এর normalized mask polygon ও pivot আছে।
- `ink_explainer/animation/fixed_sprite_rig.py` ওই একই PNG pixel mask করে joint rotate/offset করে; character-এর চেহারা diffusion দিয়ে নতুন করে আঁকে না।
- `scene_compositor.composite_fixed_character()` generated background-এর উপর approved sprite বসায়। Background AI দিয়ে বানানো যেতে পারে, কিন্তু character sprite আলাদা ও fixed থাকে।
- Stickman ও Detailed Cartoon-এর asset folder এবং profile আলাদা; Shorts/Long একই style folder ব্যবহার করে।

## প্রথমবার চালানো
```bash
python tools/extract_master_characters.py
python tools/render_fixed_character.py --style stickman --character main_human --action walk
python tools/render_fixed_character.py --style detailed_cartoon --character ancient_human --action walk
```

## গুরুত্বপূর্ণ production note
এটি এখন একটি কার্যকর starter cutout-rig pipeline; ১৬টি sprite master sheet থেকে স্বয়ংক্রিয়ভাবে crop করা হয়েছে। Rig polygon-গুলো starter segmentation guide—চুল, পোশাক, অস্ত্র বা শরীরের আকৃতি অনুযায়ী প্রতিটি চরিত্রের `.rig.json` একবার fine-tune করতে হবে, নইলে joint seam/overlap দেখা যেতে পারে। Animal-এর rig-ও আলাদা করে tune করা উচিত। একবার ঠিক করলে সেই sprite ও rig Shorts এবং Long উভয় workflow-তে পুনর্ব্যবহার হবে।

**Identity guarantee:** render-এ কোনো diffusion model character redraw করে না; source sprite-এর pixels-ই ব্যবহার হয় (rotation/translation-এর resampling ছাড়া)। Pose ও limb motion-এর মান rig mask-এর calibration-এর উপর নির্ভর করে।
