import json
import unittest
from pathlib import Path

from tools.generate_ai_backgrounds import generation_fingerprint, scene_prompt
from tools.generate_ai_motion import make_prompt
from tools.audio_timing import coalesce_adjacent_music, group_subtitle_words

ROOT = Path(__file__).resolve().parents[1]


class OpenModelPipelineTests(unittest.TestCase):
    def test_image_prompt_uses_scene_specific_visual_prompt(self):
        prompt = scene_prompt({
            'environment': 'river',
            'visual_prompt': 'mud-brick homes beside a broad river',
        }, 'The Wheel')
        self.assertIn('broad river', prompt)
        self.assertIn('mud-brick homes', prompt)
        self.assertIn('The Wheel', prompt)
        self.assertIn('no lettering', prompt)
        self.assertIn('empty foreground', prompt)

    def test_image_prompt_falls_back_to_caption_narration_environment_and_props(self):
        prompt = scene_prompt({
            'environment': 'desert',
            'caption': 'Stone wheels',
            'narration': 'A cart crosses the dry desert.',
            'props': [{'type': 'wheel'}],
        })
        self.assertIn('desert', prompt)
        self.assertIn('Stone wheels', prompt)
        self.assertIn('cart crosses', prompt)
        self.assertIn('wheel', prompt)

    def test_habitation_and_shot_composition_are_added_to_background_prompt(self):
        prompt = scene_prompt({
            'environment': 'city',
            'habitation': 'jericho_settlement',
            'composition': {'shot': 'establishing', 'habitation_depth': 'midground'},
            'visual_prompt': 'an ancient settlement at sunrise',
        })
        self.assertIn('stone wall', prompt)
        self.assertIn('round stone tower', prompt)
        self.assertIn('wide establishing composition', prompt)
        self.assertIn('middle distance', prompt)
        self.assertIn('foreground', prompt)
        self.assertIn('no people', prompt)

    def test_background_cache_fingerprint_changes_with_script_prompt_or_settings(self):
        base = generation_fingerprint('ancient village', {'model': 'sd15', 'steps': 20})
        self.assertNotEqual(base, generation_fingerprint('river village', {'model': 'sd15', 'steps': 20}))
        self.assertNotEqual(base, generation_fingerprint('ancient village', {'model': 'sd15', 'steps': 22}))

    def test_video_prompt_keeps_empty_illustrated_plate_style(self):
        prompt = make_prompt({
            'environment': 'ancient_village',
            'video_prompt': 'Slow camera drift over mud-brick homes',
        })
        self.assertIn('Slow camera drift', prompt)
        self.assertIn('webcomic', prompt)

    def test_long_sample_has_bounded_video_scenes_and_explicit_cast(self):
        doc = json.loads((ROOT / 'scripts/long.json').read_text(encoding='utf-8'))
        self.assertEqual(sum(s.get('ai_video') is True for s in doc['scenes']), 3)
        self.assertTrue(all(isinstance(s.get('characters'), list) for s in doc['scenes']))
        self.assertTrue(any(s.get('speaker') == 'guide' for s in doc['scenes']))

    def test_included_scripts_have_scene_specific_background_prompts(self):
        for filename in ('short.json', 'long.json'):
            doc = json.loads((ROOT / 'scripts' / filename).read_text(encoding='utf-8'))
            self.assertTrue(all(s.get('visual_prompt') for s in doc['scenes']), filename)
            self.assertTrue(all(s.get('habitation') and s.get('composition', {}).get('shot') for s in doc['scenes']), filename)
            self.assertTrue(all(s.get('composition', {}).get('actor_positions') for s in doc['scenes']), filename)
            self.assertTrue(all('no people' in scene_prompt(s, doc.get('title')).lower()
                                for s in doc['scenes']), filename)

    def test_builder_has_seekable_frames_and_character_gating(self):
        source = (ROOT / 'tools/build-composition.js').read_text(encoding='utf-8')
        self.assertIn('motionFrames', source)
        self.assertIn('frameAt = start + fi / motionFps', source)
        self.assertIn('visibleCharacters.has(a.id)', source)
        self.assertIn("s.continuity && s.continuity.character_ids", source)
        self.assertIn('actorTravelMarkup', source)
        self.assertIn('composition.actor_positions', source)
        self.assertIn("habitatType === 'jericho_settlement'", source)
        self.assertIn("['indus_city','indus_grid','indus_drainage']", source)
        self.assertIn('if (aiBg || motionMarkup) scenery =', source)

    def test_vector_fallback_has_scene_evidence_props_and_real_camera_motion(self):
        source = (ROOT / 'tools/build-composition.js').read_text(encoding='utf-8')
        for asset in ('tablet', 'log', 'load', 'wheel', 'cart', 'ox_cart', 'bicycle', 'airplane'):
            self.assertIn(f"p.type==='{asset}'", source)
        self.assertIn("motion==='roll'", source)
        self.assertIn("tl.fromTo('#camera'", source)
        self.assertIn('duration:${Math.max(.5,duration)}', source)
        self.assertIn('top:48px', source)

    def test_reference_pose_states_and_walk_settling_are_wired(self):
        rig = (ROOT / 'composition/ink-theater/character-rig-v13.js').read_text(encoding='utf-8')
        puppet = (ROOT / 'composition/ink-theater/ink-puppet.js').read_text(encoding='utf-8')
        transitions = (ROOT / 'composition/ink-theater/transitions.js').read_text(encoding='utf-8')
        director = (ROOT / 'composition/ink-theater/animation-director.js').read_text(encoding='utf-8')
        animal = (ROOT / 'composition/ink-theater/ink-explainer-style.js').read_text(encoding='utf-8')
        self.assertIn('function setEyeState', rig)
        self.assertIn('function setBrowState', rig)
        self.assertIn('puppet.blink = function', puppet)
        self.assertIn('case "blink"', director)
        self.assertIn('settleTo', transitions)
        self.assertIn('settleAt = cursor + duration - settleDur', animal)
        self.assertIn('puppet.outer.appendChild(puppet.travel)', puppet)
        self.assertIn('puppet.travel.appendChild(puppet.shake)', puppet)
        self.assertIn("puppet.rig = rig", puppet)
        self.assertIn("puppets['${actorId}'].travel", (ROOT / 'tools/build-composition.js').read_text(encoding='utf-8'))
        self.assertIn("a.characterType === 'dangerous_animal' ? 81 : 126", (ROOT / 'tools/build-composition.js').read_text(encoding='utf-8'))

    def test_phrase_subtitle_and_music_helpers_are_used_by_audio_renderer(self):
        source = (ROOT / 'tools/render_audio.py').read_text(encoding='utf-8')
        self.assertIn('group_subtitle_words(subtitle_words)', source)
        self.assertIn('coalesce_adjacent_music(music_events)', source)
        self.assertIn('word_map.append', source)
        self.assertNotIn('srt.append(f\'{idx}', source)


if __name__ == '__main__':
    unittest.main()
