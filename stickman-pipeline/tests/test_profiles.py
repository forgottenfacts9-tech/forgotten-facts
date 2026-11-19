import json, os, sys, unittest
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT); sys.path.insert(0,os.path.join(ROOT,'tools'))
import profiles, kaggle_run
from generate_story import validate

def estimate(doc):
    return sum(max(float(s.get('duration',0) or 0), sum(b['dur'] for b in s['beats']), len(s['narration'].split())/profiles.WORDS_PER_SECOND, 2.0) for s in doc['scenes'])

class ProfileScriptTests(unittest.TestCase):
    def test_profiles_are_short_and_long(self):
        self.assertEqual(set(profiles.all_profiles()),{'short','long'})
        self.assertEqual((profiles.get('short')['min_seconds'],profiles.get('short')['max_seconds']),(30,60))
        self.assertEqual((profiles.get('long')['min_seconds'],profiles.get('long')['max_seconds']),(420,600))
    def test_each_script_fits_its_window(self):
        for name,prof in profiles.all_profiles().items():
            with self.subTest(profile=name):
                doc=validate(json.load(open(prof['script'],encoding='utf-8')))
                est=estimate(doc)
                self.assertTrue(prof['min_seconds']<=est<=prof['max_seconds'],f'{name}: {est:.1f}s')
                self.assertGreaterEqual(len(doc['scenes']),prof['min_scenes'])
                narr=[s['narration'] for s in doc['scenes']]
                self.assertEqual(len(narr),len(set(narr)),'duplicate narration')
                self.assertGreaterEqual(sum(len(n.split()) for n in narr),prof['min_words'])
    def test_assets_referenced_by_scripts_exist(self):
        for prof in profiles.all_profiles().values():
            doc=json.load(open(prof['script'],encoding='utf-8'))
            for s in doc['scenes']:
                for ev in s.get('sfx_events',[]): self.assertTrue(os.path.isfile(f"assets/sfx/{ev['name']}.mp3"),ev['name'])
                if s.get('music'): self.assertTrue(os.path.isfile(f"assets/music/{s['music']}.mp3"),s['music'])
    def test_script_selection(self):
        for k in ('PROFILE','SCRIPT_FILE'): os.environ.pop(k,None)
        self.assertEqual(profiles.script_file(),'scripts/short.json')
        os.environ['PROFILE']='long'
        try: self.assertEqual(profiles.script_file(),'scripts/long.json'); self.assertEqual(profiles.limits(),(420,600))
        finally: os.environ.pop('PROFILE')

class KaggleRunTests(unittest.TestCase):
    def test_status_parsing(self):
        self.assertEqual(kaggle_run.parse_status('u/k has status "KernelWorkerStatus.COMPLETE"'),'done')
        self.assertEqual(kaggle_run.parse_status('u/k has status "complete"'),'done')
        self.assertEqual(kaggle_run.parse_status('u/k has status "KernelWorkerStatus.ERROR"'),'failed')
        self.assertEqual(kaggle_run.parse_status('u/k has status "KernelWorkerStatus.CANCEL_ACKNOWLEDGED"'),'failed')
        self.assertEqual(kaggle_run.parse_status('u/k has status "running"'),'active')
        self.assertEqual(kaggle_run.parse_status('garbage'),'unknown')
    def test_metadata(self):
        self.assertEqual(kaggle_run.kernel_metadata('me','short')['id'],'me/stickman-render-short')
        self.assertEqual(kaggle_run.kernel_metadata('me','long')['title'],'Stickman Render Long')
        self.assertTrue(kaggle_run.kernel_metadata('me','long')['enable_gpu'])
    def test_bundle_is_complete_and_clean(self):
        import io, zipfile, tempfile, subprocess
        data=kaggle_run.build_bundle()
        with zipfile.ZipFile(io.BytesIO(data)) as z:
            names=z.namelist()
            for need in ('project/tools/render_pipeline.py','project/scripts/long.json','project/scripts/short.json','project/config/profiles.json','project/package.json','project/composition/ink-theater/mocap/clips.js'):
                self.assertIn(need,names)
            bad=[n for n in names if any(x in n for x in ('/node_modules/','/.git/','/work/','/output/','kaggle_build','.mp4','.github'))]
            self.assertEqual(bad,[])
            with tempfile.TemporaryDirectory() as d:
                z.extractall(d)
                r=subprocess.run([sys.executable,'tools/check_scripts.py'],cwd=os.path.join(d,'project'),capture_output=True,text=True)
                self.assertEqual(r.returncode,0,r.stdout+r.stderr)
    def test_notebook_embeds_payload_and_rejects_bad_input(self):
        import base64
        raw=open('kaggle/stickman-render.ipynb',encoding='utf-8').read()
        payload=base64.b64encode(b'hello').decode()
        nb=json.loads(kaggle_run.render_notebook(raw,payload,'long'))
        code=''.join(''.join(c['source']) for c in nb['cells'])
        self.assertIn(payload,code); self.assertIn('PROFILE = "long"',code)
        self.assertNotIn('REPO_URL',code); self.assertNotIn('git checkout',code)
        with self.assertRaises(ValueError): kaggle_run.render_notebook(raw,payload,'long; rm -rf /')
        with self.assertRaises(ValueError): kaggle_run.render_notebook(raw,'not base64!!','long')
    def test_auth_new_and_old_token(self):
        import tempfile
        old_home=os.environ.get('HOME')
        try:
            with tempfile.TemporaryDirectory() as d:
                os.environ['HOME']=d
                self.assertEqual(kaggle_run.setup_auth(' me\n','"KGAT_abc123"'),'me')
                self.assertEqual(open(os.path.join(d,'.kaggle','access_token')).read(),'KGAT_abc123')
                kaggle_run.setup_auth('me','legacykey')
                self.assertEqual(json.load(open(os.path.join(d,'.kaggle','kaggle.json'))),{'username':'me','key':'legacykey'})
        finally:
            os.environ.pop('KAGGLE_API_TOKEN',None)
            if old_home: os.environ['HOME']=old_home

class CompositionStaticTests(unittest.TestCase):
    """Browser-free guards for bugs found in the first real render."""
    def test_every_transition_helper_used_by_the_director_exists(self):
        import re
        d=open('composition/ink-theater/animation-director.js',encoding='utf-8').read()
        t=open('composition/ink-theater/transitions.js',encoding='utf-8').read()
        exported=set(re.findall(r'(\w+)\s*:',re.search(r'root\.Transitions\s*=\s*\{(.*?)\}',t,re.S).group(1)))
        used=set(re.findall(r'\bT\.(\w+)',d))
        self.assertEqual(used-exported,set(),'animation-director uses Transitions helpers that do not exist')
    def test_timing_rules_used_by_the_director_exist(self):
        import re
        d=open('composition/ink-theater/animation-director.js',encoding='utf-8').read()
        r=open('composition/ink-theater/timing-rules.js',encoding='utf-8').read()
        for name in re.findall(r'R\.get\("(\w+)"\)',d): self.assertIn(name+':',r.replace(' ',''))
    def test_scene_and_camera_tweens_are_on_the_timeline(self):
        js=open('tools/build-composition.js',encoding='utf-8').read()
        self.assertNotIn('animationMarkup += `gsap.to(',js,'global gsap.to ignores the start time; use tl.to')
if __name__=='__main__': unittest.main()
