import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
AUDIO = (ROOT / "tools/render_audio.py").read_text(encoding="utf-8")


class AudioPipelineTests(unittest.TestCase):
    def test_voice_timing_music_ducking_and_master_format_are_configured(self):
        self.assertIn("TTS_VOICE", AUDIO)
        self.assertIn("hi-IN-MadhurNeural", AUDIO)
        self.assertIn("WordBoundary", AUDIO)
        self.assertIn("sidechaincompress", AUDIO)
        self.assertIn("loudnorm=I=-16", AUDIO)
        self.assertIn("'-ar','48000','-ac','2'", AUDIO)

    def test_all_script_music_and_sfx_assets_resolve(self):
        for filename in ("short.json", "long.json"):
            doc = json.loads((ROOT / "scripts" / filename).read_text(encoding="utf-8"))
            for scene in doc["scenes"]:
                cue = scene.get("music")
                if cue:
                    name = cue if isinstance(cue, str) else cue.get("track", "")
                    if name and name.lower() not in {"off", "none", "silent", "default", "global"}:
                        self.assertTrue((ROOT / "assets/music" / f"{name}.mp3").is_file(), f"{filename}: {name}")
                events = list(scene.get("sfx_events", []))
                events += [{"name": x} for x in scene.get("sfx", [])]
                if scene.get("sound"):
                    events.append({"name": scene["sound"]})
                for event in events:
                    self.assertTrue((ROOT / "assets/sfx" / f"{event['name']}.mp3").is_file(), f"{filename}: {event['name']}")


if __name__ == "__main__":
    unittest.main()
