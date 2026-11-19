import json, pathlib, subprocess, sys, unittest
ROOT=pathlib.Path(__file__).resolve().parents[1]
class V11Tests(unittest.TestCase):
 def test_ai_motion_script_compiles(self):
  r=subprocess.run([sys.executable,'-m','py_compile',str(ROOT/'tools/generate_ai_motion.py')],capture_output=True,text=True)
  self.assertEqual(r.returncode,0,r.stderr)
 def test_layer_manifest_has_independent_joints_and_parts(self):
  d=json.loads((ROOT/'config/characters/layered-character-template.json').read_text())
  self.assertIn('elbow_left',d['rig_joints']); self.assertIn('knee_right',d['rig_joints'])
  self.assertIn('hand_left',d['required_layers']); self.assertIn('mouth_open',d['required_layers'])
if __name__=='__main__': unittest.main()
