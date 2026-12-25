"""More chapters of the film: the ships leave, the mutants wake, the survivors build, and everybody fights. See story.py"""
import bpy, math, random
from mathutils import Vector
import folk, forge, hall, sentinel, stage
from cast import Figure, curve, curves_for, put
from forge import Part
from kit import area, camera, light, math_, metal, node, ramp
from shots import RED, ease, fly_camera, front, key, mix, volume
from stage import burst, land, rise, sky, smoke, tree, windows
import story
from story import flicker, look, obj, weld

TAU = math.tau


def beam(c, a, b, f, r=.03, mat='ray', hold=3):
    """a laser that burns for a few frames"""
    if 'rod' not in bpy.data.meshes:
        bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=1, depth=1)
        o = bpy.context.object
        o.data.name = 'rod'
        bpy.data.objects.remove(o)
    me = bpy.data.meshes.get('rod.' + mat)
    if not me:
        me = bpy.data.meshes['rod'].copy()
        me.name = 'rod.' + mat
        me.materials.append(forge.M[mat])
    o = bpy.data.objects.new('beam', me)
    c.objects.link(o)
    d = Vector(b) - Vector(a)
    o.location, o.rotation_euler = Vector(a) + d / 2, d.to_track_quat('Z', 'Y').to_euler()
    for g, k in ((f - 1, 0), (f - .5, 1), (f + hold - 1.5, .8), (f + hold - .5, 0)):  # between two pictures, or the motion blur smears it
        o.scale = (r * k, r * k, d.length * (k > 0))
        o.keyframe_insert('scale', frame=g)
    for q in o.animation_data.action.layers[0].strips[0].channelbags[0].fcurves:
        for p in q.keyframe_points:
            p.interpolation = 'CONSTANT'
    return o


def bolt(c, a, b, f, speed=70, mat='tracer', r=.035, long=1.2):
    """something bright that flies: a shell, a plasma round"""
    d = Vector(b) - Vector(a)
    n = max(1, d.length / speed * 24)
    o = beam(c, a, b, -99, r, mat)
    o.animation_data_clear()
    o.scale = (r, r, long)
    fc = curves_for(o, 'bolt')
    for i in range(3):
        curve(fc, 'location', i, [f, f + n], [a[i], b[i]])
    v = [r, r, long]
    for i in range(3):
        curve(fc, 'scale', i, [f - 1, f - .5, f, f + n, f + n + .5], [0, 0, v[i], v[i], 0])
    return f + n


def muzzle(c, at, f, power=700, col=(1, .55, .2)):
    l = area(c, at, Vector(at) + Vector((0, 0, 1)), .2, 0, col, 'flame')
    l.data.type = 'POINT'
    key(l, [(f - 1, 0, col), (f, power, col), (f + 2, power * .3, col), (f + 4, 0, col)])


# ---------- 4: forty ships ----------
def plume(mat):
    """the shape of a flame that points down: widest just under the nozzle, then a long thin tail"""
    me = bpy.data.meshes.get('plume.' + mat)
    if not me:
        p = Part('plume.' + mat)
        p.turn(mat, (0, 0, 0), (0, 0, -1), [(0, .8), (.1, 1), (.3, .82), (.6, .45), (.85, .17), (1, .02)], 24)
        me = next(x for x in p.bake() if x)
        me.name = 'plume.' + mat
    return me


def flame(name, col, power, soft):
    """glowing gas: solid at the nozzle, gone at the tip, and thin where one looks along its edge"""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.surface_render_method = 'BLENDED'
    t = m.node_tree
    t.nodes.clear()
    L = t.links.new
    sep, face = node(t, 'ShaderNodeSeparateXYZ'), node(t, 'ShaderNodeLayerWeight', Blend=.5)
    L(node(t, 'ShaderNodeTexCoord').outputs['Object'], sep.inputs[0])
    along = math_(t, 'POWER', ramp(t, sep.outputs[2], -1, -.02), 1.7)
    edge = math_(t, 'POWER', math_(t, 'SUBTRACT', 1, face.outputs['Facing']), soft)
    e, o = node(t, 'ShaderNodeEmission', Color=col), node(t, 'ShaderNodeOutputMaterial')
    L(math_(t, 'MULTIPLY', math_(t, 'MULTIPLY', along, edge), power), e.inputs['Strength'])
    a = node(t, 'ShaderNodeAddShader')  # light on top of what is behind, it hides nothing
    L(e.outputs[0], a.inputs[0])
    L(node(t, 'ShaderNodeBsdfTransparent').outputs[0], a.inputs[1])
    L(a.outputs[0], o.inputs[0])
    return m


def ships(s, c, last=200):
    r = random.Random(4)
    sky(s, (.05, .055, .085), (.004, .006, .016), 1., 2.6, ((.30, .16, .08), (-1, .1, .0), .3))
    land(a=(.02, .02, .022), b=(.045, .04, .038), size=420, bumps=.7, scale=26, cuts=160, wet=.55, flat=lambda x, y: 0 if abs(y) < 46 and -100 < x < 14 else 1)
    # the city they leave behind, already half dark
    for i in range(120):
        x, y = r.uniform(-215, -118), r.uniform(-150, 150)
        obj(c, r.choice(TOWERS), (x, y, 0), round(r.uniform(0, 4)) * math.pi / 2, r.uniform(.7, 1.25))
    D, F = Figure('e_dread', team=(.05, .12, .22)), Figure('e_frig', team=(.05, .12, .22))
    fleet = [(D, (-34, 4, 0), 8, 34, 5.2), (D, (-62, -26, 0), 46, 30, 5.0), (F, (-40, 30, 0), 26, 40, 5.4), (F, (-24, -20, 0), 70, 40, 4.8), (D, (-86, 34, 0), 20, 30, 5.2), (F, (-70, 10, 0), 90, 40, 5.0)]
    for i, (S, at, t0, pace, k) in enumerate(fleet):
        rig = S.rig('idle', i * 9, last)
        e = put(c, rig, at, .55 + r.uniform(-.3, .3), k)
        pad = Part('pad')
        pad.turn('wall', (0, 0, -.5), (0, 0, .35), [(0, 9), (.8, 9), (1, 8.4)], 40)
        for a in range(8):
            pad.box('beacon', (math.cos(a * TAU / 8) * 8.7, math.sin(a * TAU / 8) * 8.7, .5), (.3, .3, .3), .04)
        obj(c, pad.bake(), (at[0], at[1], 0))
        frames = list(range(0, last + 3, 4))
        h = [4.2 + (0 if f < t0 else .5 * (pace / 24) ** 1 * ((f - t0) / 24) ** 2 * 3.2 + ((f - t0) / 24) * .5) for f in frames]
        fc = curves_for(e, 'climb')
        curve(fc, 'location', 0, frames, [at[0] - max(0, q - 14) * .35 for q in h])
        curve(fc, 'location', 1, frames, [at[1]] * len(frames))
        curve(fc, 'location', 2, frames, h)
        curve(fc, 'rotation_euler', 0, frames, [0] * len(frames))
        curve(fc, 'rotation_euler', 1, frames, [-min(.42, max(0, q - 6) * .012) for q in h])
        curve(fc, 'rotation_euler', 2, frames, [e.rotation_euler.z] * len(frames))
        nx, ny, nz = (-.75, 1.26, .1) if S is D else (-.35, .62, .38)  # under the engines
        for sgn in (-1, 1):  # what holds it up
            jet = area(c, (0, 0, 0), (0, 0, -1), 3.2, 0, (.45, .7, 1), 'flame', 'DISK')
            jet.parent, jet.location, jet.rotation_euler = e, (nx, sgn * ny, nz - .08), (0, 0, 0)
            flicker(jet, last, 5200, 7600, (.45, .7, 1), i * 2 + sgn, 2)
            beat = [(f, r.uniform(.8, 1.15)) for f in range(1, last + 3, 2)]
            for mat, wide, long in (('jet', .16, 2.1), ('jetcore', .075, 1.2)):  # a blue flame with a white heart
                p = bpy.data.objects.new('plume', plume(mat))
                c.objects.link(p)
                p.visible_shadow = False
                p.parent, p.location = e, (nx, sgn * ny, nz)
                for f, w in beat:
                    p.scale = (wide * (.9 + w * .1), wide * (.9 + w * .1), long * w)
                    p.keyframe_insert('scale', frame=f)
        smoke(c, (at[0], at[1], .2), 5.5, 7, .16, (.5, .52, .56), (.2, .1), 3, None, last, i * 4, 2.6)
    # the fence, and everybody who has no ticket
    f = Part('fence')
    for i in range(-14, 15):
        f.rod('beam', (0, i * 1.7, 0), (0, i * 1.7, 3.0), .05, n=10)
        f.cable('beam', [(0, i * 1.7, 3.0), (-.18, i * 1.7, 3.2), (-.42, i * 1.7, 3.3)], .03)
        for k in range(5):
            f.rod('steel', (0, i * 1.7, .45 + k * .56), (0, i * 1.7 + 1.7, .45 + k * .56), .010, n=6)
        for k in range(7):
            f.rod('steel', (0, i * 1.7 + .24 * k, .1), (0, i * 1.7 + .24 * k, 2.95), .006, n=5)
    for k in range(3):
        f.cable('char', [(-.1 - k * .14, y * 2.4 - 24, 3.1 + k * .08 + (y % 2) * .06) for y in range(21)], .012, step=4)
    obj(c, f.bake(), (7.6, 0, 0))
    M = folk.cloth()
    grown = [folk.citizen(M, i, *x) for i, x in enumerate((('down', 'short', 'pack', False), ('pocket', 'hood', '', True), ('strap', 'long', 'pack', False), ('down', 'wool', 'case', False), ('point', 'short', '', False), ('pocket', 'knot', 'pack', True),
                                                          ('down', 'hood', 'case', False), ('strap', 'wool', 'pack', False), ('down', 'long', '', True), ('pocket', 'short', 'pack', False), ('point', 'hood', 'pack', False), ('down', 'knot', 'case', True)))]
    front_row = [folk.citizen(M, 20 + i, 'fence', h, g, False) for i, (h, g) in enumerate((('short', 'pack'), ('long', ''), ('wool', 'pack'), ('hood', '')))]
    small = [folk.citizen(M, 30 + i, 'down', h, g, False, n) for i, (h, g, n) in enumerate((('long', '', 5), ('wool', 'pack', 8), ('hood', '', 6)))]
    taken = []

    def stand(ms, x, y, k):
        taken.append((x, y))
        t, q, fr = math.pi + r.uniform(-.22, .22), r.uniform(13, 19), range(1, last + 12, 10)
        for o in obj(c, ms, (x, y, 0), t, k):
            curve(curves_for(o, 'sway'), 'rotation_euler', 1, fr, [.014 * math.sin(f / q + y) for f in fr])  # they shift their weight

    for i in range(11):
        stand(front_row[i % 4], 8.08, i * 2.6 - 13.2 + r.uniform(-.7, .7), r.uniform(.95, 1.05))
    for _ in range(2000):
        x, y = 8.6 + abs(r.gauss(0, 1.6)), r.uniform(-15, 15)
        if len(taken) > 72:
            break
        if x > 12.3 or (x > 10.2 and abs(y + .3) < 1.5) or any(math.hypot(x - a, y - b) < .72 for a, b in taken):
            continue
        n = len(taken)
        stand(grown[n % 12], x, y, r.uniform(.93, 1.05))
        if n % 6 == 0 and not any(math.hypot(x - a, y + .42 - b) < .4 for a, b in taken[:-1]):  # a child by the hand
            stand(small[n // 6 % 3], x + .05, y + .42, 1)
    for y in (-13, 12):  # lamps that go out later
        p = Part('mast')
        p.rod('beam', (0, 0, 0), (0, 0, 8), .09, n=12)
        p.box('gun', (-.4, 0, 8), (1, .5, .2), .03)
        p.box('white', (-.4, 0, 7.88), (.8, .4, .03), 0)
        obj(c, p.bake(), (9.5, y, 0))
        key(area(c, (9.1, y, 7.8), (7, y * .8, 0), .9, 420, (.8, .88, 1), 'lampe'), [(1, 420, (.8, .88, 1))])
    hall.fog(c, (-60, 0, 30), (360, 340, 66), .0042)
    volume(s, '8', 100, 240)
    look(s, c, last, lambda t: (mix((14.6, -.9, 1.42), (13.2, -.2, 1.62), ease(t)), mix((-30, 1, 7.5), (-34, 3, 25), ease(max(0, t * 1.15 - .1)))), 24, lambda f: .008)


TOWERS = []


def mats_ships():
    r = random.Random(9)
    forge.M.update(glass=windows('glass', lit=.2, power=1.8, size=(1.1, 1.8), on=[(1, 1), (110, 1), (112, .35), (116, .8), (120, 0), (400, 0)]),
                   beacon=light('beacon', (1, .03, .01, 1), 12), jet=flame('jet', (.16, .4, 1, 1), 9, 1.6), jetcore=flame('jetcore', (.7, .86, 1, 1), 22, 1.),
                   white=light('white', (.8, .9, 1, 1), 5))
    TOWERS.clear()
    for k in range(6):
        p, h, w = Part('tower'), r.uniform(24, 74), r.uniform(9, 14)
        p.hull('glass', [(x * w / 2, y * w / 2, z) for x in (-1, 1) for y in (-1, 1) for z in (0, h * .7)], .05)
        p.hull('glass', [(x * w * .36, y * w * .36, z) for x in (-1, 1) for y in (-1, 1) for z in (h * .7, h)], .05)
        TOWERS.append(p.bake()[0])


# ---------- 6: what drank from the river ----------
def swamp(c, last, r, deep=.55):
    forge_mat, t, b = __import__('kit').new_mat('swamp')
    from kit import node, ramp
    L = t.links.new
    mp = node(t, 'ShaderNodeMapping')
    L(node(t, 'ShaderNodeNewGeometry').outputs['Position'], mp.inputs[0])
    for f in (1, last):
        mp.inputs['Location'].default_value = (f * .003, f * .002, f * .02)
        mp.inputs['Location'].keyframe_insert('default_value', frame=f)
    n1, n2 = node(t, 'ShaderNodeTexNoise', Scale=.5, Detail=6., Distortion=1.4), node(t, 'ShaderNodeTexNoise', Scale=3.4, Detail=4.)
    L(mp.outputs[0], n1.inputs[0])
    L(mp.outputs[0], n2.inputs[0])
    b.inputs['Base Color'].default_value, b.inputs['Roughness'].default_value = (.008, .014, .004, 1), .07
    b.inputs['Emission Color'].default_value = (.28, .8, .05, 1)
    L(ramp(t, n1.outputs[0], .5, .72, .0, deep), b.inputs['Emission Strength'])
    bp = node(t, 'ShaderNodeBump', Strength=.22, Distance=.05)
    L(n2.outputs[0], bp.inputs['Height'])
    L(bp.outputs[0], b.inputs['Normal'])
    bpy.ops.mesh.primitive_plane_add(size=160, location=(0, 0, 0))
    bpy.context.object.data.materials.append(forge_mat)


def ripples(c, at, start, last, n=5, k=1.):
    """rings that run over the water"""
    for i in range(n):
        bpy.ops.mesh.primitive_torus_add(major_radius=1, minor_radius=.022, major_segments=72, minor_segments=6, location=(at[0], at[1], .0))
        o = bpy.context.object
        o.data.materials.append(forge.M['water'])
        for f, q in ((start + i * 9 - 1, 0), (start + i * 9, .15), (start + i * 9 + 46, 3.4 * k)):
            o.scale = (q, q, .5 if q else 0)
            o.keyframe_insert('scale', frame=f)
        o.scale = (3.6 * k, 3.6 * k, 0)
        o.keyframe_insert('scale', frame=start + i * 9 + 50)


def marsh(s, c, last, seed):
    r = random.Random(seed)
    sky(s, (.035, .055, .02), (.006, .012, .006), 1., 0, ((.10, .16, .03), (-1, .0, .1), .4))
    swamp(c, last, r)
    land(a=(.012, .013, .008), b=(.03, .03, .016), size=150, bumps=1.5, scale=9, cuts=190, wet=.7, dig=lambda x, y: .72 + (.5 if abs(y) < 5 and x > -14 else 0))
    for i in range(70):
        x, y = r.uniform(-58, 6), r.uniform(-32, 32)
        if abs(y) < 4.6 - x * .03 and x > -30:
            continue
        obj(c, story.TREES[i % len(story.TREES)], (x, y, -.5), r.uniform(0, TAU), r.uniform(.7, 1.5))
    for i in range(9):
        smoke(c, (r.uniform(-34, 2), r.uniform(-14, 14), 0), 3.2, 3.2, .16, (.20, .26, .10), (.3, .1), .5, None, last, i * 3, 1.5)
    hall.fog(c, (-20, 0, 9), (110, 90, 19), .028)
    volume(s, '8', 80, 70)
    key(area(c, (-26, 6, 15), (-4, 0, .5), 9, 3000, (.62, .95, .34), 'moon'), [(1, 3000, (.62, .95, .34))])
    key(area(c, (7, -7, 5), (-3, 0, 1), 3, 160, (.35, .5, .75), 'fill'), [(1, 160, (.35, .5, .75))])


def hand(s, c, last=108):
    """quiet water, and then it is not quiet"""
    marsh(s, c, last, 3)
    F = Figure('m_claw', wet=.75)
    e = put(c, F.rig('idle', 0, last), (-2.4, .2, -1.5), .25, 1.75)
    up = 46
    fr = [0, up, up + 5, up + 22, up + 34, last + 2]
    fc = curves_for(e, 'surface')
    for i, v in enumerate(([-2.4] * 4 + [-2.1, -1.3], [.2] * 6, [-1.75, -1.7, -.95, -.72, -.22, -.12])):
        curve(fc, 'location', i, fr, v)
    curve(fc, 'rotation_euler', 1, fr, [-.55, -.55, -.35, -.2, .1, .05])
    curve(fc, 'rotation_euler', 2, fr, [.25] * 6)
    ripples(c, (-2.2, .2), 12, last, 3, .6)
    ripples(c, (-2.2, .2), up - 6, last, 8, 1.3)
    g = area(c, (-1.7, .1, .15), (-2.3, .2, 1), .7, 0, (.4, 1, .1), 'river')
    key(g, [(1, 6, (.4, 1, .1)), (up - 10, 12, (.4, 1, .1)), (up + 8, 26, (.4, 1, .1)), (last, 18, (.4, 1, .1))])
    look(s, c, last, lambda t: (mix((3.4, -.75, .42), (1.75, -.5, .52), ease(t)), mix((-2.4, .1, .12), (-2.0, .15, .55), ease(t * 1.4 - .3))), 42,
         focus=lambda f: 5.1 - 1.4 * ease(f / last), fstop=2.4)


def pack(s, c, last=130):
    """they come out of the fog, and behind them stands what they are afraid of"""
    marsh(s, c, last, 6)
    r = random.Random(2)
    B, A, C, D, M = Figure('m_brute', wet=.7), Figure('m_acid', wet=.8), Figure('m_claw', wet=.7), Figure('m_deep', wet=.85), Figure('m_col', wet=.7)
    who = [(B, 'walk', (-13, .3), 1.25, 5.2), (C, 'run', (-10.5, -2.2), 1.3, 7.6), (C, 'run', (-12.5, 2.4), 1.25, 7.8), (A, 'walk', (-14.5, -3.3), 1.35, 4.8),
           (C, 'run', (-17, -.9), 1.3, 7.8), (B, 'walk', (-19, 3.6), 1.2, 5.0), (A, 'walk', (-18.5, 5.2), 1.3, 4.6), (C, 'run', (-20, -4.6), 1.3, 8.0), (M, 'walk', (-25, -6.8), 1.25, 5.2), (B, 'walk', (-24, 1.4), 1.25, 5.4)]
    for i, (F, clip, (x, y), k, way) in enumerate(who):
        put(c, F.rig(clip, i * 13 % 60, last, .92), (x, y, -.28), r.uniform(-.08, .08), k, (x + way, y * .86, -.28), (1, last))
        if i < 5:
            ripples(c, (x + way * .5, y * .92), 10 + i * 9, last, 4, .8)
    e = put(c, D.rig('idle', 0, last), (-33, -1.0, -9), 0, 2.5)
    fr = [0, 34, last - 22, last + 2]
    fc = curves_for(e, 'rise')
    for i, v in enumerate(([-33, -33, -30, -29.6], [-1.0] * 4, [-9.5, -9.2, -1.2, -.7])):
        curve(fc, 'location', i, fr, v)
    key(area(c, (-44, -2, 14), (-28, 0, 7), 10, 4600, (.7, 1, .4), 'moon2'), [(1, 4600, (.7, 1, .4))])
    look(s, c, last, lambda t: (mix((4.4, -1.1, .62), (.9, -.45, 1.0), ease(t)), mix((-12, 0, 1.4), (-14, -.2, 4.0), ease(t * 1.2 - .2))), 32, lambda f: .012 + .02 * max(0, (f - 50) / 80),
         focus=lambda f: 12 + 3 * f / last, fstop=4)


def mats_swamp():
    from kit import new_mat
    story.mats_poison()
    m, t, b = new_mat('water')
    b.inputs['Base Color'].default_value, b.inputs['Roughness'].default_value = (.02, .04, .008, 1), .05
    b.inputs['Emission Color'].default_value, b.inputs['Emission Strength'].default_value = (.35, .9, .08, 1), .16
    forge.M['water'] = m


# ---------- 7: out of what is left ----------
def shed(c, door):
    """a workshop in half an aeroplane: ribs, tin, tools, lamps. The gate is at x = 6"""
    r, p = random.Random(7), Part('shed')
    for i in range(12):
        x = -14 + i * 1.8
        pts = [(x, math.cos(a) * 6.2, max(0, math.sin(a) * 6.6)) for a in [q / 12 * math.pi for q in range(13)]]
        p.cable('beam', pts, .11, step=3)
        for q in range(12):
            a, b = pts[q], pts[q + 1]
            if r.random() < .93:
                m = Vector(a).lerp(Vector(b), .5)
                p.box(r.choice(['wall', 'wall', 'rusty', 'beam']), (x + .9, m.y * 1.02, m.z * 1.02), (1.76, .05, (Vector(b) - Vector(a)).length + .06), .01, (math.atan2(b[1] - a[1], a[2] - b[2]) + math.pi, 0, 0))
    for i in range(60):  # benches, crates, drums, parts of machines
        side, x = r.choice([-1, 1]), r.uniform(-13, 4.6)
        y, k = side * r.uniform(3.7, 5.2), r.uniform(.25, .7)
        if r.random() < .4:
            p.turn(r.choice(['red', 'wall', 'rusty']), (x, y, 0), (x, y, .9), [(0, .3), (.33, .3), (.35, .32), (.37, .3), (.64, .3), (.66, .32), (.68, .3), (1, .3)], 20)
        else:
            p.box(r.choice(['rusty', 'beam', 'gun', 'amber']), (x, y, k / 2 + r.choice([0, 0, .7])), (k * 1.3, k, k), .02, (0, 0, r.uniform(-.4, .4)))
    for side in (-1, 1):
        p.box('rusty', (-3, side * 4.4, .95), (9, .9, .08), .01)
        for i in range(40):
            p.rod(r.choice(['steel', 'gun', 'red']), (-7.4 + i * .23, side * 5.35, 1.7 + r.random() * .5), (-7.4 + i * .23 + r.uniform(-.1, .1), side * 5.4, 1.4 + r.random() * .2), r.uniform(.015, .04), n=8)
    for i in range(9):
        x = -12 + i * 2
        p.cable('char', [(x, -4, 5.0), (x + .4, -1, 4.2), (x + .2, 2, 4.3), (x, 4.4, 4.9)], .03)
        p.turn('gun', (x + .3, -.4, 4.15), (x + .3, -.4, 3.9), [(0, .05), (.4, .08), (1, .3)], 18)
        p.box('bulb', (x + .3, -.4, 3.9), (.16, .16, .1), .03)
        if i % 2 == 0:
            key(area(c, (x + .3, -.4, 3.85), (x + .3, -.4, 0), .3, 85, (1, .62, .28), 'lampe', 'DISK'), [(1, 85, (1, .62, .28))])
    for q in (-1, 1):
        p.box('wall', (6.2, q * 5.0, 3), (.3, 3.2, 6.4), .03)
    p.box('wall', (6.2, 0, 5.6), (.3, 7, 1.8), .03)
    p.text('paint', 'KEEP OUT', (6.38, 0, 5.4), .7, (1, 0, 0))
    obj(c, p.bake())
    g = Part('gate')
    for k in range(9):
        g.box('rusty' if k % 3 else 'wall', (0, 0, .24 + k * .49), (.10, 6.8, .46), .015)
    o = obj(c, g.bake(), (6.0, 0, 0))
    if door:
        a, b = door
        fc = curves_for(o, 'door')
        curve(fc, 'location', 0, [0], [6.0])
        curve(fc, 'location', 1, [0], [0])
        curve(fc, 'location', 2, [a, (a + b) / 2, b], [0, 1.9, 4.6])


def ground(c, wet=.5):
    m = hall.wet()
    bpy.ops.mesh.primitive_plane_add(size=120, location=(0, 0, 0))
    bpy.context.object.data.materials.append(m)


def spanner(s, c, last=108):
    """sparks, hands, old parts and new ones"""
    sky(s, (.02, .02, .025), (.004, .004, .006), 1.)
    ground(c)
    shed(c, None)
    T, W, G, B = Figure('s_tank'), Figure('s_worker'), Figure('s_gun'), Figure('s_burn')
    put(c, T.rig('idle', 0, last), (-1.6, .5, 0), -.5, 1.75)
    put(c, W.rig('work', 0, last), (1.35, -1.25, 0), 2.35, 1.25)
    put(c, B.rig('work', 30, last), (-3.4, -2.3, 0), 1.2, 1.25)
    put(c, W.rig('work', 50, last), (-4.9, 1.9, 0), -.8, 1.22)
    put(c, G.rig('idle', 20, last), (-7.2, -1.8, 0), .3, 1.22)
    weld(c, (.72, -.55, 1.12), 3, last, 420)
    weld(c, (-3.0, -1.3, 1.5), 8, last, 260)
    weld(c, (-9, 2, 1.2), 11, last, 420)
    key(area(c, (3.2, 3.6, 3.4), (-.4, -.4, .9), 1.2, 75, (1, .58, .26), 'warm'), [(1, 75, (1, .58, .26))])
    key(area(c, (4.4, -4.2, 2.6), (0, -.6, 1), 1.0, 46, (.45, .62, 1), 'cold'), [(1, 46, (.45, .62, 1))])
    hall.fog(c, (-3, 0, 3.4), (24, 14, 7), .012)
    volume(s, '8', 72, 26)
    look(s, c, last, lambda t: (mix((3.5, -4.3, .95), (2.0, -4.2, 1.2), ease(t)), mix((.5, -.7, 1.15), (.1, -.5, 1.4), ease(t))), 34, focus=lambda f: 4.2, fstop=2.2)


def bertha(s, c, last=130):
    """the gate goes up, and something with everybody's guns on it comes out"""
    sky(s, (.10, .055, .03), (.012, .012, .02), .9, .8, ((.45, .20, .08), (1, .2, .04), .3))
    ground(c)
    shed(c, (14, 62))
    F, G, B, W, H = Figure('s_fort'), Figure('s_gun'), Figure('s_burn'), Figure('s_walk'), Figure('s_worker')
    put(c, F.rig('walk', 0, last, .5), (-5.2, 0, 0), 0, 1.5, (3.6, 0, 0), (34, last))
    for i, (S, x, y, k) in enumerate(((G, -.5, -2.9, 1.25), (B, -2.6, 3.1, 1.25), (G, -4.6, -3.2, 1.22), (H, -1.0, 2.75, 1.2), (G, -7.4, 3.0, 1.22))):
        put(c, S.rig('walk', i * 17, last), (x, y, 0), 0, k, (x + 8.2, y * 1.12, 0), (24, last))
    key(area(c, (-11, 0, 4.4), (4, 0, 1), 4, 2600, (1, .62, .3), 'inside'), [(1, 2600, (1, .62, .3))])
    for q in (-1, 1):  # its headlights
        l = bpy.data.lights.new('head', 'SPOT')
        l.energy, l.color, l.spot_size, l.spot_blend, l.shadow_soft_size, l.volume_factor = 0, (1, .82, .58), .62, .5, .08, .3
        o = bpy.data.objects.new('head', l)
        c.objects.link(o)
        fc = curves_for(o, 'head')  # straight lines like the tank itself: a light that lags behind ends up inside of it
        for i, v in enumerate(([-1.45, -1.45, 7.35], [q, q, q], [1.8, 1.8, 1.8])):
            curve(fc, 'location', i, [1, 34, last], v)
        o.rotation_euler = (Vector((1, q * -.03, -.12))).to_track_quat('-Z', 'Y').to_euler()
        for f, e in ((1, 0), (28, 0), (29, 700), (31, 90), (34, 900), (last, 600)):
            l.energy = e
            l.keyframe_insert('energy', frame=f)
    key(area(c, (17, 7, 6), (3, 0, 1.5), 5, 520, (1, .5, .24), 'dusk'), [(1, 520, (1, .5, .24))])
    key(area(c, (13, -9, 4), (3, 0, 1.5), 4, 260, (.4, .55, 1), 'cold'), [(1, 260, (.4, .55, 1))])
    r = random.Random(3)
    for q in (-1, 1):
        smoke(c, (6.4, q * 3.2, 0), .5, 4.2, .12, (.5, .45, .4), (.3, q * .1), 2.2, None, last, q * 3, 1.6)
    hall.fog(c, (4, 0, 4), (36, 26, 8.4), .022)
    volume(s, '8', 80, 34)
    look(s, c, last, lambda t: (mix((13.4, -2.9, .72), (12.2, -1.7, 1.05), ease(t)), mix((5, 0, 1.6), (3.4, 0, 2.5), ease(t))), 27, lambda f: .004 + .016 * ease((f - 40) / 50))


def mats_shed():
    forge.M.update(rusty=metal('rusty', (.10, .038, .018, 1), .35, .75, .9, 2, .4), bulb=light('bulb', (1, .6, .25, 1), 16))


# ---------- 8: four answers ----------
def field(s, c, last, seed, warm=(.5, .2, .07), fogd=.010, n=5, wide=60, above=False):
    """the plain where they meet: craters, wrecks, smoke on the horizon, fires. above: seen from high up, so the fires have to light the ground"""
    r = random.Random(seed)
    sky(s, (.20, .085, .035), (.014, .014, .022), .9, 0, (warm, (-.4, 1, .05), .4))
    ground = land(a=(.022, .016, .012), b=(.06, .04, .028), size=260, bumps=1.1, scale=12, cuts=240, wet=.35, flat=lambda x, y: .32 if abs(x) < 34 and abs(y) < 16 else 1)
    v = ground.data.vertices
    low = lambda x, y: min(v[(j + b) * 241 + i + a].co.z for i, j in [(int((x + 130) / 260 * 240), int((y + 130) / 260 * 240))] for a in (0, 1) for b in (0, 1))

    def shine(x, y, z, size, power, i):
        l = area(c, (x, y, z), (x, y, 0), size, 0, (1, .36, .08), 'flame', 'DISK')
        l.data.use_shadow, l.data.volume_factor = False, 0  # it lights one half of the smoke only, with a straight edge
        flicker(l, last, power * .6, power * 1.4, (1, .36, .08), i, 3)

    for i in range(n):
        x, y = r.uniform(-wide, wide), r.uniform(24, 60)
        smoke(c, (x, y, low(x, y) - .6), r.uniform(1.6, 3), r.uniform(26, 44), .3, (.06, .05, .045), (.4, .05), 4, ((1, .25, .04), .8), last, i * 3, 2.8, 3.5 if above else 0)
        if above:
            shine(x, y, low(x, y) + 5, 5, 5000, i + 20)
    for i in range(12):
        x, y = r.uniform(-28, 28), r.uniform(5, 24)
        smoke(c, (x, y, low(x, y) - .1), .7, 4.6, .25, (.08, .05, .04), (.3, .05), 3, ((1, .26, .03), 9), last, i, .7, .5 if above else 0)
        if above:
            shine(x, y, low(x, y) + 1.8, 1.4, 500, i)
        flicker(area(c, (x, y, 1.4), (x, y, 5), .8, 0, (1, .36, .08), 'flame', 'DISK'), last, 160, 420, (1, .36, .08), i, 3)
    p = Part('junk')
    for i in range(150):
        x, y, k = r.uniform(-34, 34), r.gauss(4, 9), r.random() ** 2.5 * .6 + .05
        z = low(x, y) - .12 * k  # sunk into the ground, wherever that is
        p.hull(r.choice(['wall', 'char', 'beam']), [(x + r.uniform(-k, k), y + r.uniform(-k, k), z + r.uniform(-.2, .8) * k) for _ in range(9)], .006)
    obj(c, p.bake())
    hall.fog(c, (0, 12, 11), (150, 110, 23), fogd)
    volume(s, '8', 90, 110)
    key(area(c, (-30, 44, 20), (0, 0, 1), 16, 15000, (1, .5, .2), 'sunset'), [(1, 15000, (1, .5, .2))])
    key(area(c, (18, -18, 11), (0, 0, 1), 8, 1300, (.4, .55, .9), 'cold'), [(1, 1300, (.4, .55, .9))])
    return r


def army(c, F, clip, spots, ang, last, k=1.3, way=0., speed=1., seed=0, z=0.):
    """a crowd out of three rigs, so that not everybody moves alike"""
    r = random.Random(seed)
    rigs = [F.rig(clip, i * 31 % 90, last, speed) for i in range(3)]
    d = Vector((math.cos(ang), math.sin(ang), 0)) * way
    for i, (x, y) in enumerate(spots):
        put(c, rigs[i % 3], (x, y, z), ang + r.uniform(-.08, .08), k * r.uniform(.96, 1.04), (x + d.x, y + d.y, z), (1, last))


def war_robots(s, c, last=84):
    r = field(s, c, last, 1)
    ms = sentinel.meshes()
    rigs = []
    for i in range(3):
        R = sentinel.Rig(f'w{i}', ms if i == 0 else sentinel.coarse(ms, .35))
        for f in range(-1, last + 3):
            p = sentinel.walk(f * 1.95 / 24 + i * .37, .8, .2)
            p['armR'], p['foreR'], p['torso'] = (None, (-.06, -.98, .1)), (None, (0, -.62, 0)), (None, (0, .02, .16))
            R.set(p, f)
        rigs.append(R)
    spots = [(-9 - i // 9 * 2.6 + r.uniform(-.3, .3), (i % 9 - 3) * 1.75 + r.uniform(-.2, .2)) for i in range(45)]
    way = last * 1.95 / 24 * .8
    for i, (x, y) in enumerate(spots):
        put(c, rigs[0 if i < 9 else 1 + i % 2].col, (x, y, 0), 0, 1, (x + way, y, 0), (1, last))
    T = Figure('r_tri')
    for x, y in ((-15, 12.5), (-19, -8), (-24, 6)):
        put(c, T.rig('walk', x * 3 % 50, last), (x, y, 0), 0, 2.3, (x + way * 1.1, y, 0), (1, last))
    front([(1, 99)])
    for i in range(30):
        f, (x, y) = r.randint(4, last), spots[r.randrange(18)]
        a = (x + f * way / last + .95, y - .3, 1.35)
        beam(c, a, (34, y + r.uniform(-5, 5), r.uniform(.2, 2.4)), f, .022, 'ray', 4)
        muzzle(c, a, f, 60, RED)
    for f, x, y, k in ((14, 1.5, 6.5, 1.0), (38, -3, 9.5, 1.25), (60, 4.5, 1.8, .9)):
        burst(c, story.WORK + '/burst2', (x, y, 0), f, k)
    look(s, c, last, lambda t: (mix((8.6, -5.4, 1.0), (7.2, -6.6, 1.25), t), mix((-7, 1.5, 1.5), (-4.4, 1.2, 1.5), t)), 30, lambda f: .03 * max(math.exp(-(f - q) / 6) if f >= q else 0 for q in (14, 38, 60)) + .006)


def war_guns(s, c, last=84):
    r = field(s, c, last, 2)
    T, G, B, W = Figure('s_tank'), Figure('s_gun'), Figure('s_burn'), Figure('s_walk')
    for i, (x, y) in enumerate(((5, 1.2), (8.5, 6.8), (11, -4.5), (14, 11))):
        put(c, T.rig('siege', i * 23, last), (x, y, 0), math.pi, 1.7)
        for f in range(10 + i * 9, last, 34):
            a = (x - 2.9, y, 4.7)
            muzzle(c, a, f, 2600)
            bolt(c, a, (x - 34, y, 34), f, 120, 'tracer', .08, 2.6)
    army(c, G, 'fire', [(r.uniform(2.5, 9), y) for y in (-6.4, -3.4, -1.6, 3.4, 4.6, 8.8, 9.9, 12)], math.pi, last, 1.3, seed=1)
    army(c, B, 'fire', [(3.4, -4.6), (2.6, 6.0)], math.pi, last, 1.3, seed=2)
    put(c, W.rig('walk', 0, last), (15, 1.5, 0), math.pi, 1.7, (9.5, 2.2, 0), (1, last))
    for i in range(46):
        f, y = r.randint(2, last), r.uniform(-6, 12)
        bolt(c, (3, y, 1.35), (-30, y + r.uniform(-5, 5), r.uniform(.3, 1.8)), f, 95, 'tracer', .02, 1.1)
    for i in range(12):
        beam(c, (-34, r.uniform(-6, 12), 1.4), (r.uniform(2, 9), r.uniform(-6, 12), r.uniform(.1, 1.6)), r.randint(4, last), .022, 'ray', 4)
    for f, x, y, k in ((22, -5, 4, .95), (50, .6, 3.4, .9), (66, 10, 10, 1.1)):  # not too close: the grid of the smoke would show
        burst(c, story.WORK + '/burst2', (x, y, 0), f, k)
    look(s, c, last, lambda t: (mix((-2.6, -7.0, .85), (-1.4, -7.4, 1.15), t), mix((6.4, 1.4, 1.5), (6.2, 1.8, 1.5), t)), 28, lambda f: .035 * max(math.exp(-(f - q) / 5) if f >= q else 0 for q in (10, 22, 44, 50, 66, 78)) + .006)


def war_beasts(s, c, last=80):
    r = field(s, c, last, 3, (.35, .30, .06))
    C, A, B, M, K = Figure('m_claw', wet=.7), Figure('m_acid', wet=.8), Figure('m_brute', wet=.7), Figure('m_col', wet=.6), Figure('m_shell', wet=.6)
    army(c, C, 'run', [(-11 - i % 4 * 2.2 + r.uniform(-.6, .6), (i // 4 - 2.5) * 2.1 + r.uniform(-.4, .4)) for i in range(24)], 0, last, 1.35, 10.5, 1.15, 1)
    army(c, B, 'walk', [(-13, -.4), (-16, 5.6), (-17, -5.2)], 0, last, 1.35, 8.2, 1.3, 2)
    army(c, M, 'run', [(-15.5, 2.6), (-20, -2.4)], 0, last, 1.45, 11.5, 1.0, 3)
    army(c, K, 'run', [(-14, 8.2), (-15, -7.6)], 0, last, 1.4, 9.5, 1.0, 4)
    for i in range(26):
        f, y = r.randint(2, last), r.uniform(-6, 9)
        bolt(c, (16, y, 1.6), (-26, y + r.uniform(-5, 5), r.uniform(.2, 1.4)), f, 95, 'tracer', .022, 1.2)
    for f, x, y, k in ((10, -7, 5.6, 1.0), (30, -2.6, -4.4, .95), (54, .8, 4.4, .9)):
        burst(c, story.WORK + '/burst2', (x, y, 0), f, k)
    key(area(c, (-24, 0, 6), (-6, 0, 1), 8, 2600, (.6, 1, .25), 'river'), [(1, 2600, (.6, 1, .25))])
    look(s, c, last, lambda t: (mix((3.4, -1.7, .55), (4.4, -1.2, .7), t), mix((-9, .4, 1.4), (-5, .6, 1.3), t)), 26, lambda f: .02 + .035 * max(math.exp(-(f - q) / 5) if f >= q else 0 for q in (10, 30, 54)))


def war_sky(s, c, last=96):
    """the ones who left are coming back"""
    r = field(s, c, last, 4, (.45, .22, .10))
    D, F, G, W = Figure('e_dread', team=(.05, .12, .22)), Figure('e_frig', team=(.05, .12, .22)), Figure('e_guard', team=(.05, .12, .22)), Figure('e_wing', team=(.05, .12, .22))
    fleet = ((D, -16, 34, 25, 5.6), (F, 16, 46, 31, 4.6), (F, -40, 52, 36, 4.6), (D, 44, 70, 40, 5.6))
    for i, (S, x, y, z, k) in enumerate(fleet):
        put(c, S.rig('idle', i * 20, last), (x, y, z + 7), -1.35 + i * .1, k, (x + 2.5, y - 9, z - 1.5), (1, last))
    for i in range(5):
        put(c, W.rig('walk', i * 9, last), (-26 + i * 9, 40 + i % 2 * 6, 17 + i % 3 * 3), -1.2, 1.7, (-14 + i * 9, -14, 11 + i % 3 * 2), (1, last))
    pod = Part('pod')
    pod.turn('white2', (0, 0, 0), (0, 0, 2.6), [(0, .5), (.12, .8), (.7, .72), (.92, .4), (1, .1)], 28)
    for a in range(3):
        pod.hull('gun', [(math.cos(a * 2.09 + q) * w, math.sin(a * 2.09 + q) * w, z) for q in (-.1, .1) for w, z in ((.7, .3), (1.15, 0), (.7, 1.3))], .02)
    pod.turn('jet', (0, 0, -.1), (0, 0, .02), [(0, .4), (1, .4)], 20)
    pm = pod.bake()
    pods = ((22, 3.2, 4.5), (31, -3.4, 7.5), (40, 7.6, 9), (50, -8, 5.2), (60, 1.4, 11), (70, 11, 5.5), (76, -2.5, 3.4))
    for i, (f, x, y) in enumerate(pods):
        for o in [obj(c, m) for m in pm if m]:
            fc = curves_for(o, 'drop')
            for q, v in enumerate(([x - 13, x, x], [y + 19, y, y], [44, .05, .05])):
                curve(fc, 'location', q, [f - 15, f, last + 2], v)
            curve(fc, 'rotation_euler', 0, [f - 15, f, f + .1], [-.34, -.34, 0])
            curve(fc, 'rotation_euler', 1, [f - 15, f, f + .1], [.25, .25, 0])
        burst(c, story.WORK + '/burst2', (x, y, 0), f, .62, 7, 5)
        muzzle(c, (x, y, 1.5), f, 1800, (.6, .8, 1))
        if f < 64:
            e = put(c, G.rig('walk', i * 11, last), (x, y, -9), -1.5, 1.32)
            fc = curves_for(e, 'step')
            curve(fc, 'location', 0, [0, last + 2], [x, x + .4])
            curve(fc, 'location', 1, [f + 7, last + 2], [y - .6, y - .6 - (last - f - 5) * .062])
            curve(fc, 'location', 2, [f + 6, f + 7], [-9, 0])
    for i in range(10):
        f, x, (_, X, Y, Z, k) = r.randint(40, last), r.uniform(-9, 11), fleet[(0, 1, 0, 1, 2)[i % 5]]
        q = (f - 1) / (last - 1)  # out of the belly of a ship, wherever that is by now
        at = (X + 2.5 * q + .18 * k, Y - 9 * q - .8 * k, Z + 7 - 8.5 * q + .45 * k)
        x, y = x + r.uniform(-6, 6), r.uniform(1, 16)
        while any(abs(x / (y + 8) - X / (Y + 8)) < .13 for _, X, Y in pods):  # they do not shoot at their own people
            x += .3
        beam(c, at, (x, y, 0), f, .06, 'plasma', 4)
    look(s, c, last, lambda t: (mix((1.2, -8.6, 1.05), (.6, -7.6, 1.2), t), mix((0, 14, 12.5), (0, 8, 3.4), ease(t * 1.25))), 24, lambda f: .035 * max(math.exp(-(f - q) / 5) if f >= q else 0 for q in (22, 31, 40, 50, 60, 70, 76)) + .006)


def war_all(s, c, last=120):
    """from above: all four of them, and one light too many"""
    r = field(s, c, last, 5, n=7, fogd=.006, above=True)
    ms = sentinel.coarse(sentinel.meshes(), .16)
    R = sentinel.Rig('w', ms)
    for f in range(-1, last + 3):
        R.set({**sentinel.walk(f * 1.95 / 24, .8, .2), 'armR': (None, (-.06, -.98, .1)), 'foreR': (None, (0, -.62, 0))}, f)
    front([(1, 99)])
    for i in range(110):
        x, y = -26 - i // 14 * 2.3 + r.uniform(-.5, .5), (i % 14 - 6.5) * 2.0 + r.uniform(-.4, .4)
        put(c, R.col, (x, y, 0), 0, 1.15, (x + last * .065 * 1.1, y, 0), (1, last))
    G, T, H = Figure('s_gun'), Figure('s_tank'), Figure('s_fort')
    army(c, G, 'fire', [(24 + i // 11 * 2.2 + r.uniform(-.5, .5), (i % 11 - 5) * 2.4 + r.uniform(-.5, .5)) for i in range(33)], math.pi, last, 1.35, 1.5, seed=5)
    army(c, T, 'siege', [(29, -11), (29, -3), (29, 5), (29, 13)], math.pi, last, 1.7, .01, seed=6)
    put(c, H.rig('fire', 0, last), (25, 1, 0), math.pi, 1.5, (21, 1, 0), (1, last))
    C, M, D = Figure('m_claw', wet=.7), Figure('m_col', wet=.6), Figure('m_deep', wet=.8)
    army(c, C, 'run', [((i % 12 - 5.5) * 2.2 + r.uniform(-.6, .6), 34 - i // 12 * 2.2 + r.uniform(-.6, .6)) for i in range(48)], -math.pi / 2, last, 1.4, 19, 1.1, 7)
    army(c, M, 'run', [(-7, 31), (6, 33), (13, 30)], -math.pi / 2, last, 1.5, 17, 1.0, 8)
    put(c, D.rig('walk', 0, last), (0, 40, 0), -math.pi / 2, 2.0, (0, 27, 0), (1, last))
    E, W, F = Figure('e_guard', team=(.05, .12, .22)), Figure('e_dread', team=(.05, .12, .22)), Figure('e_tank', team=(.05, .12, .22))
    army(c, E, 'fire', [((i % 10 - 4.5) * 2.2 + r.uniform(-.4, .4), -22 - i // 10 * 2.4) for i in range(30)], math.pi / 2, last, 1.35, 2.5, seed=9)
    army(c, F, 'fire', [(-9, -25), (0, -26), (9, -25)], math.pi / 2, last, 1.8, 2, seed=10)
    put(c, W.rig('idle', 0, last), (-20, -22, 19), .5, 4.0, (-10, -17, 17), (1, last))
    side = {'ray': lambda: (-16 + r.uniform(-4, 2), r.uniform(-13, 13), 1.4), 'tracer': lambda: (23, r.uniform(-13, 13), 1.6), 'plasma': lambda: (r.uniform(-11, 11), -20, 1.5)}
    key(area(c, (6, -34, 30), (0, 6, 0), 22, 26000, (1, .62, .34), 'fill'), [(1, 26000, (1, .62, .34))])
    for i in range(330):
        m = r.choice(['ray', 'ray', 'tracer', 'tracer', 'plasma'])
        a, b, f = side[m](), (r.gauss(0, 8), r.gauss(3, 8), r.uniform(.2, 1.8)), r.randint(1, last)
        if m == 'ray':
            beam(c, a, b, f, .045, m, 5)
        else:
            bolt(c, a, b, f, 62, m, .055 if m == 'tracer' else .08, 1.8)
    for i in range(13):
        f = 3 + i * 7
        burst(c, story.WORK + '/burst2', (r.gauss(0, 9), r.gauss(2, 8), 0), f, r.uniform(1.4, 2.3))
    # and at the end somebody turns the light on for good
    sun = area(c, (-60, 75, 12), (0, 0, 2), 26, 0, (1, .9, .75), 'dawn', 'DISK')
    key(sun, [(1, 0, (1, .9, .75)), (last - 24, 0, (1, .9, .75)), (last - 20, 260000, (1, .95, .85)), (last, 900000, (1, .95, .88))])
    bg = next(n for n in s.world.node_tree.nodes if n.type == 'BACKGROUND')
    for f, k in ((1, .9), (last - 24, .9), (last - 19, 7), (last, 30)):
        bg.inputs[1].default_value = k
        bg.inputs[1].keyframe_insert('default_value', frame=f)
    look(s, c, last, lambda t: (mix((27, -32, 14), (13, -39, 19), ease(t)), mix((0, 1, 1), (-1, 6, 1.5), ease(t))), 25, lambda f: .012 + .1 * max(0, (f - last + 24) / 24))


def mats_war():
    forge.M.update(ray=light('ray', (1, .03, .008, 1), 34), tracer=light('tracer', (1, .5, .14, 1), 30), plasma=light('plasma', (.25, .55, 1, 1), 34),
                   jet=light('jet', (.35, .6, 1, 1), 22), white2=metal('white2', (.55, .57, .6, 1), .2, .35, .4, 3, .3))


SHOTS = {
    'ships': (ships, 200, 12, mats_ships), 'hand': (hand, 108, 16, mats_swamp), 'pack': (pack, 130, 12, mats_swamp),
    'spanner': (spanner, 108, 14, mats_shed), 'bertha': (bertha, 130, 12, mats_shed), 'robots': (war_robots, 84, 12, mats_war), 'guns': (war_guns, 84, 12, mats_war),
    'beasts': (war_beasts, 80, 12, mats_war), 'sky': (war_sky, 96, 12, mats_war), 'all': (war_all, 120, 12, mats_war),
}
