import json
import os
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'story'))
from ai_video import lip_sync


class CharacterVoiceLipSyncTests(unittest.TestCase):
    def test_lora_configs_exist_for_all_main_characters(self):
        bible = json.loads((ROOT / 'story/series_bible.json').read_text(encoding='utf-8'))
        for key in ('hina', 'ren', 'mei'):
            cfg = bible['lora'][key]
            self.assertTrue(cfg['trigger'])
            self.assertEqual(cfg['file'], f'{key}.safetensors')
            self.assertGreaterEqual(cfg['min_reference_images'], 8)

    def test_lora_training_refuses_synthetic_fallback(self):
        script = (ROOT / 'story/kaggle_lora/train_character_lora.py').read_text(encoding='utf-8')
        self.assertIn('MIN_REFS = 8', script)
        self.assertIn('Synthetic self-generated images are not used', script)

    def test_lip_sync_required_fails_without_backend(self):
        with patch.dict(os.environ, {'LIP_SYNC_API_URL': '', 'AI_VIDEO_API_URL': '',
                                     'ENABLE_LIP_SYNC': 'true', 'REQUIRE_LIP_SYNC': 'true'}):
            with self.assertRaisesRegex(RuntimeError, 'MuseTalk-compatible /lipsync endpoint'):
                lip_sync(Path('unused.mp4'), Path('unused.mp3'), Path('out.mp4'), 'hina')

    def test_voice_identity_fallback_is_opt_in(self):
        source = (ROOT / 'story/episode_builder.py').read_text(encoding='utf-8')
        self.assertIn('TTS_ALLOW_GTTS_FALLBACK', source)
        self.assertIn('gTTS fallback is disabled', source)


if __name__ == '__main__':
    unittest.main(verbosity=2)
