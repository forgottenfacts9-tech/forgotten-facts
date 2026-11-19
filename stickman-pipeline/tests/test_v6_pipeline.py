import json, os, subprocess, sys, unittest
ROOT=os.path.dirname(os.path.dirname(__file__))
os.chdir(ROOT)
sys.path.insert(0,os.path.join(ROOT,'tools'))
from generate_story import validate
class V6Tests(unittest.TestCase):
 def test_new_actions_and_weather(self):
  d=validate({'actors':[{'id':'hero'}],'scenes':[{'narration':'A hunter throws a spear.','environment':'prehistoric_forest','weather':'rain','beats':[{'action':'throw','dur':1.2},{'action':'run','dur':2}]}]})
  self.assertEqual(d['scenes'][0]['weather'],'rain')
 def test_reject_duplicate_actor_ids(self):
  with self.assertRaises(ValueError): validate({'actors':[{'id':'x'},{'id':'x'}],'scenes':[{'narration':'x'}]})
 def test_reject_bad_duration(self):
  with self.assertRaises(ValueError): validate({'scenes':[{'narration':'x','beats':[{'action':'walk','dur':-1}]}]})
 def test_storyboard_builds(self):
  subprocess.run([sys.executable,'tools/build_storyboard.py'],check=True,env=dict(os.environ,PROFILE='short'))
  self.assertTrue(os.path.isfile('work/storyboard.json'))
if __name__=='__main__': unittest.main()
