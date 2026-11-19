# V16 Changelog
- Added `run_pipeline.py`: one image → TripoSR GLB → Blender rig/render → MP4.
- Added `blender/auto_rig_render_v16.py`: disconnected mesh island segmentation, per-island control bones, vertex groups, armature modifier, procedural loop, portrait MP4 render.
- Added Bengali end-to-end installation and limitation docs.
- Preserved V15 project files and existing workflows.
- Explicit limitation: geometry-connected components are not semantic anatomy segmentation; fused eyes/mouth/limbs need manual or multi-view segmentation.
