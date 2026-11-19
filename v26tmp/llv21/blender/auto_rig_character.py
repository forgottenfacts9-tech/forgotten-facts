"""Heuristic starter rig for imported GLB characters.
Run: blender -b --python blender/auto_rig_character.py -- input.glb rigged.blend

Creates a central skeleton (spine/head, eight radial appendage controls, two leg
controls, jaw, tongue and eye-gaze control) and attempts Blender automatic weights.
This is a starting rig, not semantic AI segmentation: best results require the
character to be a deformable mesh with clean topology or separately named parts.
"""
import bpy, sys, math
from mathutils import Vector

args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
if len(args) != 2:
    raise SystemExit('Usage: blender -b --python auto_rig_character.py -- input.glb output.blend')
src, dst = args
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=src)
meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
if not meshes: raise SystemExit('No mesh objects found in GLB')
# Character bounds in world space
corners = [o.matrix_world @ Vector(c) for o in meshes for c in o.bound_box]
lo = Vector((min(v[i] for v in corners) for i in range(3)))
hi = Vector((max(v[i] for v in corners) for i in range(3)))
center = (lo + hi) * .5
sx, sy, sz = max(hi.x-lo.x, .01), max(hi.y-lo.y, .01), max(hi.z-lo.z, .01)
# Skeleton coordinates are in world space; armature object stays at origin.
arm_data = bpy.data.armatures.new('Monster_AutoRig')
arm = bpy.data.objects.new('Monster_Rig', arm_data)
bpy.context.collection.objects.link(arm)
arm.show_in_front = True
bpy.context.view_layer.objects.active = arm; arm.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
def bone(name, head, tail, parent=None):
    b = arm_data.edit_bones.new(name); b.head=head; b.tail=tail
    if parent: b.parent=arm_data.edit_bones.get(parent)
    return b
z0, z1 = lo.z, hi.z
bone('root', center, center + Vector((0,0,sz*.12)))
bone('spine', center + Vector((0,0,-sz*.12)), center + Vector((0,0,sz*.22)), 'root')
bone('head', center + Vector((0,0,sz*.18)), center + Vector((0,0,sz*.43)), 'spine')
bone('jaw', center + Vector((0,-sy*.10,z0+sz*.48)), center + Vector((0,-sy*.25,z0+sz*.42)), 'head')
bone('tongue', center + Vector((0,-sy*.22,z0+sz*.43)), center + Vector((0,-sy*.42,z0+sz*.40)), 'jaw')
bone('eye_gaze', center + Vector((0,-sy*.18,z0+sz*.62)), center + Vector((0,-sy*.34,z0+sz*.62)), 'head')
# Eight radial appendage bones arranged around body; useful for tentacle-like monsters.
for i in range(8):
    a = 2*math.pi*i/8
    start = center + Vector((math.cos(a)*sx*.10, math.sin(a)*sy*.10, z0+sz*.48))
    end = center + Vector((math.cos(a)*sx*.49, math.sin(a)*sy*.49, z0+sz*(.30 if i%2 else .62)))
    mid = start.lerp(end,.55)
    name=f'tentacle_{i+1:02d}'
    bone(name, start, mid, 'spine')
    bone(name+'_tip', mid, end, name)
for side, sign in [('L',-1),('R',1)]:
    x=center.x+sign*sx*.16
    bone('leg_'+side, (x,center.y,z0+sz*.20), (x,center.y,z0+sz*.04), 'root')
bpy.ops.object.mode_set(mode='OBJECT')
# Attempt auto skinning. Blender's automatic weights can fail on disconnected or
# non-manifold meshes; keep a diagnostic report and do not silently claim success.
fail=[]
for obj in meshes:
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True); arm.select_set(True); bpy.context.view_layer.objects.active=arm
    try:
        bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    except Exception as exc:
        fail.append(f'{obj.name}: {exc}')
# Add simple loop animation on main controls; user can refine in Pose Mode.
scene=bpy.context.scene; scene.frame_start=1; scene.frame_end=96; scene.render.fps=24
scene.render.resolution_x=1080; scene.render.resolution_y=1920
scene.render.image_settings.file_format='FFMPEG'; scene.render.ffmpeg.format='MPEG4'
scene.render.filepath='//monster_rig_loop.mp4'
for pb in arm.pose.bones:
    if pb.name.startswith(('tentacle_','head','jaw','tongue','eye_gaze','leg_')):
        pb.rotation_mode='XYZ'; base=pb.rotation_euler.copy()
        amp=.12 if pb.name.startswith('tentacle') else .06
        for f,v in [(1,0),(25,amp),(49,0),(73,-amp),(97,0)]:
            pb.rotation_euler=(base.x,base.y,base.z+v)
            pb.keyframe_insert(data_path='rotation_euler',frame=f,group='Auto Rig Loop')
for act in bpy.data.actions:
    for fc in act.fcurves:
        for k in fc.keyframe_points: k.interpolation='BEZIER'
scene.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=dst)
print('RIGGED_BLEND:',dst)
print('MESH_COUNT:',len(meshes),'BONE_COUNT:',len(arm_data.bones))
if fail: print('WEIGHT_WARNINGS:', ' | '.join(fail))
print('NOTE: inspect weights and bone placement in Blender. Single-mesh GLBs cannot guarantee separate eye/mouth/limb motion without segmentation.')
