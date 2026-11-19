import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch
from contextlib import nullcontext

import numpy as np

from tools.phoneme_lipsync import align_scene, ctc_viterbi, fallback_scene, normalize_text, viseme_for_token

ROOT = Path(__file__).resolve().parents[1]


class HindiLipSyncTests(unittest.TestCase):
    def test_viterbi_aligns_known_ctc_path(self):
        path = [0, 1, 1, 0, 2, 2, 0]
        scores = np.full((len(path), 3), -8.0, dtype=np.float32)
        for t, token in enumerate(path):
            scores[t, token] = 0.0
        aligned = ctc_viterbi(scores, [1, 2], blank_id=0)
        self.assertEqual((aligned[0]['start_frame'], aligned[0]['end_frame']), (1, 3))
        self.assertEqual((aligned[1]['start_frame'], aligned[1]['end_frame']), (4, 6))

    def test_viterbi_requires_blank_between_repeated_tokens(self):
        path = [0, 1, 0, 1, 0]
        scores = np.full((len(path), 2), -6.0, dtype=np.float32)
        for t, token in enumerate(path):
            scores[t, token] = 0.0
        aligned = ctc_viterbi(scores, [1, 1], blank_id=0)
        self.assertEqual(len(aligned), 2)
        self.assertLess(aligned[0]['end_frame'], aligned[1]['start_frame'])

    def test_scene_alignment_builds_word_and_viseme_timestamps(self):
        class FakeTokenizer:
            pad_token_id = 0
            unk_token_id = 99
            word_delimiter_token = '|'
            ids = {'माँ': [1, 2], 'दुनिया': [3]}
            tokens = {1: 'म', 2: 'ाँ', 3: 'दु', 4: '|'}
            def __call__(self, text, add_special_tokens=False):
                return SimpleNamespace(input_ids=self.ids[text])
            def convert_tokens_to_ids(self, token):
                return 4 if token == '|' else 99
            def convert_ids_to_tokens(self, ids):
                if isinstance(ids, list): return [self.tokens[i] for i in ids]
                return self.tokens[ids]

        import numpy as np
        class FakeTensor:
            def __init__(self, array): self.array = np.asarray(array, dtype=np.float32)
            def to(self, device): return self
            def float(self): return self
            def cpu(self): return self
            def numpy(self): return self.array
            def __getitem__(self, key): return FakeTensor(self.array[key])

        class FakeProcessor:
            tokenizer = FakeTokenizer()
            def __call__(self, audio, sampling_rate, return_tensors):
                return SimpleNamespace(input_values=FakeTensor(np.zeros((1, 16))))

        class FakeModel:
            config = SimpleNamespace(pad_token_id=0)
            def __call__(self, input_values):
                path = [0, 1, 2, 4, 3, 0]
                logits = np.full((1, len(path), 5), -8.0, dtype=np.float32)
                for t, token in enumerate(path): logits[0, t, token] = 0.0
                return SimpleNamespace(logits=FakeTensor(logits))

        def log_softmax(tensor, dim=-1):
            x=tensor.array; x=x-np.max(x,axis=dim,keepdims=True)
            return FakeTensor(x-np.log(np.exp(x).sum(axis=dim,keepdims=True)))
        fake_torch=SimpleNamespace(inference_mode=nullcontext,log_softmax=log_softmax)
        with patch.dict('sys.modules', {'torch':fake_torch}), patch(
                'tools.phoneme_lipsync._decode_audio', return_value=np.zeros(96000, dtype=np.float32)):
            words = align_scene('unused.mp3', 'माँ दुनिया', FakeProcessor(), FakeModel(), 'cpu')
        self.assertEqual([w['text'] for w in words], ['माँ', 'दुनिया'])
        self.assertTrue(all(w['visemes'] for w in words))
        self.assertLess(words[0]['offset'], words[1]['offset'])
        self.assertIn('shape', words[0]['visemes'][0])

    def test_hindi_viseme_groups(self):
        self.assertEqual(viseme_for_token('मा'), 'open')
        self.assertEqual(viseme_for_token('प'), 'closed')
        self.assertEqual(viseme_for_token('फ'), 'teeth')
        self.assertEqual(viseme_for_token('उ'), 'round')

    def test_text_normalization_preserves_devanagari(self):
        self.assertEqual(normalize_text('नमस्ते, दुनिया!'), 'नमस्ते दुनिया')

    def test_fallback_visemes_use_local_audio_offsets(self):
        cues = fallback_scene(2, [{'scene': 2, 'text': 'माँ', 'offset': 1.25, 'duration': 0.6}])
        self.assertTrue(cues)
        self.assertAlmostEqual(cues[0]['visemes'][0]['at'], 1.25)

    def test_v14_has_a_dedicated_visible_speech_mouth(self):
        rig = (ROOT / 'composition/ink-theater/character-rig-v13.js').read_text(encoding='utf-8')
        puppet = (ROOT / 'composition/ink-theater/ink-puppet.js').read_text(encoding='utf-8')
        self.assertIn('speechMouth', rig)
        self.assertIn('scheduleRigVisemes', puppet)
        self.assertNotIn('puppet.talkVisemes = puppet.talkWords', puppet)
        self.assertIn('rig.speechMouth', puppet)


if __name__ == '__main__':
    unittest.main()
