import json, subprocess, sys, tempfile, unittest
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "story"))
from teaser import lines_of, make_card_clip


class TeaserTests(unittest.TestCase):
    def test_lines_of(self):
        self.assertEqual(lines_of({"text": ["a", "b"]}), ["a", "b"])
        self.assertEqual(lines_of({"text": "x"}), ["x"])
        self.assertEqual(lines_of({}), [])

    def test_card_clip(self):
        with tempfile.TemporaryDirectory() as d:
            out = Path(d) / "c.mp4"
            self.assertTrue(make_card_clip(out, 1.0, 320, 134, 12, seed=1))
            self.assertGreater(out.stat().st_size, 1000)

    def test_sample_preflight(self):
        r = subprocess.run([sys.executable, str(ROOT / "tools/preflight_full.py"), "--kind", "teaser",
                            "--episode", str(ROOT / "story/teaser/t01.json"), "--out", str(Path(tempfile.gettempdir()) / "pf_t.json")],
                           capture_output=True, text=True)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)


if __name__ == "__main__":
    unittest.main()
