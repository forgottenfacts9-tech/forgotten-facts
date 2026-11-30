# ZIP আপডেট — স্থির ক্যামেরা, Smooth Cut ও Day Progression

এই সংস্করণে JSON না বদলিয়েও renderer এবং AI-generated JSON pipeline-এ নিচের নিয়ম প্রয়োগ করা হয়েছে:

1. **Fixed camera:** সব scene/clip-এ `cameraZoom=static`, `cameraMove=locked_off`, `cameraAngle=eye_level` বাধ্যতামূলক। JSON-এ অন্য camera move থাকলেও export-এ তা প্রয়োগ হবে না।
2. **Smooth transitions:** clip-গুলোর default transition `cross_dissolve`; overlap কমপক্ষে 0.45s (প্রয়োজনে JSON-এ আরও বাড়ানো যাবে)।
3. **Day progression:** AI script prompt-এ `kitDay`-এর জন্য chronological day jump নির্দেশনা যোগ হয়েছে। একই continuous moment-এর clips একই দিন রাখতে পারবে; নতুন দিনে গেলে day label এগোবে। পুরোনো JSON-এর day value নিজে থেকে rewrite করা হয় না।
4. **Music:** এই ZIP-এ আলাদা licensed MP3 soundtrack ফাইল ছিল না। বিদ্যমান procedural music engine-ই scene-wise `musicMood` ও per-scene seed দিয়ে soundtrack তৈরি করে; এই প্যাচে নতুন বাহ্যিক music track যোগ করা হয়নি। সম্পূর্ণ নতুন বাস্তব MP3 track চাইলে সেগুলো আলাদা audio assets হিসেবে দিতে/যোগ করতে হবে।

`npm run build` এবং `npm run lint` দিয়ে যাচাই করুন।
