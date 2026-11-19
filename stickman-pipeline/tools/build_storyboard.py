#!/usr/bin/env python3
"""Build scene timeline, continuity report and estimated runtime from JSON."""
import json, os, re
from generate_story import validate
import profiles
with open(profiles.script_file(), encoding='utf-8') as f: doc=validate(json.load(f))
os.makedirs('work', exist_ok=True)
rows=[]; cursor=0.0; seen={}; duplicates=[]; warnings=[]; previous={}
for i,s in enumerate(doc['scenes'],1):
    narration=s.get('narration','').strip(); words=len(narration.split())
    duration=max(float(s.get('duration',0) or 0), sum(float(b.get('dur',0)) for b in s.get('beats',[])), words/profiles.WORDS_PER_SECOND, 2.0)
    key=re.sub(r'[^a-z0-9]+',' ', narration.lower()).strip()
    if key and key in seen: duplicates.append({'scene':i,'matches_scene':seen[key]})
    elif key: seen[key]=i
    actors=list((s.get('actorBeats') or {}).keys()) or [a.get('id') for a in doc.get('actors',[])]
    continuity=s.get('continuity',{})
    if i>1 and continuity.get('require_same_environment') and s.get('environment') != previous.get('environment'):
        warnings.append(f'Scene {i}: continuity requests same environment but environment changed.')
    rows.append({'scene':i,'start':round(cursor,3),'end':round(cursor+duration,3),'duration':round(duration,3),
      'environment':s.get('environment','plain'),'weather':s.get('weather','clear'),'camera':s.get('camera','wide'),
      'characters':actors,'actions':[b.get('action') for b in s.get('beats',[])],
      'narration_words':words,'caption':s.get('caption',''),'sfx':s.get('sfx',[]),'sfx_events':s.get('sfx_events',[]),'music':s.get('music','default'),
      'continuity':continuity})
    cursor += duration; previous=s
report={'title':doc.get('title'),'target_duration_minutes':doc.get('target_duration_minutes',10),'total_estimated_seconds':round(cursor,2),'estimated_minutes':round(cursor/60,2),'word_count':sum(r['narration_words'] for r in rows),'scenes':rows,'exact_duplicate_narration':duplicates,'warnings':warnings}
with open('work/storyboard.json','w',encoding='utf-8') as f: json.dump(report,f,indent=2,ensure_ascii=False)
with open('work/storyboard.md','w',encoding='utf-8') as f:
    f.write(f"# {doc.get('title','Untitled')} — V6 Storyboard\n\nEstimated duration: {cursor/60:.1f} minutes · {report['word_count']} words · {len(rows)} scenes\n\n")
    for r in rows: f.write(f"## Scene {r['scene']} · {r['start']:.1f}s–{r['end']:.1f}s\n- Environment: {r['environment']} ({r['weather']})\n- Camera: {r['camera']}\n- Characters: {', '.join(str(x) for x in r['characters'])}\n- Caption: {r['caption']}\n- Actions: {', '.join(str(x) for x in r['actions'])}\n- Narration words: {r['narration_words']}\n\n")
print(f"Storyboard: {len(rows)} scenes; {report['word_count']} words; estimated {cursor/60:.1f} min; duplicates={len(duplicates)}")
for w in warnings: print('WARNING:',w)
