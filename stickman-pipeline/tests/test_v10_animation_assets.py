import json
import pathlib
import re
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]

class V10AnimationAssets(unittest.TestCase):
    def test_motion_library_has_at_least_50_reusable_clips(self):
        src = (ROOT / 'composition/ink-theater/motion-library.js').read_text()
        match = re.search(r"var names=\[(.*?)\];", src, re.S)
        self.assertIsNotNone(match)
        names = re.findall(r"'([^']+)'", match.group(1))
        self.assertGreaterEqual(len(names), 50)
        self.assertEqual(len(names), len(set(names)))
        for required in ['walk','run','jump','crawl','sleep','eat','cook','throw','punch','hunt','spear_thrust','fall']:
            self.assertIn(required, names)

    def test_composition_loads_rig_motion_and_interaction_modules(self):
        src = (ROOT / 'tools/build-composition.js').read_text()
        for module in ['motion-library.js', 'character-interactions.js']:
            self.assertIn(module, src)

    def test_rig_has_five_finger_paths_and_feet(self):
        src = (ROOT / 'composition/ink-theater/ink-puppet.js').read_text()
        self.assertIn('fi<5', src)
        self.assertIn('puppet.feet', src)
        self.assertIn('po.fingers', src)

    def test_interaction_api_has_prop_character_and_contact_helpers(self):
        src = (ROOT / 'composition/ink-theater/character-interactions.js').read_text()
        for api in ['prop:prop', 'give:give', 'contact:contact']:
            self.assertIn(api, src)

if __name__ == '__main__':
    unittest.main()
