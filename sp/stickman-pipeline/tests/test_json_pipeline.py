import json, os, subprocess, sys, tempfile, unittest
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
class PipelineTests(unittest.TestCase):
    def test_scripts_validate_via_cli(self):
        for name in ('short','long'):
            env=dict(os.environ,PROFILE=name)
            subprocess.run([sys.executable,'tools/generate_story.py','--output',os.path.join(tempfile.gettempdir(),f'{name}.validated.json')],check=True,env=env)
    def test_storyboard_builds(self):
        env=dict(os.environ,PROFILE='short')
        subprocess.run([sys.executable,'tools/build_storyboard.py'],check=True,env=env)
        self.assertTrue(os.path.isfile('work/storyboard.json'))
    def test_expanded_scene_schema(self):
        sys.path.insert(0,'tools')
        from generate_story import validate
        d={'scenes':[{'narration':'Test scene','environment':'prehistoric_forest','camera':'tracking','beats':[{'action':'climb','dur':2}], 'sfx_events':[{'name':'footstep','at':.5}]}]}
        self.assertEqual(validate(d)['scenes'][0]['sfx_events'][0]['at'],.5)
if __name__=='__main__': unittest.main()
