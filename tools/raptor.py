"""Sculpts a feathered raptor in parts the game moves itself. Run with Blender's Python:
   python raptor.py <output.glb>
   Axes: x right, y up, z towards the tail, in metres. Body and tail are measured from the hips, head and jaw from the top of the neck,
   the foot from where it meets the ground. UV x is feather length, UV y how open each spot is to the sky."""
from sculpt import *
SAND, RUST, DARK, PALE, HORN, FACE, MOUTH = map(hexa, ('8d6b47', '8a4526', '261c17', 'd0ba94', '1d1a18', '5d5148', '6e2f2a'))
def chain(pts, squash=1):   # ellipsoids strung along a line of (x, y, z, radius)
    r = []
    for a, b in zip(pts, pts[1:]):
        n = max(1, int(math.dist(a[:3], b[:3]) / (min(a[3], b[3]) * .55)))
        for i in range(n): q = [a[k] + (b[k] - a[k]) * i / n for k in range(4)]; r.append((tuple(q[:3]), (2 * q[3], 2 * q[3] * squash, 2 * q[3])))
    q = pts[-1]; return r + [(q[:3], (2 * q[3], 2 * q[3] * squash, 2 * q[3]))]
def coat(p, along):
    c = SAND.lerp(RUST, .5 * (noise.noise(p * 5) * .5 + .5)); band = math.sin(along * 19 + noise.noise(p * 6) * 1.6)
    return c.lerp(DARK, .8 * step(band, .25, .75) * step(p.y, -.12, .04))
def body_colour(p, n):
    c = coat(p, p.z); c = c.lerp(PALE, step(-n.y, .1, .8) * .85 * step(.12 - p.y, 0, .1)); bare = abs(p.x) > .19 and p.z < -.62
    return (c.lerp(HORN, .7) if bare and p.z < -.84 else c), .25 if bare else 1.15
arm = chain([(.13,-.02,-.56,.062), (.2,-.17,-.45,.045), (.21,-.2,-.66,.032), (.2,-.22,-.8,.024)])
for a in (-.026, 0, .026): arm += chain([(.2 + a,-.225,-.8,.012), (.2 + a * 1.3,-.24,-.88,.009), (.2 + a * 1.4,-.275,-.905,.004)])
paint(sculpt('r_body', mirror(arm + [((.09,-.02,.02),(.24,.36,.4))]) + chain([(0,.02,.28,.12), (0,.02,.05,.2), (0,-.02,-.25,.215), (0,0,-.5,.185), (0,.09,-.68,.125), (0,.24,-.8,.088), (0,.4,-.85,.075), (0,.5,-.9,.072)], 1.08), .012, 8, 4200), body_colour)
def tail_colour(p, n): return coat(p, p.z * 1.1).lerp(PALE, step(-n.y, .2, .8) * .6).lerp(DARK, step(p.z, 1.45, 1.75) * .8), 1.2 - .3 * step(p.z, 0, .5) + .9 * step(p.z, 1.2, 1.6)
paint(sculpt('r_tail', chain([(0,0,-.08,.13), (0,0,.25,.1), (0,.02,.7,.062), (0,.05,1.2,.036), (0,.07,1.75,.016)]), .0095, 6, 1300), tail_colour)
def skull(p):
    ax = abs(p.x); d = math.hypot((p.z + .135) / .026, (p.y - .062) / .022)
    if ax > .02: p.x *= 1 - .22 * (1 - step(d, .3, 1.25))                                       # eye sockets
    d = math.hypot((p.z + .235) / .036, (p.y - .03) / .017); p.x *= 1 - .22 * (1 - step(d, .3, 1.1))   # hollow in the snout
    d = math.hypot((p.z + .385) / .012, (p.y - .03) / .008); p.x *= 1 - .3 * (1 - step(d, .3, 1.1))    # nostril
    return p
teeth = []
for i in range(11): z = -.19 - i * .02; teeth.append(((.041 - .0019 * i, -.012 - .003 * math.sin(i * 2.1), z), (.0095, .034, .011)))
head = sculpt('r_head', mirror([((.036,.09,-.13),(.036,.024,.085),(0,.1,0)), ((.035,.035,-.06),(.09,.13,.14))] + teeth) + chain([(0,.03,.03,.075), (0,.045,-.06,.078), (0,.045,-.14,.066), (0,.03,-.24,.047), (0,.022,-.33,.038), (0,.016,-.4,.026)], .95), .0052, 3, 5200, skull)
def head_colour(p, n):
    if p.y < -.008 and p.z < -.17: return PALE, 0
    f = step(-p.z, .02, .14); c = coat(p, p.z).lerp(FACE, f * .8).lerp(RUST, step(p.y, .085, .105) * .9).lerp(DARK, .5 * step(-p.z, .3, .4))
    if math.hypot(p.z + .135, p.y - .062) < .028: c = c.lerp(DARK, .85)
    return c, (1 - f) * .95
paint(head, head_colour)
low = []
for i in range(9): z = -.19 - i * .021; low.append(((.034 - .002 * i, -.03, z), (.008, .026, .01)))
jaw = sculpt('r_jaw', mirror([((.03,-.045,-.12),(.034,.05,.2),(0,.09,0))] + low) + chain([(0,-.055,-.2,.029), (0,-.05,-.3,.024), (0,-.045,-.37,.017)], .7), .0048, 3, 1500)
paint(jaw, lambda p, n: ((PALE if p.y > -.034 and p.z < -.17 and abs(p.x) > .014 else MOUTH if n.y > .4 else FACE.lerp(PALE, .35)), 0))
hide = lambda p: SAND.lerp(RUST, .35).lerp(DARK, .5 * (noise.noise(p * 9) * .5 + .5))
limb('r_thigh', [((0,-.16,0),(.24,.3,.32)), ((0,0,-.01),(.2,.34,.26)), ((0,.17,0),(.12,.2,.15))], 460, 1.1, hide)
limb('r_shin', [((0,-.17,0),(.13,.2,.16)), ((0,-.05,.015),(.12,.26,.15)), ((0,.12,0),(.07,.3,.08))], 380, .75, hide)
limb('r_meta', [((0,-.14,0),(.075,.12,.09)), ((0,0,0),(.06,.32,.07)), ((0,.14,0),(.08,.1,.08))], 280, 0, lambda p: FACE.lerp(HORN, .4))
foot = [((0,.045,.0),(.075,.07,.09))]
for x, z in ((.012,-.2), (.062,-.16)): foot += chain([(x * .4,.035,-.02,.024), (x,.03,z * .6,.02), (x,.02,z,.017), (x,.012,z - .045,.006)])
foot += chain([(-.03,.045,-.01,.02), (-.045,.075,-.06,.016), (-.047,.115,-.085,.014), (-.047,.12,-.12,.011), (-.047,.085,-.15,.005)])          # the raised sickle claw
paint(sculpt('r_foot', foot, .0048, 2, 900), lambda p, n: (HORN if p.z < -.19 or (p.x < -.035 and p.z < -.09) else FACE.lerp(HORN, .35 + .3 * noise.noise(p * 50)), 0))
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_yup=True, export_materials='NONE', export_vertex_color='ACTIVE', export_all_vertex_colors=False)
