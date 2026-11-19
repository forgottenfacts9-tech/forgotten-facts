# Lovely Loops V9 — Reference-Only Psychedelic 3D

এই V9-এ শুধু ব্যবহারকারীর দেওয়া রেফারেন্স ছবির visual family রাখা হয়েছে: ornate pop-surrealism / psychedelic surreal 3D sculpture। অন্য cute/slime/generic monster বা 2D visual mode ব্যবহার হবে না।

## V9-এ যা যুক্ত আছে
- Procedural 3D character scene: ornate head/body, multiple eyes, multi-arm silhouette, gold/brass mechanical details, chest filigree, temple gears, orbit rings, floating eyeballs/planets, crystals এবং reflective checker stage।
- চোখের iris/pupil আলাদাভাবে glance করে; চোখে subtle blink-like pulse আছে। Floating satellite eyes-ও আলাদাভাবে তাকায়।
- আটটি articulated arm pivot আলাদাভাবে নড়ে; rings, orbiting planets, temple gears ও camera-র নিজস্ব motion আছে।
- Organic movement: gentle gait-like body bob/sway, breathing pulse, twist, wobble এবং tilt।
- সব animation loop-safe sine/cosine cycle-এ তৈরি। Default 192 frames × 24 FPS = 8-second 3D loop।
- Blender procedural materials: polished gold, porcelain, enamel, neon এবং reflective checker material; dramatic key/rim/fill lights।
- ২০টি preset একই নির্দিষ্ট visual family-তে palette ও motif variation দেয়।
- Meshy/Gemini/অন্য paid AI API বা API key প্রয়োজন নেই।

## প্রতিদিনের অটোমেশন
- GitHub Actions schedule: প্রতিদিন 05:00 Asia/Kolkata (23:30 UTC আগের দিন)।
- Scheduled run-এ ৩টি ভিডিও তৈরি ও YouTube-এ upload হবে।
- Scheduled upload-এর privacy status জোর করে `private` রাখা হয়েছে; repository variable দিয়ে public করা যাবে না।
- Schedule চালু করতে GitHub Repository → Settings → Secrets and variables → Actions → Variables-এ `SCHEDULE_ENABLED` নাম ও `true` value যোগ করুন।
- YouTube OAuth secrets প্রয়োজন: `CLIENT_ID`, `CLIENT_SECRET`, `REFRESH_TOKEN`।
- Manual workflow run-এর default হলো dry-run, ১টি ভিডিও; upload চাইলে manual input-এ `dry_run=false` দিন।

## চালানোর আগে
1. ZIP-এর ভিতরের `forgotten-facts-main` ফোল্ডারের contents GitHub repository-র root-এ upload/replace করুন।
2. উপরের তিনটি YouTube OAuth secret যোগ করুন।
3. `SCHEDULE_ENABLED=true` variable যোগ করুন।
4. Actions tab-এ প্রথমে manual `dry_run=true`, `frames=24`, `samples=8`, `video_count=1` দিয়ে পরীক্ষা করুন।
5. Render ঠিক থাকলে schedule প্রতিদিন ৩টি private video upload করবে।

## রেন্ডার নোট
- এই সংস্করণে আগের মতো 540×960 Blender frame render করে FFmpeg-এ 1080×1920 output upscale করা হয়। Native Full HD render এই আপডেটে যোগ করা হয়নি।
- Kaggle GPU, CUDA/OptiX, GPU fallback বা Kaggle integration এই আপডেটে যোগ করা হয়নি। GitHub Actions-এর Blender CPU rendering-ই থাকবে।
- এটি reference-style procedural reconstruction; ছবির pixel-perfect copy বা প্রতিটি mesh-এর production-grade character rig নয়।
- Blender-এ পূর্ণ render test এই build environment-এ করা যায়নি; Python syntax এবং workflow configuration যাচাই করা হয়েছে।
