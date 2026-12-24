"""The chapters of the film around the trial scene (shots.py). Every function builds one shot.

blender -b --factory-startup -P tools/cgi/story.py -- <work folder> <shot> [first last step width samples]
Needs <work>/models (export.mjs), <work>/burst (blast.py ... burst). Frames that exist already are skipped."""
import bpy, math, os, pathlib, random, sys, time
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent) if '__file__' in globals() else 'C:/Education/GitHub/Cinderfront/tools/cgi')
from mathutils import Vector
import cast, folk, forge, hall, kit, sentinel, stage
from cast import Figure, curve, curves_for, put
from forge import Part
from kit import area, camera, finish, fresh, light, metal
from shots import RED, curves, ease, fly_camera, front, key, mix, volume
from stage import blaze, burst, embers, land, rise, sky, smoke, tree, watcher, windows

WORK = None
TAU = math.tau


def look(s, c, last, path, lens, shake=lambda f: 0, focus=None, fstop=2.8):
    s.camera = camera(c, (0, 0, 0), (1, 0, 0), lens, 5 if focus else None, fstop)
    fly_camera(s.camera, last, path, shake, focus)


def obj(c, me, at=(0, 0, 0), turn=0., k=1., name='o'):
    out = []
    for m in (me if isinstance(me, (list, tuple)) else [me]):
        if m:
            o = bpy.data.objects.new(name, m)
            o.location, o.rotation_euler, o.scale = at, (0, 0, turn), (k, k, k) if isinstance(k, (int, float)) else k
            c.objects.link(o)
            out.append(o)
    return out[0] if len(out) == 1 else out


def flicker(l, last, a, b, col, seed=0, step=2, start=1):
    r = random.Random(seed)
    key(l, [(f, r.uniform(a, b), col) for f in range(start, last + step + 1, step)])


# ---------- 1: a fire, and everything that came of it ----------
def fire(s, c, last=250):
    r = random.Random(12)
    env = sky(s, (.05, .035, .05), (.006, .009, .022), 1., 2.2, ((.35, .13, .05), (-1, .25, .02), .28))
    bg = next(n for n in env.nodes if n.type == 'BACKGROUND')
    for f, k in ((1, .55), (60, .6), (84, 1.5), (104, .45), (128, 1.5), (150, .45), (172, 1.4), (200, .45), (last, .4)):  # days and nights fly by
        bg.inputs[1].default_value = k
        bg.inputs[1].keyframe_insert('default_value', frame=f)
    land(a=(.035, .032, .02), b=(.075, .062, .038), size=420, bumps=1.6, scale=30, cuts=260, flat=lambda x, y: min(1, max(0, (math.hypot(x, y) - 14) / 60)))
    # the fire and four who sit around it
    logs = Part('logs')
    for i in range(6):
        a = i / 6 * TAU + .2
        logs.rod('char', (math.cos(a) * .5, math.sin(a) * .5, .04), (math.cos(a + .5) * -.05, math.sin(a + .5) * -.05, .4), .055, n=8)
    for i in range(11):
        a = i / 11 * TAU
        logs.hull('beam', [(math.cos(a) * .75 + r.uniform(-.13, .13), math.sin(a) * .75 + r.uniform(-.13, .13), max(0, r.uniform(-.1, .2))) for _ in range(9)], .02)
    obj(c, logs.bake())
    blaze(c, (0, 0, .06), .52, 1.65, .12, last)
    embers(c, (0, 0, 0), last)
    glow = light('glow', (1, .16, .015, 1), 5)
    M, g = folk.mats(), random.Random(8)  # not r: the city below depends on it
    obj(c, folk.melt('coals', [[(g.uniform(-.24, .24), g.uniform(-.24, .24), .03, g.uniform(.03, .06))] for _ in range(26)], glow, .014, .02, .03))
    smoke(c, (0, 0, 1.2), .4, 9, .16, (.12, .10, .09), (.3, .1), 1.4, None, last, 5, 2.4)
    fl = area(c, (0, 0, .55), (0, 0, 9), .5, 0, (1, .36, .08), 'fire', 'DISK')
    fl.data.type = 'POINT'
    q = random.Random(3)
    key(fl, [(f, q.uniform(95, 170) * (1 + 11 * ease((f - 110) / 90)), (1, .36, .08)) for f in range(1, last + 4, 2)])
    for i in range(16):  # streets full of light
        a, d = i * 2.4, 34 + i * 5.2
        l = area(c, (math.cos(a) * d, math.sin(a) * d, 5), (math.cos(a) * d, math.sin(a) * d, 60), 26, 0, (1, .52, .2), 'soft')
        key(l, [(1, 0, (1, .52, .2)), (120 + i * 2, 0, (1, .52, .2)), (185 + i * 2, 5200, (1, .52, .2))])
    moon = bpy.data.objects.new('moon', bpy.data.lights.new('moon', 'SUN'))
    moon.data.energy, moon.data.color, moon.data.angle = .5, (.42, .58, 1), .03
    moon.rotation_euler = (.7, -.5, .9)
    c.objects.link(moon)
    for i, (a, d, pose, hair, beard, k) in enumerate(((.62, 1.7, 'legs', 'long', False, 1), (1.75, 1.75, 'knees', 'knot', False, .95), (2.9, 1.6, 'kneel', 'long', False, .72), (3.55, 1.75, 'legs', 'long', True, 1.04),
                                                      (4.45, 2.1, 'stand', 'long', True, 1.02), (5.35, 1.75, 'kneel', 'knot', False, 1))):
        for o in obj(c, folk.person(M, pose, i, hair, beard), (math.cos(a) * d, math.sin(a) * d, 0), a + math.pi, k):
            curve(curves_for(o, 'sway'), 'rotation_euler', 1, range(1, last + 12, 10), [.018 * math.sin(f / (15 + i) + i * 2) for f in range(1, last + 12, 10)])  # nobody sits quite still
    # huts, houses, towers: each age a ring further out and a storey higher
    ages = []
    p = Part('hut')
    p.hull('beam', [(x, y, z) for x in (-1.6, 1.6) for y in (-1.3, 1.3) for z in (0, 1.7)], .03)
    p.hull('char', [(x, y, 1.6) for x in (-1.9, 1.9) for y in (-1.7, 1.7)] + [(x, 0, 3.1) for x in (-1.9, 1.9)], .03)
    p.box('home', (1.62, .3, .95), (.03, .5, .55), 0)
    ages.append(('hut', [p.bake()[0]], 15, 46, 34, 60, 3.4, 26))
    forge.M['home'] = light('home', (1, .46, .12, 1), 3.2)
    l = []
    for k in range(4):
        p, h = Part('house'), r.uniform(5, 9)
        w, d = r.uniform(5, 8), r.uniform(5, 7)
        p.hull('brick', [(x * w / 2, y * d / 2, z) for x in (-1, 1) for y in (-1, 1) for z in (0, h)], .04)
        p.hull('char', [(x * (w / 2 + .3), y * (d / 2 + .3), h) for x in (-1, 1) for y in (-1, 1)] + [(x * w / 2, 0, h + 2.6) for x in (-1, 1)], .04)
        if k % 2:
            p.turn('wall', (w * .3, d * .2, 0), (w * .3, d * .2, h + 9), [(0, .9), (.96, .6), (.97, .72), (1, .72)], 14)
        l.append(p.bake()[0])
    ages.append(('house', l, 30, 95, 78, 66, 9, 40))
    l = []
    for k in range(7):
        p, h = Part('tower'), r.uniform(26, 78)
        w, z = r.uniform(9, 15), 0
        for q in range(r.choice([1, 2, 3])):
            t = h * r.uniform(.45, .62) if z == 0 else (h - z) * r.uniform(.5, 1)
            p.hull('glass', [(x * w / 2, y * w / 2 * r.choice([.8, 1]), v) for x in (-1, 1) for y in (-1, 1) for v in (z, z + t)], .06)
            z += t
            w *= r.uniform(.6, .85)
        p.rod('steel', (0, 0, z), (0, 0, z + r.uniform(4, 14)), .18, n=8)
        p.box('beacon', (0, 0, z + 4), (.5, .5, .5), .05)
        l.append(p.bake()[0])
    ages.append(('tower', l, 62, 190, 128, 96, 100, 190))
    for name, ms, near, far, t0, long, deep, n in ages:
        spots = []
        for _ in range(n * 30):
            a, d = r.uniform(0, TAU), near + (far - near) * r.random() ** .7
            q = (math.cos(a) * d, math.sin(a) * d)
            gap = {'hut': 5, 'house': 10, 'tower': 17}[name]
            if all(math.hypot(q[0] - x, q[1] - y) > gap for x, y in spots) and not (q[0] > 0 and abs(q[1] - q[0] * .074) < 6 + q[0] * .13):  # a lane for the camera
                spots.append(q)
            if len(spots) >= n:
                break
        for x, y in spots:
            o = obj(c, r.choice(ms), (x, y, 0), round(r.uniform(0, 4)) * math.pi / 2 + (r.uniform(-.3, .3) if name != 'tower' else 0), r.uniform(.85, 1.2), name)
            rise(o, t0 + (math.hypot(x, y) - near) / (far - near) * long * .55 + r.uniform(0, 14), 26 if name != 'tower' else 40, max(v.co.z for v in o.data.vertices) * o.scale.z + 2, r)
    # the sun races across the sky
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    sun.data.angle = .02
    c.objects.link(sun)
    for i, (a, b) in enumerate(((66, 104), (108, 150), (152, 196))):
        for k in range(9):
            f, q = a + (b - a) * k / 8, k / 8
            sun.rotation_euler = (math.radians(-78 + 156 * q), math.radians(28), .5)
            sun.keyframe_insert('rotation_euler', frame=f)
            sun.data.energy = 6.5 * math.sin(q * math.pi) ** .7
            sun.data.color = mix((1, .42, .16), (1, .9, .78), math.sin(q * math.pi))
            sun.data.keyframe_insert('energy', frame=f)
            sun.data.keyframe_insert('color', frame=f)
    hall.fog(c, (0, 0, 40), (420, 420, 82), .0034)
    volume(s, '8', 80, 330)
    look(s, c, last, lambda t: (mix(mix((6.2, 1.1, 1.15), (15, 1.6, 2.2), ease(t * 2.6)), (122, 9, 46), ease(max(0, t - .24) / .76)), mix((0, 0, .85), (-30, 0, 21), ease(max(0, t - .24) / .76))), 27)


def mats_fire():
    forge.M.update(home=light('home', (1, .46, .12, 1), 3.2), brick=windows('brick', lit=.3, power=1.5, wall=(.07, .036, .025), size=(1.15, 1.9)),
                   glass=windows('glass', lit=.33, power=1.9, size=(1.0, 1.7)), beacon=light('beacon', (1, .03, .01, 1), 14))


# ---------- 2: hands for the mind ----------
def robot_arm(c, at, turn, seed, last, reach=(1.6, .0, 1.9)):
    """a welding arm that hangs from the ceiling rail: shoulder, elbow, torch"""
    r = random.Random(seed)
    a, b, w = Part('arm1'), Part('arm2'), Part('arm3')
    a.turn('gun', (0, 0, .25), (0, 0, -.1), [(0, .3), (.5, .34), (1, .26)], 28)
    a.hull('amber', [(x, y, z) for x in (-.11, .11) for y in (-.15, .15) for z in (-.1, -1.35)], .03, cuts=[((0, 0, -.7), (0, 0, 1))], gap=.03)
    a.piston((.17, 0, -.1), (.17, 0, -1.2), .045)
    a.cable('char', [(-.15, .1, .1), (-.3, .1, -.7), (-.12, .12, -1.35)], .035)
    b.turn('gun', (0, -.2, 0), (0, .2, 0), [(0, .16), (.2, .19), (.8, .19), (1, .16)], 26)
    b.hull('amber', [(x, y, z) for x in (-.08, .08) for y in (-.1, .1) for z in (0, -1.05)], .025)
    b.cable('red', [(-.1, .08, 0), (-.2, .1, -.5), (-.06, .06, -1.05)], .02)
    w.turn('gun', (0, -.12, 0), (0, .12, 0), [(0, .1), (.3, .125), (.7, .125), (1, .1)], 22)
    w.turn('steel', (0, 0, 0), (0, 0, -.42), [(0, .07), (.5, .06), (.6, .04), (1, .015)], 18)
    o1, o2, o3 = obj(c, a.bake(), at, turn), obj(c, b.bake(), (0, 0, -1.4)), obj(c, w.bake(), (0, 0, -1.1))
    o2.parent, o3.parent = o1, o2
    f, now = 1, None
    while f < last + 14:
        k, q, p, z = r.uniform(-.5, -.15), r.uniform(.5, 1.05), r.uniform(-.6, .1), turn + r.uniform(-.25, .25)
        for g in (f, f + r.randint(9, 20)):
            for o, e in ((o1, (0, k, z)), (o2, (0, q, 0)), (o3, (0, p, 0))):
                o.rotation_euler = e
                o.keyframe_insert('rotation_euler', frame=g)
        f = g + 7
    return o3


def weld(c, at, seed, last, power=90):
    """blue-white flicker and falling sparks"""
    r = random.Random(seed)
    l = area(c, at, Vector(at) + Vector((0, 0, 1)), .05, 0, (.6, .78, 1), 'weld')
    l.data.type = 'POINT'
    keys, f = [], 1
    while f < last + 6:
        on = r.randint(5, 16)
        for g in range(f, f + on):
            keys.append((g, r.uniform(.25, 1) * power, (.6, .78, 1)))
        keys.append((f + on, 0, (.6, .78, 1)))
        f += on + r.randint(4, 14)
        keys.append((f - 1, 0, (.6, .78, 1)))
    key(l, keys)
    me = bpy.data.meshes.get('drop') or make_drop()
    for i in range(46):
        o = bpy.data.objects.new('drop', me)
        c.objects.link(o)
        v, t0, life = Vector((r.gauss(0, 1.3), r.gauss(0, 1.3), r.uniform(-.5, 2.6))), r.uniform(1, last), r.randint(10, 20)
        for g in range(0, life + 1, 2):
            t = g / 24
            o.location = Vector(at) + v * t + Vector((0, 0, -4.9 * t * t))
            o.location.z = max(.02, o.location.z)
            k = .0065 * (1 - g / life) * (g > 0)
            o.scale = (k, k, k * 3)
            o.keyframe_insert('location', frame=t0 + g)
            o.keyframe_insert('scale', frame=t0 + g)
        o.scale = (0, 0, 0)
        o.keyframe_insert('scale', frame=t0 - .5)


def make_drop():
    bpy.ops.mesh.primitive_uv_sphere_add(segments=6, ring_count=4, radius=1)
    b = bpy.context.object
    me = b.data
    me.name = 'drop'
    me.materials.append(light('drop', (1, .45, .12, 1), 40))
    bpy.data.objects.remove(b)
    return me


def line(s, c, last=200):
    """the assembly line: from a bare spine to something that opens its eyes"""
    ms = sentinel.meshes()
    forge.M['floor'] = hall.wet()
    obj(c, hall.floor(None).bake())
    bays, roof = [hall.bay(i).bake() for i in range(3)], hall.roof(9).bake()
    for i in range(-4, 6):
        obj(c, bays[i % 3], (i * 4.4, 5.6, 0))
        obj(c, roof, (i * 4.4 + 2.2, -4, 0))
    rail = Part('rail')
    rail.box('beam', (0, 0, 3.62), (44, .3, .2), .02)
    rail.box('lamp', (0, .0, 3.50), (44, .05, .02), 0)
    for i in range(-20, 21):
        rail.box('gun', (i, 0, 3.76), (.1, .5, .14), .01)
    obj(c, rail.bake())
    order = ['hip', 'torso', 'legL', 'legR', 'shinL', 'shinR', 'footL', 'footR', 'armL', 'foreL', 'armR', 'foreR', 'head']
    for i in range(9):  # the further along the line, the more there is of him
        x, n = -9.2 + i * 2.35, [1, 2, 4, 6, 8, 10, 12, 13, 13][i]
        R = sentinel.Rig(f'made{i}', {k: ms[k] for k in ms})
        R.set({**sentinel.STAND, 'head': (None, (0, .36 if i < 8 else 0, 0)), 'armL': (None, (.16, .0, 0)), 'armR': (None, (-.16, 0, 0))})
        for k in order[n:]:
            for o in [R.obs[k], *R.obs[k].children]:
                if o.name.startswith(f'made{i}.{k}'):
                    o.hide_render = True
        e = R.put(c, (x, 0, .42), -math.pi / 2)
        fc = curves_for(e, 'conveyor')
        curve(fc, 'location', 0, [0, last + 1], [x - .5, x + .7])
        curve(fc, 'location', 1, [0], [0])
        curve(fc, 'location', 2, [0], [.42])
        h = Part('hook')
        h.rod('gun', (0, 0, 2.2), (0, 0, 3.5), .03, n=12)
        h.box('beam', (0, 0, 3.5), (.3, .22, .16), .02)
        h.hull('gun', [(-.12, .2, 1.95), (-.05, .2, 1.95), (-.12, -.2, 1.95), (-.05, -.2, 1.95), (-.09, .04, 2.25), (-.09, -.04, 2.25)], .01)
        g = obj(c, h.bake(), (x, 0, .42 if n > 1 else -.3), -math.pi / 2)
        for o in (g if isinstance(g, list) else [g]):
            fc = curves_for(o, 'conveyor')
            curve(fc, 'location', 0, [0, last + 1], [x - .5, x + .7])
            curve(fc, 'location', 1, [0], [0])
            curve(fc, 'location', 2, [0], [o.location.z])
        if i < 8:
            robot_arm(c, (x + .5, 1.5, 3.9), -math.pi / 2 + .2, i * 3, last)
            if i % 2 == 0:
                robot_arm(c, (x - .6, 1.7, 3.9), -math.pi / 2 - .3, i * 3 + 1, last)
            weld(c, (x + r_(i, .3), -.12, 1.25 + r_(i + 5, .5)), i, last, 70)
    # two people behind glass, who still believe that this is theirs
    glass = Part('booth')
    glass.box('gun', (0, 0, 0), (5.2, .12, .16), .02)
    glass.box('gun', (0, 0, 2.0), (5.2, .12, .16), .02)
    for x in (-2.6, 0, 2.6):
        glass.box('gun', (x, 0, 1), (.1, .12, 2.1), .015)
    glass.box('white', (0, 1.6, 1.0), (5.2, .05, 2.2), 0)
    obj(c, glass.bake(), (11.6, 4.3, 2.75))
    for i, x in enumerate((10.7, 12.2)):
        obj(c, watcher(20 + i).bake(), (x, 5.0, 2.7), -math.pi / 2, .98)
    front([(1, -99)])
    for x in (-10, -4, 2, 8):
        area(c, (x, -3.4, 4.9), (x, .4, 1.2), 2.6, 230, (.62, .8, 1), 'soft', size_y=1.2)
        area(c, (x + 2, 3.4, 4.4), (x + 2, 0, 1.3), 1.2, 120, (1, .62, .34), 'warm')
    hall.fog(c, (0, 0, 6), (46, 22, 12), .012)
    volume(s, '8', 64, 34)
    look(s, c, last, lambda t: (mix((-8.2, -4.3, 1.75), (9.35, -3.1, 1.95), .62 * t + .38 * ease(t)), mix((-6.8, 0, 1.45), (9.9, 0, 2.05), .62 * t + .38 * ease(t))), 34,
         focus=lambda f: 4.4 - 1.3 * ease(f / last), fstop=2.2)
    eye = forge.M['eye'].node_tree  # the last one wakes up, still in a friendly blue
    n = next(q for q in eye.nodes if q.type == 'MAP_RANGE')
    for f, k in ((1, .12), (last - 34, .12), (last - 31, 7), (last - 28, .5), (last - 24, 6)):
        n.inputs['To Min'].default_value = k
        n.inputs['To Min'].keyframe_insert('default_value', frame=f)


def r_(seed, k):
    return random.Random(seed).uniform(-k, k)


def mats_line():
    forge.M['white'] = light('white', (.8, .9, 1, 1), 1.6)


# ---------- 5: the lights stay on ----------
def poison(s, c, last=220):
    r = random.Random(5)
    sky(s, (.16, .075, .025), (.012, .014, .016), .8, 0, ((.55, .2, .05), (-1, -.1, .06), .22))
    bed = lambda x: math.sin(x * .045) * 9 + math.sin(x * .11 + 1) * 3
    land(a=(.012, .011, .010), b=(.04, .032, .026), size=460, bumps=2.4, scale=22, cuts=300, wet=.5,
         flat=lambda x, y: min(1, max(.15, (abs(y - bed(x)) - 5) / 10)),
         dig=lambda x, y: 2.2 * max(0, 1 - (abs(y - bed(x)) / 10) ** 2))
    # a river that shines by itself
    v, f, xs = [], [], [i * 4 - 230 for i in range(116)]
    for x in xs:
        v += [(x, bed(x) - 10, -.75), (x, bed(x) + 10, -.75)]
    f = [(i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) for i in range(len(xs) - 1)]
    me = bpy.data.meshes.new('river')
    me.from_pydata(v, [], f)
    m, t, b = kit.new_mat('river')
    L = t.links.new
    mp = kit.node(t, 'ShaderNodeMapping')
    L(kit.node(t, 'ShaderNodeNewGeometry').outputs['Position'], mp.inputs[0])
    for q, x in ((1, 0), (last, 16)):
        mp.inputs['Location'].default_value = (x, 0, q * .012)
        mp.inputs['Location'].keyframe_insert('default_value', frame=q)
    n1, n2 = kit.node(t, 'ShaderNodeTexNoise', Scale=.22, Detail=6., Distortion=1.6), kit.node(t, 'ShaderNodeTexNoise', Scale=2.6, Detail=4.)
    L(mp.outputs[0], n1.inputs[0])
    L(mp.outputs[0], n2.inputs[0])
    b.inputs['Base Color'].default_value, b.inputs['Roughness'].default_value = (.02, .035, .006, 1), .12
    b.inputs['Emission Color'].default_value = (.32, .85, .06, 1)
    L(kit.ramp(t, n1.outputs[0], .46, .68, .05, .62), b.inputs['Emission Strength'])
    bp = kit.node(t, 'ShaderNodeBump', Strength=.3, Distance=.08)
    L(n2.outputs[0], bp.inputs['Height'])
    L(bp.outputs[0], b.inputs['Normal'])
    me.materials.append(m)
    obj(c, me)
    # power stations on both banks
    works = []
    for k in range(4):
        p = Part('works')
        for i in range(5):
            x, y, w, h = r.uniform(-9, 9), r.uniform(-6, 6), r.uniform(5, 9), r.uniform(5, 13)
            p.hull('block', [(x + a * w / 2, y + q * w * .4, z) for a in (-1, 1) for q in (-1, 1) for z in (-3, h)], .06)
        for i in range(3):
            x, y, h = -8 + i * 7 + r.uniform(-1, 1), r.uniform(-4, 4), r.uniform(24, 34)
            p.turn('wall', (x, y, -3), (x, y, h), [(0, 2.0), (.3, 1.6), (.94, 1.15), (.95, 1.4), (1, 1.4)], 24)
            for z in (.55, .75, .93):
                p.turn('beam', (x, y, h * z), (x, y, h * z + .5), [(0, 1.75), (1, 1.75)], 24)
            p.box('beacon', (x + 1.3, y, h - 1), (.4, .4, .4), .05)
            p.box('beacon', (x + 1.6, y, h * .6), (.4, .4, .4), .05)
        for i in range(6):
            a, b2 = r.uniform(-8, 8), r.uniform(2, 7)
            p.cable('beam', [(a, -5, b2), (a + 1, -9, b2 - .5), (a + 1.2, -12, 1.2), (a + 1.2, -15, .4)], r.uniform(.3, .6))
        works.append(p.bake())
    p = Part('cooler')  # a cooling tower
    p.turn('wall', (0, 0, -3), (0, 0, 30), [(q, 8.6 + 5.4 * (1 - q * 1.35) ** 2) for q in [i / 14 for i in range(15)]], 48)
    cool = p.bake()
    for i in range(13):
        for side in (-1, 1):
            x = -205 + i * 27 + r.uniform(-4, 4) + (12 if side > 0 else 0)
            y = bed(x) + side * r.uniform(25, 33)
            if i % 3 == (side > 0):
                obj(c, cool, (x, y + side * 12, 0))
                if x < 70:
                    smoke(c, (x, y + side * 12, 27), 7.5, 60, .10, (.16, .13, .11), (.55, .1), 6, None, last, i * 3 + side, 1.6)
            else:
                obj(c, r.choice(works), (x, y, 0), 0 if side > 0 else math.pi, r.uniform(.85, 1.15))
                if x < 90:
                    smoke(c, (x + r.uniform(-7, 6), y, 24), 2.2, 52, .42, (.05, .043, .04), (.6, .12), 7, ((1, .22, .04), .35), last, i * 5 + side * 2, 3.4)
    for i in range(150):  # what used to be a forest
        x = r.uniform(-190, 100)
        y = bed(x) + r.choice([-1, 1]) * r.uniform(10.5, 22)
        obj(c, TREES[i % len(TREES)], (x, y, r.uniform(-.5, .3)), r.uniform(0, TAU), r.uniform(.6, 1.25))
    for i in range(16):  # some of it still burns
        x = r.uniform(-60, 78)
        y = bed(x) + r.choice([-1, 1]) * r.uniform(12, 19)
        smoke(c, (x, y, 0), .9, 7, .25, (.08, .05, .04), (.3, .1), 3, ((1, .26, .03), 9), last, i, .6)
        flicker(area(c, (x, y, 1.6), (x, y, 5), 1, 0, (1, .36, .08), 'flame', 'DISK'), last, 250, 700, (1, .36, .08), i, 3)
    # the harvest goes on
    F = Figure('r_thresh')
    for i in range(6):
        x = 62 - i * 15
        y = bed(x) + (14.5 if i % 2 else -14.5)
        put(c, F.rig('work', i * 7, last), (x, y, .35), math.pi + .15, 1.9, (x - 11, bed(x - 11) + (14.5 if i % 2 else -14.5), .35), (1, last))
    for i in range(12):
        x = 78 - i * 14
        l = area(c, (x, bed(x), .2), (x, bed(x), 9), 14, 420, (.35, .9, .08), 'river')
        l.data.use_shadow = False
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    sun.data.energy, sun.data.color, sun.data.angle, sun.data.specular_factor = 1.3, (1, .45, .18), .1, .06
    sun.rotation_euler = (Vector((1, .1, -.16))).to_track_quat('-Z', 'Y').to_euler()
    c.objects.link(sun)
    hall.fog(c, (-60, 0, 24), (400, 260, 56), .0042)
    volume(s, '8', 110, 260)
    path = lambda x, h: (x, bed(x) + 1.5, h)
    look(s, c, last, lambda t: (path(100 - 62 * t, 2.6 + 9 * ease(t * 1.1)), (52 - 70 * t, bed(66 - 62 * t) * .8, 6.5 + 2.5 * t)), 24)


TREES = []


def mats_poison():
    TREES[:] = [tree(i, 7).bake()[0] for i in range(6)]
    forge.M.update(beacon=light('beacon', (1, .03, .01, 1), 12), block=windows('block', (1, .4, .1), (1, .15, .05), .16, 2.4, (.035, .032, .03), (1.6, 2.4)))


SHOTS = {  # function, frames, samples, materials of its own
    'fire': (fire, 250, 12, mats_fire), 'line': (line, 200, 14, mats_line), 'poison': (poison, 220, 12, mats_poison),
}


def make(shot, w=1536, samples=0):
    if shot not in SHOTS:
        import story2
        SHOTS.update(story2.SHOTS)
    fn, last, n, own = SHOTS[shot]
    s = fresh(w, round(w / 2.4 / 2) * 2, samples or n)
    cast.SKINS.clear()
    cast.FOLDER = WORK + '/models'
    forge.mats()
    if own:
        own()
    s.eevee.shadow_pool_size = '1024'
    fn(s, s.collection)
    finish(s, .45)
    for o in bpy.data.objects:
        if o.type == 'LIGHT' and o.name.startswith(('flame', 'river', 'soft', 'weld', 'fill', 'cold')):
            o.data.use_shadow = False
    s.render.use_motion_blur, s.render.motion_blur_shutter, s.eevee.motion_blur_steps = True, .5, 1
    s.frame_start, s.frame_end = 1, last
    return s


if __name__ == '__main__':
    import story as me  # story2 uses the module, not this script
    a = sys.argv[sys.argv.index('--') + 1:]
    WORK, shot = a[0].replace('\\', '/'), a[1]
    me.WORK = WORK
    w, n = (int(a[5]), int(a[6])) if len(a) > 6 else (1536, 0)
    t = time.time()
    s = me.make(shot, w, n)
    first, last, step = [int(x) for x in a[2:5]] if len(a) > 4 else (1, s.frame_end, 1)
    print('BUILT', shot, round(time.time() - t, 1), flush=True)
    out = f'{WORK}/{shot}{"" if w == 1536 else "_" + str(w)}'
    os.makedirs(out, exist_ok=True)
    for f in range(first, last + 1, step):
        p = f'{out}/{f:04d}.png'
        if os.path.exists(p) and w == 1536:
            continue
        t = time.time()
        s.frame_set(f)
        s.render.filepath = p + '.part.png'
        bpy.ops.render.render(write_still=True)
        os.replace(p + '.part.png', p)
        print('FRAME', shot, f, round(time.time() - t, 1), flush=True)
