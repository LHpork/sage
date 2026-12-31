"""Makes the blood effects. Run with Blender's Python:
   python blood.py <textures folder> <output.glb>
   Liquid is built from balls strung into strands, melted together by a voxel remesh, then photographed by casting rays.
   Pictures hold the surface direction in red and green and the thickness in blue, so the game can light them as wet liquid.
   blood_burst.webp: 16 frames of a splash (4 x 4). blood_splat.webp: 4 stains (2 x 2). The model holds lumps of flesh and a bone."""
from sculpt import *
import numpy as np, os
from mathutils import Euler
tex = sys.argv[1]; out = sys.argv[2]
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1); o = bpy.context.object
BALL = np.array([v.co[:] for v in o.data.vertices]); TRI = np.array([p.vertices[:] for p in o.data.polygons]); bpy.data.objects.remove(o)
def melt(balls, voxel, smooth):   # (x, y, z, radius, flatness)
    b = np.array(balls); n = len(BALL)
    vs = (b[:, None, :3] + BALL[None] * b[:, None, 3:4] * np.stack([np.ones(len(b)), np.ones(len(b)), b[:, 4]], 1)[:, None]).reshape(-1, 3)
    me = bpy.data.meshes.new('m'); me.from_pydata(vs.tolist(), [], (TRI[None] + np.arange(len(b))[:, None, None] * n).reshape(-1, 3).tolist())
    o = bpy.data.objects.new('m', me); bpy.context.collection.objects.link(o); bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    o.data.remesh_voxel_size = voxel; bpy.ops.object.voxel_remesh()
    m = o.modifiers.new('s', 'SMOOTH'); m.iterations = smooth; m.factor = .5; bpy.ops.object.modifier_apply(modifier='s'); return o
def photo(o, size, thick):   # look straight down z at the square from -1 to 1
    me = o.data; bm = BVHTree.FromPolygons([v.co[:] for v in me.vertices], [p.vertices[:] for p in me.polygons]); S = size * 2; img = np.zeros((S, S, 4), np.float32); down = Vector((0, 0, -1))
    vn = [v.normal.copy() for v in me.vertices]; polys = [p.vertices[:] for p in me.polygons]
    for j in range(S):
        y = 1 - (j + .5) / S * 2
        for i in range(S):
            x = (i + .5) / S * 2 - 1; hit, n, f, _ = bm.ray_cast(Vector((x, y, 9)), down)
            if hit is None: continue
            n = Vector((0, 0, 0))
            for k in polys[f]: n += vn[k] / (.0004 + (me.vertices[k].co - hit).length_squared)
            n.normalize(); img[j, i] = (n.x, n.y, min(1, max(.0, hit.z / thick)), 1)
    bpy.data.objects.remove(o); q = img.reshape(size, 2, size, 2, 4).mean((1, 3)); a = np.maximum(q[..., 3:], 1e-4); q[..., :3] /= a
    r = np.zeros((size, size, 3), np.float32); r[..., :2] = q[..., :2] * .5 + .5; r[..., 2] = q[..., 3] * (.35 + .65 * q[..., 2]); r[q[..., 3] < .01] = (.5, .5, 0); return r
def save(name, img):
    h, w, _ = img.shape; im = bpy.data.images.new(name, w, h, alpha=False, float_buffer=False); im.colorspace_settings.name = 'Non-Color'
    px = np.ones((h, w, 4), np.float32); px[..., :3] = img[::-1]; im.pixels.foreach_set(px.ravel()); im.file_format = 'WEBP'; im.filepath_raw = os.path.join(tex, name); im.save(quality=90)
random.seed(11); R = random.uniform
# ---- stains
def level(img):   # a stain lies flat with a rounded, slightly raised rim, so its slope comes from its outline
    m = np.minimum(1, img[..., 2] * 3); h = m.copy()
    def blur(a, r):
        for ax in (0, 1):
            c = np.cumsum(np.pad(a, [(r + 1, r) if i == ax else (0, 0) for i in (0, 1)], mode='edge'), ax); n = a.shape[ax]
            a = (np.take(c, range(2 * r + 1, n + 2 * r + 1), ax) - np.take(c, range(0, n), ax)) / (2 * r + 1)
        return a
    wide = blur(blur(m, 5), 4); h = np.clip(wide * 2 - 1, 0, 1) ** .6 * (1.15 - .3 * blur(blur(m, 16), 12)); h = blur(h, 1)
    gy, gx = np.gradient(h); r = np.zeros_like(img); r[..., 0] = np.clip(.5 - gx * 2.6, 0, 1); r[..., 1] = np.clip(.5 + gy * 2.6, 0, 1); r[..., 2] = m * (.35 + .65 * np.clip(h, 0, 1)); return r
def stain(k):
    balls = []; big = (.34, .26, .2, .46)[k]
    wob = [R(0, 6.28) for _ in range(4)]
    for _ in range(420):
        a = R(0, 6.28); q = big * R(0, 1) ** .5 * (1 + .2 * math.sin(a * 2 + wob[0]) + .13 * math.sin(a * 3 + wob[1]) + .08 * math.sin(a * 7 + wob[2])); balls.append((math.cos(a) * q, math.sin(a) * q, 0, R(.03, .075), .35))
    lean = R(0, 6.28)
    for _ in range((30, 44, 34, 9)[k]):      # strands flung outwards, ending in a drop
        a = lean + R(-.7, .7) if k == 2 else R(0, 6.28); far = R(.45, .93) if k != 3 else R(.55, .8); w = R(.012, .034); n = int(far * 26)
        for i in range(n):
            t = i / n; r = w * (1.7 - 1.5 * t) + .004
            if t < .35 or R(0, 1) < .72 - .5 * t: q = big * .7 + (far - big * .7) * t; balls.append((math.cos(a + .06 * math.sin(t * 5 + a)) * q, math.sin(a + .06 * math.sin(t * 5 + a)) * q, 0, r, .5))
        balls.append((math.cos(a) * far, math.sin(a) * far, 0, w * R(.9, 1.6), .5))
    for _ in range((70, 120, 80, 24)[k]):
        a = lean + random.gauss(0, .5) if k == 2 else R(0, 6.28); q = R(.3, .95); balls.append((math.cos(a) * q, math.sin(a) * q, 0, R(.004, .017), .5))
    return level(photo(melt([b for b in balls if math.hypot(b[0], b[1]) + b[3] < .985], .0095, 4), 384, .07))
s = [stain(k) for k in range(4)]; save('blood_splat.webp', np.vstack([np.hstack(s[:2]), np.hstack(s[2:])])); print('stains done')
# ---- splash: ligaments thrown from a hit, stretching and breaking into drops
jets = [(R(0, 6.28), R(.35, 1.0), R(-.5, .9), R(.02, .055), R(0, .22), R(0, 9)) for _ in range(46)]; frames = []
for f in range(16):
    t = (f + .7) / 16; balls = []
    for a, sp, up, w, late, ph in jets:
        u = max(0, t - late * .4); n = 16
        for i in range(n):
            q = i / (n - 1); v = sp * (.18 + .82 * q); d = v * (1 - math.exp(-3.2 * u)) * .98; gone = u * 1.5 - .25
            neck = 1 + .75 * math.sin(q * 17 + ph) * min(1, u * 3)             # surface tension pinches the strand into beads
            r = w * (1.25 - .55 * q) * max(0, 1 - 1.05 * u) * neck * min(1, u * 14)
            if r > .0045 and (q > gone * .55): balls.append((math.cos(a) * d + .02 * math.sin(ph + q * 6), math.sin(a) * d * .85 + up * .16 * u - .62 * u * u * (.4 + .6 * q), .2 * math.sin(ph) * d, r, 1))
    core = .2 * min(1, t * 9) * max(0, 1 - t * 2.1)
    if core > .02:
        for i in range(12): a = i * 2.4; balls.append((math.cos(a) * core * .6, math.sin(a) * core * .6, 0, core * .55, 1))
    balls = [b for b in balls if max(abs(b[0]), abs(b[1])) + b[3] < .97] or [(0, 0, 0, .01, 1)]
    frames.append(photo(melt(balls, .0125, 2), 192, .22))
save('blood_burst.webp', np.vstack([np.hstack(frames[i:i + 4]) for i in range(0, 16, 4)])); print('splash done')
# ---- lumps of flesh and a bone
RED, DEEP, FAT, BONE = map(hexa, ('8e1a14', '3f0806', 'c98f6a', 'd8c7a4'))
def flesh(p, n): k = noise.noise(p * 60) * .5 + .5; f = abs(math.sin(p.x * 150 + noise.noise(p * 30) * 4)); return RED.lerp(DEEP, k).lerp(FAT, .7 * step(noise.noise(p * 34 + Vector((5, 1, 2))), .22, .4)) * (.7 + .4 * f), 0
def torn(p): return p + Vector((noise.noise(p * 38), noise.noise(p * 38 + Vector((9, 2, 4))), noise.noise(p * 38 + Vector((3, 7, 1))))) * .02
for i in range(3):
    paint(sculpt(f'flesh_{i}', [((R(-.03, .03), R(-.02, .02), R(-.03, .03)), (R(.05, .1), R(.03, .06), R(.05, .1)), (R(0, 3), R(0, 3), 0)) for _ in range(6)], .004, 2, 360, torn), flesh)
bone = [((0, 0, -.07 + i * .014), (.022, .022, .03)) for i in range(10)] + [((s * .011, 0, -.08), (.027, .027, .03)) for s in (-1, 1)] + [((0, 0, .072), (.03, .03, .03))]
paint(sculpt('bone', bone, .0032, 2, 260), lambda p, n: (BONE.lerp(RED, step(p.z, .02, .065)).lerp(DEEP, .4 * step(noise.noise(p * 40), .1, .4)), 0))
bpy.ops.object.select_all(action='SELECT'); bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_yup=True, export_materials='NONE', export_vertex_color='ACTIVE', export_all_vertex_colors=False)
