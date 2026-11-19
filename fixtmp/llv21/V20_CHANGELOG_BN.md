# V20 Changelog
- V17 runner-এর sequencing সমস্যা ঠিক: semantic masks এখন rig তৈরির আগেই তৈরি হয় এবং Blender rig stage-এ সরাসরি পাঠানো হয়।
- একক integrated runner যোগ: `run_pipeline.py`.
- Semantic mask projection থেকে candidate region center ও per-part control bones তৈরি।
- ROOT/BODY/HEAD fallback controls যোগ, mask miss করলেও ন্যূনতম rig তৈরি হয়।
- Mask hit vertex-গুলোর জন্য semantic vertex groups এবং basic loop animation যোগ।
- Blender-এ editable `.blend`, H.264 MP4 এবং JSON rig report export।
- এক-ছবি 3D reconstruction ও 2D-to-3D projection-এর সীমাবদ্ধতা স্পষ্টভাবে ডকুমেন্ট করা হয়েছে।
