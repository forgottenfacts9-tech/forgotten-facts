"""
Procedural cute-creepy 3D monster, seamless loop. Runs INSIDE Blender (free):

    blender -b -P monster_loop.py -- --seed 5 --frames 144 --out work/frames

Every seed = a different monster (color, body shape, number of eyes, mouth,
tentacles, horns). All motion is a function of th (0..2*pi) with whole-number
frequencies, so the last frame flows straight into the first.
"""
import argparse
import math
import os
import random
import sys

import bpy
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
ap = argparse.ArgumentParser()
ap.add_argument("--seed", type=int, default=1)
ap.add_argument("--frames", type=int, default=144)
ap.add_argument("--out", default="frames")
ap.add_argument("--width", type=int, default=720)
ap.add_argument("--height", type=int, default=1280)
ap.add_argument("--samples", type=int, default=32)
ap.add_argument("--exposure", type=float, default=0.0)
ap.add_argument("--scene", choices=["solo", "duo", "chase", "transform", "birth", "consume"], default="solo")
ap.add_argument("--style", choices=["mixed", "glossy_slime", "horror"], default="mixed", help="visual family: glossy slime, horror fantasy, or deterministic mix")
a = ap.parse_args(argv)

rng = random.Random(a.seed)
TAU = 2 * math.pi
os.makedirs(a.out, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


# ---------------------------------------------------------------- helpers
def link(obj):
    scene.collection.objects.link(obj)
    return obj


def make_mat(name, color, rough=0.4):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    return m


def make_emit(name, strength=6.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    e = nt.nodes.new("ShaderNodeEmission")
    e.inputs["Color"].default_value = (1, 1, 1, 1)
    e.inputs["Strength"].default_value = strength
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    nt.links.new(e.outputs[0], out.inputs[0])
    return m


def smooth(obj):
    me = obj.data
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    me.update()


def sphere(material, parent, seg=40, rings=20):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=rings, radius=1)
    o = bpy.context.active_object
    smooth(o)
    o.data.materials.append(material)
    o.parent = parent
    return o


def cone(material, parent, r=0.05, depth=0.12, verts=14):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r, radius2=0, depth=depth)
    o = bpy.context.active_object
    smooth(o)
    o.data.materials.append(material)
    o.parent = parent
    return o


def set_dir(obj, direction):
    """Rotate obj so its local Z points along direction (local Y stays roughly up)."""
    obj.rotation_mode = "QUATERNION"
    obj.rotation_quaternion = Vector(direction).normalized().to_track_quat("Z", "Y")


def wrap(x):
    return (x + math.pi) % TAU - math.pi


# ---------------------------------------------------------------- world, camera, lights
world = bpy.data.worlds.new("World")
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes["Background"]
bg.inputs["Color"].default_value = (*rng.choice([(0.10, 0.02, 0.14), (0.02, 0.10, 0.12), (0.14, 0.03, 0.05), (0.03, 0.04, 0.16), (0.12, 0.08, 0.02)]), 1)
bg.inputs["Strength"].default_value = 1.0

cam_data = bpy.data.cameras.new("Cam")
cam_data.lens = 46
cam = link(bpy.data.objects.new("Cam", cam_data))
cam.location = (0, -7.2, 1.3)
cam.rotation_euler = (Vector((0, 0, 0.15)) - cam.location).to_track_quat("-Z", "Y").to_euler()
scene.camera = cam


def add_area(name, loc, energy, color, size):
    ld = bpy.data.lights.new(name, "AREA")
    ld.energy, ld.color, ld.size = energy, color, size
    lo = link(bpy.data.objects.new(name, ld))
    lo.location = loc
    lo.rotation_euler = (Vector((0, 0, 0.2)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()


warm = rng.choice([(1.0, 0.72, 0.55), (1.0, 0.55, 0.75), (0.9, 0.85, 0.6)])
cool = rng.choice([(0.4, 0.55, 1.0), (0.5, 0.9, 0.9), (0.7, 0.45, 1.0)])
add_area("key", (3.5, -5.0, 4.0), 1300, warm, 4)
add_area("rim", (-4.0, 3.0, 3.0), 1400, cool, 3)
add_area("fill", (-2.5, -4.0, -0.5), 350, (1.0, 0.35, 0.65), 3)

# ---------------------------------------------------------------- palette & body
PALETTE = [
    (0.90, 0.30, 0.50),   # bubblegum pink
    (0.22, 0.78, 0.50),   # mint
    (0.50, 0.35, 0.90),   # lavender
    (1.00, 0.40, 0.12),   # orange
    (0.72, 0.85, 0.15),   # sickly lime
    (0.10, 0.62, 0.70),   # teal
]
# Both visual families are original procedural designs. "mixed" picks one per seed,
# so repeat runs with the same seed keep the same visual identity.
VISUAL_STYLE = rng.choice(["glossy_slime", "horror"]) if a.style == "mixed" else a.style
if VISUAL_STYLE == "glossy_slime":
    PALETTE = [(0.03, 0.55, 1.0), (0.95, 0.03, 0.48), (0.40, 0.05, 0.95),
               (0.05, 0.95, 0.55), (1.0, 0.32, 0.02), (0.95, 0.72, 0.05)]
else:
    PALETTE = [(0.04, 0.45, 0.30), (0.35, 0.05, 0.08), (0.20, 0.12, 0.35),
               (0.48, 0.22, 0.05), (0.12, 0.18, 0.22), (0.52, 0.52, 0.48)]
body_col = rng.choice(PALETTE)
accent_col = rng.choice([c for c in PALETTE if c != body_col])
iris_col = rng.choice([(0.95, 0.75, 0.1), (0.2, 0.8, 0.9), (0.9, 0.2, 0.3), (0.5, 0.9, 0.3)])

mat_body = make_mat("body", body_col, 0.12 if VISUAL_STYLE == "glossy_slime" else 0.42)
mat_accent = make_mat("accent", accent_col, 0.16 if VISUAL_STYLE == "glossy_slime" else 0.48)
# Add a wet, candy-like clear coat for slime characters when supported by this Blender version.
if VISUAL_STYLE == "glossy_slime":
    for _mat in (mat_body, mat_accent):
        _bsdf = _mat.node_tree.nodes.get("Principled BSDF")
        if _bsdf:
            for _name, _value in (("Coat Weight", 0.72), ("Coat Roughness", 0.08), ("Metallic", 0.08)):
                if _name in _bsdf.inputs:
                    _bsdf.inputs[_name].default_value = _value
mat_white = make_mat("sclera", (0.96, 0.95, 0.92), 0.12)
mat_iris = make_mat("iris", iris_col, 0.2)
mat_black = make_mat("pupil", (0.01, 0.01, 0.015), 0.05)
mat_mouth = make_mat("mouth", (0.03, 0.0, 0.01), 0.5)
mat_tooth = make_mat("tooth", (0.95, 0.93, 0.85), 0.3)
mat_glint = make_emit("glint")

root = link(bpy.data.objects.new("root", None))
body = sphere(mat_body, root, 64, 32)
# Shape key makes the body genuinely deform, not just scale as a rigid primitive.
try:
    bpy.context.view_layer.objects.active = body
    body.select_set(True)
    body.shape_key_add(name="Basis")
    morph = body.shape_key_add(name="SquashStretch")
    for v in morph.data:
        v.co.x *= 1.10
        v.co.z *= (0.82 if v.co.z > 0 else 1.12)
    body.select_set(False)
except Exception:
    morph = None

ARCH = rng.choice(["blob", "blob", "tall", "wide"])
if ARCH == "tall":
    SX, SY, SZ = rng.uniform(0.72, 0.88), rng.uniform(0.72, 0.88), rng.uniform(1.25, 1.5)
elif ARCH == "wide":
    SX, SY, SZ = rng.uniform(1.3, 1.5), rng.uniform(0.95, 1.1), rng.uniform(0.72, 0.85)
else:
    SX, SY, SZ = rng.uniform(1.0, 1.25), rng.uniform(0.9, 1.05), rng.uniform(0.88, 1.02)
SLEEPY = rng.random() < 0.35          # heavy eyelids

floor_mat = make_mat("floor", (0.04, 0.025, 0.06), 0.18)
bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 0, -SZ * 1.09))
floor = bpy.context.active_object
floor.data.materials.append(floor_mat)
FLOOR_Z = -SZ * 1.09

# ---------------------------------------------------------------- eyes
eye_specs = []
n_eyes = rng.choice([1, 2, 2, 3, 3, 4, 5])
tries = 0
while len(eye_specs) < n_eyes and tries < 300:
    tries += 1
    az = math.radians(rng.uniform(-55, 55))
    el = math.radians(rng.uniform(5, 60))
    d = Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el))).normalized()
    r = rng.uniform(0.28, 0.40) if not eye_specs else rng.uniform(0.17, 0.32)
    if all(d.angle(e["d"]) > (r + e["r"]) * 1.25 for e in eye_specs):
        eye_specs.append(dict(d=d, r=r))

for e in eye_specs:
    e["root"] = link(bpy.data.objects.new("eye", None))
    e["root"].parent = root
    set_dir(e["root"], e["d"])
    e["ball"] = sphere(mat_white, e["root"])
    e["ball"].scale = (e["r"],) * 3
    e["iris"] = sphere(mat_iris, e["root"], 32, 16)
    e["pupil"] = sphere(mat_black, e["root"], 24, 12)
    e["glint"] = sphere(mat_glint, e["root"], 12, 6)
    if SLEEPY:
        e["lid"] = sphere(mat_body, e["root"], 32, 16)
        e["lid"].scale = (e["r"] * 1.06,) * 3
    e["k"] = rng.choice([1, 1, 2])           # look-around speed (whole number => loops)
    e["phase"] = rng.uniform(0, TAU)
    e["bk"] = rng.choice([1, 2])             # blinks per loop
    e["bphase"] = rng.uniform(0, TAU)

# ---------------------------------------------------------------- mouth + teeth
MOUTH_W = rng.uniform(0.38, 0.55)
MOUTH_EL = math.radians(-26)
mouth_dir = Vector((0, -math.cos(MOUTH_EL), math.sin(MOUTH_EL)))
mouth_root = link(bpy.data.objects.new("mouth", None))
mouth_root.parent = root
set_dir(mouth_root, mouth_dir)
cavity = sphere(mat_mouth, mouth_root, 32, 16)
N_TEETH = rng.randint(4, 7)
teeth = []
for _ in range(N_TEETH):
    t = cone(mat_tooth, mouth_root, 0.05, 0.12)
    t.rotation_euler = (math.radians(90), 0, 0)      # tip points local -Y (down)
    teeth.append(t)
MK = rng.choice([1, 2])
MP = rng.uniform(0, TAU)

# ---------------------------------------------------------------- tentacles (beaded)
tentacles = []
for i in range(rng.choice([0, 2, 3, 4])):
    ang = TAU * i / 4 + rng.uniform(-0.3, 0.3) + (math.pi / 2 if i % 2 else 0)
    beads = []
    for j in range(7):
        b = sphere(mat_accent, root, 20, 10)
        b.scale = (0.17 * (0.84 ** j),) * 3
        beads.append(b)
    tentacles.append(dict(ang=ang, beads=beads, k=rng.choice([1, 2]), phase=rng.uniform(0, TAU)))

# ---------------------------------------------------------------- articulated-looking arms and feet
limbs = []
for side in (-1, 1):
    arm = sphere(mat_accent, root, 24, 12)
    arm.scale = (0.13, 0.15, 0.43)
    foot = sphere(mat_accent, root, 24, 12)
    foot.scale = (0.22, 0.25, 0.13)
    limbs.append({"side":side,"arm":arm,"foot":foot,"phase":rng.uniform(0,TAU)})

# ---------------------------------------------------------------- horns
horns = []
if rng.random() < 0.6:
    for side in (-1, 1):
        h = cone(mat_accent, root, 0.13, 0.38, 20)
        d = Vector((side * math.sin(math.radians(24)), -0.12, math.cos(math.radians(24)))).normalized()
        set_dir(h, d)
        horns.append(dict(obj=h, d=d))

# ---------------------------------------------------------------- spots
spots = []
for _ in range(rng.choice([0, 0, 4, 6, 8])):
    d = Vector((rng.uniform(-1, 1), rng.uniform(-1, 0.2), rng.uniform(-0.2, 1))).normalized()
    sp = sphere(mat_accent, root, 16, 8)
    r = rng.uniform(0.06, 0.15)
    sp.scale = (r, r, r * 0.35)
    set_dir(sp, d)
    spots.append(dict(obj=sp, d=d))

# ---------------------------------------------------------------- optional second original monster
# A fully independent duplicate gives duo/chase/mini-story variations without
# importing or reusing any third-party character assets.
second_root = None
if a.scene != "solo":
    second_root = link(bpy.data.objects.new("second_monster_root", None))
    originals = list(root.children_recursive)
    clone_map = {}
    for original in originals:
        duplicate = original.copy()
        if getattr(original, "data", None) is not None:
            duplicate.data = original.data.copy()
        link(duplicate)
        clone_map[original] = duplicate
    for original, duplicate in clone_map.items():
        duplicate.parent = clone_map.get(original.parent, second_root)
        duplicate.matrix_parent_inverse = original.matrix_parent_inverse.copy()
        duplicate.location = original.location.copy()
        duplicate.rotation_mode = original.rotation_mode
        if original.rotation_mode == "QUATERNION":
            duplicate.rotation_quaternion = original.rotation_quaternion.copy()
        else:
            duplicate.rotation_euler = original.rotation_euler.copy()
        duplicate.scale = original.scale.copy()
    # Give the second creature its own palette variation.
    second_root.scale = (0.78, 0.78, 0.78)
    cam_data.lens = 37

# ---------------------------------------------------------------- render settings
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = a.samples
scene.cycles.use_adaptive_sampling = True
scene.cycles.max_bounces = 5
scene.cycles.use_denoising = True
try:
    scene.cycles.denoiser = "OPENIMAGEDENOISE"
except Exception:
    pass
scene.render.resolution_x = a.width
scene.render.resolution_y = a.height
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGB"
scene.render.use_persistent_data = True
scene.view_settings.exposure = a.exposure


# ---------------------------------------------------------------- per-frame animation
def update(th):
    # Cinematic camera language: slow orbit + push-in, periodic and loop-safe.
    cam.location=(0.22*math.sin(th), -7.2+0.28*math.cos(th), 1.3+0.18*math.sin(2*th))
    cam.rotation_euler=(Vector((0,0,0.15+0.08*math.sin(th))) - cam.location).to_track_quat("-Z","Y").to_euler()
    hop = 0.32 * max(0.0, math.sin(th)) ** 1.5
    q = 0.07 * math.cos(2 * th)
    if second_root is None:
        root.location = (0, 0, hop)
        root.rotation_euler = (0, 0, 0.12 * math.sin(th))
    else:
        # Keep both silhouettes visible in the vertical frame.
        root.location = (-0.92, 0, hop)
        root.rotation_euler = (0, 0, 0.10 * math.sin(th))
        phase = th / TAU
        if a.scene == "duo":
            x2, z2, sc2 = 0.92, 0.12 * math.sin(th + 1.2), 0.78
        elif a.scene == "chase":
            x2, z2, sc2 = 1.35 - 0.75 * (0.5 + 0.5 * math.sin(th)), 0.16 * math.sin(th + 1), 0.72
        elif a.scene == "transform":
            x2, z2 = 0.92, 0.12 * math.sin(th * 2)
            sc2 = 0.62 + 0.20 * (0.5 + 0.5 * math.sin(th))
        elif a.scene == "birth":
            x2, z2 = 0.92, -0.55 + 0.70 * (0.5 + 0.5 * math.sin(th))
            sc2 = 0.48 + 0.10 * (0.5 + 0.5 * math.sin(th))
        else:  # consume: playful approach-and-retreat, kept non-graphic
            x2, z2 = 0.92 - 0.62 * (0.5 + 0.5 * math.sin(th)), 0.10 * math.sin(th)
            sc2 = 0.70 - 0.18 * (0.5 + 0.5 * math.sin(th))
        second_root.location = (x2, 0.08, hop + z2)
        second_root.scale = (sc2, sc2, sc2)
        second_root.rotation_euler = (0, 0, -0.10 * math.sin(th + 0.8))

    sx, sy, sz = SX * (1 - 0.45 * q), SY * (1 - 0.45 * q), SZ * (1 + q)
    body.scale = (sx, sy, sz)
    if morph is not None:
        morph.value = 0.5 + 0.5 * math.sin(th * 2 + 0.3)
    # Arms swing and feet bounce with a cyclic gait.
    for limb in limbs:
        side=limb["side"]; ph=th*2+limb["phase"]
        limb["arm"].location=(side*(0.78*sx), -0.02, -0.10*sz+0.12*math.sin(ph))
        limb["arm"].rotation_euler=(0.18*math.cos(ph), side*0.12, side*(0.48*math.sin(ph)))
        limb["foot"].location=(side*0.42*sx, -0.10, -0.88*sz+0.10*max(0,math.sin(ph)))
        limb["foot"].rotation_euler=(0,side*0.08,side*0.16*math.sin(ph))

    def on_body(d, k=1.0):
        return Vector((d.x * sx, d.y * sy, d.z * sz)) * k

    for e in eye_specs:
        r, d = e["r"], e["d"]
        e["root"].location = on_body(d, 0.97)
        b = math.exp(-(wrap(e["bk"] * th - e["bphase"]) / 0.20) ** 2)
        e["root"].scale = (1, 1 - 0.93 * b, 1)
        ox = 0.35 * math.cos(e["k"] * th + e["phase"])
        oy = 0.28 * math.sin(e["k"] * th + e["phase"])
        p = Vector((ox, oy, 1.0)).normalized()
        quat = p.to_track_quat("Z", "Y")
        for key, dist, sc in (("iris", 0.90, (0.52, 0.52, 0.14)), ("pupil", 0.99, (0.26, 0.26, 0.10))):
            o = e[key]
            o.location = p * r * dist
            o.scale = (sc[0] * r, sc[1] * r, sc[2] * r)
            o.rotation_mode = "QUATERNION"
            o.rotation_quaternion = quat
        if SLEEPY:
            e["lid"].location = (0, r * (0.55 + 0.10 * math.sin(th + e["phase"])), 0.04 * r)
        g = e["glint"]
        g.location = p * r * 1.05 + quat @ Vector((-0.09 * r, 0.10 * r, 0))
        g.scale = (0.07 * r,) * 3

    # mouth
    mo = 0.5 + 0.5 * math.sin(MK * th + MP)
    mh = 0.07 + 0.16 * mo
    mouth_root.location = on_body(mouth_dir, 0.97)
    cavity.scale = (MOUTH_W, mh, 0.12)
    for i, t in enumerate(teeth):
        fx = -0.78 + 1.56 * i / max(1, N_TEETH - 1)
        x = fx * MOUTH_W
        t.location = (x, mh * 0.92 - 0.045, 0.06)

    # tentacles
    for tn in tentacles:
        a0 = tn["ang"]
        base = Vector((math.cos(a0) * sx, math.sin(a0) * sy, -0.28 * sz)) * 0.9
        u = Vector((math.cos(a0), math.sin(a0), -0.30))
        side = Vector((-math.sin(a0), math.cos(a0), 0))
        for j, bead in enumerate(tn["beads"]):
            i = j + 1
            sway = 0.11 * i * math.sin(tn["k"] * th + tn["phase"] + i * 0.6)
            lift = 0.09 * i * math.cos(tn["k"] * th + tn["phase"] + i * 0.5)
            pos = base + u * (i * 0.21) + side * sway + Vector((0, 0, lift))
            floor_limit = FLOOR_Z - hop + bead.scale.x + 0.02
            pos.z = max(pos.z, floor_limit)
            bead.location = pos

    for sp in spots:
        sp["obj"].location = on_body(sp["d"], 1.0)

    # horns
    for h in horns:
        h["obj"].location = on_body(h["d"], 0.9) + h["d"] * 0.14


for i in range(a.frames):
    th = TAU * i / a.frames            # never reaches 2*pi => seamless
    update(th)
    scene.render.filepath = os.path.join(a.out, f"f_{i:04d}.png")
    bpy.ops.render.render(write_still=True)
    print(f"rendered {i + 1}/{a.frames} | visual_style={VISUAL_STYLE}", flush=True)
