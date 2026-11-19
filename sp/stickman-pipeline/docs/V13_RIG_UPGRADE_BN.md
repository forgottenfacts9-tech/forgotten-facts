# V13 — Articulated Character Rig Upgrade

## এই আপগ্রেডে কী যোগ হয়েছে
- `composition/ink-theater/character-rig-v13.js`: নতুন independent SVG layer rig.
- পৃথক head, face, brows, eyes, mouth, torso, pelvis, upper-arm, forearm, hand, ৫টি finger path, thigh, shin এবং foot groups.
- Shoulder/elbow/wrist ও hip/knee/ankle pivot-ভিত্তিক transform; pose API দিয়ে head/torso/limb angle এবং finger curl নিয়ন্ত্রণ.
- `walk`, `run`, `jump`, `idle` starter animation presets.
- `collide()` geometric 2D contact test এবং `impact()` timeline-based hit reaction.
- HTML composition-এ নতুন rig engine script অন্তর্ভুক্ত.

## ব্যবহার
```js
const rig = InkRigV13.create(document.querySelector('#mount'), {
  skin: '#f0d0aa', cloth: '#b8793e', ink: '#211d1a'
});
rig.pose({
  head: -8, expression: 'happy',
  armR: { angle: -35, elbow: 55, wrist: 10, fingers: [0, 12, 18, 18, 12] },
  legL: { angle: -25, knee: 30 },
  legR: { angle: 25, knee: 12 }
});
rig.animate(gsap.timeline(), 'walk', 0, 2);
const hit = InkRigV13.collide({x: 0, y: 0}, {x: 55, y: 0});
```

## গুরুত্বপূর্ণ সীমাবদ্ধতা — ভুল প্রত্যাশা এড়াতে
আপনার Character Sheet একটি flattened contact sheet। V13-এ এর প্রতিটি মূল pixel থেকে হাত/পা/আঙুল আলাদা করে নিখুঁত transparent artwork উদ্ধার করা হয়নি। নতুন rig-এ স্বাধীনভাবে নড়াচড়া করা যায় এমন procedural vector body-part layers আছে; এটি reference sheet-এর exact hand-drawn art নয়। আড়ালে থাকা limb/clothing pixels AI inpainting বা manual redraw ছাড়া পুনরুদ্ধার করা যায় না।

`collide()` হলো 2D circle-based approximate contact detection, পূর্ণ physics engine বা biologically accurate animal combat নয়। `walk/run/jump/idle` starter presets; সব ৫০টি action-এর polished keyframe এখানে দাবি করা হচ্ছে না।

## যাচাই
```bash
node --check composition/ink-theater/character-rig-v13.js
python -m unittest discover -s tests -v
```
Browser/Kaggle-এ real render চালিয়ে visual QA আলাদাভাবে করতে হবে।
