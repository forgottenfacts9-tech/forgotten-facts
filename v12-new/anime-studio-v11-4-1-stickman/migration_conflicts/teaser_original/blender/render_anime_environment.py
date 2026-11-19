import bpy, math, random, argparse, json, os
from mathutils import Vector

p=argparse.ArgumentParser(); p.add_argument('--scene-json',required=True); p.add_argument('--scene-index',type=int,required=True); p.add_argument('--output',required=True); p.add_argument('--width',type=int,default=832); p.add_argument('--height',type=int,default=1216); p.add_argument('--seed',type=int,default=1); a=p.parse_args()
manifest=json.load(open(a.scene_json,encoding='utf8')); sc=next(x for x in manifest if int(x.get('idx',0))==a.scene_index); prompt=(sc.get('prompt','')+' '+sc.get('image_prompt','')).lower(); idx=int(sc.get('idx',1)); random.seed(a.seed+idx)
# reset
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
for d in bpy.data.materials: bpy.data.materials.remove(d)
scene=bpy.context.scene
# engine compatibility
try: scene.render.engine='BLENDER_EEVEE_NEXT'
except: scene.render.engine='BLENDER_EEVEE'

try:
 scene.eevee.taa_render_samples=24
except Exception:
 pass
scene.render.resolution_x=a.width; scene.render.resolution_y=a.height; scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'; scene.render.film_transparent=False
scene.view_settings.view_transform='Standard'
try: scene.view_settings.look='Medium High Contrast'
except: pass
scene.view_settings.exposure=0; scene.view_settings.gamma=1
# colors
def mat(name,color,metal=0,rough=.75,emission=0):
 m=bpy.data.materials.new(name); m.diffuse_color=(*color,1); m.use_nodes=True
 bs=m.node_tree.nodes.get('Principled BSDF'); bs.inputs['Base Color'].default_value=(*color,1); bs.inputs['Metallic'].default_value=metal; bs.inputs['Roughness'].default_value=rough
 if emission:
  try: bs.inputs['Emission Color'].default_value=(*color,1); bs.inputs['Emission Strength'].default_value=emission
  except: pass
 return m
sky=mat('peach blue sky',(0.24,.48,.78),rough=1); ground=mat('warm asphalt',(.17,.22,.27)); concrete=mat('platform concrete',(.48,.49,.51)); wall=mat('warm plaster',(.78,.61,.48)); roof=mat('blue slate roof',(.12,.19,.27)); glass=mat('blue glass',(.09,.24,.34),metal=.25,rough=.2); rail=mat('rail metal',(.34,.39,.43),metal=.8,rough=.25); green=mat('tree foliage',(.09,.31,.22)); trunk=mat('tree trunk',(.22,.12,.08)); water=mat('ocean',(.035,.22,.36),metal=.15,rough=.25); gold=mat('sun glow',(1,.56,.25),emission=1.5)
# world
world=bpy.data.worlds.new('anime dusk sky') if not bpy.data.worlds else bpy.data.worlds[0]; scene.world=world; world.use_nodes=True; world.node_tree.nodes['Background'].inputs[0].default_value=(.16,.28,.48,1); world.node_tree.nodes['Background'].inputs[1].default_value=.65
# helpers
def cube(name,loc,scale,ma,bevel=0):
 bpy.ops.mesh.primitive_cube_add(size=1, location=loc); o=bpy.context.object; o.name=name; o.dimensions=scale; bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); o.data.materials.append(ma)
 if bevel:
  mod=o.modifiers.new('soft edges','BEVEL'); mod.width=bevel; mod.segments=2; o.modifiers.new('weighted normals','WEIGHTED_NORMAL')
 return o
def uv(name,loc,scale,ma):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=8,radius=1,location=loc); o=bpy.context.object; o.name=name; o.scale=scale; o.data.materials.append(ma); return o
def cyl(name,loc,r,depth,ma,vertices=12):
 bpy.ops.mesh.primitive_cylinder_add(vertices=vertices,radius=r,depth=depth,location=loc); o=bpy.context.object; o.name=name; o.data.materials.append(ma); return o
# choose environment type
railway=any(x in prompt for x in ['railway','platform','train','station','rail'])
sea=any(x in prompt for x in ['sea','ocean','coast','seaside','beach','shore'])
interior=any(x in prompt for x in ['interior','room','inside','classroom','cafe'])
forest=any(x in prompt for x in ['forest','wood','tree','mountain','hill'])
night=any(x in prompt for x in ['night','moon','dark','star'])
# base ground and horizon
cube('ground',(0,0,-.35),(100,100,.7),ground)
# sunset disc + layered distant mountains
sunloc=(0,25,13 if not night else 17); uv('sun',sunloc,(4.0,.5,4.0),gold)
for j in range(7):
 x=-34+j*11; z=random.uniform(2,5); ob=uv('distant mountain',(x,34,z),(random.uniform(7,12),2,random.uniform(4,8)),mat('mountain'+str(j),(.16+j*.008,.25+j*.008,.36+j*.009)))
# sky cloud banks as 3d meshes
cloudmat=mat('soft cloud',(.76,.78,.82),rough=1)
for j in range(20):
 x=random.uniform(-28,28); y=random.uniform(18,36); z=random.uniform(8,20)
 for k in range(random.randint(2,5)):
  uv('volumetric cloud',(x+k*1.8,y,z+random.uniform(-.5,.5)),(random.uniform(1.5,3.4),.9,random.uniform(.5,1.3)),cloudmat)
# environment structures
if sea:
 cube('ocean plane',(0,30,-.1),(100,35,.35),water)
 # seawall / coastal road
 cube('coastal promenade',(0,7,.1),(65,5,.5),concrete)
 for x in range(-28,29,7): cube('seaside railing',(x,4,1),(0.18,4,2),rail)
# urban buildings along sides, Japanese scale
if not interior and not forest:
 for side in [-1,1]:
  for j in range(7):
   x=side*(8+j*4.5); y=10+j*3.2; h=random.uniform(5,13); w=random.uniform(3.5,5.5)
   cube('Japanese town building',(x,y,h/2),(w,random.uniform(4,7),h),wall if j%2 else concrete,.12)
   cube('roof',(x,y,h+.18),(w+0.6,random.uniform(4.5,7.5),.45),roof,.08)
   # windows on camera-facing side
   for z in [2.0,4.0,6.0,8.0,10.0]:
    if z<h-.4:
     for xx in [-w*.28,w*.28]: cube('window',(x+xx,y-random.uniform(2.1,3.2),z),(0.65,.08,.9),glass,.03)
if railway:
 # station platform and twin rails in depth
 cube('railway platform',(0,3,.12),(15,42,.45),concrete,.1)
 for x in [-2.2,2.2]:
  cube('steel rail',(x,-10,.15),(.16,45,.18),rail)
  for y in range(-28,14,2): cube('rail sleeper',(x,y,.03),(5,.22,.18),trunk)
 cube('platform yellow tactile strip',(0,3,.38),(.45,40,.08),gold)
 # canopy
 for x in [-6,6]:
  for y in [-5,4,13]: cyl('station canopy post',(x,y,3.2),.12,6,rail)
 cube('station canopy',(0,5,6.2),(15,19,.3),roof)
if forest:
 for j in range(26):
  x=random.uniform(-28,28); y=random.uniform(-5,24); h=random.uniform(5,11)
  cyl('tree trunk',(x,y,h/2),.28,h,trunk)
  for k in range(3): uv('tree crown',(x+random.uniform(-.7,.7),y,h*.65+k*.65),(random.uniform(1.2,2.1),1.1,random.uniform(1.4,2.5)),green)
if interior:
 cube('interior back wall',(0,9,5),(24,.5,10),wall)
 cube('interior floor',(0,0,-.05),(24,20,.25),concrete)
 for x in [-8,-4,0,4,8]: cube('interior window frame',(x,8.6,5),(2.3,.12,4.2),glass,.04)
# street lamps
if not interior:
 for x in [-7,7]:
  for y in [-7,4,15]:
   cyl('street lamp pole',(x,y,2.4),.09,4.8,rail)
   cube('lamp head',(x,y,4.9),(.9,.35,.18),gold,.08)
# lighting
ld=bpy.data.lights.new('large sunset sun','SUN'); lo=bpy.data.objects.new('large sunset sun',ld); scene.collection.objects.link(lo); lo.rotation_euler=(math.radians(28),math.radians(-22),math.radians(-25)); ld.energy=2.2
area=bpy.data.lights.new('soft sky fill','AREA'); ao=bpy.data.objects.new('soft sky fill',area); scene.collection.objects.link(ao); ao.location=(-8,-10,14); area.energy=1800; area.shape='DISK'; area.size=12; ao.rotation_euler=(math.radians(25),0,math.radians(-25))
# camera composition
camd=bpy.data.cameras.new('anime cinematic camera'); cam=bpy.data.objects.new('anime cinematic camera',camd); scene.collection.objects.link(cam); scene.camera=cam
if railway: cam.location=(0,-19,3.2); target=(0,7,2.5); camd.lens=38
elif interior: cam.location=(0,-13,3.0); target=(0,8,4); camd.lens=42
elif sea: cam.location=(0,-24,5.2); target=(0,10,4); camd.lens=34
else: cam.location=(0,-23,5.5); target=(0,8,4); camd.lens=36
cam.rotation_euler=(Vector(target)-cam.location).to_track_quat('-Z','Y').to_euler()
# portrait framing naturally via camera sensor fit
camd.sensor_fit='AUTO'
# compositor subtle glow
scene.use_nodes=True; nt=scene.node_tree; nt.nodes.clear(); rl=nt.nodes.new('CompositorNodeRLayers'); glare=nt.nodes.new('CompositorNodeGlare'); glare.glare_type='FOG_GLOW'; glare.threshold=1.8; glare.quality='MEDIUM'; comp=nt.nodes.new('CompositorNodeComposite'); nt.links.new(rl.outputs['Image'],glare.inputs['Image']); nt.links.new(glare.outputs['Image'],comp.inputs['Image'])
# render
scene.render.filepath=a.output
bpy.ops.render.render(write_still=True)
print('3D_ENV_RENDER_OK',a.output)
