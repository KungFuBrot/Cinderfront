"""The factory hall of the mind: a nave of steel, 24 m wide and 14 m high. It runs along x, the core hangs at x = -32 and looks along +x."""
import bpy, math, random
from mathutils import Vector
from forge import Part, M
from kit import node, ramp, math_, new_mat, area

SPAN, WIDE, HIGH, CORE = 4.4, 11., 13., Vector((-32, 0, 6.4))


def bay(seed):
    """one stretch of the left wall, 4.4 m long, seen from -y"""
    p, r = Part('bay'), random.Random(seed)
    p.box('char', (0, .75, HIGH / 2), (SPAN, .2, HIGH), 0)
    for i in range(3):
        z = .1
        while z < HIGH - .3:
            h, d = r.choice([.9, 1.4, 2.1]), r.random() * .16
            h = min(h, HIGH - z)
            p.box('wall', (-SPAN / 2 + .95 + i * 1.25, .6 - d / 2, z + h / 2), (1.2, .16 + d, h - .05), .02)
            if r.random() < .4:
                for k in range(5):
                    p.box('char', (-SPAN / 2 + .95 + i * 1.25, .5 - d, z + .2 + k * .09), (.8, .03, .045), .006)
            elif r.random() < .5:
                p.box('gun', (-SPAN / 2 + .95 + i * 1.25, .46 - d, z + h * .5), (.5, .14, h * .5), .015)
            z += h
    for x, w in ((-SPAN / 2, .5),):  # the pillar
        p.box('beam', (x, .1, HIGH / 2), (.12, .9, HIGH), .012)
        p.box('beam', (x, -.36, HIGH / 2), (w, .1, HIGH), .012)
        p.box('beam', (x, .5, HIGH / 2), (w, .1, HIGH), .012)
        for z in (1.2, 4.3, 5.6, 8.4, 11.2):
            p.box('beam', (x, .05, z), (w * .96, .78, .06), .008)
            p.bolts([(x + a, -.41, z + b) for a in (-.17, .17) for b in (-.14, .14)], .025, (0, -1, 0))
        p.hull('beam', [(x - .06, -.3, HIGH), (x + .06, -.3, HIGH), (x - .06, -2.6, HIGH), (x + .06, -2.6, HIGH), (x - .06, -.3, HIGH - 2.4), (x + .06, -.3, HIGH - 2.4)], .01)
        p.box('amber', (x, -.415, 1.05), (w, .012, .5), 0)
        for k in range(3):
            p.box('char', (x - .17 + k * .17, -.423, 1.05), (.07, .006, .62), 0, (0, .5, 0))
        p.box('lamp', (x, -.43, 2.9), (.07, .05, 1.3), .01)
        p.box('gun', (x, -.41, 2.9), (.16, .05, 1.5), .012)
    for z, R in ((3.5, .13), (3.85, .08), (9.3, .2), (9.75, .09), (10.0, .06)):  # pipes
        p.rod('gun' if R > .1 else 'beam', (-SPAN / 2, .28, z), (SPAN / 2, .28, z), R, n=22)
        for x in (-1.1, 1.1):
            p.turn('steel' if R < .1 else 'beam', (x, .28, z), (x + .12, .28, z), [(0, R * 1.35), (1, R * 1.35)], 22)
    for k in range(6):  # cables from pillar to pillar
        z, sag = 7.6 + k * .11, .5 + r.random() * .8
        p.cable('char' if k % 3 else 'red', [(-SPAN / 2, -.2 - k * .03, z), (-SPAN * .22, -.25, z - sag * .75), (SPAN * .1, -.25, z - sag), (SPAN * .3, -.25, z - sag * .6), (SPAN / 2, -.2 - k * .03, z)], .03 + r.random() * .03, step=5)
    p.box('beam', (0, -.55, 5.2), (SPAN, 1.7, .1), .01)  # gallery
    for q in (-1.38,):
        for z in (5.75, 6.25):
            p.rod('steel', (-SPAN / 2, q, z), (SPAN / 2, q, z), .025, n=10)
        for x in (-2.0, -.7, .7, 2.0):
            p.rod('beam', (x, q, 5.2), (x, q, 6.25), .025, n=10)
    p.box('lamp', (0, -1.2, 5.12), (2.4, .07, .05), .01)
    for x in (-1.1, .5, 1.6):  # cabinets
        h, d = 1.5 + r.random() * 1.2, .7 + r.random() * .4
        p.box('gun', (x, -d / 2 + .3, h / 2), (.95, d, h), .02)
        p.box('wall', (x, -d + .28, h * .55), (.8, .05, h * .7), .012)
        for k in range(6):
            p.box('char', (x, -d + .25, h * .3 + k * .06), (.6, .02, .03), .004)
        for k in range(4):
            p.box('small', (x - .3 + k * .09, -d + .245, h * .82), (.035, .02, .035), .004)
        p.cable('char', [(x, .1, h - .02), (x + .1, .1, h + .5), (x - .1, .2, 3.4)], .05)
    return p


def roof(seed):
    p, r = Part('roof'), random.Random(seed)
    for z in (HIGH - .25, HIGH - 1.55):
        p.box('beam', (0, 0, z), (.32, WIDE * 2, .16), .012)
    n = 16
    for k in range(n):
        y0, y1 = -WIDE + k * WIDE * 2 / n, -WIDE + (k + 1) * WIDE * 2 / n
        a, b = (HIGH - .3, HIGH - 1.5) if k % 2 else (HIGH - 1.5, HIGH - .3)
        p.rod('beam', (0, y0, a), (0, y1, b), .06, n=10)
    p.box('char', (0, 0, HIGH + .1), (SPAN, WIDE * 2, .1), 0)
    for y in (-6.6, -2.2, 2.2, 6.6):  # lamps along the hall
        p.box('gun', (0, y, HIGH - 2.05), (3.2, .5, .16), .02)
        p.box('lamp', (0, y, HIGH - 2.14), (3.0, .26, .04), .01)
        p.rod('steel', (-1, y, HIGH - 2), (-1, y, HIGH - 1.5), .02, n=8)
        p.rod('steel', (1, y, HIGH - 2), (1, y, HIGH - 1.5), .02, n=8)
    for y in (-4.4, 4.4):  # rail of the crane
        p.box('beam', (0, y, HIGH - 1.75), (SPAN, .22, .3), .012)
        p.cable('char', [(r.random() * 2 - 1, y + .4, HIGH - 1.6), (.4, y + .5, HIGH - 3.2 - r.random() * 2), (1.2, y + .2, HIGH - 1.6)], .05)
    for y, R in ((-8.6, .3), (-7.9, .16), (8.4, .3), (7.7, .16), (.5, .12)):
        p.rod('wall', (-SPAN / 2, y, HIGH - .9), (SPAN / 2, y, HIGH - .9), R, n=20)
        p.turn('beam', (.9, y, HIGH - .9), (1.05, y, HIGH - .9), [(0, R * 1.3), (1, R * 1.3)], 20)
    return p


def core():
    """-> {name: part}. Everything around the middle of the eye, which looks along +x"""
    ring = lambda n, f: [f(i / n * math.tau, i) for i in range(n)]
    P = lambda a, r, x: (x, math.cos(a) * r, math.sin(a) * r)
    out = {}
    p = out['frame'] = Part('frame')
    p.turn('char', (-1.6, 0, 0), (-1.2, 0, 0), [(0, 6.2), (1, 6.2)], 64)
    def outer(a, i):
        w = math.tau / 24 * .46
        p.hull('plate' if i % 3 else 'gun', [P(a + s * w, r, x) for s in (-1, 1) for r, x in ((4.6, .2), (4.9, .75), (5.7, .6), (6.1, -.3), (4.7, -.6))], .03, gap=.02)
        if i % 2:
            p.box('small', P(a, 5.3, .74), (.05, .12, .12), .01)
        if i % 4 == 0:
            p.hull('beam', [P(a + s * .05, r, x) for s in (-1, 1) for r, x in ((5.6, .5), (8.6, -.9), (8.6, -1.4), (5.6, -.6))], .02)
            p.cable('char', [P(a + .1, 5.8, .3), P(a + .13, 7, .6), P(a + .1, 8.6, -.8)], .1)
            p.cable('red', [P(a - .1, 5.8, .3), P(a - .15, 7.1, .5), P(a - .12, 8.6, -.8)], .05)
    ring(24, outer)
    q = out['wheel'] = Part('wheel')
    q.turn('steel', (-.1, 0, 0), (.32, 0, 0), [(0, 4.55), (.6, 4.55), (1, 4.45), (1, 4.3), (0, 4.25)], 96, ring=True)
    def tooth(a, i):
        w = math.tau / 36 * .36
        q.hull('gun', [P(a + s * w, r, x) for s in (-1, 1) for r, x in ((3.5, .55), (4.3, .35), (4.3, -.1), (3.4, .1))], .02)
        if i % 3 == 0:
            q.box('slit', P(a, 3.85, .53), (.04, .06, .06), .008)
    ring(36, tooth)
    b = out['iris'] = Part('iris')
    def blade(a, i):
        b.hull('plate', [P(a, 3.45, .25), P(a + .42, 3.45, .25), P(a + .95, 1.75, .62), P(a + .55, 1.62, .7), P(a, 3.45, .12), P(a + .42, 3.45, .1), P(a + .95, 1.75, .5), P(a + .55, 1.62, .55)], .015)
        b.bolts([P(a + .24, 3.1, .36)], .06, (1, 0, 0))
    ring(14, blade)
    e = out['eye'] = Part('eye')
    e.turn('gun', (.1, 0, 0), (.8, 0, 0), [(0, 1.75), (.8, 1.75), (1, 1.6), (1, 1.42), (.2, 1.36)], 64, ring=True)
    e.turn('core', (.2, 0, 0), (.42, 0, 0), [(0, 1.36), (1, 1.36), (1, 1.12), (0, 1.12)], 64, ring=True)
    e.turn('char', (.0, 0, 0), (.3, 0, 0), [(0, 1.2), (1, 1.2)], 64)
    def spoke(a, i):
        e.box('core', P(a, .82, .33), (.03, .05, .4) if 0 else (.03, .05, .05), .006)
        e.hull('gun', [P(a + s * .05, r, x) for s in (-1, 1) for r, x in ((.5, .6), (1.15, .42), (1.15, .3), (.5, .4))], .008)
    ring(24, spoke)
    e.turn('steel', (.3, 0, 0), (.75, 0, 0), [(0, .56), (.8, .56), (1, .5), (1, .44), (0, .42)], 48, ring=True)
    e.turn('core', (.3, 0, 0), (.66, 0, 0), [(0, .43), (.6, .43), (.85, .33), (1, .12)], 40)
    return out


def floor(mat):
    p = Part('floor')
    for i in range(-9, 8):
        for j in range(-3, 3):
            p.box('floor', (i * 4 + 2, j * 4 + 2, -.15), (3.985, 3.985, .3), .012)
    for s in (-1, 1):
        p.box('lamp', (-6, s * .98, -.004), (64, .035, .02), 0)
        for i in range(-16, 13):
            p.box('amber', (i * 2.2 + .55, s * 8.2, .002), (1.3, .12, .004), 0)
    return p


def wet():
    """old concrete, polished by feet, with puddles"""
    m, t, b = new_mat('floor')
    L = t.links.new
    pos = node(t, 'ShaderNodeNewGeometry').outputs['Position']
    big, mid, fine = (node(t, 'ShaderNodeTexNoise', Scale=s, Detail=d, Roughness=.6) for s, d in ((.35, 4.), (3., 8.), (40., 4.)))
    for n in (big, mid, fine):
        L(pos, n.inputs[0])
    pud = ramp(t, math_(t, 'ADD', math_(t, 'MULTIPLY', big.outputs[0], .8), math_(t, 'MULTIPLY', mid.outputs[0], .2)), .5, .56)
    c = node(t, 'ShaderNodeMix', data_type='RGBA')
    c.inputs[6].default_value, c.inputs[7].default_value = (.040, .038, .037, 1), (.011, .0105, .011, 1)
    L(pud, c.inputs[0])
    L(c.outputs[2], b.inputs['Base Color'])
    L(math_(t, 'ADD', math_(t, 'MULTIPLY', math_(t, 'SUBTRACT', 1, pud), ramp(t, mid.outputs[0], .3, .7, .22, .42)), .05), b.inputs['Roughness'])
    bp = node(t, 'ShaderNodeBump', Strength=.25, Distance=.01)
    L(math_(t, 'MULTIPLY', math_(t, 'SUBTRACT', 1, pud), math_(t, 'ADD', fine.outputs[0], mid.outputs[0])), bp.inputs['Height'])
    L(bp.outputs[0], b.inputs['Normal'])
    return m


def fog(col, at, size, density=.02):
    m = bpy.data.materials.new('fog')
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    v, o = node(t, 'ShaderNodeVolumePrincipled'), node(t, 'ShaderNodeOutputMaterial')
    v.inputs['Color'].default_value, v.inputs['Anisotropy'].default_value = (.8, .85, .9, 1), .35
    n = node(t, 'ShaderNodeTexNoise', Scale=.35, Detail=3.)
    t.links.new(node(t, 'ShaderNodeNewGeometry').outputs['Position'], n.inputs[0])
    t.links.new(ramp(t, n.outputs[0], .3, .7, density * .4, density * 1.6), v.inputs['Density'])
    t.links.new(v.outputs[0], o.inputs['Volume'])
    bpy.ops.mesh.primitive_cube_add(size=1, location=at)
    b = bpy.context.object
    b.scale = size
    b.data.materials.append(m)
    return b


def put(col, meshes, name, at=(0, 0, 0), turn=0.):
    out = []
    for me in meshes:
        if me:
            o = bpy.data.objects.new(name, me)
            o.location, o.rotation_euler = at, (0, 0, turn)
            col.objects.link(o)
            out.append(o)
    return out


def build(col):
    """-> objects that move: wheel, iris; the lamps [(x, light), ...], the light of the eye, the lights on its frame"""
    M['floor'] = wet()
    put(col, floor(None).bake(), 'floor')
    bays, roofs = [bay(i).bake() for i in range(3)], [roof(9).bake()]
    lamps = []
    for i in range(-7, 5):
        x = i * SPAN
        put(col, bays[i % 3], 'bay', (x, WIDE, 0))
        put(col, bays[(i + 1) % 3], 'bay', (x, -WIDE, 0), math.pi)
        put(col, roofs[0], 'roof', (x + SPAN / 2, 0, 0))
        if i % 2 == 0:
            for y in (-4.4, 4.4):
                l = area(col, (x + SPAN / 2, y, HIGH - 2.3), (x + SPAN / 2, y, 0), 3, 260, (.62, .8, 1), 'lamp', size_y=4)
                lamps.append((x + SPAN / 2, l))
    p = Part('back')
    p.box('char', (CORE.x - 2.2, 0, HIGH / 2), (.3, WIDE * 2, HIGH), 0)
    for s in (-1, 1):
        for k in range(5):
            p.cable('char', [(CORE.x - .5, s * (1 + k * .9), 1.6 - k * .05), (CORE.x + 1.5, s * (1.4 + k), .3), (CORE.x + 4 + k, s * (3 + k * 1.3), .12), (CORE.x + 9, s * (6 + k * .7), .1)], .13)
    p.hull('gun', [(CORE.x + x, y, z) for y in (-5, 5) for x, z in ((1.8, 0), (1.2, .7), (-2, 0), (-2, .7))], .04, cuts=[((0, y, 0), (0, 1, 0)) for y in (-2.5, 0, 2.5)], gap=.05)
    put(col, p.bake(), 'back')
    move, rims = {}, []
    for n, part in core().items():
        move[n] = put(col, part.bake(), n, CORE)
    for y, z, q in ((-6, 3.6, 260), (6, 3.6, 260), (0, 7.5, 160)):  # so that the wheel around the eye can be seen
        rims.append(area(col, CORE + Vector((5.5, y, z - 2)), CORE, 1.4, q, (.55, .75, 1), 'rim'))
    glow = area(col, CORE + Vector((1.1, 0, 0)), CORE + Vector((9, 0, -1.2)), 3.2, 2300, (.3, .6, 1), 'core', 'DISK')
    glow.data.volume_factor = .32  # not too much haze in front of the machinery
    return move, lamps, glow, rims
