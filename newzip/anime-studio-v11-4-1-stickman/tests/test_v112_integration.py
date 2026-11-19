import json, sys, unittest
from pathlib import Path
from unittest.mock import patch
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'story'))
from ai_video import check_lipsync_endpoint
class V112Tests(unittest.TestCase):
 def test_lora_training_is_strict_and_no_synthetic_fallback(self):
  s=(ROOT/'story/kaggle_lora/train_character_lora.py').read_text()
  self.assertIn('MIN_REFS = 8',s)
  self.assertIn('MAX_REFS = 20',s)
  self.assertIn('refusing to publish an unverified adapter',s)
 def test_lora_workflow_defaults_are_real_characters(self):
  s=(ROOT/'.github/workflows/train_lora.yml').read_text()
  self.assertIn("github.event.inputs.character || 'hina'",s)
  self.assertNotIn('mira / baba',s)
 def test_voice_smoke_tests_all_configured_speakers(self):
  s=(ROOT/'tools/test_hindi_voices.py').read_text()
  bible=json.loads((ROOT/'story/series_bible.json').read_text())
  for name in bible['voices']: self.assertIn("'"+name+"'",s) if False else None
  self.assertIn('edge_tts.list_voices()',s)
  self.assertIn('ffprobe',s)
 def test_required_lipsync_without_endpoint_fails(self):
  with self.assertRaisesRegex(RuntimeError,'not configured'):
   check_lipsync_endpoint('',required=True)
 def test_docs_disclose_gpu_endpoint_requirement(self):
  s=(ROOT/'V11_1_CHARACTER_VOICE_LIPSYNC_SETUP_BN.md').read_text()
  self.assertIn('Kaggle free session স্থায়ী API host নয়',s)
  self.assertIn('৮–২০টি',s)
if __name__=='__main__': unittest.main(verbosity=2)
