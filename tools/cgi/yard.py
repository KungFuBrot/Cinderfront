"""Outside the gate: the front of the factory at x = 0, looking along +x, with a gate 9 m wide and 6 m high that does not stay shut."""
import bpy, math, random
from mathutils import Vector
from forge import Part, M
from kit import light, metal, area
from hall import put, wet

G = 9.81


def front():
    p, r = Part('front'), random.Random(3)
    for s in (-1, 1):  # panels left and right of the gate
        y = 4.7
        while y < 24:
            w, z = r.choice([1.6, 2.2, 3.]), 0
            while z < 15:
                h = r.choice([1.2, 1.9, 2.7])
                d = r.random() * .22
                p.box('wall', (-.4 + d / 2, s * (y + w / 2), z + h / 2), (.5 + d, w - .05, h - .05), .02)
                if r.random() < .22:
                    for k in range(6):
                        p.box('char', (-.12 + d, s * (y + w / 2), z + .25 + k * .12), (.06, w * .65, .06), .008)
                z += h
            y += w
        for y in (5.1, 10.4, 16.5):
            p.box('beam', (.2, s * y, 7.5), (.7, .6, 15), .03)
            for z in (2.2, 4.9, 7.6, 10.3):
                p.box('beam', (.24, s * y, z), (.86, .76, .14), .012)
        for y, R in ((6.6, .22), (7.2, .13), (12.2, .3)):
            p.rod('gun', (.3, s * y, 0), (.3, s * y, 15), R, n=22)
            for z in (1.5, 5.5, 9.5):
                p.turn('beam', (.3, s * y, z), (.3, s * y, z + .16), [(0, R * 1.35), (1, R * 1.35)], 22)
        for k in range(5):
            p.cable('char', [(.5, s * 5.1, 6.4 + k * .16), (.62, s * 7.6, 5.4 + k * .2 - r.random() * .5), (.5, s * 10.4, 6.7 + k * .14)], .035 + .01 * k)
        p.box('gun', (.62, s * 5.1, 3.4), (.2, .3, .9), .02)
        p.box('lamp', (.73, s * 5.1, 3.4), (.05, .14, .7), .01)
    z = 6.6
    while z < 15:
        for i in range(4):
            p.box('wall', (-.4 + r.random() * .12, -3.5 + i * 2.35, z + 1.05), (.6, 2.3, 2.05), .02)
        z += 2.1
    for s in (-1, 1):
        p.box('beam', (.12, s * 4.72, 3), (.9, .5, 6), .03)
        for k in range(9):
            p.hull('amber', [(.578, s * (4.5 + a), .2 + k * .64 + a * .7 + b) for a in (0, .44) for b in (0, .3)] + [(.574, s * (4.5 + a), .2 + k * .64 + a * .7 + b) for a in (0, .44) for b in (0, .3)], 0)
    p.box('beam', (.12, 0, 6.3), (.9, 9.95, .62), .03)
    p.text('paint', 'VARN WORKS', (.0, 0, 8.6), 1.5, (1, 0, 0))
    p.text('paint', 'WE KEEP THE LIGHTS ON', (.58, 0, 6.3), .3, (1, 0, 0))
    for y in (-3, 0, 3):
        p.box('gun', (.75, y, 6.75), (.5, .5, .16), .02)
        p.box('lamp', (.85, y, 6.66), (.3, .4, .03), .006)
    for i in range(6):  # inside, just behind the gate
        for s in (-1, 1):
            p.box('wall', (-1.8 - i * 2.4, s * 5, 3.2), (2.3, .4, 6.4), .02)
            p.box('beam', (-.7 - i * 2.4, s * 4.8, 3.2), (.3, .5, 6.4), .02)
            p.box('lamp', (-1.8 - i * 2.4, s * 4.76, 4.4), (1.5, .05, .08), .01)
        p.box('beam', (-.7 - i * 2.4, 0, 6.3), (.3, 10, .4), .02)
    return p


def litter():
    """the yard: containers, drums, rubble"""
    p, r = Part('litter'), random.Random(8)
    for x, y, a, m in ((5.5, 9.5, .15, 'red'), (4.5, -10, -.1, 'wall'), (11, 11.5, .3, 'wall'), (9.5, -12, -.35, 'gun')):
        p.box(m, (x, y, 1.3), (6, 2.4, 2.6), .03, (0, 0, a))
        c, s = math.cos(a), math.sin(a)
        for k in range(14):
            q = -2.8 + k * .43
            for side in (-1.23, 1.23):
                p.box(m, (x + c * q - s * side, y + s * q + c * side, 1.3), (.16, .08, 2.4), .012, (0, 0, a))
    for i in range(9):
        x, y = r.uniform(2, 10), r.choice([-1, 1]) * r.uniform(6, 7.6)
        p.turn('red' if i % 3 == 0 else 'wall', (x, y, 0), (x, y, .92), [(0, .3), (.04, .31), (.32, .3), (.34, .32), (.36, .3), (.64, .3), (.66, .32), (.68, .3), (.96, .31), (1, .29)], 24)
    for i in range(260):
        x, y, k = r.uniform(.8, 15), r.gauss(0, 5), r.random() ** 3 * .22 + .02
        if abs(y) < 1 and x > 7:
            continue
        p.hull(r.choice(['wall', 'char', 'beam']), [(x + r.uniform(-k, k), y + r.uniform(-k, k), max(0, r.uniform(-.2, .9) * k)) for _ in range(9)], .004 if k > .05 else 0)
    return p


def ground():
    p = Part('ground')
    for i in range(-4, 7):
        for j in range(-6, 6):
            p.box('floor', (i * 4 + 2, j * 4 + 2, -.15), (3.98, 3.98, .3), .012)
    return p


def shards(col, t0, seed=2):
    """both wings of the gate in pieces, each on its own way through the air from frame t0"""
    r, out = random.Random(seed), []
    for s in (-1, 1):
        cuts = [((0, s * r.uniform(.6, 4), r.uniform(.6, 5.4)), (0, r.uniform(-1, 1), r.uniform(-1, 1))) for _ in range(6)]
        p = Part('gate')
        p.hull('gun', [(x, s * y, z) for x in (-.14, .1) for y in (.02, 4.48) for z in (.03, 5.95)], .006, cuts, .001)
        lots = p.lots
        for k, lot in enumerate(lots):
            q = Part('shard')
            q.lots = [lot]
            c = sum((v.co for v in lot[0].verts), Vector()) / len(lot[0].verts)
            for v in lot[0].verts:
                v.co -= c
            size = max(v.co.length for v in lot[0].verts)
            if size > .7:  # ribs on the plate
                w = max(abs(v.co.y) for v in lot[0].verts) * .8
                for z in (-.35, .1, .5):
                    q.box('beam', (.13, 0, z * max(abs(v.co.z) for v in lot[0].verts)), (.1, w, .12), .01)
            o = put(col, q.bake(), 'shard', c)[0]
            for _ in range(400):  # neither into the lens nor in the way of the army
                v = Vector((r.uniform(8, 19), c.y * r.uniform(1.2, 3.4) + r.uniform(-2, 2), (c.z - 1.5) * 1.1 + r.uniform(1, 6)))
                spin = Vector((r.uniform(-5, 5), r.uniform(-9, 9), r.uniform(-5, 5)))
                way = [p for _, p, _ in throw(c, v, spin, .12, r)]
                if all(abs(p.y + .8) > size + 1.1 + (p.x - 6) * .05 for p in way if p.x > 6) and (abs(way[-1].y) > 4 + size * .5 or way[-1].x > 7 + size):
                    break
            fly(o, c, v, spin, t0 + r.random() * .8, .12, r)
            out.append(o)
    return out


def throw(at, v, spin, rest, r, frames=100):
    """-> [(frame, place, turn), ...] of something that is thrown, bounces and slides to a halt"""
    p, v, spin, a, dt, out = Vector(at), Vector(v), Vector(spin), Vector(), 1 / 72, []
    for n in range(1, frames * 3):
        v.z -= G * dt
        v *= .997
        p += v * dt
        a += spin * dt
        done = False
        if p.z < rest and v.z < 0:
            p.z = rest
            v = Vector((v.x * .5, v.y * .5, -v.z * .28 if v.z < -1.5 else 0))
            spin *= .45
            done = v.length < .4
            if done:
                a.x, a.y = round(a.x / math.pi) * math.pi + r.uniform(-.1, .1), round((a.y - 1.571) / math.pi) * math.pi + 1.571 + r.uniform(-.15, .15)
        if n % 6 == 0 or done:
            out.append((n / 3, p.copy(), a.copy()))
        if done:
            break
    return out


def fly(o, at, v, spin, t0, rest, r):
    for f, p, a in [(0, at, Vector())] + throw(at, v, spin, rest, r):
        o.location, o.rotation_euler = p, a
        o.keyframe_insert('location', frame=t0 + f)
        o.keyframe_insert('rotation_euler', frame=t0 + f)


def sparks(col, t0, n=240, seed=4, at=(0, 0, 2.6), spread=(.2, 3.6, 2.2), power=(6, 20)):
    r, mat = random.Random(seed), light('spark', (1, .32, .05, 1), 40)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=6, ring_count=4, radius=1)
    b = bpy.context.object
    me = b.data
    me.materials.append(mat)
    bpy.data.objects.remove(b)
    for i in range(n):
        o = bpy.data.objects.new('spark', me)
        col.objects.link(o)
        p = Vector([a + r.uniform(-1, 1) * s for a, s in zip(at, spread)])
        v = Vector((r.uniform(*power), r.gauss(0, 5), r.uniform(-2, 9)))
        k, life, t = r.uniform(.004, .010), r.uniform(18, 60), t0 + r.uniform(0, 5)
        o.rotation_mode, way, turn = 'QUATERNION', [], None
        for q in range(int(life / 3) + 2):
            now = v.to_track_quat('X', 'Z')
            if turn:
                now.make_compatible(turn)
            turn = now
            way.append((t + q * 3, p.copy(), now))
            if p.x > 9.5:  # gone before it is a big blot in front of the lens
                life = q * 3
                break
            for _ in range(3):
                v.z -= G / 24
                v *= .965
                p = p + v / 24
                if p.z < .02:
                    p.z, v = .02, Vector((v.x * .6, v.y * .6, abs(v.z) * .4))
        for f, at_, turn_ in way:
            o.location, o.rotation_quaternion = at_, turn_
            o.keyframe_insert('location', frame=f)
            o.keyframe_insert('rotation_quaternion', frame=f)
        for f, s in ((t0 - 1, 0), (t - .01, 0), (t, 1), (t + life * .6, .8), (t + life, 0)):
            o.scale = (k * 8 * s, k * s, k * s)
            o.keyframe_insert('scale', frame=f)
        for l in o.animation_data.action.layers:
            for c in (c for st in l.strips for bag in st.channelbags for c in bag.fcurves):
                for key in c.keyframe_points:
                    key.interpolation = 'LINEAR'


def build(col):
    M['floor'] = wet()
    for part in (front(), litter(), ground()):
        put(col, part.bake(), part.name)
