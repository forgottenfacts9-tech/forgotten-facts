"""Lovely Loops V20 semantic-assisted rig + animation + MP4 render.
Run inside Blender: --python this.py -- input.glb semantic_parts.json masks_dir output.blend output.mp4 report.json
This creates candidate controls from 2D semantic masks projected onto the generated 3D mesh.
It is an assisted best-effort rig, not guaranteed anatomical segmentation.
"""
import bpy, sys, os, json, math
from mathutils import Vector
from collections import defaultdict

def cli():
    a=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    if len(a)<6: raise SystemExit('Usage: -- input.glb semantic_parts.json masks_dir output.blend output.mp4 report.json')
    return a[:6]

glb, sem_json, masks_dir, blend_out, mp4_out, report_out=cli()
with open(sem_json,encoding='utf-8') as f: sem=json.load(f)
# clean scene
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=os.path.abspath(glb))
meshes=[o for o in bpy.context.scene.objects if o.type=='MESH']
if not meshes: raise RuntimeError('GLB contained no mesh objects')
for o in meshes:
    bpy.context.view_layer.objects.active=o
    bpy.ops.object.transform_apply(location=False,rotation=True,scale=True)
allv=[o.matrix_world @ v.co for o in meshes for v in o.data.vertices]
lo=Vector(tuple(min(p[i] for p in allv) for i in range(3))); hi=Vector(tuple(max(p[i] for p in allv) for i in range(3)))
center=(lo+hi)*.5; dims=hi-lo; span=max(dims.x,dims.y,dims.z,0.1); sx=max(dims.x,1e-6); sz=max(dims.z,1e-6)
# Load masks as row-major bool arrays (SAM output PNG is top-down; Blender projection uses top-down coordinates).
mask_data=[]
for part in sem.get('parts',[]):
    path=os.path.join(masks_dir,part['mask'])
    if not os.path.isfile(path): continue
    im=bpy.data.images.load(os.path.abspath(path),check_existing=False); mw,mh=map(int,im.size); px=list(im.pixels[:])
    # Blender image pixel rows are bottom-up; convert to top-down.
    rows=[]
    for yy in range(mh):
        by=mh-1-yy; rows.append([px[(by*mw+xx)*4]>.5 for xx in range(mw)])
    bpy.data.images.remove(im)
    mask_data.append((part,rows,mw,mh))

def canonical(label):
    s=label.lower()
    for key in ('eye','mouth','tongue','horn','tail','hand','arm','leg','foot','head','body'):
        if key in s: return key
    return 'detail'
# Estimate each semantic region in 3D from projected mask + mesh vertices.
regions={}
for part,mask,mw,mh in mask_data:
    name=part.get('name','part'); key=canonical(part.get('label',name)); hits=[]
    for obj in meshes:
        for v in obj.data.vertices:
            p=obj.matrix_world @ v.co
            ix=max(0,min(mw-1,int((p.x-lo.x)/sx*(mw-1))))
            iy=max(0,min(mh-1,int((hi.z-p.z)/sz*(mh-1))))
            if mask[iy][ix]: hits.append((obj,v.index,p.copy()))
    if len(hits)<max(4,int(sum(len(o.data.vertices) for o in meshes)*0.0001)): continue
    c=sum((h[2] for h in hits),Vector())/len(hits)
    # Preserve multiple detected parts of same semantic type with unique control names.
    base='CTRL_'+key.upper(); n=1
    while f'{base}_{n:02d}' in regions: n+=1
    ctrl=f'{base}_{n:02d}'
    regions[ctrl]={'key':key,'center':c,'hits':[(h[0],h[1]) for h in hits],'count':len(hits),'label':name}
# Fallback controls ensure a usable minimal skeleton even when masks miss parts.
if not any(r['key']=='body' for r in regions.values()): regions['CTRL_BODY_01']={'key':'body','center':center.copy(),'hits':[],'count':0,'label':'fallback body'}
# Build armature.
arm=bpy.data.armatures.new('LL_V20_SemanticRig'); rig=bpy.data.objects.new('LL_V20_Rig',arm); bpy.context.collection.objects.link(rig); rig.show_in_front=True
bpy.context.view_layer.objects.active=rig; rig.select_set(True); bpy.ops.object.mode_set(mode='EDIT')

def bone(name,head,tail,parent=None):
    b=arm.edit_bones.new(name); b.head=head; b.tail=tail
    if parent and parent in arm.edit_bones: b.parent=arm.edit_bones[parent]
    return name
z=max(dims.z,0.1); y=max(dims.y,0.1)
bone('ROOT',center,center+Vector((0,0,z*.08)))
bone('BODY',center+Vector((0,0,-z*.15)),center+Vector((0,0,z*.15)),'ROOT')
bone('HEAD',center+Vector((0,0,z*.12)),center+Vector((0,0,z*.32)),'BODY')
# Each visible semantic mask receives its own control bone; limbs are segmented into 2-3 bones.
control_names=[]
for ctrl,r in regions.items():
    if r['key']=='body': continue
    c=r['center']; direction=c-center
    if direction.length<1e-5: direction=Vector((0,0,1))
    direction.normalize(); length=max(span*.055,0.025)
    parent='HEAD' if r['key'] in ('eye','mouth','tongue','horn','head') else 'BODY'
    if r['key'] in ('arm','hand','leg','foot','tail'):
        prev=parent
        for seg in range(3 if r['key'] in ('arm','leg','tail') else 1):
            frac=(seg+0.5)/(3 if r['key'] in ('arm','leg','tail') else 1)
            pos=center.lerp(c,frac)
            nm=f'{ctrl}_SEG{seg+1}'
            bone(nm,pos-direction*length*.35,pos+direction*length*.35,prev); prev=nm; control_names.append(nm)
    else:
        bone(ctrl,c-direction*length*.5,c+direction*length*.5,parent); control_names.append(ctrl)
bpy.ops.object.mode_set(mode='OBJECT')
# Vertex groups and semantic weights. Overlap is resolved by normalized inverse-distance scores.
for obj in meshes:
    for vg in list(obj.vertex_groups): obj.vertex_groups.remove(vg)
    groups={bn.name:obj.vertex_groups.new(name=bn.name) for bn in arm.bones}
    # Map vertices to detected semantic regions.
    by_vertex=defaultdict(list)
    for ctrl,r in regions.items():
        if r['key']=='body': continue
        for ob,idx in r['hits']:
            if ob==obj: by_vertex[idx].append((ctrl,r))
    for v in obj.data.vertices:
        p=obj.matrix_world @ v.co; idx=v.index
        candidates=by_vertex.get(idx,[])
        if candidates:
            # prefer the most specific detected class; multiple masks share normalized weights
            candidates=sorted(candidates,key=lambda x:(x[1]['key'] in ('eye','mouth','tongue','hand','foot'),x[1]['count']),reverse=True)[:2]
            total=0.0
            for ctrl,r in candidates:
                w=1.0/max((p-r['center']).length,span*.01)
                groups[ctrl].add([idx],w,'ADD'); total+=w
            # normalize the candidate groups for this vertex
            for ctrl,r in candidates:
                vg=groups[ctrl]; current=vg.weight(idx)
                vg.add([idx],current/max(total,1e-8),'REPLACE')
        else:
            # Smooth vertical fallback: head above upper third, body elsewhere.
            t=max(0.0,min(1.0,(p.z-(center.z-z*.05))/max(z*.28,1e-6)))
            groups['HEAD'].add([idx],t,'REPLACE')
            groups['BODY'].add([idx],1.0-t,'REPLACE')
    obj.parent=rig; mod=obj.modifiers.new('LL_V20_Armature','ARMATURE'); mod.object=rig
# Procedural short loop: body sway, head bob, each semantic control moves with phase offsets.
scene=bpy.context.scene; scene.frame_start=1; scene.frame_end=97; scene.render.fps=24
for pb in rig.pose.bones:
    pb.rotation_mode='XYZ'
    if pb.name=='BODY': amp=.035
    elif pb.name=='HEAD': amp=.07
    elif pb.name=='ROOT': amp=0
    else: amp=.12 if any(k in pb.name for k in ('ARM','HAND','LEG','TAIL')) else .045
    if amp==0: continue
    phase=(sum(ord(ch) for ch in pb.name)%13)/13.0*math.tau
    base=pb.rotation_euler.copy()
    for frame in (1,25,49,73,97):
        angle=amp*math.sin((frame-1)/96*math.tau+phase)
        pb.rotation_euler=(base.x,base.y,base.z+angle); pb.keyframe_insert(data_path='rotation_euler',frame=frame,group='V20 Procedural Loop')
for act in bpy.data.actions:
    for fc in act.fcurves:
        for kp in fc.keyframe_points: kp.interpolation='BEZIER'
# Camera/lights
bpy.ops.object.camera_add(location=(center.x,center.y-span*2.8,center.z+span*.18)); cam=bpy.context.object; cam.name='LL_V20_Camera'; cam.rotation_euler=(center-cam.location).to_track_quat('-Z','Y').to_euler(); cam.data.lens=48; scene.camera=cam
for nm,loc,power in [('Key',(center.x-span,center.y-span,center.z+span*1.4),1300),('Fill',(center.x+span,center.y-span*.4,center.z+span*.5),850),('Rim',(center.x,center.y+span,center.z+span),1500)]:
    bpy.ops.object.light_add(type='AREA',location=loc); l=bpy.context.object; l.name=nm; l.data.energy=power; l.data.shape='DISK'; l.data.size=span*.8; l.rotation_euler=(center-l.location).to_track_quat('-Z','Y').to_euler()
world=bpy.data.worlds.new('LL_V20_World') if not bpy.data.worlds else bpy.data.worlds[0]; scene.world=world; world.color=(.025,.018,.045)
scene.render.engine='BLENDER_EEVEE_NEXT' if 'BLENDER_EEVEE_NEXT' in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items.keys() else 'BLENDER_EEVEE'
scene.render.resolution_x=1080; scene.render.resolution_y=1920; scene.render.resolution_percentage=100
scene.render.image_settings.file_format='FFMPEG'; scene.render.ffmpeg.format='MPEG4'; scene.render.ffmpeg.codec='H264'; scene.render.filepath=os.path.abspath(mp4_out)
scene.view_settings.view_transform='Standard'; scene.frame_set(1)
for p in (blend_out,mp4_out,report_out): os.makedirs(os.path.dirname(os.path.abspath(p)),exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(blend_out)); bpy.ops.render.render(animation=True)
report={'version':'20','input_glb':os.path.abspath(glb),'semantic_masks_used':len(mask_data),'controls':[{'name':k,'semantic':v['key'],'source':v['label'],'projected_vertices':v['count']} for k,v in regions.items()],'mesh_objects':[o.name for o in meshes],'outputs':{'blend':os.path.abspath(blend_out),'mp4':os.path.abspath(mp4_out)},'limitations':['2D masks are projected onto the generated mesh using a single front-view orthographic mapping.','Occluded/back-side anatomy cannot be inferred reliably from one image.','Semantic groups and controls are best-effort candidates; inspect deformation and correct weights in Blender.','Facial expressions such as eyelids and tongue deformation require separate geometry or shape keys; this script creates controls only where mask projection supports them.']}
with open(report_out,'w',encoding='utf-8') as f: json.dump(report,f,indent=2)
print(json.dumps(report,indent=2))
