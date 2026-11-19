# Lovely Loops V25 — Advanced Skeletal & Facial Controls

V25 হলো V24-এর incremental upgrade। মূল লক্ষ্য: procedural monster-এর torso, আটটি arm pivot এবং facial controls-কে আরও পরিষ্কার skeletal animation interface দেওয়া।

## যুক্ত হয়েছে
- ৮টি পৃথক armature pose control: `arm_01_control` থেকে `arm_08_control`।
- প্রতিটি arm pivot-এর সঙ্গে Copy Rotation constraint।
- `jaw_control` bone দিয়ে jaw animation।
- `eye_left_control`, `eye_center_control`, `eye_right_control` facial control bones।
- V24 torso-এর weighted armature deformation ও Organic stretch/Impact squash shape keys অক্ষত।
- Companion-এর Tall curious form shape key ও loop-safe interaction choreography অক্ষত।

## সীমাবদ্ধতা — আগে পড়ুন
- আটটি বাহুতে pivot-level skeletal control আছে; upper arm, forearm, palm ও fingers-এর পূর্ণ পৃথক skinned bone chain এখনও নেই।
- Eye bones animator control হিসেবে আছে; iris/pupil-এর gaze এখনও object transform দিয়ে হয়।
- Creature-to-creature fusion এখনও staged approach, scale ও body-shape choreography; এটি প্রকৃত mesh-to-mesh topology-changing transformation নয়।
- Blender background render বাস্তবে চালিয়ে যাচাই করা হয়নি। তাই প্রথমে ২৪-frame test render আবশ্যক।

## Test command
```bash
blender -b -P surreal_scene.py -- --seed 17 --frames 24 --width 360 --height 640 --samples 8 --out test_frames --advanced-rig 1 --organic-motion 1 --interaction 1 --morphing 1 --transformation 1
```

Render সফল হলে `test_frames/` পরীক্ষা করো। তারপর GitHub Actions-এর dry run-এ একটি ভিডিও তৈরি করো।
