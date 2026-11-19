#!/usr/bin/env python3
"""JSON-only story loader/validator. No API, network request, or API key is used."""
import argparse, json, os, sys

ENVIRONMENTS = {'cave','prehistoric_forest','forest','pyramids','desert','castle','medieval','city','ancient_village','ancient_egypt','ice_age','snow','mountain','river','jungle','ocean','battlefield','space','lab','plain'}
CAMERAS = {'wide','close','pan-left','pan-right','tracking','follow','overhead','shake','focus'}
ACTIONS = {'hold','pose','morph','anticipate','mocap','wave','jump','leap','walk','run','sprint','backward_walk','crawl','climb','swim','carry','sneak','flee','fall','fight','eat','sleep','hunt','point','throw','shoot','build','sail','attack','defend','land','blink','talk','sit','stand','march','shuffle','haul','injured_walk','rowing'}
CHARACTER_TYPES = {'modern_narrator','ancient_human','cave_man','hunter','dangerous_animal','old_man','boy','girl'}
SHOT_TYPES = {'establishing','wide_action','medium_action','close_detail','interior'}
PROP_TYPES = {'arrow','spear','stone','fire','animal','map','tree','house','chart','circle','tablet','log','load','wheel','cart','ox_cart','bicycle','airplane'}
PROP_MOTIONS = {'none','throw','fly','float','sail','pulse','walk','run','attack','burn','sway','push','pull','pickup','drop','swing','break','roll','drag'}

def validate(doc):
    if not isinstance(doc, dict): raise ValueError('Top-level JSON must be an object')
    if not isinstance(doc.get('scenes'), list) or not doc['scenes']:
        raise ValueError('JSON needs a non-empty "scenes" array')
    doc.setdefault('title', 'Untitled Explainer')
    doc.setdefault('description', '')
    doc.setdefault('tags', [])
    doc.setdefault('style', 'History Parchment')
    doc.setdefault('language', 'hi-IN')
    doc.setdefault('target_duration_minutes', 10)
    doc.setdefault('actors', [{'id':'hero','x':800,'color':'#222222','scale':1.0}])
    if not isinstance(doc.get('actors'), list): raise ValueError('actors must be an array')
    for i, actor in enumerate(doc['actors'], 1):
        if not isinstance(actor, dict): raise ValueError(f'Actor {i} must be an object')
        role = actor.get('characterType')
        if role is not None and str(role).lower() not in CHARACTER_TYPES:
            raise ValueError(f'Actor {i}: unsupported characterType {role}; choose one of {sorted(CHARACTER_TYPES)}')
    actor_ids=[str(a.get('id','')) for a in doc.get('actors',[])]
    for i, scene in enumerate(doc['scenes'], 1):
        if not isinstance(scene, dict): raise ValueError(f'Scene {i} must be an object')
        scene.setdefault('narration', '')
        scene.setdefault('caption', scene['narration'][:90])
        scene.setdefault('environment', 'plain')
        scene.setdefault('camera', 'wide')
        scene.setdefault('beats', [{'action':'hold','pose':'idle','dur':max(2, len(scene['narration'].split())/2.5)}])
        if scene['environment'] not in ENVIRONMENTS: raise ValueError(f'Scene {i}: unsupported environment {scene["environment"]}')
        if scene['camera'] not in CAMERAS: raise ValueError(f'Scene {i}: unsupported camera {scene["camera"]}')
        if 'habitation' in scene and not isinstance(scene['habitation'], str): raise ValueError(f'Scene {i}: habitation must be a string')
        if 'composition' in scene:
            comp=scene['composition']
            if not isinstance(comp, dict): raise ValueError(f'Scene {i}: composition must be an object')
            if comp.get('shot') is not None and comp['shot'] not in SHOT_TYPES: raise ValueError(f'Scene {i}: unsupported composition shot {comp["shot"]}')
            positions=comp.get('actor_positions', {})
            if not isinstance(positions, dict): raise ValueError(f'Scene {i}: composition.actor_positions must be an object')
            for actor_id, pos in positions.items():
                if actor_id not in actor_ids: raise ValueError(f'Scene {i}: actor_positions references unknown actor {actor_id}')
                if not isinstance(pos, dict): raise ValueError(f'Scene {i}: actor_positions[{actor_id}] must be an object')
                for key, low, high in [('x',0,1920),('y',0,1080),('scale',0.2,3.0)]:
                    if key in pos and not low <= float(pos[key]) <= high: raise ValueError(f'Scene {i}: actor_positions[{actor_id}].{key} must be between {low} and {high}')
        if not isinstance(scene['beats'], list) or not scene['beats']: raise ValueError(f'Scene {i}: beats must be a non-empty array')
        for beat in scene['beats']:
            if beat.get('action') not in ACTIONS: raise ValueError(f'Scene {i}: unsupported beat action {beat.get("action")}')
            beat['dur'] = float(beat.get('dur', 1.0))
            if beat['dur'] <= 0 or beat['dur'] > 120: raise ValueError(f'Scene {i}: beat duration must be between 0 and 120 seconds')
        if 'duration' in scene and not (0 < float(scene['duration']) <= 600): raise ValueError(f'Scene {i}: duration must be 0–600 seconds')
        if 'weather' in scene and scene['weather'] not in {'clear','cloudy','rain','snow','wind','storm','embers','dust'}: raise ValueError(f'Scene {i}: unsupported weather')
        if 'continuity' in scene and not isinstance(scene['continuity'], dict): raise ValueError(f'Scene {i}: continuity must be an object')
        # Optional scene sound: "sfx": ["footstep", "impact"] or "sound": "whoosh"
        if 'sfx' in scene and not isinstance(scene['sfx'], list): raise ValueError(f'Scene {i}: sfx must be a JSON array')
        if 'music' in scene and not isinstance(scene['music'], (str, dict)):
            raise ValueError(f'Scene {i}: music must be a track name or object')
        if 'sfx_events' in scene:
            if not isinstance(scene['sfx_events'], list): raise ValueError(f'Scene {i}: sfx_events must be an array')
            for event in scene['sfx_events']:
                if not isinstance(event, dict) or not event.get('name'):
                    raise ValueError(f'Scene {i}: each sfx_events item needs name')
                event['at'] = max(0.0, float(event.get('at', 0)))
        for actor_id, actor_beats in (scene.get('actorBeats') or {}).items():
            if actor_id not in actor_ids: raise ValueError(f'Scene {i}: actorBeats references unknown actor {actor_id}')
            if not isinstance(actor_beats, list): raise ValueError(f'Scene {i}: actorBeats[{actor_id}] must be an array')
            for beat in actor_beats:
                if not isinstance(beat, dict) or beat.get('action') not in ACTIONS: raise ValueError(f'Scene {i}: unsupported actor beat for {actor_id}: {beat}')
                if 'dur' in beat:
                    beat['dur'] = float(beat['dur'])
                    if beat['dur'] <= 0 or beat['dur'] > 120: raise ValueError(f'Scene {i}: actor beat duration must be between 0 and 120 seconds')
                if 'distance' in beat and not 0 <= float(beat['distance']) <= 700: raise ValueError(f'Scene {i}: actor beat distance must be 0–700 pixels')
                if 'direction' in beat and beat['direction'] not in {'left','right',-1,1}: raise ValueError(f'Scene {i}: actor beat direction must be left or right')
        if 'props' in scene and not isinstance(scene['props'], list): raise ValueError(f'Scene {i}: props must be an array')
        for prop in scene.get('props',[]):
            if not isinstance(prop, dict): raise ValueError(f'Scene {i}: each prop must be an object')
            if prop.get('type') not in PROP_TYPES: raise ValueError(f'Scene {i}: unsupported prop type {prop.get("type")}; choose one of {sorted(PROP_TYPES)}')
            if prop.get('motion','none') not in PROP_MOTIONS: raise ValueError(f'Scene {i}: unsupported prop motion {prop.get("motion")}')
    if len(actor_ids) != len(set(actor_ids)): raise ValueError('Actor IDs must be unique')
    if not 1 <= int(doc.get('target_duration_minutes',10)) <= 60: raise ValueError('target_duration_minutes must be 1–60')
    return doc

def main():
    p=argparse.ArgumentParser(description='Validate and load a story entirely from JSON (no API key).')
    p.add_argument('--input', default=None, help='Input story JSON file (default: SCRIPT_FILE env, else scripts/short.json)')
    p.add_argument('--output', default='work/script.validated.json', help='Validated output JSON file')
    a=p.parse_args()
    if not a.input:
        import profiles; a.input=profiles.script_file()
    try:
        with open(a.input, encoding='utf-8') as f: doc=validate(json.load(f))
        os.makedirs(os.path.dirname(os.path.abspath(a.output)), exist_ok=True)
        with open(a.output,'w',encoding='utf-8') as f: json.dump(doc,f,indent=2,ensure_ascii=False)
        words=sum(len(s.get('narration','').split()) for s in doc['scenes'])
        print(f'JSON story ready: {a.output} | {len(doc["scenes"])} scenes | {words} narration words | API: not used')
    except Exception as e: sys.exit(f'JSON story error: {e}')
if __name__ == '__main__': main()
