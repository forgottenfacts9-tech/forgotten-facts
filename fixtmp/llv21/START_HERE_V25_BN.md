# Lovely Loops V25 — শুরু করার নিয়ম

১) GitHub repository-র বর্তমান ফাইলের backup রাখো।
২) ZIP Extract করে `llv21/`-এর ভেতরের ফাইলগুলো repository root-এ কপি/আপডেট করো।
৩) প্রথমে `surreal_scene.py` আলাদাভাবে Blender-এ ছোট test render করো।
৪) প্রথম পরীক্ষার সেটিং: `--frames 24 --width 360 --height 640 --samples 8 --seed 17 --advanced-rig 1`।
৫) Blender render সফল হলে output frames দেখে আটটি বাহু, jaw, eye controls, torso deformation ও loop পরীক্ষা করো।
৬) তারপর GitHub Actions-এ `dry_run=true`, `video_count=1` দিয়ে pipeline পরীক্ষা করো।
৭) একটি সম্পূর্ণ ভিডিও সফল হওয়ার পরই 48/96/192 frames এবং দৈনিক schedule চালু করো।

**বাস্তব সীমাবদ্ধতা:** V25-এ আটটি arm pivot-এর জন্য পৃথক armature control bones ও constraints, jaw bone, eye control bones, weighted torso এবং shape keys আছে। তবে lower-arm/finger-গুলো আলাদা skinned bone chain নয়; companion-to-hero পরিবর্তনও এখনও প্রকৃত mesh topology morph নয়। Blender runtime render এই প্যাকেজ তৈরির পরিবেশে চালানো হয়নি।
