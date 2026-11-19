"""Lovely Loops V16: practical automatic mesh-island rig + procedural MP4 render.
Run: blender -b --python auto_rig_render_v16.py -- input.glb output.blend output.mp4 report.json
This is geometry-driven auto-rigging, not semantic recognition of fused anatomy.
"""
import bpy, sys, json, math, os
from mathutils import Vector
from collections import defaultdict

def args_after_dash():
    a=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    if len(a)<3: raise SystemExit('Usage: blender -b --python auto_rig_render_v16.py -- input.glb output.blend output.mp4 [report.json]')
    return a[0],a[1],a[2],a[3] if len(a)>3 else a[1].rsplit('.',1)[0]+'.json'

src, blend_out, mp4_out, report_out=args_after_dash()
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=src)
meshes=[o for o in bpy.context.scene.objects if o.type=='MESH']
if not meshes: raise RuntimeError('No mesh objects found in input GLB')
for o in meshes:
    bpy.context.view_layer.objects.active=o
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)

# Connected-component segmentation per mesh (only truly disconnected islands).
islands=[]
for obj in meshes:
    me=obj.data; v2f=defaultdict(list)
    for p in me.polygons:
        for vi in p.vertices: v2f[vi].append(p.index)
    unseen=set(range(len(me.polygons)))
    while unseen:
        seed=unseen.pop(); stack=[seed]; faces=[]; verts=set()
        while stack:
            fi=stack.pop(); faces.append(fi)
            for vi in me.polygons[fi].vertices:
                verts.add(vi)
                for nf in v2f[vi]:
                    if nf in unseen: unseen.remove(nf); stack.append(nf)
        if len(verts)>=4:
            center=sum((obj.matrix_world @ me.vertices[i].co for i in verts),Vector())/len(verts)
            islands.append({'obj':obj,'verts':sorted(verts),'faces':faces,'center':center,'count':len(verts)})
allv=[o.matrix_world @ v.co for o in meshes for v in o.data.vertices]
lo=Vector(tuple(min(v[i] for v in allv) for i in range(3))); hi=Vector(tuple(max(v[i] for v in allv) for i in range(3)))
center=(lo+hi)*.5; dims=hi-lo; span=max(dims.x,dims.y,dims.z,0.1)
main=max(islands,key=lambda x:x['count']) if islands else None
for n,it in enumerate(islands):
    d=it['center']-center
    if it is main: label='body'
    elif d.z>dims.z*.18: label='upper_or_head_candidate'
    elif abs(d.x)>dims.x*.20: label='side_limb_candidate'
    elif d.z < -dims.z*.20: label='lower_limb_candidate'
    elif d.y < 0: label='front_detail_candidate'
    else: label='detached_part'
    it['name']=f'part_{n+1:03d}_{label}'; it['label']=label

# Armature with a stable root/spine/head and one control bone per disconnected island.
arm=bpy.data.armatures.new('LL_V16_AutoRig'); rig=bpy.data.objects.new('LL_V16_Rig',arm); bpy.context.collection.objects.link(rig); rig.show_in_front=True
bpy.context.view_layer.objects.active=rig; rig.select_set(True); bpy.ops.object.mode_set(mode='EDIT')
def add_bone(name,head,tail,parent=None):
    b=arm.edit_bones.new(name); b.head=head; b.tail=tail
    if parent and parent in arm.edit_bones: b.parent=arm.edit_bones[parent]
    return name
z=max(dims.z,.1); y=max(dims.y,.1)
add_bone('root',center,center+Vector((0,0,z*.12)))
add_bone('spine',center+Vector((0,0,-z*.12)),center+Vector((0,0,z*.18)),'root')
add_bone('head',center+Vector((0,0,z*.12)),center+Vector((0,0,z*.34)),'spine')
add_bone('jaw_ctrl',center+Vector((0,-y*.08,-z*.02)),center+Vector((0,-y*.18,-z*.04)),'head')
add_bone('tongue_ctrl',center+Vector((0,-y*.16,-z*.04)),center+Vector((0,-y*.28,-z*.06)),'jaw_ctrl')
add_bone('eye_gaze_ctrl',center+Vector((0,-y*.15,z*.20)),center+Vector((0,-y*.23,z*.20)),'head')
for it in islands:
    p=it['center']; direction=p-center
    if direction.length<.001: direction=Vector((0,0,1))
    direction.normalize(); length=max(span*.06,.025)
    add_bone(it['name']+'_ctrl',p-direction*length*.5,p+direction*length*.5,'spine' if it is not main else 'root')
bpy.ops.object.mode_set(mode='OBJECT')

# One-hot island weights; fused connected mesh safely follows spine/head, no false limb claims.
for obj in meshes:
    for vg in list(obj.vertex_groups): obj.vertex_groups.remove(vg)
    for md in list(obj.modifiers):
        if md.type=='ARMATURE': obj.modifiers.remove(md)
    groups={b.name:obj.vertex_groups.new(name=b.name) for b in arm.bones}
    island_map={}
    for it in islands:
        if it['obj']==obj:
            for vi in it['verts']: island_map[vi]=it['name']+'_ctrl'
    for vi,v in enumerate(obj.data.vertices):
        bn=island_map.get(vi)
        if bn is None:
            wp=obj.matrix_world @ v.co
            bn='spine' if (wp-center).length <= (wp-(center+Vector((0,0,z*.23)))).length else 'head'
        groups[bn].add([vi],1.0,'REPLACE')
    obj.parent=rig; mod=obj.modifiers.new('LL_V16_Skin','ARMATURE'); mod.object=rig

# Seamless 4-second procedural idle loop. Each detached island gets its own motion.
scene=bpy.context.scene; scene.frame_start=1; scene.frame_end=97; scene.render.fps=24
for pb in rig.pose.bones:
    pb.rotation_mode='XYZ'
    if pb.name.endswith('_ctrl') and pb.name not in ('jaw_ctrl','tongue_ctrl','eye_gaze_ctrl'): amp=.18
    elif pb.name in ('head','jaw_ctrl','tongue_ctrl','eye_gaze_ctrl'): amp=.08
    elif pb.name=='spine': amp=.035
    else: continue
    base=pb.rotation_euler.copy()
    for f,val in ((1,0),(25,amp),(49,0),(73,-amp),(97,0)):
        pb.rotation_euler=(base.x,base.y,base.z+val); pb.keyframe_insert(data_path='rotation_euler',frame=f,group='V16 Procedural Idle')
for act in bpy.data.actions:
    for fc in act.fcurves:
        for kp in fc.keyframe_points: kp.interpolation='BEZIER'

# Camera, ground-free studio backdrop, and simple lights.
# Bounding-box camera framing in front (-Y), portrait 9:16.
bpy.ops.object.camera_add(location=(center.x, center.y-span*2.8, center.z+span*.18)); cam=bpy.context.object; cam.name='LL_Camera'
direction=center-cam.location; cam.rotation_euler=direction.to_track_quat('-Z','Y').to_euler(); cam.data.lens=48; scene.camera=cam
for name,loc,power,size in [('Key',(center.x-span,center.y-span,center.z+span*1.4),1400,span),('Fill',(center.x+span,center.y-span*.4,center.z+span*.5),900,span*.8),('Rim',(center.x,center.y+span,center.z+span),1600,span*.7)]:
    bpy.ops.object.light_add(type='AREA',location=loc); light=bpy.context.object; light.name=name; light.data.energy=power; light.data.shape='DISK'; light.data.size=size
    light.rotation_euler=(center-light.location).to_track_quat('-Z','Y').to_euler()
world=bpy.data.worlds.new('LL_World') if not bpy.data.worlds else bpy.data.worlds[0]; scene.world=world; world.color=(.035,.025,.06)
scene.render.engine='BLENDER_EEVEE_NEXT' if 'BLENDER_EEVEE_NEXT' in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items.keys() else 'BLENDER_EEVEE'
scene.render.resolution_x=1080; scene.render.resolution_y=1920; scene.render.resolution_percentage=100
scene.render.image_settings.file_format='FFMPEG'; scene.render.ffmpeg.format='MPEG4'; scene.render.ffmpeg.codec='H264'; scene.render.filepath=os.path.abspath(mp4_out)
scene.view_settings.view_transform='Standard'; scene.render.film_transparent=False
scene.frame_set(1)
os.makedirs(os.path.dirname(os.path.abspath(blend_out)),exist_ok=True); os.makedirs(os.path.dirname(os.path.abspath(mp4_out)),exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(blend_out))
# Render all frames; output is a real MP4 if Blender's FFmpeg support is present.
bpy.ops.render.render(animation=True)
report={'version':'16','input':src,'mesh_objects':[o.name for o in meshes],'connected_components':len(islands),'parts':[{'name':i['name'],'label_guess':i['label'],'vertices':i['count'],'center':[round(float(x),5) for x in i['center']]} for i in islands], 'outputs':{'blend':os.path.abspath(blend_out),'mp4':os.path.abspath(mp4_out)},'warnings':[]}
if len(islands)<=len(meshes): report['warnings'].append('The mesh appears fused or has few disconnected islands; eyes/mouth/limbs may not be individually segmented.')
report['warnings'] += ['Labels are geometric guesses, not semantic anatomy recognition.','A single input image cannot reveal hidden sides or guarantee a complete production-ready 3D rig.','Inspect the MP4 and adjust the rig in Blender if deformation is incorrect.']
with open(report_out,'w') as f: json.dump(report,f,indent=2)
print('V16 complete:',report)
