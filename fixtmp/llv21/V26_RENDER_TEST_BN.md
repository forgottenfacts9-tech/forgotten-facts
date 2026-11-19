# V26 Blender Render Test — বাংলা নির্দেশনা

এই Workflow শুধু Blender-এ V26-এর 3D scene render পরীক্ষা করে। এটি YouTube-এ কিছু Upload করে না এবং কোনো YouTube secret লাগে না।

## মোবাইল থেকে চালানোর নিয়ম

1. ZIP Extract করে Repository-র ফাইল আপডেট করো (আগে Backup রাখবে)।
2. GitHub Repository → **Actions** খোলো।
3. বাম পাশ থেকে **V26 Blender Render Test** নির্বাচন করো।
4. **Run workflow** চাপো। প্রথম পরীক্ষায় ডিফল্ট মান রাখো: `24` frames, `360 × 640`, `8` samples।
5. Workflow শেষ হলে সবুজ check চিহ্ন দেখো।
6. নিচের **Artifacts** থেকে `lovely-loops-v26-render-test` ZIP ডাউনলোড করো। PNG ছবিগুলো দেখে হাত, আঙুল, মুখ, চোখ, শরীরের deformation ও morph ঠিক আছে কি না যাচাই করো।

## সফল পরীক্ষার শর্ত

- Workflow-তে `Rendered 24 / 24 frames` দেখা যাবে।
- Artifact-এ `f_0000.png` থেকে `f_0023.png` থাকবে।
- Render-এ Blender error থাকবে না।

## মনে রাখবে

এই পরীক্ষা Blender Runtime-এ scene render ও frame generation যাচাই করে; এটি নিজে থেকে Professional Quality বা নিখুঁত seamless loop প্রমাণ করে না। প্রথম ও শেষ frame-এর continuity চোখে দেখে যাচাই করতে হবে। Test Workflow-তে YouTube Upload নেই।
