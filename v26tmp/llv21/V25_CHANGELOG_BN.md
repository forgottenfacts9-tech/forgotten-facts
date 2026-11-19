# Lovely Loops V25 — Advanced Creature Controls

V24-এর উপর ভিত্তি করে V25-এ যোগ হয়েছে:
- আটটি আলাদা named armature control bone (`arm_01_control` ... `arm_08_control`)।
- প্রতিটি বাহুর pivot-এ Copy Rotation constraint; animation loop থেকে pose bone চালানো হয়।
- Jaw control bone দিয়ে মুখ খোলার skeletal control।
- বাম, মাঝের ও ডান চোখের জন্য পৃথক animator control bones।
- আগের torso weighted armature modifier এবং organic shape keys বজায় আছে।
- companion-এর shape-key silhouette morph এবং cyclic interaction choreography বজায় আছে।

সীমাবদ্ধতা: প্রতিটি বাহুর upper/lower segment এখনও আলাদা skinned mesh chain নয়; বাহুর pivot-ভিত্তিক skeletal control। চোখের control bones animator controls, iris gaze এখনও object-level। Companion-to-hero effect এখনও staged approach/scale/fusion illusion; এটি topology-changing mesh-to-mesh morph বা voxel remesh নয়। Blender render runtime-এ পরীক্ষা না করা পর্যন্ত production-ready বলা যাবে না।
