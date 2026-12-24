"""Things the scenes of the film share: skies, smoke columns, explosions, buildings, trees, people far away."""
import bpy, math, os, random
import numpy as np
from mathutils import Vector
from cast import curve, curves_for
from forge import Part
from kit import node, ramp, math_, new_mat, light

TAU = math.tau


def value(t, keys, name=''):
    """a number in a node tree that changes over time: [(frame, value), ...], straight lines in between"""
    n = node(t, 'ShaderNodeValue')
    n.name = name or n.name
    for f, k in keys:
        n.outputs[0].default_value = k
        n.outputs[0].keyframe_insert('default_value', frame=f)
    a = t.animation_data.action
    for l in a.layers:
        for s in l.strips:
            for b in s.channelbags:
                for c in b.fcurves:
                    for q in c.keyframe_points:
                        q.interpolation = 'LINEAR'
    return n.outputs[0]


def sky(s, low, high, strength=1., stars=0., glow=None, reflect=1.):
    """colour at the horizon and above. glow: (colour, direction, how wide) a light behind the horizon"""
    t = s.world.node_tree
    t.nodes.clear()
    L = t.links.new
    d = node(t, 'ShaderNodeTexCoord').outputs['Generated']
    sep = node(t, 'ShaderNodeSeparateXYZ')
    L(d, sep.inputs[0])
    m = node(t, 'ShaderNodeMix', data_type='RGBA')
    m.inputs[6].default_value, m.inputs[7].default_value = (*low, 1), (*high, 1)
    L(math_(t, 'POWER', ramp(t, sep.outputs[2], 0, .7), .55), m.inputs[0])
    out = m.outputs[2]
    if glow:
        c, way, wide = glow
        v = node(t, 'ShaderNodeVectorMath', operation='DOT_PRODUCT')
        v.inputs[1].default_value = Vector(way).normalized()
        L(d, v.inputs[0])
        a = node(t, 'ShaderNodeMix', data_type='RGBA', blend_type='ADD')
        a.inputs[7].default_value = (*c, 1)
        L(math_(t, 'POWER', ramp(t, v.outputs['Value'], 1 - wide, 1), 2.), a.inputs[0])
        L(out, a.inputs[6])
        out = a.outputs[2]
    if stars:
        n = node(t, 'ShaderNodeTexVoronoi', Scale=170.)
        L(d, n.inputs[0])
        lot = node(t, 'ShaderNodeSeparateColor')  # every star draws its own brightness: many faint ones, a few that stand out
        L(n.outputs['Color'], lot.inputs[0])
        k = math_(t, 'MULTIPLY', math_(t, 'MULTIPLY', ramp(t, n.outputs['Distance'], .10, .02), ramp(t, sep.outputs[2], .02, .3)), stars)
        k = math_(t, 'MULTIPLY', k, math_(t, 'ADD', math_(t, 'POWER', lot.outputs[0], 7.), .04))
        a = node(t, 'ShaderNodeMix', data_type='RGBA', blend_type='ADD')
        a.inputs[7].default_value = (.8, .9, 1, 1)
        L(k, a.inputs[0])
        L(out, a.inputs[6])
        out = a.outputs[2]
    b, o = node(t, 'ShaderNodeBackground'), node(t, 'ShaderNodeOutputWorld')
    L(out, b.inputs[0])
    b.inputs[1].default_value = strength
    L(b.outputs[0], o.inputs[0])
    return t


def smoke(col, at, r, h, density=.5, tint=(.10, .09, .085), wind=(.35, 0), speed=1.6, glow=None, last=260, seed=0., spread=2.6, foot=0):
    """a column that rises and leans with the wind. It stands still as an object, only the noise in it climbs. glow: (colour, power) at the foot.
    foot: over this height it fades in, for a camera that looks down on it"""
    m = bpy.data.materials.new('smoke')
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    L = t.links.new
    p, sep = node(t, 'ShaderNodeTexCoord').outputs['Object'], node(t, 'ShaderNodeSeparateXYZ')
    L(p, sep.inputs[0])
    z = sep.outputs[2]
    zn = ramp(t, z, 0, h)
    mv = node(t, 'ShaderNodeMapping')
    L(p, mv.inputs[0])
    for f in (1, last):
        mv.inputs['Location'].default_value = (seed, seed * 1.7, -f / 24 * speed + seed)
        mv.inputs['Location'].keyframe_insert('default_value', frame=f)
    for q in t.animation_data.action.layers[0].strips[0].channelbags[0].fcurves:  # it climbs evenly from the first picture on
        for g in q.keyframe_points:
            g.interpolation = 'LINEAR'
    n1, n2 = node(t, 'ShaderNodeTexNoise', Scale=1.1 / r, Detail=6., Roughness=.62), node(t, 'ShaderNodeTexNoise', Scale=.35 / r, Detail=2.)
    L(mv.outputs[0], n1.inputs[0])
    L(mv.outputs[0], n2.inputs[0])
    bend = math_(t, 'MULTIPLY', math_(t, 'POWER', zn, 1.5), h)
    wob = lambda i: math_(t, 'MULTIPLY', math_(t, 'SUBTRACT', n2.outputs['Color'] if i > 5 else n2.outputs[0], .5), math_(t, 'MULTIPLY', zn, r * 3))
    x = math_(t, 'ADD', math_(t, 'SUBTRACT', sep.outputs[0], math_(t, 'MULTIPLY', bend, wind[0])), wob(0))
    y = math_(t, 'SUBTRACT', sep.outputs[1], math_(t, 'MULTIPLY', bend, wind[1]))
    d = math_(t, 'SQRT', math_(t, 'ADD', math_(t, 'MULTIPLY', x, x), math_(t, 'MULTIPLY', y, y)), 0)
    flame = glow and spread < 1  # a fire gets narrower towards its tip, smoke gets wider
    wide = math_(t, 'MULTIPLY', math_(t, 'SUBTRACT', 1.35, math_(t, 'MULTIPLY', zn, 1.3)) if flame
                 else math_(t, 'ADD', math_(t, 'MULTIPLY', math_(t, 'POWER', zn, .7), spread), 1), r)
    edge = math_(t, 'SUBTRACT', 1, math_(t, 'DIVIDE', d, wide))
    k = ramp(t, math_(t, 'ADD', edge, math_(t, 'MULTIPLY', math_(t, 'SUBTRACT', n1.outputs[0], .5), 3.4 if flame else 2.4)), .25 if flame else .12, .9 if flame else .6)
    if foot:
        k = math_(t, 'MULTIPLY', k, ramp(t, z, 0, foot))
    v, o = node(t, 'ShaderNodeVolumePrincipled'), node(t, 'ShaderNodeOutputMaterial')
    v.inputs['Color'].default_value, v.inputs['Anisotropy'].default_value = (*tint, 1), .2
    L(math_(t, 'MULTIPLY', math_(t, 'MULTIPLY', k, ramp(t, zn, 1, .55)), density), v.inputs['Density'])
    if glow:
        v.inputs['Emission Color'].default_value = (*glow[0], 1)
        L(math_(t, 'MULTIPLY', math_(t, 'MULTIPLY', k, math_(t, 'POWER', ramp(t, zn, 1. if flame else .5, 0), 1.2 if flame else 2.5)), glow[1]), v.inputs['Emission Strength'])
    L(v.outputs[0], o.inputs['Volume'])
    lean, w = max(abs(wind[0]), abs(wind[1])) * h, r * (2 + spread * 2)
    bpy.ops.mesh.primitive_cube_add(size=1)
    b = bpy.context.object
    for q in b.data.vertices:
        q.co = (q.co.x * (w + lean) + wind[0] * h / 2, q.co.y * (w + abs(wind[1]) * h) + wind[1] * h / 2, (q.co.z + .5) * h)
    b.location = at
    b.data.materials.append(m)
    return b


def blaze(col, at, w, h, turn, last, power=5., speed=2.1):
    """flames for a camera close by: thin sheets that face it, the tongues are drawn by noise that climbs. turn: direction of the camera"""
    for i, (k, l, off) in enumerate(((1, 1, 0), (1.15, .72, .09), (.8, .86, -.09))):
        m = bpy.data.materials.new('blaze')
        m.use_nodes = True
        m.surface_render_method = 'BLENDED'
        t = m.node_tree
        t.nodes.clear()
        L = t.links.new
        sep, c, wob = node(t, 'ShaderNodeSeparateXYZ'), node(t, 'ShaderNodeCombineXYZ'), node(t, 'ShaderNodeCombineXYZ')
        L(node(t, 'ShaderNodeTexCoord').outputs['Object'], sep.inputs[0])
        climb = value(t, [(1, i * 7.), (last, i * 7. - (last - 1) / 24 * speed)])
        u, v = math_(t, 'DIVIDE', sep.outputs[1], w * k), math_(t, 'DIVIDE', sep.outputs[2], h * l)
        for q, z in ((c, .42), (wob, .8)):
            L(sep.outputs[1], q.inputs[0])
            q.inputs[1].default_value = i * 3.7
            L(math_(t, 'MULTIPLY', math_(t, 'ADD', sep.outputs[2], climb), z), q.inputs[2])
        n1, n2 = node(t, 'ShaderNodeTexNoise', Scale=1.3 / w, Detail=1.), node(t, 'ShaderNodeTexNoise', Scale=2.6 / w, Detail=3., Roughness=.5)
        L(wob.outputs[0], n1.inputs[0])
        L(c.outputs[0], n2.inputs[0])
        side = math_(t, 'ABSOLUTE', math_(t, 'ADD', u, math_(t, 'MULTIPLY', math_(t, 'MULTIPLY', math_(t, 'SUBTRACT', n1.outputs[0], .5), 1.9), v)), 0)
        wide = math_(t, 'MULTIPLY', math_(t, 'ADD', math_(t, 'MULTIPLY', math_(t, 'POWER', math_(t, 'MAXIMUM', math_(t, 'SUBTRACT', 1, v), 0), .8), .6), .02), ramp(t, v, 0, .16, .62, 1))
        body = math_(t, 'ADD', math_(t, 'SUBTRACT', 1, math_(t, 'DIVIDE', side, wide)), math_(t, 'MULTIPLY', math_(t, 'SUBTRACT', n2.outputs[0], .5), ramp(t, v, 0, .8, .8, 4.2)))
        a = math_(t, 'MULTIPLY', math_(t, 'MULTIPLY', ramp(t, body, .02, .85), ramp(t, v, 1, .7)), math_(t, 'MULTIPLY', ramp(t, math_(t, 'ABSOLUTE', u, 0), 1, .8), ramp(t, v, 0, .05)))
        cr = node(t, 'ShaderNodeValToRGB')
        e = cr.color_ramp.elements
        e[0].position, e[0].color, e[1].position, e[1].color = 0, (.75, .035, .002, 1), 1, (1, .70, .30, 1)
        for x, y in ((.4, (1, .15, .012, 1)), (.75, (1, .40, .07, 1))):
            e.new(x).color = y
        L(a, cr.inputs[0])
        g, tr, add, o = node(t, 'ShaderNodeEmission'), node(t, 'ShaderNodeBsdfTransparent'), node(t, 'ShaderNodeAddShader'), node(t, 'ShaderNodeOutputMaterial')
        L(cr.outputs[0], g.inputs[0])
        L(math_(t, 'MULTIPLY', a, power * (1, .6, .6)[i]), g.inputs[1])
        L(g.outputs[0], add.inputs[0])
        L(tr.outputs[0], add.inputs[1])
        L(add.outputs[0], o.inputs[0])
        me = bpy.data.meshes.new('blaze')
        me.from_pydata([(0, -w * k, 0), (0, w * k, 0), (0, w * k, h * l), (0, -w * k, h * l)], [], [(0, 1, 2, 3)])
        me.materials.append(m)
        b = bpy.data.objects.new('blaze', me)
        b.location, b.rotation_euler = Vector(at) + Vector((math.cos(turn), math.sin(turn), 0)) * off, (0, 0, turn)
        b.visible_shadow = False
        col.objects.link(b)


def embers(col, at, last, n=30, seed=1, high=3.2):
    """sparks that rise out of a fire and drift away"""
    r, mat = random.Random(seed), light('ember', (1, .28, .04, 1), 26)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=.0065)
    o = bpy.context.object
    me = o.data
    me.materials.append(mat)
    bpy.data.objects.remove(o)
    for _ in range(n):
        o = bpy.data.objects.new('ember', me)
        col.objects.link(o)
        f, long, a, d, z = r.uniform(-40, last), r.uniform(28, 60), r.uniform(0, TAU), r.uniform(.2, .9), high * r.uniform(.5, 1)
        fr = [f + long * k / 6 for k in range(7)]
        fc = curves_for(o, 'ember')
        w = r.uniform(4, 8)
        for i, p in enumerate((lambda q: math.cos(a) * d * q * q + .06 * math.sin(q * w) + .3 * q * q, lambda q: math.sin(a) * d * q * q + .06 * math.cos(q * w), lambda q: .3 + z * q ** .8)):
            curve(fc, 'location', i, fr, [at[i] + p(k / 6) for k in range(7)])
        for i in range(3):
            curve(fc, 'scale', i, [f - .1, f, f + long * .7, f + long], [0, 1, .8, 0])


def burst(col, folder, at, start, k=1., glow=9., soot=6.):
    """one of the simulated explosions (blast.py ... burst) that begins in frame `start`"""
    v = bpy.data.volumes.new('burst')
    names = sorted(n for n in os.listdir(folder + '/data') if n.endswith('.vdb'))
    v.filepath = f'{folder}/data/{names[0]}'
    v.is_sequence, v.frame_duration, v.frame_start, v.frame_offset, v.sequence_mode = True, len(names), start, 0, 'CLIP'
    o = bpy.data.objects.new('burst', v)
    col.objects.link(o)
    o.location, o.scale = Vector(at) - Vector((4.5, 4.5, .2)) * k, (k, k, k)  # the simulated box is 9 m wide and starts at its corner
    if 'burst' not in bpy.data.materials:
        m = bpy.data.materials.new('burst')
        m.use_nodes = True
        t = m.node_tree
        t.nodes.clear()
        L = t.links.new
        den, fl = (node(t, 'ShaderNodeAttribute', attribute_name=n).outputs['Fac'] for n in ('density', 'flame'))
        n1 = node(t, 'ShaderNodeTexNoise', Scale=1.6, Detail=5., Roughness=.7)
        L(node(t, 'ShaderNodeNewGeometry').outputs['Position'], n1.inputs[0])
        rag = ramp(t, n1.outputs[0], .35, .65, .3, 1.6)
        p, out = node(t, 'ShaderNodeVolumePrincipled'), node(t, 'ShaderNodeOutputMaterial')
        p.inputs['Density Attribute'].default_value = ''
        p.inputs['Color'].default_value = (.13, .115, .105, 1)
        L(math_(t, 'MULTIPLY', math_(t, 'MULTIPLY', den, rag), soot), p.inputs['Density'])
        f = math_(t, 'MULTIPLY', fl, rag)
        cr = node(t, 'ShaderNodeValToRGB')
        e = cr.color_ramp.elements
        e[0].color, e[1].color = (.35, .012, .001, 1), (1, .46, .1, 1)
        e.new(.5).color = (1, .13, .01, 1)
        L(f, cr.inputs[0])
        L(cr.outputs[0], p.inputs['Emission Color'])
        L(math_(t, 'MULTIPLY', math_(t, 'POWER', f, 1.7), glow), p.inputs['Emission Strength'])
        L(p.outputs[0], out.inputs['Volume'])
    v.materials.append(bpy.data.materials['burst'])
    l = bpy.data.lights.new('burst', 'POINT')
    l.shadow_soft_size, l.color = .8 * k, (1, .42, .1)
    q = bpy.data.objects.new('burst.light', l)
    col.objects.link(q)
    q.location = Vector(at) + Vector((0, 0, 1.6 * k))
    for f, e in ((start, 0), (start + 2, 2600 * k * k), (start + 8, 900 * k * k), (start + 22, 120 * k * k), (start + 40, 0)):
        l.energy = e
        l.keyframe_insert('energy', frame=f)
    return o


def windows(name, warm=(1, .55, .2), cold=(.55, .75, 1), lit=.42, power=2.6, wall=(.03, .032, .036), size=(.9, 1.3), on=None):
    """walls full of windows, some of them lit. on: [(frame, 0..1)] the whole city goes on or off"""
    m, t, b = new_mat(name)
    L = t.links.new
    geo = node(t, 'ShaderNodeNewGeometry')
    pos, nor = node(t, 'ShaderNodeSeparateXYZ'), node(t, 'ShaderNodeSeparateXYZ')
    L(node(t, 'ShaderNodeTexCoord').outputs['Object'], pos.inputs[0])
    L(node(t, 'ShaderNodeTexCoord').outputs['Normal'], nor.inputs[0])
    side = math_(t, 'GREATER_THAN', math_(t, 'ABSOLUTE', nor.outputs[0], 0), .5)
    u = math_(t, 'ADD', math_(t, 'MULTIPLY', pos.outputs[1], side), math_(t, 'MULTIPLY', pos.outputs[0], math_(t, 'SUBTRACT', 1, side)))
    us, vs = math_(t, 'DIVIDE', u, size[0]), math_(t, 'DIVIDE', pos.outputs[2], size[1])
    fu, fv = math_(t, 'FRACT', us, 0), math_(t, 'FRACT', vs, 0)
    box = math_(t, 'MULTIPLY', math_(t, 'MULTIPLY', math_(t, 'GREATER_THAN', fu, .2), math_(t, 'LESS_THAN', fu, .8)),
                math_(t, 'MULTIPLY', math_(t, 'GREATER_THAN', fv, .25), math_(t, 'LESS_THAN', fv, .78)))
    cell = node(t, 'ShaderNodeCombineXYZ')
    L(math_(t, 'FLOOR', us, 0), cell.inputs[0])
    L(math_(t, 'FLOOR', vs, 0), cell.inputs[1])
    oi = node(t, 'ShaderNodeObjectInfo')
    L(math_(t, 'ADD', math_(t, 'MULTIPLY', oi.outputs['Random'], 97), side), cell.inputs[2])
    w = node(t, 'ShaderNodeTexWhiteNoise')
    L(cell.outputs[0], w.inputs[0])
    k = math_(t, 'MULTIPLY', box, math_(t, 'LESS_THAN', w.outputs['Value'], lit))
    if on:
        k = math_(t, 'MULTIPLY', k, value(t, on, 'on'))
    up = math_(t, 'LESS_THAN', math_(t, 'ABSOLUTE', nor.outputs[2], 0), .5)
    c = node(t, 'ShaderNodeMix', data_type='RGBA')
    c.inputs[6].default_value, c.inputs[7].default_value = (*warm, 1), (*cold, 1)
    ws = node(t, 'ShaderNodeSeparateColor')
    L(w.outputs['Color'], ws.inputs[0])
    L(math_(t, 'GREATER_THAN', ws.outputs[1], .72), c.inputs[0])
    L(c.outputs[2], b.inputs['Emission Color'])
    L(math_(t, 'MULTIPLY', math_(t, 'MULTIPLY', k, up), power), b.inputs['Emission Strength'])
    b.inputs['Base Color'].default_value = (*wall, 1)
    L(math_(t, 'SUBTRACT', .75, math_(t, 'MULTIPLY', box, .55)), b.inputs['Roughness'])
    return m


def rise(o, start, long, deep, r):
    """something grows out of the ground, a little too far, and settles"""
    z = o.location.z
    fr = np.arange(start, start + long + 1, 2, dtype=np.float32)
    k = (fr - start) / long
    v = 1 - np.exp(-5.5 * k) * np.cos(k * 7.5)
    fc = curves_for(o, 'rise')
    fr2 = np.concatenate([[start - 1], fr])
    curve(fc, 'location', 0, [start], [o.location.x])
    curve(fc, 'location', 1, [start], [o.location.y])
    curve(fc, 'location', 2, fr2, np.concatenate([[z - deep], z - deep * (1 - v)]))


def watcher(seed=0):
    """a person in a long coat, for backs and silhouettes"""
    r, p = random.Random(seed), Part('watcher')
    k, w = r.uniform(.93, 1.06), r.uniform(.9, 1.15)
    pts = lambda l: [(x * w, y * w, z * k) for x, y, z in l]
    p.hull('char', pts([(.1, .19, .72), (.13, .13, 1.3), (-.1, .19, 1.32), (-.16, .2, .7), (0, .23, 1.36), (.02, .1, 1.47)]), .03, both=True)
    p.hull('char', pts([(.12, .2, .74), (-.15, .22, .74), (.16, .24, .2), (-.24, .26, .16)]), .02, both=True)
    for s in (-1, 1):
        a = r.uniform(-.08, .2)
        p.cable('char', pts([(0, s * .22, 1.32), (.02 + a * .4, s * .3, 1.05), (.05 + a, s * .27, .76)]), .058)
        p.cable('char', pts([(0, s * .09, .3), (.02, s * .1, .12), (.05, s * .1, .03)]), .06)
        p.hull('char', pts([(.16, s * .06, 0), (.16, s * .14, 0), (-.08, s * .06, 0), (-.08, s * .14, 0), (-.06, s * .1, .12), (.08, s * .1, .08)]), .01)
    p.turn('char', (.0, 0, 1.45 * k), (.02, 0, 1.76 * k), [(0, .06), (.22, .065), (.35, .09), (.65, .108), (.88, .085), (1, .03)], 18)
    if r.random() < .5:  # a hat, a hood
        p.turn('char', (.01, 0, 1.64 * k), (.0, 0, 1.79 * k), [(0, .17), (.08, .17), (.1, .115), (.9, .1), (1, .08)], 20)
    if r.random() < .45:
        p.hull('char', pts([(-.12, .15, .85), (-.32, .13, .85), (-.12, .15, 1.36), (-.3, .12, 1.32)]), .03, both=True)
    return p


def tree(seed=0, h=6.):
    """dead: a trunk and what is left of the branches"""
    r, p = random.Random(seed), Part('tree')
    def grow(a, d, l, w, n):
        pts, q = [a], Vector(a)
        for _ in range(4):
            d = (d + Vector((r.gauss(0, .22), r.gauss(0, .22), r.gauss(.02, .12)))).normalized()
            q = q + d * l / 4
            pts.append(q.copy())
        for i in range(4):
            p.turn('char', pts[i], pts[i + 1], [(0, w * (1 - i * .17)), (1, w * (1 - (i + 1) * .17))], 7)
        if n:
            for _ in range(r.choice([2, 3, 3])):
                i = r.choice([2, 3, 4])
                grow(pts[i], (d + Vector((r.gauss(0, .8), r.gauss(0, .8), r.uniform(-.1, .5)))).normalized(), l * r.uniform(.45, .7), w * (1 - i * .17) * .75, n - 1)
    grow(Vector((0, 0, -.2)), Vector((r.gauss(0, .1), r.gauss(0, .1), 1)), h * .6, h * .032, 3)
    return p


def land(name='land', a=(.028, .022, .018), b=(.06, .045, .034), size=240, bumps=1.2, scale=14., cuts=200, flat=None, wet=0., dig=None):
    """rough ground. flat: function (x, y) -> 0..1, how much of the bumps stays. dig: function (x, y) -> how deep it is cut in"""
    from mathutils import noise
    n = cuts
    xs = np.linspace(-size / 2, size / 2, n + 1)
    v = []
    for y in xs:
        for x in xs:
            z = (noise.fractal(Vector((x / scale, y / scale, 3.1)), .9, 2.1, 5)) * bumps
            v.append((x, y, z * (flat(x, y) if flat else 1) - (dig(x, y) if dig else 0)))
    f = [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(n) for i in range(n)]
    me = bpy.data.meshes.new(name)
    me.from_pydata(v, [], f)
    me.polygons.foreach_set('use_smooth', [True] * len(f))
    m, t, bs = new_mat(name)
    L = t.links.new
    p = node(t, 'ShaderNodeNewGeometry').outputs['Position']
    big, mid, fine = (node(t, 'ShaderNodeTexNoise', Scale=s, Detail=d, Roughness=.65) for s, d in ((.25, 5.), (1.7, 8.), (14., 6.)))
    for q in (big, mid, fine):
        L(p, q.inputs[0])
    c = node(t, 'ShaderNodeMix', data_type='RGBA')
    c.inputs[6].default_value, c.inputs[7].default_value = (*a, 1), (*b, 1)
    L(ramp(t, math_(t, 'ADD', math_(t, 'MULTIPLY', big.outputs[0], .5), math_(t, 'MULTIPLY', mid.outputs[0], .5)), .38, .62), c.inputs[0])
    L(c.outputs[2], bs.inputs['Base Color'])
    if wet:
        L(ramp(t, big.outputs[0], .48, .56, .9, 1 - wet), bs.inputs['Roughness'])
    else:
        bs.inputs['Roughness'].default_value = .92
    bp = node(t, 'ShaderNodeBump', Strength=.8, Distance=.12)
    L(math_(t, 'ADD', mid.outputs[0], math_(t, 'MULTIPLY', fine.outputs[0], .35)), bp.inputs['Height'])
    L(bp.outputs[0], bs.inputs['Normal'])
    me.materials.append(m)
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    return o
