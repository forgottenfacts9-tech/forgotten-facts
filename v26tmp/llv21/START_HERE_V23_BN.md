# Lovely Loops V23 — শুরু করার আগে

১) বর্তমান GitHub repository-র একটি backup রাখো।
২) এই ZIP extract করে `llv21/` ফোল্ডারের ভেতরের সব ফাইল repository root-এ আপডেট করো।
৩) GitHub → Actions → Auto Upload Loop → Run workflow।
৪) প্রথমে `dry_run=true`, `video_count=1`, `frames=24`, `samples=8` দিয়ে পরীক্ষা করো।
৫) Render artifact/ভিডিও ঠিক আছে কিনা দেখে তবেই 96/192 frames এবং বেশি samples ব্যবহার করো।
৬) Upload পরীক্ষা করার আগে dry_run বন্ধ কোরো না; আগে Private upload-এর জন্য OAuth secrets যাচাই করো।

**নোট:** V23-তে দ্বিতীয় Creature-এর interaction ও shape-key morph code যোগ হয়েছে। Blender render এখানে চালিয়ে দেখা হয়নি; তাই এটিকে পরীক্ষামূলক build হিসেবে ধরো। প্রথম dry-run সফল না হওয়া পর্যন্ত প্রতিদিন ৩টি ভিডিওর schedule চালু কোরো না।
