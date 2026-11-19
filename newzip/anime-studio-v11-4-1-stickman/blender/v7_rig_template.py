"""Blender background script: create a reusable humanoid armature + simple action clips.
Run: blender -b --python blender/v7_rig_template.py -- --out work/v7_humanoid_rig.blend
This creates a rig template only. It does NOT auto-weight arbitrary character meshes.
"""
import bpy, sys, os
from mathutils import Vector
args=sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []
out="work/v7_humanoid_rig.blend"
if "--out" in args: out=args[args.index("--out")+1]
os.makedirs(os.path.dirname(out) or ".",exist_ok=True)
bpy.ops.object.select_all(action="SELECT"); bpy.ops.object.delete(use_global=False)
bpy.ops.object.armature_add(enter_editmode=True, location=(0,0,0))
rig=bpy.context.object; rig.name="V7_Humanoid_Rig"; rig.data.name="V7_Humanoid_Armature"
# Replace default bone with a compact humanoid skeleton, dimensions in Blender units.
for b in list(rig.data.edit_bones): rig.data.edit_bones.remove(b)
def bone(name, head, tail, parent=None, connected=False):
    b=rig.data.edit_bones.new(name); b.head=head; b.tail=tail
    if parent: b.parent=rig.data.edit_bones[parent]; b.use_connect=connected
    return b
bone("root",(0,0,0),(0,0,0.15))
bone("hips",(0,0,0.9),(0,0,1.1),"root")
bone("spine",(0,0,1.1),(0,0,1.45),"hips")
bone("chest",(0,0,1.45),(0,0,1.65),"spine",True)
bone("neck",(0,0,1.65),(0,0,1.78),"chest",True)
bone("head",(0,0,1.78),(0,0,2.05),"neck",True)
for side,sgn in (("L",1),("R",-1)):
    bone("upper_arm."+side,(sgn*.16,0,1.58),(sgn*.43,0,1.42),"chest")
    bone("forearm."+side,(sgn*.43,0,1.42),(sgn*.65,0,1.25),"upper_arm."+side,True)
    bone("hand."+side,(sgn*.65,0,1.25),(sgn*.75,0,1.23),"forearm."+side,True)
    bone("thigh."+side,(sgn*.1,0,.95),(sgn*.13,0,.55),"hips")
    bone("shin."+side,(sgn*.13,0,.55),(sgn*.13,0,.12),"thigh."+side,True)
    bone("foot."+side,(sgn*.13,0,.12),(sgn*.13,.22,.06),"shin."+side,True)
    bone("eye_target."+side,(sgn*.035,-.08,1.94),(sgn*.035,-.16,1.94),"head")
bpy.ops.object.mode_set(mode="OBJECT")
rig.show_in_front=True; rig.data.display_type="OCTAHEDRAL"
# Create a neutral action placeholder; animation clips should be authored/retargeted per character.
rig.animation_data_create()
act=bpy.data.actions.new("V7_Neutral_Idle_Template"); rig.animation_data.action=act
for name in ("root","hips","spine","chest","neck","head"):
    pb=rig.pose.bones[name]; pb.rotation_mode="XYZ"
    pb.keyframe_insert(data_path="rotation_euler",frame=1,group=name)
    pb.keyframe_insert(data_path="rotation_euler",frame=24,group=name)
scene=bpy.context.scene; scene.frame_start=1; scene.frame_end=24; scene.render.fps=24
bpy.ops.wm.save_as_mainfile(filepath=out)
print("Created V7 rig template:",out,"| bind/weight paint character mesh separately")
