"""Sculpts the gorilla's hands: a fist for knuckle walking and punching, and an open hand for climbing and VR.
   python hands.py <output.glb>
   Right hand. Fingers point to -z, the back of the hand faces +y, the thumb is on the -x side. The game mirrors it for the left."""
from sculpt import *
random.seed(3)
def seg(a, b, w, h):
    """a finger bone from a to b, w wide and h thick"""
    a, b = Vector(a), Vector(b); d = b - a; l = d.length
    return (tuple((a + b) / 2), (w, h, l + h * .75), (math.asin(d.y / l), math.atan2(-d.x, -d.z), 0))
nails = []
# ---- fist: wrist high, the backs of the middle finger bones flat on the ground
fist = [((0,.062,.030),(.092,.075,.085)), ((0,.040,.004),(.122,.070,.098),(-.45,0,0)), ((.040,.024,.026),(.040,.060,.070)), ((-.040,.024,.024),(.048,.062,.070))]
for i, (l, w) in enumerate([(.93, .031), (1, .033), (.97, .032), (.84, .029)]):
    x = -.0495 + i * .0330; z = -.050 * l
    fist += [seg((x*.92,.034,z*.55), (x,.012,z-.018), w, .036), ((x,.016,z-.018),(w*1.02,.032,.031)), seg((x,.010,z-.020), (x,-.028,z-.016), w*.96, .031),
             seg((x,-.036,z-.012), (x,-.038,z+.026), w*.93, .029), seg((x,-.033,z+.034), (x,-.012,z+.038), w*.88, .026)]
fist += [seg((-.052,.026,.020), (-.073,.004,-.010), .034, .034), seg((-.073,.002,-.012), (-.071,-.012,-.042), .028, .027)]
# ---- open hand: a broad palm, spread fingers with a slight curl
palm = [((0,.004,.052),(.086,.056,.080)), ((0,0,.004),(.126,.047,.112)), ((-.040,-.010,.022),(.052,.044,.080),(0,.25,0)), ((.044,-.008,.022),(.040,.040,.080)), ((0,-.006,-.030),(.122,.036,.040))]
for i, (l, w, a) in enumerate([(.90, .030, .20), (1, .032, .05), (.95, .031, -.10), (.78, .028, -.27)]):
    x = -.0480 + i * .0322; p = Vector((x, .001, -.040 + .006 * abs(i - 1.3))); pitch = .10
    for n, (length, thick) in enumerate([(.050, .031), (.034, .028), (.027, .025)]):
        d = Vector((-math.sin(a) * math.cos(pitch), math.sin(pitch), -math.cos(a) * math.cos(pitch))); q = p + d * length * l
        palm.append(seg(p, q, w * (1 - .06 * n), thick)); palm.append((tuple(q), (w * (1.02 - .06 * n), thick * 1.02, thick)))
        if n == 2: nails.append((q + d * .006 + Vector((0, .0115, 0)), w * .40))
        p = q; pitch -= .30
t = [Vector(v) for v in [(-.050,-.006,.030), (-.082,-.010,-.002), (-.098,-.014,-.032), (-.104,-.021,-.054)]]
palm += [seg(t[0], t[1], .038, .036), seg(t[1], t[2], .031, .030), seg(t[2], t[3], .028, .026)]; nails.append((t[3] + Vector((-.004, .010, -.002)), .011))
def skin(open):
    def f(p, n):
        c = SKIN.lerp(SKIN2, .45 * step(n.y, -.3, .8) + .35 * (noise.noise(p * 70) * .5 + .5))
        c = c * (.90 + .16 * noise.noise(p * 260))                                               # leathery grain
        if open:
            if n.y < -.2: c = c.lerp(hexa('7a6a60'), .45 * step(-n.y, .2, .8))                   # paler palm
            for q, r in nails:
                if (p - q).length < r and n.y > .1: c = hexa('8d8073')
        return c, 0
    return f
paint(sculpt('hand', fist, .0036, 2, 2600), skin(False))
paint(sculpt('palm', palm, .0036, 2, 3000), skin(True))
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_yup=True, export_materials='NONE', export_vertex_color='ACTIVE', export_all_vertex_colors=False)
