#!/usr/bin/env python3
"""Export reusable character reference prompts and scene locks from series_bible.json."""
import argparse, json
from pathlib import Path

def build(bible, episode):
    result={"schema":"anime-studio-character-reference-v1","style":bible.get("style",""),
            "negative":bible.get("negative",""),"characters":[]}
    used={c for sc in episode.get("scenes",[]) for c in sc.get("characters",[])}
    for name,desc in bible.get("characters",{}).items():
        if name=="narrator" or name not in used: continue
        result["characters"].append({
          "id":name,"identity_description":desc,
          "reference_sheet_prompt":(
            "Create a clean professional anime character model sheet for this exact original character. "
            "Show full-body front view, 3/4 view, side view, back view, and a row of consistent facial expressions. "
            "Plain neutral light background, consistent proportions, same face, hairstyle, accessories and exact outfit in every view. "
            "No text labels, no extra characters. Character identity: "+desc),
          "continuity_lock":"Do not change face shape, eye colour, hairstyle, accessories, outfit, age appearance or body proportions."
        })
    return result
def main():
    p=argparse.ArgumentParser();p.add_argument('--bible',default='story/series_bible.json');p.add_argument('--episode',required=True);p.add_argument('--out',default='work/character_reference_manifest.json');a=p.parse_args()
    data=build(json.loads(Path(a.bible).read_text(encoding='utf-8')),json.loads(Path(a.episode).read_text(encoding='utf-8')))
    out=Path(a.out);out.parent.mkdir(parents=True,exist_ok=True);out.write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding='utf-8')
    print(f"Character reference manifest: {len(data['characters'])} characters -> {out}")
if __name__=='__main__':main()
