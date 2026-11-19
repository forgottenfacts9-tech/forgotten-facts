import json
import subprocess
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CATALOG = ROOT / "prompts" / "video_prompt_catalog.json"


class VideoPromptCatalogTests(unittest.TestCase):
    def test_catalog_has_ten_short_and_ten_long_prompts(self):
        data = json.loads(CATALOG.read_text(encoding="utf-8"))
        self.assertEqual(len(data["short_prompts"]), 10)
        self.assertEqual(len(data["long_prompts"]), 10)
        self.assertEqual(len({p["id"] for p in data["short_prompts"] + data["long_prompts"]}), 20)
        self.assertEqual({tuple(p["duration_seconds"]) for p in data["short_prompts"]}, {(30, 60)})
        self.assertEqual({tuple(p["duration_seconds"]) for p in data["long_prompts"]}, {(420, 600)})

    def test_catalog_checker_passes(self):
        result = subprocess.run(
            [sys.executable, "tools/check_video_prompt_catalog.py"],
            cwd=ROOT, text=True, capture_output=True, check=True,
        )
        self.assertIn("10 short + 10 long", result.stdout)

    def test_cli_prints_a_copy_ready_prompt(self):
        result = subprocess.run(
            [sys.executable, "tools/show_video_prompt.py", "short", "short-01-fire"],
            cwd=ROOT, text=True, capture_output=True, check=True,
        )
        self.assertIn("OUTPUT CONTRACT", result.stdout)
        self.assertIn("short-01-fire", result.stdout)
        self.assertIn("Return only the completed story JSON object", result.stdout)


if __name__ == "__main__":
    unittest.main()
