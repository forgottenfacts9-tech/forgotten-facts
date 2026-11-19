# Lovely Loops V24 — শুরু করার নিয়ম

১) GitHub repository-র বর্তমান ফাইলের Backup রাখো।
২) ZIP Extract করে `llv21/` ফোল্ডারের ভেতরের সব ফাইল Repository root-এ কপি/আপডেট করো।
৩) GitHub → Actions → Auto Upload Loop → Run workflow।
৪) প্রথমে `dry_run=true`, `video_count=1`, `frames=24`, `samples=8` দিয়ে পরীক্ষা করো।
৫) Render artifact খুলে torso deformation, head movement, companion approach এবং loop পরীক্ষা করো।
৬) ঠিক থাকলে 48/96/192 frames-এ পরীক্ষা বাড়াও।
৭) একটি সম্পূর্ণ ভিডিও সফল হওয়ার পরই schedule এবং দৈনিক ৩টি ভিডিও চালু করো।

**সতর্কতা:** V24-তে weighted skeletal torso prototype এবং organic shape keys আছে। সব আটটি বাহু এখনো full skeletal rig নয়; companion-to-hero transformation-ও stylized fusion choreography, প্রকৃত topology-changing morph নয়। Blender render এই build environment-এ চালানো হয়নি।
