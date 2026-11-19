import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
from audio_timing import coalesce_adjacent_music, group_subtitle_words


class AudioTimingTests(unittest.TestCase):
    def test_word_boundaries_group_into_readable_phrase_cues(self):
        words = [
            {"scene": 0, "start": 0.0, "end": 0.25, "text": "लोग"},
            {"scene": 0, "start": 0.27, "end": 0.55, "text": "भारी"},
            {"scene": 0, "start": 0.57, "end": 0.90, "text": "बोझ"},
            {"scene": 0, "start": 0.93, "end": 1.20, "text": "ढोते।"},
            {"scene": 0, "start": 1.8, "end": 2.1, "text": "यह"},
            {"scene": 0, "start": 2.12, "end": 2.45, "text": "कठिन"},
            {"scene": 0, "start": 2.47, "end": 2.8, "text": "था।"},
        ]
        cues = group_subtitle_words(words)
        self.assertEqual([c["text"] for c in cues], ["लोग भारी बोझ ढोते।", "यह कठिन था।"])
        self.assertEqual(cues[0]["start"], 0.0)
        self.assertEqual(cues[0]["end"], 1.2)

    def test_phrases_split_for_timing_length_and_scene_changes(self):
        words = [
            {"scene": 0, "start": i * 0.2, "end": i * 0.2 + 0.15, "text": f"शब्द{i}"}
            for i in range(8)
        ] + [{"scene": 1, "start": 2.0, "end": 2.2, "text": "नई"}]
        cues = group_subtitle_words(words, max_words=3)
        self.assertEqual([c["scene"] for c in cues], [0, 0, 0, 1])
        self.assertTrue(all(len(c["text"].split()) <= 3 for c in cues))

    def test_adjacent_same_music_track_is_one_continuous_bed(self):
        events = [
            ("mystery.mp3", 0.0, 5.0, 0.2),
            ("mystery.mp3", 5.0, 7.5, 0.2),
            ("tension.mp3", 12.5, 3.0, 0.2),
        ]
        self.assertEqual(coalesce_adjacent_music(events), [
            ("mystery.mp3", 0.0, 12.5, 0.2),
            ("tension.mp3", 12.5, 3.0, 0.2),
        ])

    def test_music_gaps_and_gain_changes_are_preserved(self):
        events = [
            ("mystery.mp3", 0.0, 2.0, 0.2),
            ("mystery.mp3", 2.2, 2.0, 0.2),
            ("mystery.mp3", 4.2, 2.0, 0.3),
        ]
        self.assertEqual(len(coalesce_adjacent_music(events)), 3)


if __name__ == "__main__":
    unittest.main()
