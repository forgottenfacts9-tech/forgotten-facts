# V26 Changelog

- Added 3-joint finger-control layout per hand (proximal/distal pose bones for each of 3 visible digits on all 8 arm assemblies).
- Added facial expression shape keys: Smile, Frown, Surprise, Angry.
- Added organic torso deformation stack: weighted armature + subdivision + corrective smooth.
- Added topology-correspondent target mesh and a real Blender shape key for creature silhouette morphing.
- Added animation curves for digit curl, expression blending and mesh morph.
- Added CLI switches: `--finger-rig`, `--facial-expressions`, `--mesh-morph`.
- Wired V26 switches through `main.py` using environment variables.
- Blender runtime render remains unverified; see `START_HERE_V26_BN.md` for honest limitations and test steps.
