# StoryKit — Original Story & Viewer Value Update

এই আপডেট YouTube-এর repetitive / templated / generic AI content সংক্রান্ত সতর্কতাকে মাথায় রেখে StoryKit-এর Gemini-to-JSON ধাপ উন্নত করে। এটি monetization approval নিশ্চিত করে না এবং YouTube-এর private review system শনাক্ত করতে পারে না।

## যা একই থাকবে
- একই স্থায়ী main character
- একই art direction / animation identity
- একই rendering quality ও editing identity
- একই silent-audio design: background music, ambience, SFX only; কোনো voice, narration, dialogue বা TTS নয়

একই character বা visual identity-কে এই audit নিজে থেকে সমস্যা বলে গণ্য করে না। Story substance, viewer value ও repeated narrative beats পরীক্ষা করা হয়।

## Gemini JSON-এ নতুন Editorial Fields
- `storyPremise`: এই ভিডিওর নির্দিষ্ট premise
- `centralInsight`: ভিডিওর মূল, non-generic insight
- `creatorPerspective`: নির্মাতার editorial interpretation; spoken narration নয়, এবং মিথ্যা ব্যক্তিগত অভিজ্ঞতা নয়
- `viewerValue`: দর্শক কী বুঝবে / নতুনভাবে ভাববে
- `storyArc`: beginning, escalation, turningPoint, consequence, ending
- `sourceNotes`: যাচাই প্রয়োজন এমন factual claims এবং Gemini-প্রস্তাবিত source title/URL

`sourceNotes`-এর URL/তথ্য Gemini লিখেছে বলেই সত্য ধরে নেওয়া যাবে না। প্রকাশের আগে মানুষের মাধ্যমে source খুলে fact-check করতে হবে।

## StoryKit Originality Audit
YouTube Kit-এ এখন পরীক্ষা হয়:
- প্রতিটি scene-এর story/visual specificity
- একই ভিডিওর scene-beat পুনরাবৃত্তি
- clip action-এর পুনরাবৃত্তি
- on-screen headline পুনরাবৃত্তি
- creator perspective ও viewer value আছে কি না
- visual metaphor-এর ব্যবহার
- আগের সংরক্ষিত film JSON-এর সঙ্গে আনুমানিক text overlap

এটি একটি editorial self-check; plagiarism detector নয়, policy verdict নয়, monetization guarantee নয়।

## Previous-film Archive
GitHub Actions `films/archive/`-এ পূর্ববর্তী generated film JSON রাখে এবং cache restore/save করে। পরের generation-এ এই archive-এর সঙ্গে text overlap তুলনা করে। `ORIGINALITY_ARCHIVE_DIR` দিয়ে folder বদলানো যায়। পুরোনো project-গুলো একবার `films/archive/`-এ রাখলে সেগুলোর সঙ্গেও তুলনা হবে।

## গুরুত্বপূর্ণ উৎপাদন নিয়ম
- একই location-এ পরপর একাধিক scene থাকা স্বাভাবিক, যদি গল্পে continuity থাকে। শুধু ভিন্ন দেখানোর জন্য background বদলানো হবে না।
- একই clip count বা একই camera grammar নিজে থেকেই originality প্রমাণ করে না। প্রতিটি clip-এর action এবং scene-এর narrative purpose আলাদা ও প্রাসঙ্গিক হতে হবে।
- AI draft-কে final ধরে প্রকাশ না করে story, interpretation, factual claims ও visual execution মানুষকে review করতে হবে।
