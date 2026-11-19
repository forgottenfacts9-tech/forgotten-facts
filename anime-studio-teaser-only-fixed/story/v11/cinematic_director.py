"""Deterministic cinematic shot director and continuity-aware prompt builder."""
from __future__ import annotations
import json, re
from pathlib import Path

SHOT = {
 'wide': {'lens':'24mm wide cinema lens','framing':'wide establishing shot','move':'slow dolly forward'},
 'establishing': {'lens':'24mm wide cinema lens','framing':'wide establishing shot','move':'slow crane forward'},
 'medium': {'lens':'40mm cinema lens','framing':'medium two-shot or waist-up composition','move':'gentle lateral tracking'},
 'close': {'lens':'85mm portrait cinema lens','framing':'intimate facial close-up','move':'subtle slow push-in'},
 'extreme_close': {'lens':'100mm macro portrait lens','framing':'extreme close-up on expressive eyes','move':'almost imperceptible push-in'},
 'over_shoulder': {'lens':'50mm cinema lens','framing':'over-the-shoulder dialogue composition','move':'gentle controlled arc'},
 'low': {'lens':'28mm low-angle cinema lens','framing':'low-angle heroic composition','move':'slow rising crane'},
 'high': {'lens':'35mm high-angle cinema lens','framing':'high-angle emotional composition','move':'slow descending crane'},
 'detail': {'lens':'100mm macro lens','framing':'extreme close-up detail shot','move':'micro push-in'},
 'low_angle': {'lens':'24mm low-angle cinema lens','framing':'dramatic low-angle composition','move':'rising crane move'},
 'high_angle': {'lens':'35mm high-angle cinema lens','framing':'high-angle perspective','move':'descending crane move'},
 'silhouette': {'lens':'35mm cinema lens','framing':'backlit silhouette composition','move':'slow pull back'},
 'hero': {'lens':'28mm heroic cinema lens','framing':'heroic dynamic character framing','move':'dramatic push-in'},
 'tracking': {'lens':'35mm action lens','framing':'dynamic action tracking framing','move':'controlled tracking move'},
 'insert': {'lens':'85mm cinema lens','framing':'cinematic insert macro shot','move':'subtle drift'},
 'reveal': {'lens':'28mm cinema lens','framing':'dramatic reveal composition','move':'slow reveal crane'},
 'reaction': {'lens':'85mm portrait lens','framing':'intimate emotional reaction shot','move':'slow push-in'},
 'overhead': {'lens':'24mm wide lens','framing':'top-down overhead composition','move':'slow descending drift'},
 'dutch': {'lens':'35mm tilted lens','framing':'tilted dutch angle composition','move':'slow push-in'},
}

MOOD = {
 'calm':('soft diffused twilight light','cool teal shadows with warm peach highlights','quiet atmospheric depth'),
 'sad':('soft overcast key light and delicate rim light','muted blue shadows with restrained warm highlights','shallow depth of field and gentle atmosphere'),
 'warm':('golden-hour key light and warm rim light','amber highlights with soft cyan shadows','luminous atmospheric depth'),
 'tense':('directional backlight with controlled shadow','deep blue shadows and restrained amber accents','layered haze and suspenseful negative space'),
 'scared':('moonlit directional light with a narrow rim','cool blue palette with high-contrast highlights','deep atmospheric perspective'),
 'action':('dynamic directional key light','crisp contrast with controlled motion blur','strong foreground-background separation'),
 'wonder':('volumetric shafts of light','luminous pastel color with rich natural contrast','sparkling atmospheric depth'),
 'angry':('harder directional key light','deep warm shadows and sharp highlights','tight dramatic composition'),
 'hopeful':('soft warm dawn light','amber and gold tones with delicate cyan','luminous atmospheric glow'),
 'combat':('high-contrast directional flash','intense blue-violet shadows with searing highlights','dynamic motion blur and stark depth'),
}

def _text(sc): return ' '.join(str(sc.get(k,'')) for k in ('image_prompt','motion','narration','acting')).lower()

def _infer_shot(sc):
    s = str(sc.get('shot','medium')).lower().replace('-','_')
    if s in SHOT: return s
    t = _text(sc)
    if any(x in t for x in ('extreme close','eyes fill','eye close')): return 'extreme_close'
    if any(x in t for x in ('over the shoulder','over-shoulder')): return 'over_shoulder'
    if any(x in t for x in ('wide view','establishing','distant landscape')): return 'wide'
    if any(x in t for x in ('close-up','close up','face fills')): return 'close'
    return 'medium'

def _camera_move(sc, mood):
    cam = sc.get('camera') if isinstance(sc.get('camera'),dict) else {}
    raw = cam.get('move') or sc.get('camera_move')
    if raw: return str(raw)
    shot = _infer_shot(sc)
    if mood in ('action', 'combat'): return 'controlled dynamic tracking'
    return SHOT[shot]['move'] if mood != 'tense' else 'slow suspenseful push-in'

def direct_episode(ep, bible=None):
    bible = bible or {}; chars = bible.get('characters',{})
    rows = []; previous = []
    for i, sc in enumerate(ep.get('scenes',[]), 1):
        shot = _infer_shot(sc); mood = str(sc.get('mood') or 'calm').lower()
        light, palette, depth = MOOD.get(mood, MOOD['calm'])
        people = [x for x in sc.get('characters',[]) if x in chars]
        speaker = sc.get('speaker','narrator')
        move = _camera_move(sc, mood)
        continuity = [{'character':name, 'design_lock':chars.get(name,''), 'same_costume':True, 'same_hairstyle':True, 'same_face':True} for name in people]
        rows.append({
          'scene':i, 'beat':sc.get('beat','story_beat'), 'shot':shot, 'lens':SHOT[shot]['lens'], 'framing':SHOT[shot]['framing'],
          'camera_move':move, 'lighting':light, 'color_grade':palette, 'depth':depth, 'mood':mood, 'characters':people,
          'speaker':speaker, 'lip_sync_required':bool(speaker in people), 'acting':sc.get('acting') or sc.get('motion','natural grounded acting'),
          'dialogue':sc.get('narration',''), 'environment_prompt':sc.get('image_prompt',''),
          'continuity_from_previous': [n for n in people if n in previous],
          'character_locks':continuity, 'transition':sc.get('transition','cut' if i==1 else ('dissolve' if mood in ('sad','wonder','calm') else 'cut')),
          'transition_seconds':float(sc.get('transition_seconds',0.35))
        })
        previous = people
    return {'schema':'anime-studio-v11-cinematic-director-1','episode_id':ep.get('id','episode'),'fps':24,'scenes':rows}

def motion_prompt(row):
    return (f"{row['acting']}. {row['camera_move']}; {row['framing']}, {row['lens']}. "
      f"{row['lighting']}; {row['color_grade']}; {row['depth']}. "
      "Preserve exact character identity, facial proportions, hairstyle, costume, props and screen direction. "
      "Natural physically plausible motion, stable anatomy, no morphing, no flicker.")

def main():
    import argparse
    p=argparse.ArgumentParser();p.add_argument('episode');p.add_argument('--bible',default='story/series_bible.json');p.add_argument('--out',default='work/v11/cinematic_shot_plan.json');a=p.parse_args()
    ep=json.loads(Path(a.episode).read_text(encoding='utf-8')); bible=json.loads(Path(a.bible).read_text(encoding='utf-8'))
    result=direct_episode(ep,bible); dest=Path(a.out);dest.parent.mkdir(parents=True,exist_ok=True)
    dest.write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8')
    print(f"V11 shot plan: {len(result['scenes'])} scenes -> {dest}")

if __name__=='__main__': main()
