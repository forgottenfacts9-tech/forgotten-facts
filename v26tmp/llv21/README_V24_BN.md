# Lovely Loops V24 — Skeletal & Organic Deformation Prototype

V24 হলো V23-এর উপর ভিত্তি করে একটি উন্নত Blender prototype। এতে মূল Creature-এর torso-তে weighted Armature deformation, torso Shape Keys এবং companion-এর সঙ্গে fusion-style interaction যোগ করা হয়েছে। লক্ষ্য broad professional 3D creature-animation quality; অন্য কোনো চ্যানেলের নির্দিষ্ট Character বা animation হুবহু কপি করা নয়।

## V24-তে কোডে যোগ করা হয়েছে

1. **Weighted skeletal torso rig:** Blender Armature-এ root, spine, chest, neck, head এবং দুই পাশের arm bones তৈরি হয়। মূল torso mesh-এ root/spine/chest vertex groups ও Armature modifier দেওয়া হয়।
2. **Skeletal pose animation:** spine, chest, neck ও head bone-এ loop-safe rotation দেওয়া হয়।
3. **Organic mesh deformation:** hero torso-তে `Organic stretch` ও `Impact squash` Shape Keys যুক্ত; companion-এর আগের `Tall curious form` morph-ও থাকে।
4. **Creature-to-creature fusion-style interaction:** companion hero-এর দিকে এগিয়ে এসে বড় হয়; hero torso একই সময়ে squash/stretch করে। এটি একটি stylized fusion illusion, topology-changing seamless species morph নয়।
5. **Loop-safe motion:** animation-এর মানগুলো sine/cosine cycle থেকে আসে, তাই প্রথম ও শেষের pose মিলিয়ে loop করা যায়।

## কী এখনো সম্পূর্ণ নয়

- Armature-এর arm bones তৈরি হলেও আটটি procedural arm এখনো নিজস্ব pivot-object animation-এ চলে; সেগুলো সম্পূর্ণ weighted skeletal limb/hand rig নয়।
- Facial muscles, skin sliding, soft-body physics, muscle simulation, corrective shape keys এবং সম্পূর্ণ দুই Creature-এর topology transfer এখনো নেই।
- Fusion interaction হলো mesh shape-key + scale/position choreography; প্রকৃত mesh-to-mesh topology morph নয়।
- এই পরিবেশে Blender executable নেই, তাই Blender render/API compatibility বাস্তবে চালিয়ে যাচাই করা যায়নি। Python syntax check সফল হয়েছে মাত্র।

## নিরাপদ পরীক্ষা

GitHub Actions → Auto Upload Loop:

- `dry_run=true`
- `video_count=1`
- `frames=24`
- `samples=8`

প্রথমে render artifact পরীক্ষা করো। তারপর 48/96/192 frames এবং বেশি samples ধাপে ধাপে পরীক্ষা করো। Render ঠিক না হওয়া পর্যন্ত schedule-এ প্রতিদিন ৩টি ভিডিও চালু কোরো না।

## গুরুত্বপূর্ণ

এই build-কে **V24 prototype** হিসেবে ধরো, professional production-ready rig হিসেবে নয়। GitHub Actions CPU-তে Full HD render সময়সাপেক্ষ হতে পারে।
