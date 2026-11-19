"""Preflight validation for story, cast, wardrobe and scene continuity."""
from __future__ import annotations
import json, sys
from pathlib import Path

def validate(ep,bible):
    errors=[]; warnings=[]; cast=bible.get('characters',{}); voices=bible.get('voices',{})
    scenes=ep.get('scenes')
    if not isinstance(scenes,list) or not scenes: errors.append('Episode has no scenes.')
    seen=set()
    for i,sc in enumerate(scenes or [],1):
        if not str(sc.get('narration','')).strip() and not (sc.get('duration') or sc.get('card')): errors.append(f'Scene {i}: narration/dialogue is empty.')
        speaker=sc.get('speaker','narrator')
        if speaker not in voices: warnings.append(f'Scene {i}: speaker {speaker!r} has no dedicated voice; narrator fallback may be used.')
        for c in sc.get('characters',[]):
            if c not in cast: errors.append(f'Scene {i}: unknown character {c!r} is not in series_bible.json.')
            seen.add(c)
        if speaker!='narrator' and speaker not in sc.get('characters',[]):
            warnings.append(f'Scene {i}: speaking character {speaker!r} is not listed in scene.characters; lip-sync will not run for this scene.')
        if len(sc.get('characters',[]))>3: warnings.append(f'Scene {i}: {len(sc["characters"])} characters may reduce identity stability; consider <=3 visible characters.')
        if sc.get('continue_from_prev') and i==1: warnings.append('Scene 1 cannot continue from a previous scene; its own key image will be used.')
    if not bible.get('style'): errors.append('series_bible.json is missing style.')
    if not bible.get('negative'): warnings.append('No negative prompt configured.')
    if ep.get('format') not in ('short','long','teaser'): warnings.append('format should be short or long; workflow folder will be used as fallback.')
    return {'ok':not errors,'errors':errors,'warnings':warnings,'scene_count':len(scenes or []),'cast_used':sorted(seen)}

def main():
 import argparse
 p=argparse.ArgumentParser();p.add_argument('episode');p.add_argument('--bible',default='story/series_bible.json');p.add_argument('--out');a=p.parse_args()
 report=validate(json.loads(Path(a.episode).read_text(encoding='utf-8')),json.loads(Path(a.bible).read_text(encoding='utf-8')))
 if a.out: Path(a.out).parent.mkdir(parents=True,exist_ok=True);Path(a.out).write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
 print(json.dumps(report,ensure_ascii=False,indent=2))
 if not report['ok']: raise SystemExit(2)
if __name__=='__main__': main()
