"""V8 scene director: converts story scene cues into a deterministic production manifest."""
import json, re
from pathlib import Path

RUN_WORDS = re.compile(r"\b(run|running| दौड़|भाग)\b", re.I)
WALK_WORDS = re.compile(r"\b(walk|walking|चला|चलती|चलते)\b", re.I)
EMOTIONS = {"angry": ["angry", "गुस्स", "क्रोध"], "fear": ["fear", "scared", "डर", "भय"], "happy": ["happy", "smile", "खुश", "मुस्क"], "sad": ["sad", "cry", "दुख", "रो"], "surprise": ["surprise", "shocked", "आश्चर्य", "चौंक"]}

def direct_episode(ep):
    out=[]
    for i, sc in enumerate(ep.get('scenes', []), 1):
        text=' '.join(str(sc.get(k,'')) for k in ('motion','narration','image_prompt')).lower()
        action='run' if RUN_WORDS.search(text) else ('walk' if WALK_WORDS.search(text) else 'idle')
        emotion=next((e for e, words in EMOTIONS.items() if any(w in text for w in words)), 'neutral')
        chars=sc.get('characters') or ([sc.get('speaker')] if sc.get('speaker') not in (None,'narrator') else [])
        out.append({'scene':i,'characters':chars,'speaker':sc.get('speaker'),'locomotion':action,'emotion':emotion,
          'gaze_target': (chars[1] if len(chars)>1 else 'camera' if sc.get('shot')=='close' else None),
          'interaction': 'face_each_other' if len(chars)>1 else 'none',
          'camera':sc.get('shot','medium'),'duration_hint':sc.get('duration',5),
          'dialogue':sc.get('narration',''),'motion':sc.get('motion',''),
          'blocking': {'type':'two_character_conversation' if len(chars)>1 else 'single_subject', 'spacing':'1.8m' if len(chars)>1 else None, 'face_each_other':len(chars)>1},
          'edit_transition': ('dissolve' if i>1 and (sc.get('shot') in ('wide','establishing')) else 'cut'),
          'transition_duration':0.6, 'camera_move': ('slow_push_in' if emotion in ('fear','surprise','sad') else 'gentle_dolly' if emotion=='happy' else 'locked_orbit')})
    return {'schema':'story-pipeline-v8-director-1','episode_id':ep.get('id','episode'),'scenes':out}

def main():
 import argparse
 p=argparse.ArgumentParser();p.add_argument('episode');p.add_argument('--out',default='work/v8/scene_director.json');a=p.parse_args()
 ep=json.loads(Path(a.episode).read_text(encoding='utf-8')); result=direct_episode(ep)
 dest=Path(a.out);dest.parent.mkdir(parents=True,exist_ok=True);dest.write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8');print('V8 director:',len(result['scenes']),'scenes ->',dest)
if __name__=='__main__': main()
