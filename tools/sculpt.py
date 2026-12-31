"""Shared by gorilla.py and raptor.py: turns ellipsoids into one smooth painted shape."""
import bpy, sys, math, random
from mathutils import Vector, Matrix, noise
from mathutils.bvhtree import BVHTree
out = sys.argv[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
B = lambda x, y, z: Vector((x, -z, y))        # game axes to Blender axes
G = lambda v: Vector((v.x, v.z, -v.y))        # and back
def mirror(parts): return parts + [((-p[0], p[1], p[2]), s, *([(r[0][0], -r[0][1], -r[0][2])] if r else [])) for p, s, *r in parts]
def sculpt(name, parts, voxel, smooth, tris, shape=None):
    bpy.ops.object.select_all(action='DESELECT'); made = []
    for p, s, *r in parts:
        bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=16, radius=1); o = bpy.context.object
        for v in o.data.vertices:
            q = Vector((v.co.x * s[0] / 2, v.co.y * s[1] / 2, v.co.z * s[2] / 2))
            if r:
                for a, ax in zip(r[0], 'XYZ'): q.rotate(Matrix.Rotation(a, 3, ax))
            v.co = B(*(q + Vector(p)))
        made.append(o)
    for o in made: o.select_set(True)
    bpy.context.view_layer.objects.active = made[0]; bpy.ops.object.join(); o = bpy.context.object
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT')
    o.data.remesh_voxel_size = voxel; bpy.ops.object.voxel_remesh()
    m = o.modifiers.new('s', 'SMOOTH'); m.iterations = smooth; m.factor = .5; bpy.ops.object.modifier_apply(modifier='s')
    if shape:
        for v in o.data.vertices: v.co = B(*shape(G(v.co)))
    m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, tris / (2 * len(o.data.polygons))); bpy.ops.object.modifier_apply(modifier='d')
    for p in o.data.polygons: p.use_smooth = True
    o.name = o.data.name = name; return o
def hexa(h): return Vector([((int(h[i:i+2], 16) / 255 + .055) / 1.055) ** 2.4 for i in (0, 2, 4)])
def step(x, a, b): t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t)
BLACK, BROWN, SILVER, SKIN, SKIN2 = map(hexa, ('302c2a', '54463c', 'b8b1a8', '3b3532', '6a5f58'))
def paint(o, colour):
    me = o.data; me.update(); tree = BVHTree.FromObject(o, bpy.context.evaluated_depsgraph_get()); random.seed(4)
    rays = []
    while len(rays) < 40:
        d = Vector([random.uniform(-1, 1) for _ in range(3)])
        if .1 < d.length < 1: rays.append(d.normalized())
    size = max(o.dimensions); data = []
    for v in me.vertices:
        hit = tot = 0
        for d in rays:
            if d.dot(v.normal) > .1:
                tot += 1; hit += tree.ray_cast(v.co + v.normal * size * .01, d, size * .5)[0] is not None
        c, fur = colour(G(v.co), G(v.normal)); data.append((c, fur, 1 - .8 * hit / max(tot, 1)))
    col = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT'); me.color_attributes.active_color = col
    while me.uv_layers: me.uv_layers.remove(me.uv_layers[0])
    uv = me.uv_layers.new(name='UVMap')
    for i, (c, f, a) in enumerate(data): col.data[i].color = (*c, 1)
    for l in me.loops: uv.data[l.index].uv = (data[l.vertex_index][1], 1 - data[l.vertex_index][2])   # the exporter flips v
    print(o.name, len(me.polygons), 'triangles')
def fur(p, base=BLACK, mix=.5):
    n = noise.noise(p * 9) * .5 + .5; return base.lerp(BROWN, n * mix)

# ---- limbs, squeezed to a unit box because the game stretches them between joints (y runs from the body outwards)
def limb(name, parts, tris, length, colour=fur):
    o = sculpt(name, parts, .009, 6, tris)
    lo = [min(G(v.co)[i] for v in o.data.vertices) for i in range(3)]; hi = [max(G(v.co)[i] for v in o.data.vertices) for i in range(3)]
    for v in o.data.vertices:
        g = G(v.co); v.co = B(*[(g[i] - (lo[i] + hi[i]) / 2) / ((hi[i] - lo[i]) / 2) for i in range(3)])
    paint(o, lambda p, n: (colour(p * .3), length)); return o
