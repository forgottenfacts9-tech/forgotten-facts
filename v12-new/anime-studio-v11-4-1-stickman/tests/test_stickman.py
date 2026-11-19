import json, os, subprocess, sys, tempfile, unittest
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from stickman import characters as CH, scenes as SC, build_video as BV, motion_fx as MX, bg_prompts as BP
from PIL import Image


class StickmanTests(unittest.TestCase):
    def test_every_action_and_emotion_draws(self):
        spec = {"hair": "messy", "outfit": "fur"}
        for a in CH.ACTIONS:
            for e in ("neutral", "happy", "sad", "angry", "surprised", "smug"):
                im, ox, oy = CH.draw_character(spec, a, e, t=0.5, amp=0.5, height=120)
                self.assertGreater(im.getbbox()[2], 0)

    def test_every_background(self):
        for k in SC.KINDS:
            for t in ("day", "night", "sunset"):
                self.assertEqual(SC.make_background(k, t, 160, 90).size, (160, 90))

    def test_sample_episode_validates(self):
        ep = json.loads((ROOT / "story/stickman/ep01.json").read_text(encoding="utf-8"))
        self.assertEqual(BV.validate(ep), [])

    def test_bad_episode_is_rejected(self):
        ep = {"characters": {}, "scenes": [{"bg": "mars", "chars": [{"name": "x"}], "narration": "hi"}]}
        self.assertTrue(BV.validate(ep))

    def test_tiny_render(self):
        ep = json.loads((ROOT / "story/stickman/ep01.json").read_text(encoding="utf-8")); ep["scenes"] = ep["scenes"][:1]
        with tempfile.TemporaryDirectory() as d:
            f = Path(d) / "e.json"; f.write_text(json.dumps(ep, ensure_ascii=False), encoding="utf-8")
            env = dict(os.environ, TTS_OFF="1", FAST="1", WORK_DIR=d, OUT_W="320", OUT_H="180")
            subprocess.run([sys.executable, str(ROOT / "stickman/build_video.py"), "--episode", str(f)], check=True, env=env, capture_output=True)
            self.assertGreater((Path(d) / "final.mp4").stat().st_size, 10_000)

    # ---------------- V11.4: movement
    def test_every_sticker_glyph_draws(self):
        for k in MX.GLYPHS:
            im = MX.sticker_image({"kind": k}); self.assertIsNotNone(im); self.assertGreater(im.getbbox()[2], 10)

    def test_enter_exit_and_squash(self):
        c = {"enter": "left", "enter_dur": 1.0, "exit": "pop", "exit_dur": 0.5}
        self.assertTrue(MX.presence(c, 0.5, 4.0)["visible"]); self.assertLess(MX.presence(c, 0.1, 4.0)["dx"], -0.4)
        self.assertEqual(MX.presence(c, 1.5, 4.0)["dx"], 0.0); self.assertFalse(MX.presence(c, 4.05, 4.0)["visible"])
        self.assertFalse(MX.presence({"enter": "pop", "enter_at": 2.0}, 1.0, 5.0)["visible"])
        self.assertGreater(MX.presence({"enter": "drop"}, 0.1, 5.0)["dy"] * -1, 0.5)
        sx, sy = MX.body_squash("jump", 0.0, 0.0); self.assertLess(sy, 1.0); self.assertGreater(sx, 1.0)
        im, ox, oy = MX.squash_sprite(Image.new("RGBA", (100, 100)), 50, 90, 1.2, 0.8); self.assertEqual((im.size, ox, oy), ((120, 80), 60, 72))

    def test_punch_zoom_curve(self):
        sp = MX.punch_spec({"popup": "X", "popup_at": 1.0}, [], 5.0)
        self.assertEqual(MX.punch_factor(sp, 0.5)[0], 1.0); self.assertGreater(MX.punch_factor(sp, 1.3)[0], 1.1); self.assertEqual(MX.punch_factor(sp, 4.9)[0], 1.0)
        self.assertIsNone(MX.punch_spec({"popup": "X", "punch_zoom": False}, [], 5.0)); self.assertIsNone(MX.punch_spec({}, [], 5.0))
        self.assertEqual(MX.zoom_frame(Image.new("RGBA", (200, 100)), 1.5, 0.9, 0.5).size, (200, 100))

    def test_new_fields_validate(self):
        ep = json.loads((ROOT / "story/stickman/demo_motion.json").read_text(encoding="utf-8")); self.assertEqual(BV.validate(ep), [])
        ep["scenes"][0]["chars"][0]["enter"] = "teleport"; ep["scenes"][0]["stickers"] = [{"at": 1}]
        self.assertGreaterEqual(len(BV.validate(ep)), 2)

    # ---------------- V11.4: AI backgrounds
    def test_bg_prompts_dedupe_and_optouts(self):
        ep = {"scenes": [{"bg": "field", "time": "day"}, {"bg": "field", "time": "day"}, {"bg": "cave", "time": "night"},
                         {"bg": "city", "bg_image": False}, {"bg": "room", "bg_image": "x.png"}, {"bg": "snow", "bg_prompt": "igloo"}]}
        jobs = BP.plan(ep); self.assertEqual([j["idxs"] for j in jobs], [[1, 2], [3], [6]])
        self.assertIn("no humans", jobs[0]["prompt"]); self.assertIn("igloo", jobs[2]["prompt"]); self.assertEqual(BP.plan(dict(ep, ai_bg=False)), [])

    def test_ai_background_is_picked_up_automatically(self):
        ep = {"id": "t", "scenes": [{"bg": "field"}, {"bg": "field", "bg_image": False}]}
        with tempfile.TemporaryDirectory() as d:
            Image.new("RGB", (64, 36), (255, 0, 255)).save(Path(d) / "scene_01.png")
            old = os.environ.get("BG_DIR"); os.environ["BG_DIR"] = d
            try:
                R = BV.Renderer(ep, 160, 90, 24, "t")
                self.assertEqual(R.bg_source(ep["scenes"][0], 0), Path(d) / "scene_01.png"); self.assertIsNone(R.bg_source(ep["scenes"][1], 1))
                self.assertEqual(R.background(ep["scenes"][0], 0).getpixel((80, 40))[:3], (255, 0, 255))
            finally:
                os.environ.pop("BG_DIR") if old is None else os.environ.__setitem__("BG_DIR", old)

    def test_demo_motion_renders(self):
        ep = json.loads((ROOT / "story/stickman/demo_motion.json").read_text(encoding="utf-8")); ep["scenes"] = ep["scenes"][:2]
        with tempfile.TemporaryDirectory() as d:
            f = Path(d) / "e.json"; f.write_text(json.dumps(ep, ensure_ascii=False), encoding="utf-8")
            env = dict(os.environ, TTS_OFF="1", FAST="1", WORK_DIR=d, OUT_W="320", OUT_H="180")
            subprocess.run([sys.executable, str(ROOT / "stickman/build_video.py"), "--episode", str(f)], check=True, env=env, capture_output=True)
            self.assertGreater((Path(d) / "final.mp4").stat().st_size, 10_000)


if __name__ == "__main__":
    unittest.main()
