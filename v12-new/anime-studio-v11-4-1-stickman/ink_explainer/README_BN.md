# Anime Studio V12.0 — Dual Workflow Explainer System

V11.4.1-এর পুরোনো `stickman/`, `story/`, Blender scripts ও GitHub workflows অক্ষত রেখে নতুন `ink_explainer/` planning/production layer যোগ করা হয়েছে।

## দুটি আলাদা Workflow

- `stickman`: সাদা গোল মাথা, ছোট কালো facial features, চিকন কালো limbs, tan/brown primitive tunic—ব্যবহারকারীর Stickman Master Sheet অনুযায়ী।
- `detailed_cartoon`: expressive human-like cartoon faces, নির্দিষ্ট hairstyle/skin tone/body proportion, earthy prehistoric clothing—Detailed Cartoon Master Sheet অনুযায়ী।

দুই profile-এর `identity_invariants` আলাদা। Storyboard-এ workflow_id mismatch হলে Quality Gate fail করে। Character reference assets আলাদা রাখতে হবে; একই project-এ দুই workflow মেশানো যাবে না।

## Quick start

```bash
python -m ink_explainer.cli plan --topic "What Did Ancient Humans Do All Day?" --workflow stickman --scenes 60 --out projects/ancient_stickman
python -m ink_explainer.cli plan --topic "What Did Ancient Humans Do All Day?" --workflow detailed_cartoon --scenes 60 --out projects/ancient_cartoon
python -m ink_explainer.cli validate projects/ancient_stickman/project.json
```

## কী তৈরি হয়

`project.json`, `SCRIPT_DRAFT.json`, `STORYBOARD.json`—যাতে research brief, title ideas, documentary script structure, scene list, editing manifest ও thumbnail brief থাকে।

## গুরুত্বপূর্ণ সীমাবদ্ধতা

এই আপগ্রেডটি V12.0-এর executable planning framework, complete one-click video renderer নয়। স্বয়ংক্রিয় 8–12 মিনিটের final video পেতে এখনও যোগ করতে হবে: বাস্তব research/source retrieval, LLM script adapter, image-generation provider, approved character pose assets, cutout rig/render adapter, TTS credentials/provider, sound/music assets এবং final video renderer। AI দিয়ে তৈরি প্রতিটি asset master reference-এর সঙ্গে human/automated review পাস করতে হবে। কোনো prompt একা 100% visual consistency নিশ্চিত করতে পারে না; সবচেয়ে নির্ভরযোগ্য পদ্ধতি হলো একই approved character PNG/rig reuse করা।

## Existing pipeline

পুরোনো `stickman/` ও `story/` ফোল্ডার মুছে/পরিবর্তন করা হয়নি। V11.4.1-এর বিদ্যমান entrypoints ও workflows বজায় আছে। নতুন V12 layer আলাদা Python package হিসেবে চলে।

## V12.1 — Short ও Long আলাদা Workflow

এখন ২টি Visual Style-এর সঙ্গে ২টি Format আলাদা করে নির্বাচন করা যায়:

- Short: 9:16, 30–60 সেকেন্ড, ডিফল্ট 45s/8 scenes, দ্রুত Hook ও বড় Captions।
- Long: 16:9, 8–12 মিনিট, ডিফল্ট 600s/60 scenes, documentary chapter structure।

উদাহরণ:

```bash
python -m ink_explainer.cli plan --topic "What Did Ancient Humans Do All Day?" --workflow stickman --format short
python -m ink_explainer.cli plan --topic "What Did Ancient Humans Do All Day?" --workflow detailed_cartoon --format long
```

ঐচ্ছিক `--duration` short-এ 30–60 এবং long-এ 480–720 সেকেন্ড হতে হবে। `--scenes` দিয়ে scene সংখ্যা বদলানো যায়।

GitHub Actions-এ আলাদা `V12 Short Explainer (9:16)` এবং `V12 Long Explainer (16:9)` workflow যোগ হয়েছে। Actions → workflow নির্বাচন → Run workflow থেকে Topic, Visual Style, Duration ও Scene Count দিতে হবে। Kaggle এবং image-generation key-এর বিদ্যমান GitHub Secrets environment-এ expose করা আছে; তবে এই V12.1 CLI এখনো provider API call বা Kaggle notebook submit করে না—এটি production plan তৈরি করে। বাস্তব asset generation/rendering-এর adapter পরবর্তী integration step। Secrets কখনো project JSON বা ZIP-এ লেখা হয় না।
