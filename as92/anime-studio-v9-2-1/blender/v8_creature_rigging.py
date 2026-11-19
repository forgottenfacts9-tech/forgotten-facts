"""V8 creature rig builder for humanoid, multi-arm and radial tentacle meshes.
Run in Blender 4.x background. Mesh must be a single clean deformable mesh.
This is procedural starter rigging; anatomy-specific weights may need cleanup.
"""
import bpy, math, argparse, sys
from mathutils import Vector

def build(mesh_name, rig_name='V8_CreatureRig', profile='multiarm', tentacles=6, extra_arms=2, segments=5):
    mesh=bpy.data.objects.get(mesh_name)
    if mesh is None or mesh.type!='MESH': raise ValueError('Mesh object not found: '+mesh_name)
    bpy.context.view_layer.objects.active=mesh
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    bb=[mesh.matrix_world @ Vector(c) for c in mesh.bound_box]
    lo=Vector(tuple(min(v[i] for v in bb) for i in range(3))); hi=Vector(tuple(max(v[i] for v in bb) for i in range(3)))
    h=max(.5,hi.z-lo.z); cx=(lo.x+hi.x)/2; cy=(lo.y+hi.y)/2
    data=bpy.data.armatures.new(rig_name+'_Data'); rig=bpy.data.objects.new(rig_name,data);bpy.context.collection.objects.link(rig)
    bpy.context.view_layer.objects.active=rig;rig.select_set(True);bpy.ops.object.mode_set(mode='EDIT')
    eb=data.edit_bones
    def add(name,head,tail,parent=None):
        b=eb.new(name);b.head=head;b.tail=tail
        if parent and parent in eb:b.parent=eb[parent]
        return b
    root=(cx,cy,lo.z); add('root',root,(cx,cy,lo.z+h*.08));add('body',(cx,cy,lo.z+h*.35),(cx,cy,lo.z+h*.68),'root')
    if profile in ('humanoid','multiarm'):
        shoulder_z=lo.z+h*.68; hip_z=lo.z+h*.42
        for s,sgn in [('L',-1),('R',1)]:
            x=cx+sgn*h*.10
            add('thigh.'+s,(x,cy,hip_z),(x,cy,lo.z+h*.22),'body');add('shin.'+s,(x,cy,lo.z+h*.22),(x,cy,lo.z+h*.04),'thigh.'+s)
            add('upper_arm.'+s,(cx+sgn*h*.08,cy,shoulder_z),(cx+sgn*h*.28,cy,shoulder_z-h*.08),'body')
            add('forearm.'+s,(cx+sgn*h*.28,cy,shoulder_z-h*.08),(cx+sgn*h*.40,cy,shoulder_z-h*.15),'upper_arm.'+s)
        for i in range(max(0,extra_arms)):
            angle=(i/max(1,extra_arms))*math.pi*2
            sx=cx+math.cos(angle)*h*.10; sy=cy+math.sin(angle)*h*.10
            ex=cx+math.cos(angle)*h*.34; ey=cy+math.sin(angle)*h*.34
            n='extra_arm_%02d'%i;add(n+'_upper',(sx,sy,shoulder_z),(ex,ey,shoulder_z-h*.08),'body');add(n+'_lower',(ex,ey,shoulder_z-h*.08),(cx+math.cos(angle)*h*.48,cy+math.sin(angle)*h*.48,shoulder_z-h*.18),n+'_upper')
    if profile in ('tentacle','multiarm','spider'):
        count=tentacles if profile!='spider' else max(8,tentacles)
        for i in range(count):
            angle=2*math.pi*i/count; prev='body'; base_r=h*.10 if profile!='spider' else h*.13
            z=lo.z+h*(.52 if profile!='spider' else .45)
            for j in range(segments):
                r1=base_r+j*h*.075; r2=base_r+(j+1)*h*.075
                p1=(cx+math.cos(angle)*r1,cy+math.sin(angle)*r1,z-j*h*.018)
                p2=(cx+math.cos(angle)*r2,cy+math.sin(angle)*r2,z-(j+1)*h*.025)
                name='tentacle_%02d_%02d'%(i,j);add(name,p1,p2,prev);prev=name
    bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.select_all(action='DESELECT');mesh.select_set(True);rig.select_set(True);bpy.context.view_layer.objects.active=rig
    try:bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    except Exception as e: print('Auto weights warning; cleanup required:',e)
    rig['v8_profile']=profile;rig['v8_tentacles']=tentacles;rig['v8_extra_arms']=extra_arms
    return rig

def animate_creature(rig_name, frames=48):
    rig=bpy.data.objects.get(rig_name)
    if not rig or rig.type!='ARMATURE': raise ValueError('Armature not found')
    rig.animation_data_create(); act=bpy.data.actions.new('V8_Creature_Organic_Loop');rig.animation_data.action=act
    bpy.context.view_layer.objects.active=rig;bpy.ops.object.mode_set(mode='POSE')
    for p in rig.pose.bones:p.rotation_mode='XYZ'
    for f in range(1,frames+1):
        t=2*math.pi*(f-1)/frames
        for p in rig.pose.bones:
            if p.name.startswith('tentacle_'):
                idx=int(p.name.split('_')[1]); seg=int(p.name.split('_')[2]); phase=t+idx*.7-seg*.22
                p.rotation_euler.y=.18*math.sin(phase);p.rotation_euler.x=.12*math.cos(phase)
                p.keyframe_insert('rotation_euler',frame=f,group='Organic Tentacles')
            elif 'extra_arm' in p.name:
                p.rotation_euler.y=.12*math.sin(t+int(p.name.split('_')[2])*.8)
                p.keyframe_insert('rotation_euler',frame=f,group='Extra Arms')
    bpy.ops.object.mode_set(mode='OBJECT');bpy.context.scene.frame_end=frames
    for fc in act.fcurves:fc.modifiers.new('CYCLES')
    return act

if __name__=='__main__':
    argv=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    p=argparse.ArgumentParser();p.add_argument('--mesh',required=True);p.add_argument('--rig',default='V8_CreatureRig');p.add_argument('--profile',choices=['humanoid','multiarm','tentacle','spider'],default='multiarm');p.add_argument('--tentacles',type=int,default=6);p.add_argument('--extra-arms',type=int,default=2);p.add_argument('--segments',type=int,default=5);p.add_argument('--animate',action='store_true');a=p.parse_args(argv)
    r=build(a.mesh,a.rig,a.profile,a.tentacles,a.extra_arms,a.segments)
    if a.animate:animate_creature(a.rig)
    print('V8 creature rig ready:',r.name)
