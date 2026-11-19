# Lovely Loops V27 — Professional Animation & Full Automation

## V27-এ কী যোগ হয়েছে
- V26-এর সব সোর্স ও workflow অক্ষত রেখে V27 validation layer যোগ করা হয়েছে।
- আসল Blender দিয়ে render চালানোর dedicated GitHub Actions workflow।
- Rendered frame count, PNG integrity, resolution, near-black frame এবং first/last-frame difference পরীক্ষা।
- সব frame-এর contact sheet ও JSON QC report artifact হিসেবে পাওয়া যাবে।
- Preflight script Blender/FFmpeg/FFprobe/project files এবং YouTube secrets আছে কি না পরীক্ষা করে; কোনো secret value print করে না।
- দৈনিক target আগের মতো ১টি ভিডিও, ১২ সেকেন্ড, 24 FPS, 9:16, Private upload, 05:00 Asia/Kolkata।

## মোবাইল থেকে প্রথম পরীক্ষা
1. ZIP extract করুন; GitHub-এ আপলোড করার আগে বর্তমান repository-র backup রাখুন।
2. নতুন `.github/workflows/v27_render_validation.yml`, `v27/` এবং `START_HERE_V27_BN.md` ফাইল যোগ করুন।
3. GitHub → Actions → **V27 Professional Render Validation** → Run workflow।
4. প্রথমবার default `24 frames`, `360×640`, `8 samples` রাখুন।
5. Run শেষ হলে Artifact `lovely-loops-v27-render-validation` খুলুন। `v27_contact_sheet.jpg` দেখে চরিত্র/আলো/ফ্রেম পরীক্ষা করুন; `v27_frame_qc.json`-এ errors/warnings দেখুন।
6. 24-frame test সফল না হলে 288-frame production চালাবেন না।

## এরপর production gate
- 48-frame motion test, তারপর 288-frame / 12-second test।
- 1080×1920 final MP4-এ `quality_control.py` pass।
- YouTube-এ প্রথমে manual Private upload test; তারপর daily schedule enable।

## Automation-এর সত্যিকারের সীমাবদ্ধতা
- GitHub Actions schedule UTC `23:30` = India time পরের দিন `05:00`। Schedule workflow repository default branch-এ থাকতে হবে এবং `SCHEDULE_ENABLED=true` না হলে skip হবে।
- বর্তমান `auto_upload.yml` GitHub-hosted CPU runner-এ Blender চালায়। এই ZIP Kaggle GPU notebook-কে নিজে থেকে wake/launch করে না। তাই Kaggle GPU full automation এখনো অসম্পূর্ণ।
- V27 render validation workflow আসল Blender runtime চালায়, কিন্তু render সফল হওয়া এখনো প্রমাণিত নয় যতক্ষণ না আপনি Actions run করেন।
- Procedural rig character-specific; arbitrary GLB-তে studio-grade retopology, automatic weight painting, facial landmark detection, perfect lip-sync, full-body motion capture, arbitrary topology mesh morph—এসব স্বয়ংক্রিয়ভাবে নিশ্চিত নয়।
- QC endpoint-difference হলো সতর্কতা, seamless-loop-এর চূড়ান্ত প্রমাণ নয়। Contact sheet/ভিডিও চোখে দেখে অনুমোদন করতে হবে।
- Daily Private upload-এর জন্য YouTube OAuth secrets, API quota, GitHub Actions quota/runtime এবং successful render প্রয়োজন। ফোন অফ থাকলেও GitHub job চলতে পারে, কিন্তু কোনো external GPU session/credential failure হলে job থামবে।

## স্থানীয় preflight
`python v27/preflight.py` চালালে environment পরীক্ষা হবে। Blender/FFmpeg/FFprobe না থাকলে WARN দেখাবে। Kaggle integration সবসময় স্পষ্টভাবে unverified দেখাবে।
