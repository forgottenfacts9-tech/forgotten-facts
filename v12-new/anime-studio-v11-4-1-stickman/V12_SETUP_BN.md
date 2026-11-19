# V12.0 সেটআপ (বাংলা)

## নতুন কী
- Workflow 01: আপনার দেওয়া সাদা গোল মাথা, কালো stick limbs ও বাদামি primitive পোশাকের Stickman master reference lock.
- Workflow 02: আপনার দেওয়া expressive human-face Detailed Cartoon master reference lock.
- দুই workflow-এর আলাদা profile, identity invariants, reference sheet, scene workflow_id validation.
- Topic থেকে research brief, title ideas, documentary script skeleton, 60-scene storyboard, edit manifest ও thumbnail brief তৈরি।

## চালানো
প্রজেক্টের root folder-এ Terminal/Command Prompt খুলুন:

```bash
python -m ink_explainer.cli plan --topic "What Did Ancient Humans Do All Day?" --workflow stickman --scenes 60 --out projects/ancient_stickman
python -m ink_explainer.cli plan --topic "What Did Ancient Humans Do All Day?" --workflow detailed_cartoon --scenes 60 --out projects/ancient_cartoon
python -m ink_explainer.cli validate projects/ancient_stickman/project.json
```

`--workflow`-তে `stickman` অথবা `detailed_cartoon` দিতে হবে।

## Character lock কীভাবে কাজ করে
`ink_explainer/profiles/`-এর style profile ও `ink_explainer/references/`-এর Master Sheet হলো reference authority। `character_bible.py` prompt-এ invariant সংযুক্ত করে। Quality Gate ভুল workflow-এর scene reject করে। AI generation-এর সময় master image/reference adapter-এ পাঠাতে হবে এবং approved character asset reuse করতে হবে। Prompt-only lock নিখুঁত consistency নিশ্চয়তা দেয় না।

## গুরুত্বপূর্ণ সীমা
এই ZIP-এ V12 dual-workflow architecture ও চালানো যায় এমন planning/validation code যোগ করা হয়েছে। এটি এখনো সম্পূর্ণ autonomous AI video maker নয়। Final render-এর জন্য image/video provider, character pose assets/rig, TTS, SFX/music এবং render adapter/credentials যুক্ত করতে হবে। Script draft-এ তথ্যসূত্র নিজে যোগ ও fact-check না করা পর্যন্ত সেটিকে publish-ready ধরা যাবে না। পুরোনো V11.4.1 workflow অক্ষত আছে।
