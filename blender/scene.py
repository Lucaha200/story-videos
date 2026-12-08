"""Blender (Cycles) test render of the In-This-Town look. usage: python3.11 scene.py out.png [res_percent] [samples]"""
import bpy, math, sys, random, os

OUT = sys.argv[1] if len(sys.argv) > 1 else "/home/claude/blender/blender_test.png"
RES = int(sys.argv[2]) if len(sys.argv) > 2 else 66
SAMPLES = int(sys.argv[3]) if len(sys.argv) > 3 else 48
D = os.path.dirname(os.path.abspath(__file__))
random.seed(3)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

# ---------- helpers ----------
def mat(name, color, rough=0.6, metal=0.0, img=None, alpha=False, box=False, emission=0.0, bump=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    if emission:
        bsdf.inputs["Emission Color"].default_value = (*color, 1)
        bsdf.inputs["Emission Strength"].default_value = emission
    if img:
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = bpy.data.images.load(os.path.join(D, img))
        if box:
            tc = nt.nodes.new("ShaderNodeTexCoord")
            tex.projection = "BOX"
            tex.projection_blend = 0.2
            nt.links.new(tc.outputs["Object"], tex.inputs["Vector"])
        nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
        if alpha:
            nt.links.new(tex.outputs["Alpha"], bsdf.inputs["Alpha"])
            try:
                m.blend_method = "HASHED"
            except Exception:
                pass
    if bump:
        noise = nt.nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = 60
        b = nt.nodes.new("ShaderNodeBump")
        b.inputs["Strength"].default_value = bump
        nt.links.new(noise.outputs["Fac"], b.inputs["Height"])
        nt.links.new(b.outputs["Normal"], bsdf.inputs["Normal"])
    return m

def srgb(h):
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(((v + 0.055) / 1.055) ** 2.4 if v > 0.04045 else v / 12.92 for v in c)

def box(name, size, loc, m, bevel=0.08, seg=3, rot=(0, 0, 0), parent=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.object
    o.name = name
    o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel:
        bv = o.modifiers.new("bevel", "BEVEL")
        bv.width = bevel
        bv.segments = seg
        bv.limit_method = "ANGLE"
    o.data.materials.append(m)
    if parent:
        o.parent = parent
    return o

def sphere(name, r, loc, m, parent=None):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=loc, segments=40, ring_count=24)
    o = bpy.context.object
    o.name = name
    bpy.ops.object.shade_smooth()
    o.data.materials.append(m)
    if parent:
        o.parent = parent
    return o

def decal(name, w, h, loc, m, parent=None):
    bpy.ops.mesh.primitive_plane_add(size=1, location=loc, rotation=(math.pi / 2, 0, 0))
    o = bpy.context.object
    o.name = name
    o.scale = (w, h, 1)
    o.data.materials.append(m)
    if parent:
        o.parent = parent
    return o

def empty(name, loc, parent=None):
    o = bpy.data.objects.new(name, None)
    o.location = loc
    scene.collection.objects.link(o)
    if parent:
        o.parent = parent
    return o

# ---------- world ----------
world = bpy.data.worlds.new("sky")
scene.world = world
world.use_nodes = True
wn = world.node_tree
bg = wn.nodes["Background"]
grad = wn.nodes.new("ShaderNodeTexCoord")
sep = wn.nodes.new("ShaderNodeSeparateXYZ")
ramp = wn.nodes.new("ShaderNodeValToRGB")
ramp.color_ramp.elements[0].position = 0.0
ramp.color_ramp.elements[0].color = (*srgb("#cfe9ff"), 1)
ramp.color_ramp.elements[1].position = 0.45
ramp.color_ramp.elements[1].color = (*srgb("#2f7fe8"), 1)
wn.links.new(grad.outputs["Generated"], sep.inputs[0])
wn.links.new(sep.outputs["Z"], ramp.inputs["Fac"])
wn.links.new(ramp.outputs["Color"], bg.inputs["Color"])
bg.inputs["Strength"].default_value = 1.0

bpy.ops.object.light_add(type="SUN", location=(0, 0, 30))
sun = bpy.context.object
sun.data.energy = 4.2
sun.data.angle = math.radians(4)
sun.data.color = srgb("#fff1d8")
sun.rotation_euler = (math.radians(50), math.radians(-20), math.radians(-35))

# ---------- ground / street ----------
grass = mat("grass", srgb("#3cd357"), 0.9, bump=0.25)
bpy.ops.mesh.primitive_plane_add(size=400, location=(0, 0, 0))
bpy.context.object.data.materials.append(grass)
asph = mat("asphalt", srgb("#6f747c"), 0.9, bump=0.15)
box("road", (400, 7, 0.04), (0, 7, 0.02), asph, bevel=0)
curb = mat("curb", srgb("#d3d5d9"), 0.85, bump=0.1)
for o in (-4.8, 4.8):
    box(f"sidewalk{o}", (400, 2.6, 0.32), (0, 7 + o, 0.16), curb, bevel=0.03)
lane = mat("lane", srgb("#f3e7b3"), 0.6)
for i in range(-6, 7):
    box(f"lane{i}", (4, 0.25, 0.01), (i * 10, 7, 0.045), lane, bevel=0)

# grass tufts
tuft = mat("tuft", srgb("#2fc24d"), 0.85)
for i in range(260):
    x = random.uniform(-12, 12)
    y = random.uniform(-8, 3.4)
    bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=0.05, depth=0.28, location=(x, y, 0.12), rotation=(random.uniform(-0.3, 0.3), random.uniform(-0.3, 0.3), random.uniform(0, 3)))
    bpy.context.object.data.materials.append(tuft)

# ---------- houses ----------
trim_m = mat("trim", srgb("#ffffff"), 0.5)
glass = mat("glass", srgb("#9fd3f5"), 0.05, 0.3, emission=0.15)
found = mat("found", srgb("#bfbab0"), 0.85)
chim = mat("chim", srgb("#a0522d"), 0.8)
flower_cols = ["#ff6b8b", "#ffd166", "#ff8fab", "#f7a1ff", "#ffb703"]
def house(x, y, w, h, d, wall, roof, door, seed):
    wm = mat(f"wall{seed}", srgb(wall), 0.9, bump=0.08)
    rm = mat(f"roof{seed}", srgb(roof), 0.7)
    dm = mat(f"door{seed}", srgb(door), 0.5)
    box(f"found{seed}", (w + 0.4, d + 0.4, 0.5), (x, y, 0.25), found, 0.04)
    box(f"walls{seed}", (w, d, h), (x, y, h / 2 + 0.5), wm, 0.05)
    pitch = 0.55
    half = w / 2 + 0.6
    slope = half / math.cos(pitch)
    rh = math.tan(pitch) * half
    # gable fill
    bpy.ops.mesh.primitive_cylinder_add(vertices=3, radius=1, depth=d, location=(x, y, 0))
    g = bpy.context.object
    g.rotation_euler = (math.pi / 2, 0, 0)
    g.scale = (w / 2 / math.cos(math.radians(30)) * 1.0, (math.tan(pitch) * w / 2) / 1.5, 1)
    g.rotation_euler = (math.pi / 2, math.radians(90), 0)
    bpy.ops.object.delete()
    # simpler: two roof slabs + a wedge from a scaled cube
    for sd in (-1, 1):
        box(f"roof{seed}{sd}", (slope, d + 1.4, 0.35), (x + sd * half / 2, y, h + 0.5 + rh / 2 - 0.05), rm, 0.06, rot=(0, sd * pitch, 0))
    bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=1, depth=1, location=(x, y, 0))
    wedge = bpy.context.object
    bpy.ops.object.delete()
    # gable triangle via mesh data
    me = bpy.data.meshes.new(f"gable{seed}")
    gh = math.tan(pitch) * w / 2
    verts = [(-w / 2, -d / 2, 0), (w / 2, -d / 2, 0), (0, -d / 2, gh), (-w / 2, d / 2, 0), (w / 2, d / 2, 0), (0, d / 2, gh)]
    faces = [(0, 1, 2), (3, 5, 4), (0, 3, 4, 1), (0, 2, 5, 3), (1, 4, 5, 2)]
    me.from_pydata(verts, [], faces)
    go = bpy.data.objects.new(f"gable{seed}", me)
    go.location = (x, y, h + 0.5)
    scene.collection.objects.link(go)
    go.data.materials.append(wm)
    front = y - d / 2 - 0.06
    for i, wx in enumerate((-w * 0.3, w * 0.3)):
        cz = h * 0.62 + 0.5
        box(f"wf{seed}{i}", (2.2, 0.15, 2.0), (x + wx, front, cz), trim_m, 0.03)
        box(f"wg{seed}{i}", (1.8, 0.1, 1.6), (x + wx, front - 0.06, cz), glass, 0.01)
        box(f"wv{seed}{i}", (0.12, 0.06, 1.6), (x + wx, front - 0.12, cz), trim_m, 0)
        box(f"wh{seed}{i}", (1.8, 0.06, 0.12), (x + wx, front - 0.12, cz), trim_m, 0)
        box(f"sill{seed}{i}", (2.5, 0.5, 0.2), (x + wx, front - 0.2, cz - 1.1), trim_m, 0.03)
        box(f"fbox{seed}{i}", (2.2, 0.5, 0.45), (x + wx, front - 0.35, cz - 1.35), mat(f"fb{seed}{i}", srgb("#8b5a33"), 0.8), 0.03)
        for k in range(5):
            sphere(f"fl{seed}{i}{k}", 0.2, (x + wx - 0.8 + k * 0.4, front - 0.4, cz - 1.0), mat(f"flc{seed}{i}{k}", srgb(flower_cols[(k + seed) % 5]), 0.6))
    box(f"df{seed}", (2.4, 0.15, 4.3), (x, front, 2.6), trim_m, 0.03)
    box(f"door{seed}", (1.9, 0.12, 3.9), (x, front - 0.08, 2.5), dm, 0.03)
    sphere(f"knob{seed}", 0.12, (x + 0.6, front - 0.2, 2.5), mat(f"gold{seed}", srgb("#f1c40f"), 0.3, 0.8))
    box(f"step{seed}", (3, 1.4, 0.3), (x, front - 0.8, 0.35), found, 0.04)
    box(f"chim{seed}", (1.1, 1.1, 2.6), (x + w * 0.25, y + d * 0.2, h + 0.5 + rh * 0.75), chim, 0.04)

house(-14, 21, 10, 7, 9, "#2ec7ef", "#4f9d48", "#c0392b", 1)
house(0, 22, 11, 8, 9, "#f3e46c", "#c0392b", "#16a085", 2)
house(14, 21, 10, 7, 9, "#ffb3c7", "#4f9d48", "#8e44ad", 3)

# ---------- trees ----------
bark = mat("bark", srgb("#7a4a26"), 0.95, bump=0.3)
greens = [mat(f"leaf{i}", srgb(c), 0.7, bump=0.15) for i, c in enumerate(["#1faa3a", "#25bf44", "#1b9a35", "#2ccf4f"])]
def tree(x, y, s, seed):
    bpy.ops.mesh.primitive_cylinder_add(radius=0.5 * s, depth=4.4 * s, location=(x, y, 2.2 * s))
    bpy.context.object.data.materials.append(bark)
    sphere(f"tc{seed}", 2.4 * s, (x, y, 6.4 * s), greens[0])
    for i in range(6):
        a = i / 6 * math.pi * 2 + seed
        sphere(f"t{seed}{i}", (1.6 + random.random() * 0.7) * s, (x + math.cos(a) * 1.5 * s, y + math.sin(a) * 1.5 * s, (5.4 + random.random() * 1.4) * s), greens[(i + seed) % 4])
tree(-7, 16, 1, 2)
tree(7, 16.5, 0.9, 5)
tree(-11, -5, 1, 7)

# clouds
cloud = mat("cloud", (1, 1, 1), 0.9, emission=0.6)
for (cx, cy, cz, sc) in [(-60, 150, 40, 1.4), (10, 170, 48, 1.0), (70, 160, 36, 1.2)]:
    for (px, pz, r) in [(0, 0, 7), (-8, -2, 5.5), (8, -1.5, 6), (-3, 3, 5), (4, 2.5, 5)]:
        sphere("cl", r * sc, (cx + px * sc, cy, cz + pz * sc), cloud)

# ---------- characters ----------
def character(name, x, rotz, skin, shirt_img, shirt_col, jeans_img, hair_col, acc, acc_col, wave=False):
    root = empty(name, (x, 0, 0))
    sk = mat(f"{name}skin", srgb(skin), 0.55)
    sh = mat(f"{name}shirt", srgb(shirt_col), 0.85, bump=0.12)
    shf = mat(f"{name}shirtf", (1, 1, 1), 0.85, img=shirt_img)
    jn = mat(f"{name}jeans", (1, 1, 1), 0.9, img=jeans_img, box=True)
    shoe = mat(f"{name}shoe", srgb("#f4f4f4"), 0.45)
    sole = mat(f"{name}sole", srgb("#3a3a3a"), 0.8)
    hairm = mat(f"{name}hair", srgb(hair_col), 0.35)
    hairm2 = mat(f"{name}hair2", tuple(min(1, c * 1.35) for c in srgb(hair_col)), 0.35)
    accm = mat(f"{name}acc", srgb(acc_col), 0.4)
    dark = mat(f"{name}dark", srgb("#1d1d22"), 0.4)
    facem = mat(f"{name}face", (1, 1, 1), 0.6, img="face.png", alpha=True)
    for lx in (-0.5, 0.5):
        box(f"{name}leg", (1, 1, 1.9), (lx, 0, 1.05), jn, 0.06, parent=root)
        box(f"{name}shoe", (1.06, 1.22, 0.42), (lx, -0.08, 0.21), shoe, 0.1, parent=root)
        box(f"{name}sole", (1.08, 1.26, 0.14), (lx, -0.08, 0.07), sole, 0.04, parent=root)
    box(f"{name}torso", (2, 1, 2), (0, 0, 3), sh, 0.08, parent=root)
    decal(f"{name}shirtdecal", 1.92, 1.92, (0, -0.505, 3), shf, parent=root)
    box(f"{name}belt", (2.04, 1.04, 0.2), (0, 0, 2.06), mat(f"{name}belt", srgb("#2a211c"), 0.6), 0.03, parent=root)
    box(f"{name}buckle", (0.3, 0.04, 0.16), (0, -0.53, 2.06), mat(f"{name}gold", srgb("#d4af37"), 0.3, 0.8), 0, parent=root)
    for side in (-1, 1):
        sh_e = empty(f"{name}shoulder{side}", (side * 1.5, 0, 3.9), parent=root)
        box(f"{name}sleeve", (1, 1, 1.32), (0, 0, -0.85 + 0.19), sh, 0.08, parent=sh_e)
        box(f"{name}hand", (0.94, 0.94, 0.68), (0, 0, -1.66 + 0.19), sk, 0.08, parent=sh_e)
        if wave and side == 1:
            sh_e.rotation_euler = (0, math.radians(-150), 0)
    head = empty(f"{name}head", (0, 0, 4.62), parent=root)
    box(f"{name}headm", (1.25, 1.2, 1.2), (0, 0, 0), sk, 0.3, seg=6, parent=head)
    decal(f"{name}facedecal", 0.95, 0.95, (0, -0.605, -0.02), facem, parent=head)
    # hair
    box(f"{name}hcap", (1.36, 1.34, 0.42), (0, 0.05, 0.47), hairm, 0.15, parent=head)
    box(f"{name}hback", (1.36, 0.32, 1.0), (0, 0.56, 0.05), hairm, 0.12, parent=head)
    for sx in (-0.63, 0.63):
        box(f"{name}hside", (0.2, 1.1, 0.75), (sx, 0.12, 0.12), hairm, 0.08, parent=head)
    for i in range(10):
        a = i / 10 * math.pi * 2
        box(f"{name}htuft", (0.48, 0.42, 0.24), (math.cos(a) * 0.4, math.sin(a) * 0.4 + 0.05, 0.66 + random.random() * 0.06), hairm2 if i % 3 == 0 else hairm, 0.1,
            rot=(random.uniform(-0.2, 0.2), random.uniform(-0.25, 0.25), random.uniform(0, 3)), parent=head)
    for i in range(6):
        box(f"{name}hfringe", (0.28, 0.18, 0.32), (-0.5 + i * 0.2, -0.56, 0.5 - random.random() * 0.06), hairm, 0.06, rot=(-0.35, random.uniform(-0.25, 0.25), 0), parent=head)
    if "backpack" in acc:
        box(f"{name}bp", (1.5, 0.6, 1.6), (0, 0.78, 3.05), accm, 0.12, parent=root)
        for sx in (-0.5, 0.5):
            box(f"{name}strap", (0.2, 0.05, 1.3), (sx, -0.54, 3.4), dark, 0.01, parent=root)
    if "headphones" in acc:
        bpy.ops.mesh.primitive_torus_add(major_radius=0.8, minor_radius=0.07, location=(0, 0, 0.05), rotation=(math.pi / 2, 0, 0))
        t = bpy.context.object
        t.data.materials.append(dark)
        t.parent = head
        for sx in (-0.74, 0.74):
            bpy.ops.mesh.primitive_cylinder_add(radius=0.3, depth=0.22, location=(sx, 0, 0), rotation=(0, math.pi / 2, 0))
            c = bpy.context.object
            c.data.materials.append(accm)
            c.parent = head
    root.rotation_euler = (0, 0, rotz)
    return root

character("me", -2.05, math.radians(-17), "#f5cfa0", "shirt_me.png", "#1f4fd1", "jeans.png", "#6b4a2b", ["backpack"], "#f39c12")
character("leo", 2.05, math.radians(17), "#b97a4c", "shirt_leo.png", "#d91f26", "jeans.png", "#141414", ["headphones"], "#ffffff", wave=True)

# ---------- camera / render ----------
bpy.ops.object.camera_add(location=(0.5, -13.5, 4.2))
cam = bpy.context.object
scene.camera = cam
cam.data.sensor_fit = "VERTICAL"
cam.data.angle = math.radians(60)
tgt = empty("target", (0.3, 3, 5.0))
tc = cam.constraints.new("TRACK_TO")
tc.target = tgt
tc.track_axis = "TRACK_NEGATIVE_Z"
tc.up_axis = "UP_Y"
cam.data.dof.use_dof = True
cam.data.dof.focus_distance = 13.5
cam.data.dof.aperture_fstop = 4.0

scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = SAMPLES
scene.cycles.use_denoising = True
scene.render.resolution_x = 1080
scene.render.resolution_y = 1920
scene.render.resolution_percentage = RES
try:
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Punchy"
except Exception:
    scene.view_settings.view_transform = "Standard"
scene.render.filepath = OUT
bpy.ops.render.render(write_still=True)
print("written", OUT)
