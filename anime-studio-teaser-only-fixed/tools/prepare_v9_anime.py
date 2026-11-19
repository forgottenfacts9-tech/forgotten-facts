"""Anime Studio V9 preflight: enforce anime-only stories and export continuity/shot manifests."""
import argparse, json, re, sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
PROFILE=json.loads((ROOT/'story/v9/anime_profile.json').read_text(encoding='utf-8'))
BIBLE=json.loads((ROOT/'story/series_bible.json').read_text(encoding='utf-8'))
FORBIDDEN=re.compile(r'\b(horror|gore|zombie|monster|demon|tentacle|photorealistic|live action)\b|भूत|राक्षस|खून|ज़ॉम्बी|दानव',re.I)
SHOT_MAP={'wide':'wide_establishing','establishing':'wide_establishing','medium':'medium_two_shot','close':'emotional_closeup','detail':'insert_detail','low_angle':'hero_low_angle','high_angle':'overhead','silhouette':'backlit_silhouette'}
def build(ep):
    kind=ep.get('format')
    if kind not in ('short','long','teaser'):
        raise ValueError('format must be short, long or teaser')
    if kind=='short' and not (5 <= len(ep['scenes']) <= 12):
        raise ValueError('Anime Shorts should use 5–12 scenes')
    if kind=='long' and len(ep['scenes']) < 20:
        raise ValueError('5–10 minute Anime Story needs at least 20 scenes; target 30–50')
    genre=ep.get('genre','emotional_adventure')
    if genre not in PROFILE['allowed_story_genres']:
        raise ValueError(f'Genre {genre!r} is not allowed in Anime Studio V9')
    rows=[]; warnings=[]
    for i,sc in enumerate(ep['scenes'],1):
        text=' '.join(str(sc.get(k,'')) for k in ('image_prompt','motion','narration'))
        if FORBIDDEN.search(text):
            raise ValueError(f'Scene {i} contains non-Anime-Studio genre/visual terms. Keep V9 anime-only.')
        chars=sc.get('characters',[])
        unknown=[c for c in chars if c not in BIBLE['characters']]
        if unknown: raise ValueError(f'Scene {i}: unknown characters {unknown}')
        desc=[BIBLE['characters'][c] for c in chars]
        prompt=', '.join([BIBLE['style'],*desc,sc.get('image_prompt',''),SHOT_MAP.get(sc.get('shot','medium'),'medium_two_shot')])
        rows.append({'scene':i,'characters':chars,'character_descriptions':desc,'image_prompt':prompt,
          'motion_prompt':'cinematic Japanese anime film motion, preserve exact character identity, smooth natural animation, '+sc.get('motion',sc.get('image_prompt','')),
          'speaker':sc.get('speaker','narrator'),'dialogue':sc.get('narration',''),'shot':sc.get('shot','medium'),
          'camera_move':sc.get('camera','slow cinematic push-in'),'mood':sc.get('mood','calm'),
          'transition':sc.get('transition','dissolve' if i>1 and sc.get('shot')=='wide' else 'cut'),
          'animate_with_ltx':True})
    return {'schema':'anime-studio-v9-manifest-1','episode_id':ep.get('id'),'format':kind,'genre':genre,
      'visual_style':PROFILE['visual_style'],'aspect_ratio':PROFILE['outputs'][kind]['aspect_ratio'],
      'character_continuity':PROFILE['continuity_rules'],'scenes':rows}
def main():
    p=argparse.ArgumentParser();p.add_argument('episode');p.add_argument('--out',default='work/v9_anime');a=p.parse_args()
    ep_path=Path(a.episode);ep=json.loads(ep_path.read_text(encoding='utf-8'))
    out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
    data=build(ep)
    (out/'anime_manifest.json').write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding='utf-8')
    (out/'character_continuity.json').write_text(json.dumps({'characters':{c:BIBLE['characters'][c] for s in ep['scenes'] for c in s.get('characters',[])},'rules':PROFILE['continuity_rules']},ensure_ascii=False,indent=2),encoding='utf-8')
    (out/'shot_plan.json').write_text(json.dumps([{'scene':s['scene'],'shot':s['shot'],'camera_move':s['camera_move'],'transition':s['transition']} for s in data['scenes']],ensure_ascii=False,indent=2),encoding='utf-8')
    print(f"Anime Studio V9 preflight OK: {len(data['scenes'])} scenes; {data['format']}; {data['genre']}")
    print('Manifest:',out/'anime_manifest.json')
if __name__=='__main__':
    try: main()
    except Exception as e: print('V9 ERROR:',e,file=sys.stderr);sys.exit(2)
