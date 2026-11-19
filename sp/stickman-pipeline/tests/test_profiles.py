import json, os, sys, unittest
from pathlib import Path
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
                doc=validate(json.loads(Path(prof['script']).read_text(encoding='utf-8')))
                est=estimate(doc)
                self.assertTrue(prof['min_seconds']<=est<=prof['max_seconds'],f'{name}: {est:.1f}s')
                self.assertGreaterEqual(len(doc['scenes']),prof['min_scenes'])
                narr=[s['narration'] for s in doc['scenes']]
                self.assertEqual(len(narr),len(set(narr)),'duplicate narration')
                self.assertGreaterEqual(sum(len(n.split()) for n in narr),prof['min_words'])
    def test_assets_referenced_by_scripts_exist(self):
        for prof in profiles.all_profiles().values():
            doc=json.loads(Path(prof['script']).read_text(encoding='utf-8'))
            for s in doc['scenes']:
                for ev in s.get('sfx_events',[]): self.assertTrue(os.path.isfile(f"assets/sfx/{ev['name']}.mp3"),ev['name'])
                if s.get('music'): self.assertTrue(os.path.isfile(f"assets/music/{s['music']}.mp3"),s['music'])
                self.assertTrue(s.get('habitation'))
                self.assertIn(s.get('composition',{}).get('shot'),{'establishing','wide_action','medium_action','close_detail','interior'})
                self.assertTrue(s.get('composition',{}).get('actor_positions'))
    def test_scene_props_are_rendered_and_unknown_types_are_rejected(self):
        expected={'tablet','log','load','cart','ox_cart','bicycle','airplane'}
        declared=set()
        for prof in profiles.all_profiles().values():
            with open(prof['script'],encoding='utf-8') as source:
                doc=json.load(source)
            for scene in doc['scenes']:
                declared.update(p.get('type') for p in scene.get('props',[]))
        self.assertTrue(expected <= declared, f'missing sample evidence props: {expected-declared}')
        js=Path('tools/build-composition.js').read_text(encoding='utf-8')
        for prop_type in expected:
            self.assertIn(f"p.type==='{prop_type}'",js)
        bad={'scenes':[{'narration':'test','beats':[{'action':'hold','pose':'idle','dur':1}], 'props':[{'type':'not_a_renderer_prop'}]}]}
        with self.assertRaisesRegex(ValueError,'unsupported prop type'):
            validate(bad)
    def test_script_selection(self):
        for k in ('PROFILE','SCRIPT_FILE'): os.environ.pop(k,None)
        self.assertEqual(profiles.script_file(),'scripts/short.json')
        os.environ['PROFILE']='long'
        try: self.assertEqual(profiles.script_file(),'scripts/long.json'); self.assertEqual(profiles.limits(),(420,600))
        finally: os.environ.pop('PROFILE')
    def test_render_workflows_default_to_kaggle(self):
        for filename in ('render-short.yml','render-long.yml'):
            with open(os.path.join(ROOT,'.github','workflows',filename),encoding='utf-8') as source:
                workflow=source.read()
            self.assertIn('default: kaggle',workflow,filename)
            self.assertIn("inputs.runner || 'kaggle'",workflow,filename)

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
        raw=Path('kaggle/stickman-render.ipynb').read_text(encoding='utf-8')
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
                self.assertEqual(Path(d,'.kaggle','access_token').read_text(),'KGAT_abc123')
                kaggle_run.setup_auth('me','legacykey')
                self.assertEqual(json.loads(Path(d,'.kaggle','kaggle.json').read_text()),{'username':'me','key':'legacykey'})
        finally:
            os.environ.pop('KAGGLE_API_TOKEN',None)
            if old_home: os.environ['HOME']=old_home

class CompositionStaticTests(unittest.TestCase):
    """Browser-free guards for bugs found in the first real render."""
    def test_every_transition_helper_used_by_the_director_exists(self):
        import re
        d=Path('composition/ink-theater/animation-director.js').read_text(encoding='utf-8')
        t=Path('composition/ink-theater/transitions.js').read_text(encoding='utf-8')
        exported=set(re.findall(r'(\w+)\s*:',re.search(r'root\.Transitions\s*=\s*\{(.*?)\}',t,re.S).group(1)))
        used=set(re.findall(r'\bT\.(\w+)',d))
        self.assertEqual(used-exported,set(),'animation-director uses Transitions helpers that do not exist')
    def test_timing_rules_used_by_the_director_exist(self):
        import re
        d=Path('composition/ink-theater/animation-director.js').read_text(encoding='utf-8')
        r=Path('composition/ink-theater/timing-rules.js').read_text(encoding='utf-8')
        for name in re.findall(r'R\.get\("(\w+)"\)',d): self.assertIn(name+':',r.replace(' ',''))
    def test_scene_and_camera_tweens_are_on_the_timeline(self):
        js=Path('tools/build-composition.js').read_text(encoding='utf-8')
        self.assertNotIn('animationMarkup += `gsap.to(',js,'global gsap.to ignores the start time; use tl.to')
if __name__=='__main__': unittest.main()
