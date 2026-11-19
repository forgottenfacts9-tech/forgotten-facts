"""Rhubarb Lip Sync JSON adapter. Requires externally generated Rhubarb JSON for accurate timing."""
import json
from pathlib import Path
# Rhubarb mouth cues: A-H and X. Map to conventional ARKit-ish shape-key aliases.
ALIASES={'A':['viseme_aa','jawOpen','A'],'B':['viseme_oh','mouthPucker','O'],'C':['viseme_ee','mouthSmile','E'],'D':['viseme_ih','I'],'E':['viseme_uh','U'],'F':['viseme_ff','F'],'G':['viseme_th','TH'],'H':['viseme_ch','CH'],'X':['viseme_rest','REST']}
def convert(rhubarb_json, output=None):
 data=json.loads(Path(rhubarb_json).read_text(encoding='utf-8')); cues=[]
 for c in data.get('mouthCues',[]):
  shape=c.get('value','X'); cues.append({'start':float(c['start']),'end':float(c['end']),'shape':shape,'aliases':ALIASES.get(shape,['viseme_rest'])})
 result={'schema':'story-pipeline-v8-lipsync-1','source':'Rhubarb Lip Sync','accuracy_note':'Timing follows supplied Rhubarb JSON; quality depends on audio and phonetic recognition.','cues':cues}
 if output: Path(output).parent.mkdir(parents=True,exist_ok=True);Path(output).write_text(json.dumps(result,indent=2),encoding='utf-8')
 return result
if __name__=='__main__':
 import argparse
 p=argparse.ArgumentParser();p.add_argument('input');p.add_argument('output');a=p.parse_args();convert(a.input,a.output);print('Converted lip cues')
