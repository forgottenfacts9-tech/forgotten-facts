import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PUPPET = (ROOT / "composition/ink-theater/ink-puppet.js").read_text(encoding="utf-8")
BUILDER = (ROOT / "tools/build-composition.js").read_text(encoding="utf-8")
STYLE = (ROOT / "composition/ink-theater/ink-explainer-style.js").read_text(encoding="utf-8")
DIRECTOR = (ROOT / "composition/ink-theater/animation-director.js").read_text(encoding="utf-8")
VALIDATOR = (ROOT / "tools/generate_story.py").read_text(encoding="utf-8")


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

    def test_build_script_uses_v14_renderer_and_role_inference(self):
        self.assertIn("InkPuppet.createV14(mount", BUILDER)
        self.assertIn("inferCharacterType", BUILDER)
        self.assertIn("dangerous_animal", BUILDER)
        self.assertIn("InkExplainerStyle.animateAnimal", BUILDER)
        self.assertIn("actorTravelMarkup", BUILDER)
        self.assertIn("composition.actor_positions", BUILDER)

    def test_reference_sheet_roles_are_rendered_by_visible_v14_style(self):
        for role in ("modern_narrator", "ancient_human", "cave_man", "hunter", "dangerous_animal", "old_man", "boy", "girl"):
            self.assertIn(role, STYLE)
        self.assertIn("function drawAnimal", STYLE)
        self.assertIn("function animateAnimal", STYLE)
        self.assertIn("animal-leg-", STYLE)
        self.assertIn('action === "run"', STYLE)
        self.assertIn('"walk", "march", "sneak", "hunt"', STYLE)
        self.assertIn("character-spear", STYLE)
        self.assertIn("CHARACTER_TYPES", VALIDATOR)

    def test_scene_gait_actions_have_character_animation_and_screen_travel(self):
        for action in ('walk', 'run', 'shuffle', 'flee', 'sprint'):
            self.assertIn(f'"{action}"', DIRECTOR)
        self.assertIn("defaultDistance", BUILDER)
        self.assertIn("beat.distance", BUILDER)


if __name__ == "__main__":
    unittest.main()
