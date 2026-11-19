"""Blender 4.x V8 character setup and animation helpers.
Usage (background): blender -b character.blend --python v8_character_pipeline.py -- --mesh HeroMesh --rig HeroRig --mode rig
Rigging is intended for roughly humanoid, manifold meshes in a T/A pose. It cannot infer arbitrary anatomy.
"""
import bpy, math, sys
from mathutils import Vector

def find_mesh(name):
 o=bpy.data.objects.get(name)
 if not o or o.type!='MESH': raise ValueError('Mesh not found: '+name)
 return o

def create_humanoid_rig(mesh, rig_name='V8_Rig'):
 # Create a practical humanoid deform skeleton; automatic weights are Blender's heat-weight solver.
 bpy.ops.object.select_all(action='DESELECT'); mesh.select_set(True); bpy.context.view_layer.objects.active=mesh
 arm_data=bpy.data.armatures.new(rig_name+'_Data'); arm=bpy.data.objects.new(rig_name,arm_data); bpy.context.collection.objects.link(arm)
 bpy.context.view_layer.objects.active=arm;arm.select_set(True);bpy.ops.object.mode_set(mode='EDIT')
 bones={}
 def bone(n,h,t,parent=None):
  b=arm_data.edit_bones.new(n);b.head=h;b.tail=t
  if parent:b.parent=bones[parent]
  bones[n]=b
 bone('root',(0,0,0),(0,0,.15));bone('pelvis',(0,0,.85),(0,0,1.05),'root');bone('spine',(0,0,1.05),(0,0,1.35),'pelvis');bone('chest',(0,0,1.35),(0,0,1.55),'spine');bone('neck',(0,0,1.55),(0,0,1.7),'chest');bone('head',(0,0,1.7),(0,0,2.0),'neck')
 for side,sgn in [('L',1),('R',-1)]:
  bone('upper_arm.'+side,(sgn*.18,0,1.5),(sgn*.48,0,1.35),'chest');bone('forearm.'+side,(sgn*.48,0,1.35),(sgn*.7,0,1.15),'upper_arm.'+side);bone('hand.'+side,(sgn*.7,0,1.15),(sgn*.78,0,1.12),'forearm.'+side)
  bone('thigh.'+side,(sgn*.12,0,.9),(sgn*.14,0,.5),'pelvis');bone('shin.'+side,(sgn*.14,0,.5),(sgn*.14,0,.12),'thigh.'+side);bone('foot.'+side,(sgn*.14,0,.12),(sgn*.14,-.22,.08),'shin.'+side)
 bpy.ops.object.mode_set(mode='OBJECT')
 bpy.ops.object.select_all(action='DESELECT');mesh.select_set(True);arm.select_set(True);bpy.context.view_layer.objects.active=arm
 try:bpy.ops.object.parent_set(type='ARMATURE_AUTO')
 except Exception as e: print('Automatic weights failed; bind manually:',e)
 return arm

def add_walk_run(arm):
 # Basic procedural gait cycles. These are usable starter actions, not mocap-quality motion.
 for label,speed,amp in [('V8_Walk',1.0,.36),('V8_Run',.52,.68)]:
  bpy.context.view_layer.objects.active=arm
  if arm.animation_data is None: arm.animation_data_create()
  arm.animation_data.action=bpy.data.actions.new(label)
  bpy.ops.object.mode_set(mode='POSE')
  for p in arm.pose.bones:p.rotation_mode='XYZ'
  for frame in (1,7,13,19,25):
   phase=(frame-1)/24*2*math.pi
   for side,sgn in [('L',1),('R',-1)]:
    thigh=arm.pose.bones.get('thigh.'+side);shin=arm.pose.bones.get('shin.'+side);armbone=arm.pose.bones.get('upper_arm.'+side)
    if thigh: thigh.rotation_euler.x=amp*math.sin(phase+(0 if side=='L' else math.pi));thigh.keyframe_insert('rotation_euler',frame=frame,group='Legs')
    if shin: shin.rotation_euler.x=max(0,amp*.8*math.sin(phase+(0 if side=='L' else math.pi)-.6));shin.keyframe_insert('rotation_euler',frame=frame,group='Legs')
    if armbone: armbone.rotation_euler.x=-amp*.55*math.sin(phase+(0 if side=='L' else math.pi));armbone.keyframe_insert('rotation_euler',frame=frame,group='Arms')
  bpy.context.scene.frame_end=24;bpy.ops.object.mode_set(mode='OBJECT')
  if arm.animation_data and arm.animation_data.action: arm.animation_data.action.name=label
  # NLA-friendly cyclic modifier
  act=arm.animation_data.action if arm.animation_data else None
  if act:
   for fc in act.fcurves:
    if not any(m.type=='CYCLES' for m in fc.modifiers):fc.modifiers.new('CYCLES')

def setup_face_and_gaze(arm, eye_names=('Eye.L','Eye.R')):
 # Add eye tracking constraints only when named eye objects exist; target is a controller empty.
 target=bpy.data.objects.get('V8_Gaze_Target')
 if not target:
  target=bpy.data.objects.new('V8_Gaze_Target',None);bpy.context.collection.objects.link(target);target.location=(0,-4,1.7);target.empty_display_type='SPHERE';target.empty_display_size=.08
 for name in eye_names:
  eye=bpy.data.objects.get(name)
  if eye:
   c=eye.constraints.new('DAMPED_TRACK');c.target=target;c.track_axis='TRACK_NEGATIVE_Z'
 return target

def setup_cinematic_camera(target_name, shot='medium', camera_name='V8_Cinematic_Camera'):
 # Camera presets with lens, distance and shallow-DOF intent; subject must be a named object.
 target=bpy.data.objects.get(target_name)
 if target is None: raise ValueError('Camera target not found: '+target_name)
 presets={'extreme_close':(85,2.0),'close':(70,3.0),'medium':(50,5.0),'wide':(28,8.0),'low_angle':(35,5.5),'detail':(100,2.2),'over_shoulder':(50,4.0)}
 lens,dist=presets.get(shot,(50,5.0)); cam=bpy.data.objects.get(camera_name)
 if cam is None:
  data=bpy.data.cameras.new(camera_name+'_Data');cam=bpy.data.objects.new(camera_name,data);bpy.context.collection.objects.link(cam)
 cam.data.lens=lens; cam.location=target.location+Vector((dist*.22,-dist,dist*.12 if shot!='low_angle' else -dist*.08))
 direction=target.location-cam.location;cam.rotation_euler=direction.to_track_quat('-Z','Y').to_euler()
 cam.data.dof.use_dof=True;cam.data.dof.focus_object=target;cam.data.dof.aperture_fstop=2.8 if shot in ('close','extreme_close','detail') else 5.6
 bpy.context.scene.camera=cam;return cam

def stage_character_interaction(first_name, second_name, distance=1.8):
 # Simple two-character blocking: place actors facing the midpoint. Existing rigs/assets are required.
 a=bpy.data.objects.get(first_name);b=bpy.data.objects.get(second_name)
 if a is None or b is None: raise ValueError('Both character root objects must exist')
 midpoint=(a.location+b.location)*.5; a.location=midpoint+Vector((-distance/2,0,0));b.location=midpoint+Vector((distance/2,0,0))
 a.rotation_euler.z=math.pi/2;b.rotation_euler.z=-math.pi/2
 return midpoint

def apply_expression(mesh, emotion, frame):
 keys=mesh.data.shape_keys.key_blocks if mesh.data.shape_keys else []
 candidates={'happy':['mouthSmileLeft','mouthSmileRight','Smile'],'sad':['browDownLeft','mouthFrownLeft','Sad'],'angry':['browDownLeft','browDownRight','Angry'],'surprise':['jawOpen','eyeWideLeft','Surprised'],'fear':['jawOpen','eyeWideLeft','Fear']}.get(emotion,[])
 for k in keys:
  k.value=1.0 if k.name in candidates else 0.0;k.keyframe_insert('value',frame=frame)

def apply_rhubarb_lipsync(mesh, cue_json, fps=24):
 import json
 data=json.load(open(cue_json,encoding='utf-8'));keys=mesh.data.shape_keys.key_blocks if mesh.data.shape_keys else []
 aliases={'A':['viseme_aa','jawOpen','A'],'B':['viseme_oh','mouthPucker','O'],'C':['viseme_ee','mouthSmile','E'],'D':['viseme_ih','I'],'E':['viseme_uh','U'],'F':['viseme_ff','F'],'G':['viseme_th','TH'],'H':['viseme_ch','CH'],'X':['viseme_rest','REST']}
 for cue in data.get('cues',[]):
  start=round(cue['start']*fps)+1;end=max(start+1,round(cue['end']*fps)+1);wanted=aliases.get(cue['shape'],[])
  match=next((keys.get(n) for n in wanted if keys.get(n)),None)
  if match:
   # Reset every viseme before keying this cue; add short anticipation/release ramps.
   for key in keys:
    if key.name.startswith('viseme_') or key.name in ('jawOpen','mouthPucker','mouthSmile','A','O','E','I','U','F','TH','CH','REST'):
     key.value=0.0;key.keyframe_insert('value',frame=max(1,start-2))
   match.value=0.0;match.keyframe_insert('value',frame=max(1,start-1))
   match.value=1.0;match.keyframe_insert('value',frame=start)
   match.value=1.0;match.keyframe_insert('value',frame=end-1)
   match.value=0.0;match.keyframe_insert('value',frame=end+1)
   if match.data:
    for fc in match.data.animation_data.action.fcurves:
     for kp in fc.keyframe_points: kp.interpolation='BEZIER'

def main():
 argv=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
 import argparse
 p=argparse.ArgumentParser();p.add_argument('--mesh',required=True);p.add_argument('--rig',default='V8_Rig');p.add_argument('--mode',choices=['rig','animate'],default='rig');p.add_argument('--lipsync');p.add_argument('--emotion',default='neutral');p.add_argument('--camera-target');p.add_argument('--shot',default='medium');a=p.parse_args(argv)
 mesh=find_mesh(a.mesh);arm=bpy.data.objects.get(a.rig)
 if a.mode=='rig':arm=create_humanoid_rig(mesh,a.rig)
 if not arm:raise ValueError('Rig not found')
 if a.mode=='animate':add_walk_run(arm);setup_face_and_gaze(arm)
 if a.lipsync:apply_rhubarb_lipsync(mesh,a.lipsync)
 if a.camera_target:setup_cinematic_camera(a.camera_target,a.shot)
 print('V8 character pipeline complete:',arm.name)
if __name__=='__main__':main()
