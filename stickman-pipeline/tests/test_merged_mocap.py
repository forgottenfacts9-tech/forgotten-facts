import json, os, unittest
ROOT=os.path.dirname(os.path.dirname(__file__))
class MergedMocapTests(unittest.TestCase):
 def test_catalog_and_clip_data_present(self):
  with open(os.path.join(ROOT,"composition/ink-theater/mocap/catalog.json"),encoding="utf-8") as f:
   names={x["name"] for x in json.load(f)}
  self.assertTrue({"walk","run","jump","wave","climb","march","shuffle","sit"}.issubset(names))
  self.assertGreater(os.path.getsize(os.path.join(ROOT,"composition/ink-theater/mocap/clips.js")),100000)
 def test_composition_loads_mocap(self):
  with open(os.path.join(ROOT,"tools/build-composition.js"),encoding="utf-8") as f: html=f.read()
  self.assertIn("ink-theater/mocap/clips.js",html)
  self.assertIn("AnimationDirector.run",html)
if __name__=="__main__": unittest.main()
