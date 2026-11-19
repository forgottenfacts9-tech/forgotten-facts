import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PUPPET = (ROOT / "composition/ink-theater/ink-puppet.js").read_text(encoding="utf-8")
BUILDER = (ROOT / "tools/build-composition.js").read_text(encoding="utf-8")


class V14RigIntegrationTests(unittest.TestCase):
    def test_v14_adapter_is_exported_and_uses_v13_rig(self):
        self.assertIn("function createV14", PUPPET)
        self.assertIn("root.InkRigV13.create", PUPPET)
        self.assertIn("createV14: createV14", PUPPET)

    def test_director_pose_joints_are_mapped(self):
        for key in ("shR", "elR", "haR", "shL", "elL", "haL", "knR", "knL", "ftR", "ftL"):
            self.assertIn(f'"{key}"', PUPPET)
        self.assertIn("angle(elR,haR)-angle(shR,elR)", PUPPET)
        self.assertIn("angle(knR,ftR)-angle(hipR,knR)", PUPPET)

    def test_build_script_uses_v14_renderer(self):
        self.assertIn("InkPuppet.createV14(mount", BUILDER)


if __name__ == "__main__":
    unittest.main()
