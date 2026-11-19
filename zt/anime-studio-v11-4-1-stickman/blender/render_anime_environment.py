import bpy, math, random, argparse, json, os
from mathutils import Vector

p=argparse.ArgumentParser(); p.add_argument('--scene-json',required=True); p.add_argument('--scene-index',type=int,required=True); p.add_argument('--output',required=True); p.add_argument('--width',type=int,default=832); p.add_argument('--height',type=int,default=1216); p.add_argument('--seed',type=int,default=1); a=p.parse_args()
manifest=json.load(open(a.scene_json,encoding='utf8')); sc=next(x for x in manifest if int(x.get('idx',0))==a.scene_index); prompt=(sc.get('prompt','')+' '+sc.get('image_prompt','')).lower(); idx=int(sc.get('idx',1)); random.seed(a.seed+idx)

bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
for d in bpy.data.materials: bpy.data.materials.remove(d)
scene=bpy.context.scene

try: scene.render.engine='BLENDER_EEVEE_NEXT'
except: scene.render.engine='BLENDER_EEVEE'

try: scene.eevee.taa_render_samples=24
except Exception: pass
scene.render.resolution_x=a.width; scene.render.resolution_y=a.height; scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'; scene.render.film_transparent=False
scene.view_settings.view_transform='Standard'
try: scene.view_settings.look='Medium High Contrast'
except: pass
scene.view_settings.exposure=0; scene.view_settings.gamma=1

def mat(name,color,metal=0,rough=.75,emission=0):
 m=bpy.data.materials.new(name); m.diffuse_color=(*color,1); m.use_nodes=True
 bs=m.node_tree.nodes.get('Principled BSDF')
 if bs:
  bs.inputs['Base Color'].default_value=(*color,1)
  bs.inputs['Metallic'].default_value=metal
  bs.inputs['Roughness'].default_value=rough
  if emission:
   try:
    bs.inputs['Emission Color'].default_value=(*color,1)
    bs.inputs['Emission Strength'].default_value=emission
   except: pass
 return m

sky=mat('peach sky',(0.85,.48,.42),rough=1)
ground=mat('asphalt',(.16,.18,.22))
concrete=mat('pillar concrete',(.52,.53,.55))
wall=mat('room plaster',(.85,.78,.70))
wood=mat('desk wood',(.35,.20,.12),rough=.4)
glass=mat('window glass',(.12,.24,.36),metal=.25,rough=.15)
rail=mat('metal frame',(.28,.32,.36),metal=.8,rough=.25)
gold=mat('magical gold',(1,.72,.28),emission=2.2)

world=bpy.data.worlds.new('anime dusk sky') if not bpy.data.worlds else bpy.data.worlds[0]
scene.world=world; world.use_nodes=True
world.node_tree.nodes['Background'].inputs[0].default_value=(.24,.28,.42,1)
world.node_tree.nodes['Background'].inputs[1].default_value=.75

def cube(name,loc,scale,ma,bevel=0):
 bpy.ops.mesh.primitive_cube_add(size=1, location=loc); o=bpy.context.object; o.name=name; o.dimensions=scale
 bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); o.data.materials.append(ma)
 if bevel:
  mod=o.modifiers.new('soft edges','BEVEL'); mod.width=bevel; mod.segments=2
  o.modifiers.new('weighted normals','WEIGHTED_NORMAL')
 return o

def uv(name,loc,scale,ma):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=8,radius=1,location=loc)
 o=bpy.context.object; o.name=name; o.scale=scale; o.data.materials.append(ma); return o

def cyl(name,loc,r,depth,ma,vertices=16):
 bpy.ops.mesh.primitive_cylinder_add(vertices=vertices,radius=r,depth=depth,location=loc)
 o=bpy.context.object; o.name=name; o.data.materials.append(ma); return o

railway=any(x in prompt for x in ['railway','platform','train','station','rail','metro'])
flyover=any(x in prompt for x in ['flyover','underpass','bridge','puddle','rainy'])
temple=any(x in prompt for x in ['lotus temple','qutub minar','monument','temple'])
sea=any(x in prompt for x in ['sea','ocean','coast','seaside','beach','shore'])
interior=any(x in prompt for x in ['interior','room','inside','bedroom','desk','lantern','phone'])
forest=any(x in prompt for x in ['forest','wood','tree','mountain','hill'])

cube('ground',(0,0,-.35),(120,120,.7),ground)
uv('sun',(0,30,14),(5.0,.5,5.0),gold)
cloudmat=mat('soft cloud',(.86,.82,.88),rough=1)
for j in range(16):
 x=random.uniform(-30,30); y=random.uniform(20,40); z=random.uniform(9,22)
 for k in range(random.randint(2,4)):
  uv('cloud',(x+k*2.2,y,z+random.uniform(-.4,.4)),(random.uniform(2,4),1.2,random.uniform(.8,1.6)),cloudmat)

if flyover:
 cube('flyover deck',(0,6,8.5),(32,70,1.8),concrete,.15)
 for y in [-18,0,18,36]:
  cube(f'pillar_l_{y}',(-7,y,4.0),(2.4,3.2,8.0),concrete,.1)
  cube(f'pillar_r_{y}',(7,y,4.0),(2.4,3.2,8.0),concrete,.1)
 cube('wet asphalt',(0,6,.05),(40,80,.1),mat('wet road',(.09,.11,.15),metal=.5,rough=.15))
 cube('road puddle',(1,2,.12),(7,9,.02),mat('puddle',(.04,.07,.11),metal=.9,rough=.04))

elif temple:
 uv('temple dome',(0,16,6),(11,11,13),mat('white marble',(.95,.94,.92),rough=.35))
 for angle in [0, 45, 90, 135, 180, 225, 270, 315]:
  rad=math.radians(angle)
  cube(f'petal_{angle}',(math.cos(rad)*7.5,16+math.sin(rad)*7.5,5),(2.6,2.6,9.5),mat('marble petal',(.97,.96,.94),rough=.3),.25)
 cyl('monument tower',(14,20,9),1.8,20,mat('red sandstone',(.62,.29,.23),rough=.75),16)

elif railway:
 cube('metro platform',(0,3,.2),(16,50,.5),concrete,.1)
 cube('tactile line',(-2,3,.46),(.6,48,.04),gold)
 for x in [-4.5,4.5]:
  cube(f'track_{x}',(x,-8,.15),(.2,50,.2),rail)
 cube('metro canopy',(0,6,6.5),(18,24,.3),rail)
 for y in [-8,4,16]:
  cyl(f'metro_pillar_{y}',(-6,y,3.2),.2,6.4,rail)
  cyl(f'metro_pillar_r_{y}',(6,y,3.2),.2,6.4,rail)

elif interior:
 cube('room back wall',(0,9,5),(20,.5,10),wall)
 cube('room side wall',(-9,0,5),(.5,18,10),wall)
 cube('room window',(-8.8,1,5.5),(.1,4.5,4.0),glass)
 cube('study desk',(0,5,2.4),(7.5,3.8,1.6),wood,.08)
 cyl('lantern base',(0,4.8,3.4),.45,.4,rail)
 uv('lantern glass',(0,4.8,4.1),(.4,.4,.6),glass)
 uv('lantern flame',(0,4.8,4.1),(.18,.18,.28),gold)

else:
 for side in [-1,1]:
  for j in range(6):
   x=side*(9+j*4.8); y=11+j*3.5; h=random.uniform(6,14); w=random.uniform(4,6)
   cube('building',(x,y,h/2),(w,random.uniform(4,7),h),wall,.12)
   cube('roof',(x,y,h+.18),(w+.6,random.uniform(4.5,7.5),.45),rail,.08)

ld=bpy.data.lights.new('sunset sun','SUN'); lo=bpy.data.objects.new('sunset sun',ld)
scene.collection.objects.link(lo); lo.rotation_euler=(math.radians(28),math.radians(-22),math.radians(-25)); ld.energy=2.6
area=bpy.data.lights.new('sky fill','AREA'); ao=bpy.data.objects.new('sky fill',area)
scene.collection.objects.link(ao); ao.location=(-8,-10,14); area.energy=1600; area.shape='DISK'; area.size=12

camd=bpy.data.cameras.new('cinematic camera'); cam=bpy.data.objects.new('cinematic camera',camd)
scene.collection.objects.link(cam); scene.camera=cam
if interior: cam.location=(0,-4,4.2); target=(0,5,3.6); camd.lens=50
elif flyover: cam.location=(0,-18,3.5); target=(0,6,4.0); camd.lens=32
elif temple: cam.location=(0,-20,4.5); target=(0,12,7.0); camd.lens=28
elif railway: cam.location=(0,-16,3.4); target=(0,6,2.8); camd.lens=38
else: cam.location=(0,-22,5.0); target=(0,8,4.0); camd.lens=35

cam.rotation_euler=(Vector(target)-cam.location).to_track_quat('-Z','Y').to_euler()
camd.sensor_fit='AUTO'

scene.use_nodes=True; nt=scene.node_tree; nt.nodes.clear()
rl=nt.nodes.new('CompositorNodeRLayers'); glare=nt.nodes.new('CompositorNodeGlare')
glare.glare_type='FOG_GLOW'; glare.threshold=1.5; glare.quality='MEDIUM'
comp=nt.nodes.new('CompositorNodeComposite')
nt.links.new(rl.outputs['Image'],glare.inputs['Image'])
nt.links.new(glare.outputs['Image'],comp.inputs['Image'])

scene.render.filepath=a.output
bpy.ops.render.render(write_still=True)
print('3D_ENV_RENDER_OK',a.output)
