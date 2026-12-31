"""Sculpts the gorilla from overlapping ellipsoids, then paints it. Run with Blender's Python:
   python gorilla.py <output.glb>
   Positions use the game's axes: x right, y up, z towards the back. Head and body are measured from the eyes, in metres.
   Each vertex carries its colour, plus fur length (UV x) and how open it is to the sky (UV y)."""
from sculpt import *

# ---- body
body = sculpt('body', mirror([
    ((.13,-.34,.0),(.27,.22,.2)), ((.15,-.42,.2),(.3,.46,.36)), ((.2,-.25,.1),(.23,.24,.26)), ((.1,-.16,.15),(.2,.18,.26),(.0,0,-.4)),
    ((.1,-.66,.42),(.22,.24,.24)), ((.11,-.66,.33),(.2,.24,.26))]) + [
    ((0,-.36,.14),(.5,.46,.42)), ((0,-.12,.13),(.21,.26,.25)), ((0,-.55,.19),(.47,.42,.44)), ((0,-.62,.33),(.42,.32,.36))], .012, 24, 3600)
def body_colour(p, n):
    c = fur(p); f = 1.
    saddle = step(n.z, .0, .45) * step(p.y, -.72, -.58) * (1 - step(p.y, -.36, -.24)) * (1 - step(abs(p.x), .17, .27))
    c = c.lerp(SILVER, saddle * (.8 + .2 * noise.noise(p * 14)))
    bare = step(-n.z, .2, .7) * (1 - step(math.hypot((abs(p.x) - .075) / .125, (p.y + .335) / .085), .35, 1.15)) * .8
    return c.lerp(SKIN2, bare * .75), f * (1 - bare)
paint(body, body_colour)

# ---- head
def face(p):
    ax = abs(p.x)
    if p.z < -.02:
        d = math.hypot(ax - .043, (p.y - .008) * 1.15); p.z += .02 * (1 - step(d, .008, .032))          # eye sockets
        line = -.088 + .35 * ax * ax / .08; p.z += .010 * math.exp(-((p.y - line) / .0045) ** 2) * (1 - step(ax, .045, .07)) * step(-p.z, .08, .11)   # mouth
        d = math.hypot((ax - .021) * 1., (p.y + .024) * 1.35); p.z += .015 * (1 - step(d, .003, .0125)) * step(-p.z, .1, .13)     # nostrils
    return p
head = sculpt('head', mirror([
    ((.06,-.045,-.03),(.1,.13,.15)), ((.045,.047,-.083),(.115,.048,.075),(0,0,-.12)), ((.121,.012,.055),(.028,.066,.05),(0,.5,0)),
    ((.024,-.02,-.148),(.05,.042,.05)), ((.035,-.075,-.115),(.1,.075,.12))]) + [
    ((0,.045,.06),(.24,.25,.28)), ((0,.1,.08),(.175,.22,.28),(-.25,0,0)), ((0,-.055,-.095),(.165,.125,.16)), ((0,-.07,-.13),(.12,.075,.1)), ((0,-.112,-.075),(.13,.065,.13)),
    ((0,.02,-.115),(.035,.06,.05)), ((0,-.03,.05),(.21,.2,.22))], .0045, 14, 6000, face)
def head_colour(p, n):
    ax = abs(p.x); front = step(-p.z, .015, .05)
    skin = front * (1 - step(p.y, .058, .085)) * (1 - step(ax, .085, .108)) * step(p.y, -.15, -.12)
    skin = max(skin, step(ax, .117, .126) * .9)
    c = fur(p, mix=.55); c = c.lerp(hexa('643d2b'), .55 * step(p.y, .09, .19))          # russet crown
    s = SKIN.lerp(SKIN2, .55 * step(n.y, -.2, .8) + .3 * (noise.noise(p * 60) * .5 + .5))
    if p.z < -.05:
        if math.hypot((ax - .021), (p.y + .024) * 1.35) < .010: s = s * .12
        if abs(p.y - (-.088 + .35 * ax * ax / .08)) < .004 and ax < .06: s = s * .25
    return c.lerp(s, skin), (1 - skin) * (.55 + .3 * step(p.z, 0, .1))
paint(head, head_colour)

# ---- limbs
limb('upper_arm', [((0,-.2,0),(.2,.22,.2)), ((0,-.08,-.02),(.17,.3,.17)), ((0,-.02,.03),(.15,.36,.15)), ((0,.14,0),(.13,.24,.13))], 520, .9)
limb('forearm', [((0,-.2,0),(.13,.18,.13)), ((.01,-.09,0),(.17,.28,.16)), ((0,.05,0),(.13,.3,.12)), ((0,.2,0),(.085,.16,.08))], 520, 1.15)
limb('thigh', [((0,-.1,0),(.2,.2,.22)), ((0,.0,0),(.17,.26,.18)), ((0,.1,0),(.13,.16,.13))], 380, .8)
limb('shin', [((0,-.08,.01),(.13,.18,.14)), ((0,.08,0),(.09,.2,.09))], 320, .7)
limb("joint", [((0,0,0),(.2,.2,.2))], 260, .9)

# ---- right hand, folded for knuckle walking, and right foot
parts = [((0,.02,.03),(.105,.062,.11)), ((0,.018,.075),(.075,.062,.07)), ((-.056,-.004,.012),(.028,.03,.07),(0,.45,0)), ((-.063,-.02,-.018),(.024,.026,.042))]
for i, (l, w) in enumerate([(.92, .027), (1, .029), (.97, .028), (.85, .025)]):
    x = -.041 + i * .0275; parts += [((x,.016,-.04 * l),(w,.034,.07 * l)), ((x,-.004,-.072 * l),(w * 1.05,.05,.03)), ((x,-.026,-.052 * l),(w,.027,.048))]
def skin(p, n): return SKIN.lerp(SKIN2, .5 * step(n.y, -.3, .8) + .35 * (noise.noise(p * 70) * .5 + .5)), 0
paint(sculpt('hand', parts, .0042, 3, 1500), skin)
parts = [((0,0,.05),(.075,.055,.09)), ((0,.004,-.005),(.085,.05,.13)), ((-.05,-.006,-.02),(.03,.032,.085),(0,.55,0))]
for i in range(4): parts.append(((-.026 + i * .02, -.008, -.082 + i * i * .0035), (.021, .027, .06)))
paint(sculpt('foot', parts, .005, 3, 800), skin)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_yup=True, export_materials='NONE', export_vertex_color='ACTIVE', export_all_vertex_colors=False)
