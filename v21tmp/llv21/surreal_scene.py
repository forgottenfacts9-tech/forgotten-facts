"""Lovely Loops V9 - reference-locked psychedelic 3D scene for Blender.

A loop-safe, original pop-surreal / psychedelic-fantasy scene. This is a
procedural 3D interpretation, not an automatic conversion of arbitrary pixels
into a production-ready rig. Select a named prompt family with --preset.
"""
import argparse, math, os, random, sys
import bpy
from mathutils import Vector, Euler

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
p = argparse.ArgumentParser()
p.add_argument('--seed', type=int, default=1)
p.add_argument('--frames', type=int, default=192)
p.add_argument('--out', default='frames')
p.add_argument('--width', type=int, default=540)
p.add_argument('--height', type=int, default=960)
p.add_argument('--samples', type=int, default=24)
p.add_argument('--exposure', type=float, default=0)
p.add_argument('--preset', default='auto')
p.add_argument('--model-glb', default='', help='Optional GLB hero model')
p.add_argument('--organic-motion', type=int, default=1, help='Enable secondary walk/breath/wobble motion (1/0)')
a = p.parse_args(argv)
rng = random.Random(a.seed)
TAU = math.tau
os.makedirs(a.out, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

PRESETS = {
 'clockwork_space_lord': ('Clockwork Space Lord',(0.95,0.48,0.08),(0.02,0.45,1.0),'ornate_cosmic'),
 'many_eyed_oracle': ('Many-Eyed Cosmic Oracle',(0.82,0.52,0.16),(0.95,0.08,0.48),'ornate_cosmic'),
 'crystal_mechanical_deity': ('Crystal Mechanical Deity',(0.55,0.72,0.88),(0.08,0.85,1.0),'ornate_cosmic'),
 'psychedelic_temple_king': ('Psychedelic Temple King',(0.92,0.62,0.22),(0.55,0.08,1.0),'ornate_cosmic'),
 'cosmic_eye_emperor': ('Cosmic Eye Emperor',(0.68,0.30,0.12),(0.12,1.0,0.55),'ornate_cosmic'),
 'golden_orbit_sculpture': ('Golden Orbit Sculpture',(0.98,0.66,0.20),(0.08,0.55,1.0),'ornate_cosmic'),
 'surreal_ornament_god': ('Surreal Ornament God',(0.72,0.42,0.22),(1.0,0.12,0.52),'ornate_cosmic'),
 'neon_astrolabe_vision': ('Neon Astrolabe Vision',(0.48,0.30,0.78),(0.10,0.95,1.0),'ornate_cosmic'),
 'floating_eyeball_shrine': ('Floating Eyeball Shrine',(0.82,0.72,0.52),(0.98,0.16,0.34),'ornate_cosmic'),
 'psychedelic_clockwork_king': ('Psychedelic Clockwork King',(0.90,0.42,0.10),(0.10,0.80,0.95),'ornate_cosmic'),
 'cosmic_crystal_oracle': ('Cosmic Crystal Oracle',(0.62,0.72,0.92),(0.88,0.12,0.72),'ornate_cosmic'),
 'ornate_many_armed_vision': ('Ornate Many-Armed Vision',(0.94,0.58,0.18),(0.18,0.78,0.95),'ornate_cosmic'),
 'golden_third_eye_altar': ('Golden Third-Eye Altar',(0.88,0.60,0.22),(0.22,0.95,0.72),'ornate_cosmic'),
 'surreal_planetary_deity': ('Surreal Planetary Deity',(0.72,0.48,0.30),(0.18,0.58,1.0),'ornate_cosmic'),
 'mechanical_lotus_vision': ('Mechanical Lotus Vision',(0.90,0.50,0.30),(1.0,0.12,0.62),'ornate_cosmic'),
 'psychedelic_gold_idol': ('Psychedelic Gold Idol',(0.98,0.68,0.26),(0.10,0.92,0.82),'ornate_cosmic'),
 'cosmic_temple_observer': ('Cosmic Temple Observer',(0.64,0.42,0.20),(0.22,0.72,1.0),'ornate_cosmic'),
 'iridescent_eye_monarch': ('Iridescent Eye Monarch',(0.82,0.62,0.40),(0.96,0.12,0.66),'ornate_cosmic'),
 'celestial_mechanical_oracle': ('Celestial Mechanical Oracle',(0.90,0.72,0.38),(0.10,0.80,1.0),'ornate_cosmic'),
 'pop_surreal_cosmic_sculpture': ('Pop Surreal Cosmic Sculpture',(0.96,0.40,0.22),(0.08,0.72,0.98),'ornate_cosmic'),
}
key = rng.choice(list(PRESETS)) if a.preset == 'auto' else a.preset
if key not in PRESETS: raise SystemExit('Unknown --preset: '+key)
title, gold, neon, motif = PRESETS[key]

# materials
def mat(name, color, metallic=0, rough=.25, emission=0):
    m=bpy.data.materials.new(name); m.diffuse_color=(*color,1); m.use_nodes=True
    bs=m.node_tree.nodes.get('Principled BSDF'); bs.inputs['Base Color'].default_value=(*color,1)
    bs.inputs['Metallic'].default_value=metallic; bs.inputs['Roughness'].default_value=rough
    if 'Coat Weight' in bs.inputs: bs.inputs['Coat Weight'].default_value=.55
    if emission and 'Emission Color' in bs.inputs:
        bs.inputs['Emission Color'].default_value=(*color,1); bs.inputs['Emission Strength'].default_value=emission
    return m
M_GOLD=mat('polished antique gold',gold,.88,.19)
M_DARK=mat('midnight enamel',(0.018,.012,.045),.55,.22)
M_NEON=mat('neon luminous',neon,.25,.16,2.2)
M_WHITE=mat('porcelain',(0.92,.84,.72),.12,.2)
M_PINK=mat('iridescent accent',(0.95,.04,.42),.3,.18,0.3)
M_FLOOR=mat('mirror checker',(0.055,.045,.09),.75,.12)
root=bpy.data.objects.new('V9 Character Root',None); sc.collection.objects.link(root)

def parent(o, par=root): o.parent=par; return o
def uv(name, loc, scale, material, par=root):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=20, radius=1, location=loc)
    o=bpy.context.object; o.name=name; o.scale=scale; o.data.materials.append(material); parent(o,par)
    for f in o.data.polygons: f.use_smooth=True
    return o
def cyl(name, loc, radius, depth, material, par=root, vertices=48):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=depth, location=loc)
    o=bpy.context.object; o.name=name; o.data.materials.append(material); parent(o,par)
    for f in o.data.polygons: f.use_smooth=True
    return o
def torus(name, loc, major, minor, material, par=root, rot=(0,0,0)):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor, major_segments=64, minor_segments=12, location=loc, rotation=rot)
    o=bpy.context.object; o.name=name; o.data.materials.append(material); parent(o,par); return o
def beam(name, p1, p2, radius, material, par=root):
    mid=(Vector(p1)+Vector(p2))/2; d=Vector(p2)-Vector(p1)
    bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=radius, depth=d.length, location=mid)
    o=bpy.context.object; o.name=name; o.rotation_euler=d.to_track_quat('Z','Y').to_euler(); o.data.materials.append(material); parent(o,par)
    for f in o.data.polygons: f.use_smooth=True
    return o

# Main ceremonial body and ornamental head
uv('ornate torso',(0,0,0.05),(.72,.42,.98),M_GOLD)
uv('porcelain chest',(0,-.39,.05),(.43,.12,.58),M_WHITE)
cyl('collar',(0,0,.78),.57,.16,M_GOLD)
# layered chest filigree, rivets and a central jewel
for ring_radius,minor in ((.34,.025),(.25,.018)):
    torus('chest filigree',(0,-.505,.08),ring_radius,minor,M_GOLD,rot=(math.pi/2,0,0))
uv('chest neon jewel',(0,-.535,.08),(.105,.045,.14),M_NEON)
for side in (-1,1):
    for row in range(3):
        uv('chest gold rivet',(side*(.43-row*.045),-.49,.34-row*.20),(.035,.025,.035),M_GOLD)
uv('astrolabe head',(0,-.02,1.42),(.62,.48,.62),M_GOLD)
uv('dark faceplate',(0,-.455,1.42),(.43,.09,.42),M_DARK)
# Face: independently animated eye assemblies, porcelain eyelids and a surreal mouth.
eye_rigs=[]
for eye_index,(x,z,r) in enumerate([(-.25,1.53,.135),(0,1.64,.17),(.25,1.53,.135)]):
    eye_root=bpy.data.objects.new(f'eye look rig {eye_index+1}',None); sc.collection.objects.link(eye_root)
    eye_root.parent=root; eye_root.location=(x,-.55,z)
    uv('eye white',(0,0,0),(r*1.12,.052,r),M_WHITE,eye_root)
    iris=uv('glowing iris',(.025,-.050,0),(r*.49,.028,r*.55),M_NEON,eye_root)
    pupil=uv('pupil',(.025,-.078,0),(.038,.018,.048),M_DARK,eye_root)
    uv('eye highlight',(.045,-.094,.035),(.018,.009,.018),M_WHITE,eye_root)
    lid=torus('gold eye bezel',(0,-.008,0),r*1.08,.018,M_GOLD,eye_root,rot=(math.pi/2,0,0))
    eye_rigs.append((eye_root,iris,pupil,eye_index))
# central mouth and ornamental cheek plates
uv('dark surreal mouth',(0,-.548,1.285),(.19,.035,.055),M_DARK)
uv('porcelain lower lip',(0,-.568,1.245),(.16,.025,.025),M_WHITE)
for side in (-1,1):
    uv('gold cheek plate',(side*.36,-.51,1.34),(.09,.035,.13),M_GOLD).rotation_euler[1]=side*.28
    # temple gears: a ring, hub and eight small radial teeth
    gear_root=bpy.data.objects.new('temple gear rig',None); sc.collection.objects.link(gear_root)
    gear_root.parent=root; gear_root.location=(side*.53,-.20,1.43)
    torus('temple gear rim',(0,0,0),.19,.035,M_GOLD,gear_root,rot=(math.pi/2,0,0))
    cyl('temple gear hub',(0,-.015,0),.075,.07,M_NEON,gear_root)
    for tooth in range(8):
        ang=TAU*tooth/8
        beam('temple gear tooth',(.18*math.cos(ang),0,.18*math.sin(ang)),(.235*math.cos(ang),0,.235*math.sin(ang)),.025,M_GOLD,gear_root)
# halo rings
halo1=torus('rotating astrolabe ring',(0,.08,1.48),.91,.035,M_NEON,rot=(math.radians(65),0,0))
halo2=torus('gold celestial ring',(0,.08,1.48),1.08,.045,M_GOLD,rot=(math.radians(78),math.radians(18),0))
halo3=torus('orbital ring',(0,.08,1.48),.77,.025,M_GOLD,rot=(math.radians(25),math.radians(65),0))
# crown spikes
for i in range(9):
    ang=TAU*i/9; x,z=.52*math.cos(ang),1.48+.52*math.sin(ang)
    beam('crown ray',(x*.78,-.02,z*.0+1.42),(x,-.02,z),.035,M_GOLD)
# eight articulated arms: pivot empties with upper/lower segments and hands
arm_pivots=[]
for i in range(8):
    side=-1 if i<4 else 1; row=i%4
    pivot=bpy.data.objects.new(f'arm pivot {i+1}',None); sc.collection.objects.link(pivot); pivot.parent=root
    pivot.location=(side*(.48+.06*row),.02, .66-row*.38)
    L=.72 if row<2 else .62
    beam('upper gold arm',(0,0,0),(side*.42,0,.10),.105,M_GOLD,pivot)
    uv('elbow joint',(side*.42,0,.10),(.13,.13,.13),M_PINK,pivot)
    beam('forearm',(side*.42,0,.10),(side*L,-.02,.16),.075,M_GOLD,pivot)
    uv('palm',(side*L,-.03,.16),(.17,.12,.11),M_WHITE,pivot)
    for f in range(3):
        beam('finger',(side*L,-.05,.16),(side*(L+.12),-.06,.10+f*.06),.025,M_GOLD,pivot)
    arm_pivots.append((pivot,side,row,i))
# central lotus pedestal
for i in range(12):
    ang=TAU*i/12
    pet=uv('lotus petal',(math.cos(ang)*.72,math.sin(ang)*.45,-.82),(.22,.13,.43),M_PINK)
    pet.rotation_euler[1]=math.cos(ang)*.65; pet.rotation_euler[0]=math.sin(ang)*.35
cyl('lotus core',(0,0,-.82),.42,.22,M_GOLD)
# floating planets, crystals, clocks / ornaments
orbiters=[]
for i in range(9):
    ang=TAU*i/9; rad=rng.uniform(1.35,1.85); z=rng.uniform(-.1,2.45)
    ob=uv('floating jeweled planet',(math.cos(ang)*rad, .12+math.sin(ang)*.30, z),(.13,.13,.13),M_NEON if i%2 else M_GOLD)
    ring=torus('planet ring',ob.location,.20,.018,M_GOLD,rot=(.8,.2,ang)); ring.parent=root
    orbiters.append((ob,ang,rad,z,ring))
# mechanical eye satellites
satellite_rigs=[]
for i in range(4):
    ang=TAU*i/4+.3; pos=(1.45*math.cos(ang),-.1,1.0+1.1*math.sin(ang))
    rig=bpy.data.objects.new(f'satellite eye rig {i+1}',None); sc.collection.objects.link(rig); rig.parent=root; rig.location=pos
    uv('floating mechanical eyeball',(0,0,0),(.19,.16,.19),M_WHITE,rig)
    iris=uv('satellite iris',(.025,-.145,0),(.085,.035,.09),M_NEON,rig)
    pupil=uv('satellite pupil',(.025,-.177,0),(.035,.018,.045),M_DARK,rig)
    torus('satellite gold eyelid',(0,-.015,0),.19,.018,M_GOLD,rig,rot=(math.pi/2,0,0))
    satellite_rigs.append((rig,iris,pupil,i))
# Optional AI-assisted image-to-3D hero model (GLB). The generated model is
# treated as the hero mesh; procedural ornaments/environment remain Blender-native.
ai_character_root = None
ai_character_base_z = 0.45
ai_character_base_loc = None
ai_character_base_rot = None
if a.model_glb:
    model_path = os.path.abspath(a.model_glb)
    if not os.path.isfile(model_path):
        raise SystemExit('AI 3D model not found: ' + model_path)
    # Hide the generic placeholder deity so the reconstructed subject is the hero.
    hide_prefixes = (
        'ornate torso', 'porcelain chest', 'collar', 'astrolabe head',
        'dark faceplate', 'eye white', 'glowing iris', 'pupil', 'crown ray',
        'upper gold arm', 'elbow joint', 'forearm', 'palm', 'finger'
    )
    for ob in list(sc.objects):
        if ob.name.startswith(hide_prefixes):
            ob.hide_render = True
    bpy.ops.import_scene.gltf(filepath=model_path)
    imported = list(bpy.context.selected_objects)
    if not imported:
        raise SystemExit('GLB imported but contained no selected objects')
    ai_character_root = bpy.data.objects.new('AI reconstructed character root', None)
    sc.collection.objects.link(ai_character_root)
    # Parent while preserving world transforms.
    for ob in imported:
        world_matrix = ob.matrix_world.copy()
        ob.parent = ai_character_root
        ob.matrix_world = world_matrix
    # Fit the complete imported asset into the portrait stage.
    bpy.context.view_layer.update()
    points = []
    for ob in imported:
        if ob.type == 'MESH':
            points.extend([ob.matrix_world @ Vector(corner) for corner in ob.bound_box])
    if points:
        mins = [min(v[i] for v in points) for i in range(3)]
        maxs = [max(v[i] for v in points) for i in range(3)]
        center = Vector(tuple((mins[i] + maxs[i]) * .5 for i in range(3)))
        height = max(maxs[2] - mins[2], .001)
        fit = 2.65 / height
        ai_character_root.scale = (fit, fit, fit)
        ai_character_root.location = (-center.x * fit, -center.y * fit - .12, .45 - center.z * fit)
        ai_character_base_z = ai_character_root.location.z
        ai_character_base_loc = ai_character_root.location.copy()
        ai_character_base_rot = ai_character_root.rotation_euler.copy()
    print('AI image-to-3D hero imported:', model_path, flush=True)

# floor checkerboard
bpy.ops.mesh.primitive_plane_add(size=200, location=(0,0,-1.18)); floor=bpy.context.object; floor.name='reflective stage'; floor.data.materials.append(M_FLOOR)
# procedural checker texture
m=floor.data.materials[0]; nt=m.node_tree; bs=nt.nodes.get('Principled BSDF'); tex=nt.nodes.new('ShaderNodeTexChecker'); tex.inputs['Color1'].default_value=(.018,.012,.04,1); tex.inputs['Color2'].default_value=(.45,.31,.16,1); tex.inputs['Scale'].default_value=7
nt.links.new(tex.outputs['Color'],bs.inputs['Base Color'])
# background stars and crystals
for i in range(34):
    ang=rng.random()*TAU; rad=rng.uniform(2.3,4.2); z=rng.uniform(-.5,3.8)
    pos=(math.cos(ang)*rad, .9+math.sin(ang)*.35,z)
    if i%2:
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1,radius=.11,location=pos)
        ob=bpy.context.object; ob.name='floating crystal'; ob.scale=(.55,.55,1.8); ob.data.materials.append(M_NEON); parent(ob)
    else: uv('cosmic particle',pos,(.035,.035,.035),M_NEON)
# world / camera / lights
world=bpy.data.worlds.new('V9 cosmic world'); sc.world=world; world.use_nodes=True
world.node_tree.nodes['Background'].inputs['Color'].default_value=(.012,.006,.045,1); world.node_tree.nodes['Background'].inputs['Strength'].default_value=.45
camd=bpy.data.cameras.new('V9 camera'); cam=bpy.data.objects.new('V9 camera',camd); sc.collection.objects.link(cam); sc.camera=cam; camd.lens=48

def area(name,loc,power,color,size):
    d=bpy.data.lights.new(name,'AREA'); d.energy=power; d.color=color; d.shape='DISK'; d.size=size
    o=bpy.data.objects.new(name,d); sc.collection.objects.link(o); o.location=loc; o.rotation_euler=(Vector((0,0,.5))-o.location).to_track_quat('-Z','Y').to_euler()
area('warm key',(3,-5,5),1700,(1,.62,.28),4); area('neon rim',(-4,2,3),2100,neon,3); area('pink fill',(-3,-4,0),900,(1,.12,.48),3)
# render configuration
sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.samples=a.samples; sc.cycles.use_denoising=True
sc.render.resolution_x=a.width; sc.render.resolution_y=a.height; sc.render.resolution_percentage=100
sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_mode='RGB'; sc.view_settings.exposure=a.exposure
sc.render.fps=24
# Secondary organic motion inspired by the supplied walk/bob + twist + pulse idea.
# Unlike applying one transform to every mesh blindly, this preserves each mesh's
# original transform, excludes the floor, and gives each object a stable phase.
organic_meshes = []
if a.organic_motion:
    for idx, ob in enumerate(sc.objects):
        if ob.type != 'MESH' or ob.name == 'reflective stage':
            continue
        organic_meshes.append({
            'obj': ob,
            'loc': ob.location.copy(),
            'rot': ob.rotation_euler.copy(),
            'scale': ob.scale.copy(),
            'phase': (idx * 0.61803398875) % TAU,
            'strength': 1.0 if ob.parent == root else 0.45,
        })
    print(f'Organic secondary motion enabled for {len(organic_meshes)} mesh objects', flush=True)

# Loop-safe animation: all movement uses integer-cycle sin/cos functions.
# 192 frames at 24 fps = 8 seconds; frame 193 would match frame 1.
for frame in range(a.frames):
    th=TAU*frame/a.frames
    # Add small independent body-part movement without destroying base transforms.
    for item in organic_meshes:
        ob=item['obj']; phase=item['phase']; strength=item['strength']
        walk_bob = 0.035 * strength * abs(math.sin(th * 4 + phase))
        pulse = 1.0 + 0.035 * strength * math.sin(th * 2 + phase)
        ob.location = item['loc'] + Vector((0, 0, walk_bob))
        _e = item['rot']; ob.rotation_euler = Euler(Vector((_e.x, _e.y, _e.z)) + Vector((
            0.035 * strength * math.sin(th * 2 + phase),
            0.035 * strength * math.cos(th + phase),
            0.045 * strength * math.sin(th + phase),
        )))
        ob.scale = (item['scale'].x * pulse, item['scale'].y * pulse, item['scale'].z * pulse)
    # The imported single-mesh GLB gets gentle whole-character motion.
    # TripoSR does not create a skeletal rig, so this is object-level animation,
    # not independent limb/face articulation.
    if ai_character_root is not None and ai_character_base_loc is not None:
        ai_character_root.location = ai_character_base_loc + Vector((.045*math.sin(th), 0, .045*(1-math.cos(th*2))))
        ai_character_root.rotation_euler = Euler((ai_character_base_rot.x + .025*math.sin(th), ai_character_base_rot.y, ai_character_base_rot.z + .045*math.sin(th)))
    root.location.x=.025*math.sin(th*2)
    root.location.z=.025*(1-math.cos(th*4))
    root.rotation_euler[2]=.045*math.sin(th)
    # Eyes independently glance left/right and blink-like scale pulses; temple gears counter-rotate.
    for eye_root,iris,pupil,eye_index in eye_rigs:
        glance=.045*math.sin(th*2+eye_index*1.7)
        iris.location.x=.025+glance
        pupil.location.x=.025+glance*1.12
        blink=1.0-.18*(max(0.0,math.cos(th*2+eye_index*2.1))**18)
        eye_root.scale.z=blink
    for ob in [o for o in sc.objects if o.name == 'temple gear rig']:
        ob.rotation_euler[1]=.32*math.sin(th*2 + (0 if ob.location.x < 0 else math.pi))
    halo1.rotation_euler[2]=th; halo2.rotation_euler[1]=-.65*th; halo3.rotation_euler[2]=-.5*th
    for pivot,side,row,i in arm_pivots:
        phase=th*(1+(row%2)) + i*.73
        pivot.rotation_euler[1]=side*(.20*math.sin(phase))
        pivot.rotation_euler[2]=.17*math.cos(phase)
        pivot.rotation_euler[0]=.08*math.sin(phase*2)
    for rig,iris,pupil,eye_index in satellite_rigs:
        glance=.035*math.sin(th*2+eye_index*1.3)
        iris.location.x=.025+glance; pupil.location.x=.025+glance
        rig.rotation_euler[2]=.10*math.sin(th+eye_index)
    for ob,ang,rad,z,ring in orbiters:
        q=ang+th*.45
        ob.location=(math.cos(q)*rad,.12+math.sin(q)*.3,z+.12*math.sin(th*2+ang))
        ob.rotation_euler[2]=th*1.5+ang
        ring.location=ob.location; ring.rotation_euler[2]=th+ang
    cam.location=(.22*math.sin(th),-8.2+.18*math.cos(th),1.65+.10*math.sin(2*th))
    cam.rotation_euler=(Vector((0,0,.72))-cam.location).to_track_quat('-Z','Y').to_euler()
    sc.frame_set(frame+1)
    sc.render.filepath=os.path.join(a.out,f'f_{frame:04d}.png')
    bpy.ops.render.render(write_still=True)
    print(f'V9 {title}: frame {frame+1}/{a.frames}',flush=True)
