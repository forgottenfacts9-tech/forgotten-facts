# Lovely Loops V23 — Interactive Creature Animation

V23 হলো V22-এর পরবর্তী পরীক্ষামূলক আপগ্রেড। লক্ষ্য হলো একা দাঁড়ানো Monster-এর বদলে একই দৃশ্যে একাধিক নিজস্ব Creature, তাদের পারস্পরিক Interaction, স্বাধীন চোখের নড়াচড়া, Feelers/Tentacles-এর articulation এবং একটি Creature-এর শরীরে loop-safe shape-key morph যোগ করা। এটি The Lovely Horror Show-এর নির্দিষ্ট চরিত্র বা দৃশ্য কপি করে না; কেবল broad surreal-creature animation genre থেকে অনুপ্রেরণা নেয়।

## V23-তে বাস্তবে যোগ করা হয়েছে

- `surreal_scene.py`-তে দ্বিতীয় Blender-native companion creature যোগ হয়েছে।
- Companion-এর দুটি স্বাধীন চোখ, pupil glance ও blink animation আছে।
- চারটি articulated feeler/tentacle pivot আলাদা করে animate হয়।
- Companion-এর body mesh-এ Blender Shape Key (`Basis` → `Tall curious form`) দিয়ে গোল/ছোট silhouette থেকে লম্বা silhouette-এ cyclic morph হয়। এটি প্রকৃত mesh deformation, শুধু glow/aura effect নয়।
- Companion মূল চরিত্রের দিকে এগিয়ে আসে, তাকায় এবং bounce-back করে; সব motion cycle-based, তাই loop করা যায়।
- `main.py` এবং GitHub Actions workflow-তে `V23_INTERACTION` ও `V23_MORPHING` control যোগ হয়েছে।

## প্রথম পরীক্ষা — নিরাপদ সেটিং

GitHub → Actions → Auto Upload Loop → Run workflow:

- `dry_run=true`
- `video_count=1`
- `frames=24` (শুধু smoke test; প্রায় ১ সেকেন্ড)
- `samples=8` বা `16`
- Output ভিডিও/ফ্রেম দেখে তারপর 96 বা 192 frames-এ পরীক্ষা করো।

## Variables (ঐচ্ছিক)

- `V23_INTERACTION=true` — companion approach/look/bounce চালু রাখে।
- `V23_MORPHING=true` — shape-key body morph চালু রাখে।
- `V22_MOTION_INTENSITY=1.0` — মূল চরিত্রের secondary motion strength।
- `V22_TRANSFORMATION=true` — মূল চরিত্রের aura pulse চালু রাখে।

## সীমাবদ্ধতা — গুরুত্বপূর্ণ

- V23-তে দ্বিতীয় procedural creature, object-level articulation এবং একটি shape-key morph যোগ হয়েছে; এটি এখনো পূর্ণাঙ্গ production character rig, advanced skinning, realistic muscle simulation, fluid morphing বা professional animator-এর কাজের সমতুল্য নয়।
- Companion-এর morph হলো একটি নির্দিষ্ট mesh-এর shape-key deformation; একটি সম্পূর্ণ আলাদা creature-এ seamless topology-changing transformation নয়।
- Main character-এর আটটি বাহু pivot-based object animation; পূর্ণ skeletal hand/finger rig নয়।
- Blender এখানে উপলব্ধ না থাকায় এই পরিবেশে Blender render চালিয়ে যাচাই করা যায়নি। প্রথমে GitHub Actions-এ dry-run করো। Syntax/self-test সফল হলেও render quality এবং Blender API compatibility বাস্তব workflow-তেই নিশ্চিত হবে।
- GitHub Actions CPU-তে প্রতিদিন তিনটি 1080×1920 high-quality render নিশ্চিত নয়। আগে কম resolution/কম frame দিয়ে benchmark করো। GPU/দীর্ঘ render-এর জন্য আলাদা hosted GPU runtime প্রয়োজন হতে পারে।

## Quality target

প্রথমে 540×960, 24–48 frames, 8–16 samples দিয়ে test করো। Scene ঠিক থাকলে 720×1280 বা 1080×1920 এবং 96/192 frames ধাপে ধাপে বাড়াও। একবারে তিনটি scheduled video চালু কোরো না—প্রথমে একটি render ও dry-run সফল করো।
