# V12.2 — Character Identity Lock (IP-Adapter)

## কী বদলেছে
- AnimateDiff এখন IP-Adapter image conditioning ব্যবহার করে।
- প্রতিটি Scene-এ manifest-এর `character` ID অনুযায়ী একই approved single-character reference পাঠানো হয়।
- Reference না থাকলে pipeline থেমে যায়; multi-character master sheet দিয়ে ভুল identity conditioning করা হয় না।
- Negative prompt-এ face, hairstyle, outfit ও proportion drift নিষিদ্ধ করা হয়েছে।
- Clip cache/resume আগের মতোই আছে।

## Reference image যোগ করুন
`ink_explainer/references/characters/<style>/<character_id>.png`

উদাহরণ:
- `ink_explainer/references/characters/stickman/main_human.png`
- `ink_explainer/references/characters/detailed_cartoon/ancient_human.png`

প্রতি ছবিতে একটি মাত্র চরিত্র রাখুন। Character ID অবশ্যই job manifest-এর `character` মানের সঙ্গে মিলবে।

## গুরুত্বপূর্ণ সীমাবদ্ধতা
IP-Adapter identity drift অনেক কমায়, কিন্তু diffusion animation-এ ১০০% pixel-perfect identity নিশ্চিত করে না। Render শেষে reference-এর সঙ্গে clip পরীক্ষা করুন। Strict consistency প্রয়োজন হলে AnimateDiff-এর বদলে fixed character cutout/2D rig animation ব্যবহার করুন; সেখানে চরিত্রের artwork বদলায় না, শুধু rig/pose নড়ে।

## টিউনিং
Notebook-এ `pipe.set_ip_adapter_scale(0.85)` আছে। Drift থাকলে 0.95–1.0 চেষ্টা করুন; pose/scene prompt দুর্বল হলে 0.75–0.85। প্রতিবার একই seed বজায় রাখুন।
