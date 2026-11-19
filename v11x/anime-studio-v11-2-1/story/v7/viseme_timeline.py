"""Create a basic text-derived viseme cue timeline for Blender facial rigs.
For production-grade phoneme alignment, feed real forced-aligner output or use a
compatible Wav2Lip/MuseTalk service. This fallback is only an approximate cue sheet.
"""
from __future__ import annotations
import json, re
from pathlib import Path

VOWELS = set("aeiouअआइईउऊऋएऐओऔ")
MAP = {"a":"AA", "e":"E", "i":"EE", "o":"O", "u":"OO"}

def build(text: str, duration: float, speaker: str="narrator") -> dict:
    tokens = re.findall(r"[\w\u0900-\u097F]+|[^\w\s]", text, flags=re.UNICODE)
    chars = [c for c in "".join(tokens) if c.isalpha()]
    if not chars: return {"speaker":speaker,"duration":duration,"cues":[]}
    step = duration / len(chars); cues=[]
    for i,ch in enumerate(chars):
        low=ch.lower()
        if low in MAP: shape=MAP[low]
        elif ch in VOWELS: shape="AA"
        elif low in "bmp": shape="MBP"
        elif low in "fv": shape="FV"
        elif low in "ou": shape="OO"
        else: shape="REST"
        cues.append({"t":round(i*step,3),"end":round((i+1)*step,3),"viseme":shape,"weight":0.75})
    return {"speaker":speaker,"duration":round(duration,3),"method":"text_heuristic_approximation","cues":cues,
            "warning":"Approximate timing only; not phoneme-aligned. Use audio forced alignment or Wav2Lip/MuseTalk for accurate lip sync."}

def main():
    import argparse
    p=argparse.ArgumentParser(); p.add_argument("text"); p.add_argument("duration",type=float); p.add_argument("output"); p.add_argument("--speaker",default="narrator"); a=p.parse_args()
    Path(a.output).parent.mkdir(parents=True,exist_ok=True)
    Path(a.output).write_text(json.dumps(build(a.text,a.duration,a.speaker),ensure_ascii=False,indent=2),encoding="utf-8")
    print("Wrote approximate viseme cue file:",a.output)
if __name__=="__main__": main()
