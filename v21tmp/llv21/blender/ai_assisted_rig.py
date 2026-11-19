"""AI-assisted procedural creature rig for Blender.

This is a geometry-driven rigging prototype, not semantic vision AI. It builds
multi-segment appendage chains and assigns smooth proximity weights. It works
best when appendages are geometrically separated from the torso. Fused facial
features cannot be identified reliably from a single GLB mesh.

Usage:
 blender -b --python blender/ai_assisted_rig.py -- input.glb output.blend
"""
import bpy, sys, math
from mathutils import Vector

args = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
if len(args) != 2:
    raise SystemExit('Usage: blender -b --python ai_assisted_rig.py -- input.glb output.blend')
src, dst = args
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=src)
meshes=[o for o in bpy.context.scene.objects if o.type=='MESH']
if not meshes: raise SystemExit('No mesh objects found')
# Bounds in world space
pts=[o.matrix_world @ Vector(c) for o in meshes for c in o.bound_box]
lo=Vector(tuple(min(p[i] for p in pts) for i in range(3)))
hi=Vector(tuple(max(p[i] for p in pts) for i in range(3)))
C=(lo+hi)*.5; S=hi-lo
sx,sy,sz=[max(float(v),.001) for v in S]
# Most imported characters face -Y in the source project. Front-facing controls
# are placed toward -Y; change FRONT_SIGN to +1 for models facing +Y.
FRONT_SIGN=-1.0
ad=bpy.data.armatures.new('Creature_AI_Rig'); rig=bpy.data.objects.new('Creature_Rig',ad)
bpy.context.collection.objects.link(rig); rig.show_in_front=True
bpy.context.view_layer.objects.active=rig; rig.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
segments=[]
def addbone(name,a,b,parent=None):
    eb=ad.edit_bones.new(name); eb.head=a; eb.tail=b
    if parent: eb.parent=ad.edit_bones[parent]
    segments.append((name,Vector(a),Vector(b)))
    return name
zlo,zhi=lo.z,hi.z
root=addbone('root',C,C+Vector((0,0,sz*.14)))
spine=addbone('spine',C+Vector((0,0,-sz*.12)),C+Vector((0,0,sz*.20)),root)
head=addbone('head',C+Vector((0,0,sz*.14)),C+Vector((0,0,sz*.39)),spine)
addbone('jaw',C+Vector((0,FRONT_SIGN*sy*.10,zlo+sz*.48)),C+Vector((0,FRONT_SIGN*sy*.23,zlo+sz*.43)),head)
addbone('tongue',C+Vector((0,FRONT_SIGN*sy*.20,zlo+sz*.43)),C+Vector((0,FRONT_SIGN*sy*.38,zlo+sz*.40)),'jaw')
addbone('eye_gaze',C+Vector((0,FRONT_SIGN*sy*.15,zlo+sz*.65)),C+Vector((0,FRONT_SIGN*sy*.28,zlo+sz*.65)),head)
# Eight 3-bone radial chains. For unusual creatures adjust ARM_COUNT.
ARM_COUNT=8
for i in range(ARM_COUNT):
    ang=2*math.pi*i/ARM_COUNT
    start=C+Vector((math.cos(ang)*sx*.10, math.sin(ang)*sy*.10, C.z))
    end=C+Vector((math.cos(ang)*sx*.49, math.sin(ang)*sy*.49, C.z+sz*(.22 if i%2 else -.18)))
    p='spine'
    for j,t in enumerate((.34,.68,1.0)):
        a=start.lerp(end,(j)/3); b=start.lerp(end,t)
        nm=f'arm_{i+1:02d}_{j+1}'
        addbone(nm,a,b,p); p=nm
# Two leg chains
for side,sgn in [('L',-1),('R',1)]:
    a=C+Vector((sgn*sx*.14,0,zlo+sz*.20)); mid=a+Vector((0,0,-sz*.10)); end=Vector((a.x,a.y,zlo+sz*.02))
    addbone('leg_'+side,a,mid,root); addbone('foot_'+side,mid,end,'leg_'+side)
bpy.ops.object.mode_set(mode='OBJECT')
# Proximity weights: nearest bone segments receive normalized smooth weights.
# This is geometry-based skinning, not recognition of semantic body parts.
import numpy as np
A=np.array([tuple(a) for _,a,b in segments],dtype=np.float32)
B=np.array([tuple(b) for _,a,b in segments],dtype=np.float32)
names=[n for n,_,_ in segments]
scale=max(sx,sy,sz); sigma=max(scale*.085,.008)
for obj in meshes:
    # Apply transforms to coordinates; armature remains at world origin.
    world=[obj.matrix_world @ v.co for v in obj.data.vertices]
    V=np.array([tuple(v) for v in world],dtype=np.float32)
    # Chunk to cap memory use.
    groups={n:obj.vertex_groups.new(name=n) for n in names}
    for st in range(0,len(V),4000):
        P=V[st:st+4000]
        AB=B-A; denom=np.maximum((AB*AB).sum(axis=1),1e-9)
        AP=P[:,None,:]-A[None,:,:]
        t=np.clip((AP*AB[None,:,:]).sum(axis=2)/denom[None,:],0,1)
        Q=A[None,:,:]+t[:,:,None]*AB[None,:,:]
        d=np.linalg.norm(P[:,None,:]-Q,axis=2)
        # Softmax-like Gaussian influence; keep at most four influences.
        idx=np.argpartition(d,min(3,d.shape[1]-1),axis=1)[:,:min(4,d.shape[1])]
        for row in range(len(P)):
            ds=d[row,idx[row]]
            w=np.exp(-((ds-ds.min())/sigma)**2)
            w=w/(w.sum()+1e-12)
            vi=st+row
            for k,j in enumerate(idx[row]):
                if w[k]>.015: groups[names[int(j)]].add([vi],float(w[k]),'REPLACE')
    # Parent mesh to rig and add modifier
    obj.parent=rig
    mod=obj.modifiers.new('Creature Skin','ARMATURE'); mod.object=rig
    obj.matrix_parent_inverse=rig.matrix_world.inverted()
# Loop animation on the rig controls
scene=bpy.context.scene; scene.frame_start=1; scene.frame_end=96; scene.render.fps=24
scene.render.resolution_x=1080; scene.render.resolution_y=1920
scene.render.image_settings.file_format='FFMPEG'; scene.render.ffmpeg.format='MPEG4'
scene.render.filepath='//creature_rig_loop.mp4'
for pb in rig.pose.bones:
    pb.rotation_mode='XYZ'
    if pb.name.startswith('arm_'):
        amp=.12 if pb.name.endswith('_1') else .18
    elif pb.name in ('head','jaw','tongue','eye_gaze'): amp=.07
    elif pb.name.startswith(('leg_','foot_')): amp=.08
    else: continue
    base=pb.rotation_euler.copy()
    for f,v in ((1,0),(25,amp),(49,0),(73,-amp),(97,0)):
        pb.rotation_euler=(base.x,base.y,base.z+v)
        pb.keyframe_insert(data_path='rotation_euler',frame=f,group='AI Assisted Loop')
for action in bpy.data.actions:
    for fc in action.fcurves:
        for k in fc.keyframe_points: k.interpolation='BEZIER'
scene.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=dst)
print('SAVED:',dst,'MESHES:',len(meshes),'BONES:',len(ad.bones))
print('LIMITATION: proximity weights cannot infer true semantic eye/mouth/limb boundaries in a fused mesh. Inspect and correct weights before production.')
