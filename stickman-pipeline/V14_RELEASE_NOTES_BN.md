# V14 — Articulated Rig Integration

## কী যুক্ত হয়েছে
- `InkPuppet.createV14()` যোগ হয়েছে; পুরোনো `create()` API রাখা হয়েছে যাতে আগের প্রকল্প ভাঙে না।
- V13 `InkRigV13`-কে InkPuppet-এর renderer হিসেবে যুক্ত করা হয়েছে।
- AnimationDirector-এর পুরোনো pose contract (`hips`, `shR`, `elR`, `haR`, `knR`, `ftR` ইত্যাদি) থেকে articulated arm/forearm, leg/shin, head ও expression-এ রূপান্তর হয়।
- Director-এর morph/anticipate এবং Mocap frame playback একই `setPose()` adapter ব্যবহার করে।
- Composition demo-তে `InkPuppet.createV14()` সক্রিয় করা হয়েছে।
- Legacy puppet API ও lip-sync timing entry points compatibility-এর জন্য রাখা হয়েছে।

## সীমাবদ্ধতা
- Rig-এর অঙ্গগুলো স্বাধীন SVG group; এটি flattened character-sheet-এর অদৃশ্য pixel layer পুনরুদ্ধার করে না।
- মুখের expression এবং mouth motion procedural approximation; phoneme-accurate lip-sync নয়।
- finger curl কেবল pose/mocap-এ `fingers.haL` / `fingers.haR` দিলে প্রয়োগ হয়।
- প্রাণীর সঙ্গে collision/interaction আলাদা physics simulation নয়; V13-এর approximate 2D contact helper-ই আছে।
- Browser-এ সম্পূর্ণ render ও MP4 export environment-নির্ভর; এই প্যাকেজে automated real-browser visual render চালানো হয়নি।

## চালানো
আগের V13 workflow-ই ব্যবহার করুন। `composition/index.html` খুললে demo composition articulated V14 renderer দিয়ে চলে।
