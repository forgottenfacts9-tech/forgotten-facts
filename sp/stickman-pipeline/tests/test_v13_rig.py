import pathlib, unittest
ROOT=pathlib.Path(__file__).resolve().parents[1]
class V13RigTests(unittest.TestCase):
 def test_rig_engine_exists_and_integrated(self):
  p=ROOT/'composition/ink-theater/character-rig-v13.js'
  s=p.read_text()
  self.assertIn('upper-arm-',s); self.assertIn('forearm-',s); self.assertIn('thigh-',s); self.assertIn('shin-',s)
  self.assertIn('fingers',s); self.assertIn('setExpression',s); self.assertIn('collide',s); self.assertIn('impact',s)
  self.assertIn('character-rig-v13.js',(ROOT/'tools/build-composition.js').read_text())
 def test_reference_crops_remain_available(self):
  chars=ROOT/'assets/characters'
  for n in ['main_human','ancient_human','cave_man','hunter','dangerous_animal','old_man','boy','girl']:
   self.assertTrue((chars/f'{n}_reference_crop.png').exists(),n)
if __name__=='__main__': unittest.main()
