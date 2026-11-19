"""Lovely Loops V15: connected-component segmentation + procedural rigging.

This is a practical automatic baseline, not a semantic vision model. It can
separate disconnected mesh islands, classify them heuristically by position,
create per-island bones, and skin each island. Fused geometry still needs
semantic masks or manual separation.

Usage:
 blender -b --python blender/ai_segment_rig_v15.py -- input.glb output.blend [report.json]
"""
import bpy, sys, json, math
from mathutils import Vector
from collections import defaultdict, deque

args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
if len(args)<2: raise SystemExit('Usage: blender -b --python ai_segment_rig_v15.py -- input.glb output.blend [report.json]')
src,dst=args[:2]; report_path=args[2] if len(args)>2 else dst.rsplit('.',1)[0]+'_segmentation_report.json'
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=src)
meshes=[o for o in bpy.context.scene.objects if o.type=='MESH']
if not meshes: raise SystemExit('No mesh found in GLB')
# Apply transforms so armature and mesh share world coordinates.
for o in meshes:
    bpy.context.view_layer.objects.active=o
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)

# Find disconnected islands per mesh using polygon adjacency.
islands=[]
for obj in meshes:
    me=obj.data; vert_to_faces=defaultdict(list)
    for p in me.polygons:
        for vi in p.vertices: vert_to_faces[vi].append(p.index)
    unseen=set(range(len(me.polygons)))
    while unseen:
        seed=unseen.pop(); stack=[seed]; faces=[]; verts=set()
        while stack:
            fi=stack.pop(); faces.append(fi)
            for vi in me.polygons[fi].vertices:
                verts.add(vi)
                for nf in vert_to_faces[vi]:
                    if nf in unseen: unseen.remove(nf); stack.append(nf)
        if len(verts)<4: continue
        center=sum((obj.matrix_world @ me.vertices[i].co for i in verts),Vector())/len(verts)
        islands.append({'obj':obj,'verts':sorted(verts),'faces':faces,'center':center,'count':len(verts)})

allv=[obj.matrix_world @ v.co for obj in meshes for v in obj.data.vertices]
lo=Vector(tuple(min(v[i] for v in allv) for i in range(3))); hi=Vector(tuple(max(v[i] for v in allv) for i in range(3)))
C=(lo+hi)*.5; size=hi-lo; scale=max(size)
# Largest island(s) form the torso. Remaining islands are classified using
# normalized position only; names are hypotheses, not guaranteed semantics.
main=max(islands,key=lambda x:x['count']) if islands else None
for k,it in enumerate(islands):
    d=it['center']-C
    if it is main: label='body'
    elif d.z>size.z*.20: label='head_or_top_part'
    elif abs(d.x)>size.x*.22: label='side_appendage'
    elif d.z<size.z*-.22: label='lower_appendage'
    elif d.y<0: label='front_feature_candidate'
    else: label='detached_part'
    it['label']=label; it['name']=f"part_{k+1:03d}_{label}"

# Armature bones in world coordinates.
ad=bpy.data.armatures.new('LL_V15_SegmentedRig'); rig=bpy.data.objects.new('LL_V15_Rig',ad); bpy.context.collection.objects.link(rig); rig.show_in_front=True
bpy.context.view_layer.objects.active=rig; rig.select_set(True); bpy.ops.object.mode_set(mode='EDIT')
def bone(n,a,b,parent=None):
    eb=ad.edit_bones.new(n); eb.head=a; eb.tail=b
    if parent and parent in ad.edit_bones: eb.parent=ad.edit_bones[parent]
    return n
z=max(size.z,.01); sx=max(size.x,.01)
root=bone('root',C,C+Vector((0,0,z*.12)))
spine=bone('spine',C+Vector((0,0,-z*.12)),C+Vector((0,0,z*.18)),root)
head=bone('head',C+Vector((0,0,z*.12)),C+Vector((0,0,z*.34)),spine)
bone('jaw',C+Vector((0,-size.y*.08,lo.z+z*.48)),C+Vector((0,-size.y*.18,lo.z+z*.44)),head)
bone('tongue',C+Vector((0,-size.y*.16,lo.z+z*.44)),C+Vector((0,-size.y*.28,lo.z+z*.42)),'jaw')
bone('eye_gaze',C+Vector((0,-size.y*.15,lo.z+z*.68)),C+Vector((0,-size.y*.23,lo.z+z*.68)),head)
part_bones={}
for idx,it in enumerate(islands):
    p=it['center']; direction=p-C
    if direction.length<.001: direction=Vector((0,0,1))
    direction.normalize(); length=max(scale*.07,.025)
    nm=it['name']+'_ctrl'
    bone(nm,p-direction*length*.5,p+direction*length*.5,spine if it is not main else root)
    part_bones[nm]=it
bpy.ops.object.mode_set(mode='OBJECT')

# Assign island-specific vertex groups; torso gets smooth spine/head proximity.
for obj in meshes:
    # Clear stale groups/modifiers from imported asset.
    for vg in list(obj.vertex_groups): obj.vertex_groups.remove(vg)
    for md in list(obj.modifiers):
        if md.type=='ARMATURE': obj.modifiers.remove(md)
    # Map vertex index -> island bone (if disconnected). Fused meshes use
    # nearest torso/head/appendage bone weighting as a safe fallback.
    assigned={}
    for it in islands:
        if it['obj']==obj:
            for vi in it['verts']: assigned[vi]=it['name']+'_ctrl'
    groups={n:obj.vertex_groups.new(name=n) for n in ad.bones.keys()}
    for vi,v in enumerate(obj.data.vertices):
        if vi in assigned:
            groups[assigned[vi]].add([vi],1.0,'REPLACE')
        else:
            wp=obj.matrix_world @ v.co
            # fused-mesh fallback: body/spine/head only; avoids random limb weights
            db=(wp-C).length
            dh=(wp-(C+Vector((0,0,z*.24)))).length
            name='spine' if db<=dh else 'head'
            groups[name].add([vi],1.0,'REPLACE')
    obj.parent=rig; mod=obj.modifiers.new('LL_V15_Armature','ARMATURE'); mod.object=rig

# Simple demonstrator loop on all generated part controls.
scene=bpy.context.scene; scene.frame_start=1; scene.frame_end=96; scene.render.fps=24
scene.render.resolution_x=1080; scene.render.resolution_y=1920
for pb in rig.pose.bones:
    pb.rotation_mode='XYZ'
    if pb.name.endswith('_ctrl'): amp=.16
    elif pb.name in ('head','jaw','tongue','eye_gaze'): amp=.07
    elif pb.name=='spine': amp=.035
    else: continue
    base=pb.rotation_euler.copy()
    for f,val in ((1,0),(25,amp),(49,0),(73,-amp),(97,0)):
        pb.rotation_euler=(base.x,base.y,base.z+val); pb.keyframe_insert(data_path='rotation_euler',frame=f,group='V15 Auto Loop')
for act in bpy.data.actions:
    for fc in act.fcurves:
        for kp in fc.keyframe_points: kp.interpolation='BEZIER'
scene.frame_set(1)
# Save a machine-readable report.
report={'version':'15','input':src,'mesh_objects':[o.name for o in meshes],'connected_components':len(islands),'parts':[{'name':i['name'],'label_guess':i['label'],'vertices':i['count'],'center':[round(float(x),5) for x in i['center']]} for i in islands], 'limitations':['Labels are geometric guesses, not semantic AI recognition.','Disconnected mesh islands are assigned separate controls.','A fused single mesh cannot have eyes/mouth/tongue isolated by this script.','Inspect deformation in Blender before rendering.']}
with open(report_path,'w') as f: json.dump(report,f,indent=2)
bpy.ops.wm.save_as_mainfile(filepath=dst)
print('V15 saved',dst,'components',len(islands),'bones',len(ad.bones))
