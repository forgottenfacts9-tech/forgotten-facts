import json, sys, unittest
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'story'))
sys.path.insert(0,str(ROOT))
from v11.continuity_guard import validate
from v11.cinematic_director import direct_episode, motion_prompt
from tools.preflight_full import validate_episode
from tools.character_reference_manifest import build

class FinalEditionTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.bible=json.loads((ROOT/'story/series_bible.json').read_text(encoding='utf-8'))
        cls.short=json.loads((ROOT/'story/short/s01.json').read_text(encoding='utf-8'))
        cls.long=json.loads((ROOT/'story/long/l01.json').read_text(encoding='utf-8'))
    def test_short_continuity(self): self.assertTrue(validate(self.short,self.bible)['ok'])
    def test_long_continuity(self): self.assertTrue(validate(self.long,self.bible)['ok'])
    def test_preflight_short(self): self.assertEqual(validate_episode(self.short,self.bible,'short')[0],[])
    def test_preflight_long(self): self.assertEqual(validate_episode(self.long,self.bible,'long')[0],[])
    def test_director_scene_count(self):
        plan=direct_episode(self.short,self.bible)
        self.assertEqual(len(plan['scenes']),len(self.short['scenes']))
        self.assertTrue(motion_prompt(plan['scenes'][0]))
    def test_character_manifest(self):
        data=build(self.bible,self.short)
        self.assertGreaterEqual(len(data['characters']),1)
        self.assertTrue(all(x['reference_sheet_prompt'] for x in data['characters']))
    def test_profile_targets(self):
        p=json.loads((ROOT/'story/v11/production_profile.json').read_text(encoding='utf-8'))
        self.assertEqual(p['formats']['short']['width'],1080)
        self.assertEqual(p['formats']['long']['width'],1920)

if __name__=='__main__': unittest.main(verbosity=2)
