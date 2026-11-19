"""Blender background script: import a GLB and create a simple looping animation.
Run: blender -b --python blender/animate_imported_glb.py -- input.glb output.blend
If the GLB has an armature, common bone names are animated. Otherwise the whole
character receives a gentle bob/turn (individual limbs cannot move without rigging).
"""
import bpy, sys, math
from mathutils import Euler
args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
if len(args) != 2:
    raise SystemExit('Usage: blender -b --python animate_imported_glb.py -- input.glb output.blend')
source, destination = args
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=source)
objects = list(bpy.context.scene.objects)
armatures = [o for o in objects if o.type == 'ARMATURE']
scene = bpy.context.scene
scene.frame_start, scene.frame_end = 1, 96
scene.render.fps = 24
scene.render.resolution_x, scene.render.resolution_y = 1080, 1920
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'FFMPEG'
scene.render.ffmpeg.format = 'MPEG4'
scene.render.filepath = '//monster_loop.mp4'
# Loop-friendly object transform keys: same pose at frames 1 and 97.
for obj in objects:
    if obj.type not in {'MESH', 'EMPTY'}: continue
    base = obj.location.copy(); rot = obj.rotation_euler.copy()
    for frame, zoff, angle in [(1,0,0),(25,.08,.06),(49,0,0),(73,-.04,-.06),(97,0,0)]:
        obj.location = (base.x, base.y, base.z + zoff)
        obj.rotation_euler = (rot.x, rot.y, rot.z + angle)
        obj.keyframe_insert(data_path='location', frame=frame, group='Loop Motion')
        obj.keyframe_insert(data_path='rotation_euler', frame=frame, group='Loop Motion')
# Add small independent motion to recognized bones when a real rig is present.
common = ('upperarm','lowerarm','hand','tentacle','eye','head','jaw','tongue','leg','foot')
for arm in armatures:
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='POSE')
    for bone in arm.pose.bones:
        name = bone.name.lower()
        if any(k in name for k in common):
            original = bone.rotation_euler.copy()
            for frame, angle in [(1,0),(25,.18),(49,0),(73,-.18),(97,0)]:
                bone.rotation_mode = 'XYZ'
                bone.rotation_euler = (original.x, original.y, original.z + angle)
                bone.keyframe_insert(data_path='rotation_euler', frame=frame, group='Procedural Rig Motion')
    bpy.ops.object.mode_set(mode='OBJECT')
# Make interpolation smooth and mark loop endpoints.
for action in bpy.data.actions:
    for fc in action.fcurves:
        for key in fc.keyframe_points: key.interpolation = 'BEZIER'
scene.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=destination)
print('Saved:', destination, '| armatures:', len(armatures))
if not armatures: print('NOTE: GLB is unrigged; only whole-object motion was created.')
