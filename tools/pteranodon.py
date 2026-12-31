"""Sculpts a Pteranodon with its wings spread. Run with Blender's Python:
   python pteranodon.py <output.glb>
   Game axes: x right along the wing, y up, z towards the tail, in metres. The game bends the wings itself.
   UV x is how thin the skin is (1 = wing skin that lets light through)."""
import bpy, sys, math
from mathutils import Vector, noise
out = sys.argv[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
B = lambda x, y, z: Vector((x, -z, y))
G = lambda v: Vector((v.x, v.z, -v.y))
def hexa(h): return Vector([((int(h[i:i+2], 16) / 255 + .055) / 1.055) ** 2.4 for i in (0, 2, 4)])
def step(x, a, b): t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t)
mix = lambda a, b, t: a + (b - a) * t
def tube(points, squash=1):   # points are (x, y, z, radius)
    r = []
    for a, b in zip(points, points[1:]):
        n = max(2, int(math.dist(a[:3], b[:3]) / (min(a[3], b[3]) * .45)))
        r += [tuple(mix(a[k], b[k], i / n) for k in range(4)) + (squash,) for i in range(n)]
    return r + [tuple(points[-1]) + (squash,)]
both = lambda t: t + [(-x, y, z, r, q) for x, y, z, r, q in t]
SHOULDER, ELBOW, WRIST, KNUCKLE, TIP = (.12, .07, -.16), (.52, .1, .06), (1.12, .1, -.24), (1.34, .1, -.27), (2.8, .06, .62)
def finger(t): return (mix(KNUCKLE[0], TIP[0], t), .1 - .04 * t, KNUCKLE[2] + (TIP[2] - KNUCKLE[2]) * t ** 1.55)
balls = tube([(0,.0,.42,.05), (0,.01,.25,.10), (0,.02,.02,.145), (0,.03,-.18,.135), (0,.06,-.36,.075)], 1.1)      # body
balls += tube([(0,-.03,-.12,.13), (0,-.02,.08,.11)]) + tube([(0,.0,.42,.04), (0,.0,.56,.014)])                    # breast keel, tail
balls += tube([(0,.06,-.34,.072), (0,.1,-.55,.056), (0,.13,-.74,.056), (0,.14,-.86,.068)])                          # neck
balls += tube([(0,.14,-.88,.075), (0,.125,-1.02,.062), (0,.1,-1.2,.036), (0,.075,-1.45,.021), (0,.055,-1.72,.007)], 1.25)   # skull, upper beak
balls += tube([(0,.095,-.92,.045), (0,.065,-1.08,.027), (0,.045,-1.35,.016), (0,.035,-1.62,.006)])                  # lower beak
balls += tube([(0,.18,-.92,.034), (0,.24,-.78,.032), (0,.31,-.58,.025), (0,.37,-.36,.013)], 2.1)                    # crest
balls += both(tube([(*SHOULDER,.075), (*ELBOW,.04)]) + tube([(*ELBOW,.042), (.8,.1,-.09,.034), (*WRIST,.034)]) + tube([(*WRIST,.036), (*KNUCKLE,.03)]))
balls += both(tube([(*finger(i / 6), mix(.027, .008, (i / 6) ** .7)) for i in range(7)]))
for a in (-.03, .0, .03): balls += both(tube([(1.3,.1,-.28,.013), (1.34 + a,.08,-.36 - abs(a) * .3,.009), (1.35 + a * 1.3,.05,-.40,.005)]))          # three small claws
balls += both(tube([(.06,-.01,.34,.05), (.17,.0,.55,.028), (.2,.0,.82,.017), (.2,-.01,.98,.012)]) + tube([(.2,-.01,.97,.013), (.215,-.015,1.09,.007)]) + tube([(.2,-.01,.97,.013), (.185,-.015,1.09,.007)]))
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1); one = bpy.context.object
ball = [v.co.copy() for v in one.data.vertices]; tri = [tuple(p.vertices) for p in one.data.polygons]; bpy.data.objects.remove(one)
vs, fs = [], []
for x, y, z, r, q in balls:
    n = len(vs); vs += [B(x + v.x * r, y + v.z * r * q, z - v.y * r) for v in ball]; fs += [tuple(n + i for i in t) for t in tri]
me = bpy.data.meshes.new('body'); me.from_pydata(vs, [], fs); body = bpy.data.objects.new('body', me); bpy.context.collection.objects.link(body)
body.select_set(True); bpy.context.view_layer.objects.active = body
body.data.remesh_voxel_size = .0085; bpy.ops.object.voxel_remesh()
m = body.modifiers.new('s', 'SMOOTH'); m.iterations = 5; m.factor = .5; bpy.ops.object.modifier_apply(modifier='s')
m = body.modifiers.new('d', 'DECIMATE'); m.ratio = 9000 / (2 * len(body.data.polygons)); bpy.ops.object.modifier_apply(modifier='d')

# wing skin: from the arm and finger back to a scalloped rear edge that meets the thigh
def front(u):
    path = [SHOULDER, ELBOW, WRIST, KNUCKLE] + [finger(i / 8) for i in range(1, 9)]; x = mix(.09, 2.79, u)
    for a, b in zip(path, path[1:]):
        if x <= b[0]: t = max(0, (x - a[0]) / (b[0] - a[0])); return x, mix(a[1], b[1], t), mix(a[2], b[2], t)
    return path[-1]
verts, faces = [], []; NU, NV = 44, 9
def sheet(rows):
    base = len(verts); w = len(rows[0])
    for r in rows: verts.extend(r)
    for i in range(len(rows) - 1):
        for j in range(w - 1): a = base + i * w + j; faces.append((a, a + 1, a + w + 1, a + w))
for s in (1, -1):
    rows = []
    for i in range(NU + 1):
        x, y, z = front(i / NU); u = (x - .09) / 2.7
        back = mix(.72, .64, step(u, 0, 1)) - .34 * math.sin(math.pi * min(1, u * 1.02)) ** .8 * (1 - .45 * u) + .012 * math.cos(u * 40); back = max(back, z)
        rows.append([B(s * x, y - .005 + .085 * math.sin(math.pi * (j / NV) ** .75) * (1 - .6 * u) - .05 * (j / NV), mix(z, back, j / NV)) for j in range(NV + 1)])
    sheet(rows)
    rows = []   # small skin in front of the elbow
    for i in range(9):
        t = i / 8; x = mix(.13, 1.12, t); a = front((x - .09) / 2.7); f = mix(-.2, -.25, t) - .05 * math.sin(math.pi * t); rows.append([B(s * x, a[1] + .01 * math.sin(math.pi * k / 3), mix(min(f, a[2]), a[2], k / 3)) for k in range(4)])
    sheet(rows)
me = bpy.data.meshes.new('skin'); me.from_pydata(verts, [], faces); skin = bpy.data.objects.new('skin', me); bpy.context.collection.objects.link(skin)

HIDE, PALE, DARK, BEAK, CREST, SKIN = map(hexa, ('5a4a3d', 'b9a88f', '2d2521', 'a98b58', 'a8431f', '7d5a45'))
def body_colour(p, n):
    v = noise.noise(p * 11) * .5 + .5; c = HIDE.lerp(DARK, .5 * v); c = c.lerp(PALE, step(-n.y, -.1, .7) * .8)
    if p.z < -.8 and abs(p.x) < .2:
        c = c.lerp(BEAK, step(-p.z, .98, 1.12)).lerp(DARK, step(-p.z, 1.45, 1.7) * .7)
        line = .118 + (p.z + .92) * .125
        if p.z < -.95 and abs(p.y - line) < .006: c = c * .3
    if p.y > .19 and -.95 < p.z < -.3 and abs(p.x) < .1: c = c.lerp(CREST, step(p.y, .19, .25)).lerp(DARK, step(p.z, -.5, -.36) * .6 + .25 * step(noise.noise(p * 26), .1, .4))
    e = math.dist((abs(p.x), p.y, p.z), (.066, .168, -.93))
    if e < .034: c = c.lerp(DARK * .5, 1 - step(e, .02, .034))
    if abs(p.x) > .3: c = c.lerp(DARK, .45)
    return c, 0
def skin_colour(p, n):
    u = abs(p.x) / 2.8; veins = abs(math.sin((p.z * 9 - abs(p.x) * 5.5) + noise.noise(p * 5) * 2.2)); c = SKIN.lerp(DARK, .35 * (1 - step(veins, 0, .25)) + .55 * step(u, .75, 1) + .25 * (noise.noise(p * 4) * .5 + .5))
    return c.lerp(PALE, .22 * step(.35 - u, 0, .3)), 1
for o, f in ((body, body_colour), (skin, skin_colour)):
    d = o.data; d.update(); col = d.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT'); d.color_attributes.active_color = col
    while d.uv_layers: d.uv_layers.remove(d.uv_layers[0])
    uv = d.uv_layers.new(name='UVMap'); thin = []
    for v in d.vertices: c, t = f(G(v.co), G(v.normal)); col.data[v.index].color = (*c, 1); thin.append(t)
    for l in d.loops: uv.data[l.index].uv = (thin[l.vertex_index], .5)
    for p in d.polygons: p.use_smooth = True
bpy.ops.object.select_all(action='DESELECT'); body.select_set(True); skin.select_set(True); bpy.context.view_layer.objects.active = body; bpy.ops.object.join()
body.name = body.data.name = 'pteranodon'; print('pteranodon', sum(len(p.vertices) - 2 for p in body.data.polygons), 'triangles', [round(x, 2) for x in body.dimensions])
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_yup=True, export_materials='NONE', export_vertex_color='ACTIVE', export_all_vertex_colors=False)
