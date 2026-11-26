# YPP নিয়ম বনাম StoryKit: কোন নিয়ম কোথায় প্রয়োগ হয়

ভিত্তি: `YOUTUBE-MONETIZATION-FULL-GUIDE-BN.md` (যাচাইয়ের তারিখ ২৬ নভেম্বর ২০২৬)। কোনো automated পদ্ধতি YPP অনুমোদন নিশ্চিত করে না। ✅ = কোড/workflow নিজে প্রয়োগ করে, 👤 = নির্মাতাকে মানতে বা যাচাই করতে হয়।

| গাইডের নিয়ম | অবস্থা | কোথায় / কী করবেন |
|---|---|---|
| অমৌলিক, mass-produced, প্রায়-একই template ভিডিও এড়ানো | ✅ + 👤 | `ci-policy-audit.mjs` strict mode: story arc, premise, insight, viewerValue বাধ্যতামূলক; `films/archive/`-এর অনুমোদিত ফিল্মের সঙ্গে ৭০%+ মিল পেলে strict-এ ফেল, ৪৫%+ হলে সতর্কতা। প্রতিটি ভিডিওর গল্প নিজে পর্যালোচনা করুন। |
| Reused content নীতি (অন্যের ক্লিপ/গান/ছবি) | ✅ + 👤 | কিট শুধু নিজস্ব vector StoryKit ও procedural music ব্যবহার করে। Mixkit SFX-এর licence manifest ডাউনলোডের সময় সংরক্ষিত হয়। `public/assets/aistudio/*.png` স্প্রাইটের উৎস ও ব্যবহারের অধিকার আপনাকে নিশ্চিত করতে হবে। |
| কাল্পনিক/ব্যক্তিগত অভিজ্ঞতা মিথ্যা দাবি না করা | ✅ | `creatorPerspective` শুধু আপনার `PERSONAL_ANGLE` থেকে আসে; AI বিশ্লেষণ `editorialPerspective`-এ থাকে। |
| ঐতিহাসিক/বৈজ্ঞানিক তথ্যের যাচাই | ✅ + 👤 | `historical_case`-এ HTTPS sourceNotes না থাকলে strict-এ ফেল। প্রতিটি source নিজে খুলে মেলান। |
| Title, thumbnail, description, tags advertiser-friendly হওয়া | ✅ + 👤 | audit সহিংসতা/প্রাপ্তবয়স্ক/মাদক/অস্ত্র/ঘৃণা-সংক্রান্ত শব্দ এবং violent SFX ধরলে সতর্ক করে। Title ১০০ অক্ষরের বেশি হলে ফেল। Thumbnail, description, tags নিজে দেখুন। |
| AI/altered content disclosure | 👤 | audit রিপোর্টে মানদণ্ড ছাপা হয়; সিদ্ধান্ত ও YouTube Studio-তে টিক আপলোডারের। |
| Made for Kids / audience সেটিং | 👤 | YouTube Studio-তে নির্বাচন করুন। |
| Silent audio (কোনো voice/TTS নেই) | ✅ | audit-এ voice-সংক্রান্ত key নিষিদ্ধ; speech-যুক্ত SFX ডাউনলোড তালিকায় নেই; অব্যবহৃত `@gradio/client` dependency সরানো হয়েছে। |
| MP4 H.264, audio+video, সঠিক মাপ | ✅ | `scripts/ci-media-qc.py` ও workflow QC। |
| মানুষের পর্যালোচনা ছাড়া প্রকাশ না করা | ✅ | `YouTube Ready Full Production` workflow-তে `human_review_confirmed` টিক না দিলে চলে না। প্যাকেজে checklist ও গাইড যুক্ত হয়। |
| Community Guidelines strike, ২-ধাপ যাচাই, Advanced features, AdSense (একটিই), tax/পরিচয় যাচাই | 👤 | অ্যাকাউন্ট-স্তরের নিয়ম; `YOUTUBE-PREUPLOAD-CHECKLIST-BN.md`-এর "Channel/YPP account checks"। |
| ৬ মাস কোনো আপলোড/পোস্ট না করলে monetization বন্ধ | 👤 | নিয়মিত আপলোড রাখুন। |
| যোগ্যতার সংখ্যা (১,০০০ সাবস্ক্রাইবার + ৪,০০০ ঘণ্টা বা ১ কোটি Shorts views) | 👤 | Studio → Earn ট্যাব দেখুন। বাংলাদেশের জন্য expanded YPP-এর ৫০০ সাবস্ক্রাইবার নিয়ম ধরে নেবেন না। |
| ১ ফেব্রুয়ারি ২০২৭ থেকে নতুন শর্ত (৮,০০০ ঘণ্টা / ২ কোটি Shorts views) | 👤 | বিদ্যমান YPP চ্যানেল ৩১ জানুয়ারি ২০২৭-এর মধ্যে Studio-তে নতুন শর্ত গ্রহণ করুন। |
| Views/subscribers কেনা, bot engagement | 👤 | কিটে এমন কিছু নেই; এড়িয়ে চলুন। |

## পুরোনো ফিল্ম ফাইল
`films/my-film.json`, `my-video.json`, `sample-film.json` পুরোনো headline-card ধাঁচের এবং editorial ক্ষেত্র নেই, তাই strict audit-এ ফেল করে। এগুলো preview রেন্ডারের নমুনা; YouTube-এর জন্য নতুন `short_film` JSON তৈরি করে পর্যালোচনা করুন।
