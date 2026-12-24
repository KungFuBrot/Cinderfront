"""The trial scene of the CGI film in three shots. blender -b -P tools/cgi/shots.py -- <work folder> <a|b|c> [first last step] [scale samples]
Frames that exist already are skipped, so a stopped run can go on. The work folder holds blast/ (see blast.py)."""
import bpy, math, os, pathlib, random, sys, time
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent) if '__file__' in globals() else 'C:/Education/GitHub/Cinderfront/tools/cgi')
from mathutils import Vector, noise
import kit, forge, hall, sentinel, yard
from kit import area, camera, fire, finish, fresh

LENGTH = {'a': 138, 'b': 68, 'c': 112}
RED, BLUE = (1, .035, .012), (.62, .8, 1)
ease = lambda t: (lambda t: t * t * t * (t * (t * 6 - 15) + 10))(max(0, min(1, t)))
mix = lambda a, b, t: [x + (y - x) * t for x, y in zip(a, b)]


def key(l, frames):
    """frames: [(frame, power, colour), ...]"""
    for f, e, c in frames:
        l.data.energy, l.data.color = e, c
        l.data.keyframe_insert('energy', frame=f)
        l.data.keyframe_insert('color', frame=f)


def front(frames):
    v = bpy.data.node_groups['wave'].nodes['front'].outputs[0]
    for f, x in frames:
        v.default_value = x
        v.keyframe_insert('default_value', frame=f)
    for c in curves(bpy.data.node_groups['wave']):
        for k in c.keyframe_points:
            k.interpolation = 'LINEAR'


def curves(idb):
    a = idb.animation_data.action
    return [c for l in a.layers for s in l.strips for b in s.channelbags for c in b.fcurves]


def fly_camera(cam, last, path, shake=lambda f: .0, focus=None):
    """path(0..1) -> place, target. shake(frame): how much the ground trembles, in metres"""
    for f in range(1, last + 1):
        at, to = path((f - 1) / (last - 1))
        n = lambda k, s=.045: noise.noise(Vector((f * s, k * 7.1, 0)))
        j, h = shake(f), .012  # a hand holds the camera
        off = Vector((0, n(1) * h + n(4, .9) * j, n(2) * h + n(5, 1.1) * j))
        cam.location = Vector(at) + off
        d = Vector(to) + Vector((0, n(3) * h * 6 + n(6, .8) * j * 5, n(7) * h * 6 + n(8, 1.) * j * 5)) - cam.location
        cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
        cam.keyframe_insert('location', frame=f)
        cam.keyframe_insert('rotation_euler', frame=f)
        if focus:
            cam.data.dof.focus_distance = focus(f)
            cam.data.dof.keyframe_insert('focus_distance', frame=f)


def volume(s, tile, samples, end):
    s.eevee.volumetric_tile_size, s.eevee.volumetric_samples, s.eevee.volumetric_end = tile, samples, end
    s.eevee.use_volumetric_shadows = True


def nave(col, hero=None):
    """hall with the army. hero: (row, side) stays empty"""
    ms = sentinel.meshes()
    set_ = hall.build(col)
    A, B = sentinel.Rig('A', ms), sentinel.Rig('B', sentinel.coarse(ms, .22))
    for R in (A, B):
        R.set(sentinel.STAND)
    for i in range(13):
        for j in range(4):
            for q in (-1, 1):
                if hero != (i, j, q):
                    (A if i < 4 and j < 2 else B).put(col, (5.5 - i * 2.2, q * (1.9 + j * 1.75), 0))
    hall.fog(col, (-8, 0, 6.5), (56, 22, 13), .014)
    return ms, set_


def shot_a(s, c):
    ms, (move, lamps, glow, rims) = nave(c)
    volume(s, '8', 64, 60)
    turn, last = 98, LENGTH['a']
    front([(1, -60), (turn + 3, -36), (turn + 6, -30), (last, 12)])
    key(glow, [(1, 2300, (.3, .6, 1)), (turn - 8, 2300, (.3, .6, 1)), (turn - 6, 900, (.3, .6, 1)), (turn - 4, 2100, (.3, .6, 1)), (turn, 60, (.3, .6, 1)), (turn + 3, 60, RED), (turn + 6, 5200, RED), (turn + 14, 2600, RED), (last, 2600, RED)])
    for l in rims:
        e = l.data.energy
        key(l, [(1, e, (.55, .75, 1)), (turn - 3, e, (.55, .75, 1)), (turn, 0, (.55, .75, 1)), (turn + 4, 0, RED), (turn + 8, e * 1.3, RED)])
    for x, l in lamps:
        f = turn + 6 + (x + 30) / 42 * (last - turn - 6)
        key(l, [(1, 260, BLUE), (f - 2, 260, BLUE), (f - 1, 0, BLUE), (f + 1.5, 0, RED), (f + 3, 170, RED), (f + 8, 110, RED)])
    key(area(c, (13, -7, 5), (2, 0, 1.4), 3, 420, (.35, .6, 1), 'key'), [(1, 420, (.35, .6, 1))])
    key(area(c, (12, 8, 4), (2, 0, 1.4), 2, 120, (.5, .7, 1), 'key2'), [(1, 120, (.5, .7, 1))])
    for o in move['wheel']:
        for f, a in ((1, 0), (turn - 6, .32), (turn + 5, .30), (turn + 14, -.75), (last, -.95)):
            o.rotation_euler.x = a
            o.keyframe_insert('rotation_euler', frame=f)
    for o in move['iris']:
        for f, a, k in ((1, 0, 1), (turn - 5, 0, 1), (turn + 1, .5, .9), (turn + 5, .5, .9), (turn + 9, -.2, 1.06), (last, -.25, 1.05)):
            o.rotation_euler.x, o.scale = a, (1, k, k)
            o.keyframe_insert('rotation_euler', frame=f)
            o.keyframe_insert('scale', frame=f)
    s.camera = camera(c, (0, 0, 0), (1, 0, 0), 26)
    fly_camera(s.camera, last, lambda t: (mix((11.2, .5, 1.05), (4.9, .05, 1.55), .5 * t + .5 * ease(t)), mix((-32, 0, 4.2), (-32, 0, 5.2), t)),
               lambda f: .012 * max(0, 1 - abs(f - turn - 8) / 14))


def shot_b(s, c):
    ms, (move, lamps, glow, rims) = nave(c, (0, 0, -1))
    volume(s, '8', 64, 60)
    H = sentinel.Rig('H', ms)
    H.set(sentinel.STAND)
    at = Vector((5.5, -1.9, 0))
    H.put(c, at)
    wake, up = 20, 32
    front([(1, 2.6), (wake - 1, 3.4), (wake, 9), (wake + 2, 9), (wake + 2.5, 3.6), (wake + 5, 3.6), (wake + 5.5, 9), (wake + 7, 9), (wake + 7.5, 3.6), (wake + 9, 3.6), (wake + 9.5, 12), (68, 14)])
    h, st = H.obs['head'], sentinel.STAND
    for f, r in ((1, (0, .4, .0)), (up, (0, .4, .0)), (up + 5, (.0, -.06, .0)), (up + 7, (0, .02, 0)), (up + 11, (0, .0, 0)), (up + 15, (.02, -.01, -.36)), (up + 17, (.0, .0, -.31)), (68, (0, .0, -.31))):
        h.rotation_euler = r
        h.keyframe_insert('rotation_euler', frame=f)
    t = H.obs['torso']
    for f, r in ((1, (0, .06, 0)), (up - 1, (0, .06, 0)), (up + 5, (0, -.05, 0)), (68, (0, -.03, -.05))):
        t.rotation_euler = r
        t.keyframe_insert('rotation_euler', frame=f)
    key(glow, [(1, 1500, RED)])
    for l in rims:
        key(l, [(1, 200, RED)])
    for x, l in lamps:
        key(l, [(1, 110, RED)])
    key(area(c, at + Vector((1.6, -2.2, 3.1)), at + Vector((0, 0, 1.9)), 1.2, 75, (.45, .68, 1), 'key'), [(1, 75, (.45, .68, 1))])
    key(area(c, at + Vector((-1.4, 1.1, 2.9)), at + Vector((0, 0, 1.9)), .7, 90, RED, 'back'), [(1, 90, RED)])
    key(area(c, at + Vector((-1.2, -1.3, 2.6)), at + Vector((0, 0, 1.9)), .6, 45, (.4, .65, 1), 'back2'), [(1, 45, (.4, .65, 1))])
    g = area(c, at + Vector((.46, 0, 1.97)), at + Vector((0, 0, 1.97)), .1, 0, RED, 'face')
    key(g, [(1, 0, RED), (wake - .5, 0, RED), (wake, 1.6, RED), (wake + 2, 1.6, RED), (wake + 2.5, 0, RED), (wake + 5, 0, RED), (wake + 5.5, 1.8, RED), (wake + 7, 1.8, RED), (wake + 7.5, 0, RED), (wake + 9, 0, RED), (wake + 9.5, 2.2, RED)])
    s.camera = camera(c, (0, 0, 0), (1, 0, 0), 58, 1.3, 1.7)
    eye = at + Vector((.16, 0, 2.0))
    fly_camera(s.camera, 68, lambda t: (mix((7.2, -2.5, 1.80), (6.84, -2.36, 1.86), ease(t)), mix((5.3, -2.10, 1.915), (5.3, -2.06, 1.985), ease(t))),
               focus=lambda f: (eye - s.camera.location).length)


def shot_c(s, c, work):
    blow, last = 14, 112
    ms = sentinel.meshes()
    yard.build(c)
    forge_front = [(1, 99)]
    front(forge_front)
    lamp = Vector((14, 9, 6))
    for o in yard.shards(c, blow):  # a piece that flies past a lamp would darken half the picture for a moment
        x, y, z = [u for u in curves(o) if u.data_path == 'location']
        if any((Vector((x.evaluate(f), y.evaluate(f), z.evaluate(f))) - lamp).length < 4 for f in range(1, last + 1)):
            o.visible_shadow = False
            print('no shadow', o.name)
    yard.sparks(c, blow)
    fire(work + '/blast/blast.blend', c, glow=((1, 0), (blow + 1, 0), (blow + 2, 4), (blow + 3, 5.5), (blow + 12, 5.5), (blow + 26, 2.2)), smoke=((1, 0), (blow + 1, 0), (blow + 3, 7), (blow + 12, 7), (blow + 24, 3.4), (blow + 42, 1.5), (blow + 62, .5), (last, .25)))
    hall.fog(c, (2, 0, 5), (34, 40, 12), .008)
    volume(s, '8', 110, 42)
    # the army: the front row goes in step, the leader raises his weapon at the end
    speed, step = 1.95 / 24, .8
    A, L = sentinel.Rig('A', ms), sentinel.Rig('L', ms)
    for f in range(-1, last + 3):
        p = sentinel.walk(f * speed + .35, step, .2)
        A.set(p, f)
        k = ease((f - 74) / 14)
        for n, to in (('armR', (-.06, -.98, .1)), ('foreR', (0, -.62, 0)), ('torso', (0, .02, .16)), ('head', (0, .0, .0))):
            p[n] = (None, mix(p[n][1], to, k))
        L.set(p, f)
    army = [L.put(c, (0, 0, 0))]
    place = [(0, 0)]
    for i in range(6):
        for y in (-3.0, -1.5, 0, 1.5, 3.0):
            if i or y:
                place.append((-abs(y) * .55 - i * 1.9, y))
                army.append(A.put(c, (0, 0, 0)))
    for o, (x, y) in zip(army, place):
        for f in (1, last + 2):
            o.location = (-4.0 + x + f * speed * step, y, 0)
            o.keyframe_insert('location', frame=f)
        for k in (k for u in curves(o) for k in u.keyframe_points):
            k.interpolation = 'LINEAR'
    # light: red from inside, the fire, a cold sky
    key(area(c, (-9, 0, 4), (0, 0, 1.6), 5, 900, RED, 'inside'), [(1, 900, RED), (blow, 900, RED), (blow + 4, 1600, RED), (blow + 26, 2700, RED), (last, 1700, RED)])
    inner = bpy.data.objects['inside'].data
    inner.volume_factor = .42
    seam = area(c, (-.6, 0, 3), (4, 0, 2.4), .3, 60, RED, 'seam', size_y=6)
    key(seam, [(1, 60, RED), (blow - 1, 260, RED), (blow + 3, 0, RED)])
    r, hot = random.Random(1), (1, .36, .08)
    f1 = area(c, (3.5, 0, 4.2), (12, 0, 0), 5, 0, hot, 'blast', 'DISK')
    f2 = area(c, (2.5, 0, 6.5), (2, 0, 0), 5, 0, hot, 'blast2', 'DISK')
    for l, k in ((f1, 1), (f2, .7)):
        l.data.volume_factor = .35
        key(l, [(1, 0, hot), (blow - .5, 0, hot), (blow + 1.2, 9000 * k, (1, .5, .16)), (blow + 4, 3400 * k, hot), (blow + 9, 2200 * k, hot), (blow + 20, 900 * k, hot)] + [(f, r.uniform(110, 230) * k, hot) for f in range(blow + 24, last + 2, 3)])
    for x, y in ((1.8, -4.6), (1.2, 4.7), (3.2, 5.6)):
        l = area(c, (x, y, 1.1), (4, 0, 1), .9, 0, hot, 'flame', 'DISK')
        l.data.volume_factor = 0
        key(l, [(1, 0, hot), (blow + 6, 0, hot)] + [(f, r.uniform(110, 270), hot) for f in range(blow + 9, last + 2, 2)])
    key(area(c, (15, -9, 11), (2, 0, 1), 7, 3000, (.3, .48, .85), 'sky'), [(1, 2200, (.3, .48, .85)), (blow + 20, 2200, (.3, .48, .85)), (blow + 50, 3000, (.3, .48, .85))])
    key(area(c, lamp, (2, 0, 1), 4, 800, (.4, .58, .9), 'sky2'), [(1, 800, (.4, .58, .9))])
    s.world.node_tree.nodes['Background'].inputs[0].default_value = (.012, .009, .010, 1)
    # the shot into the camera
    shoot = 104
    s.camera = camera(c, (0, 0, 0), (1, 0, 0), 30)
    foot = lambda f: max(0, 1 - ((f * speed + .35) % 1) * 5) * .012 * max(0, min(1, (f - 45) / 30))
    fly_camera(s.camera, last, lambda t: (mix((19.5, -1.5, 1.2), (6.9, -.5, 1.28), .3 * t + .7 * ease(t)), mix((0, 0, 4.7), (2.5, -.08, 1.62), ease(t * 1.2))),
               lambda f: .16 * math.exp(-(f - blow) / 9) * (f >= blow) + foot(f) + (.03 if f >= shoot else 0))
    s.frame_set(shoot)
    bpy.context.view_layer.update()
    muzzle = L.obs['foreR'].matrix_world @ Vector((.012, 0, -.9)) + army[0].matrix_world.translation
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, radius=1)
    ball = bpy.context.object
    ball.data.materials.append(kit.light('charge', (1, .03, .008, 1), 30))
    fl = area(c, muzzle + Vector((.25, 0, 0)), muzzle + Vector((-1, 0, 0)), .3, 0, RED, 'muzzle', 'DISK')
    for f in range(84, last + 1):
        x = muzzle + Vector(((f - shoot) * speed * step, 0, 0))
        k = max(0, (f - 88) / 16)
        ball.location, ball.scale = x + Vector((.04, 0, 0)), [(.012 + .05 * k * k) * (1 + .25 * r.random()) * (k > 0) if f < shoot else .1] * 3
        ball.keyframe_insert('location', frame=f)
        ball.keyframe_insert('scale', frame=f)
        fl.location = x + Vector((.25, 0, 0))
        fl.keyframe_insert('location', frame=f)
        key(fl, [(f, 40 * k * k if f < shoot else 500, RED)])
    ball.scale = (0, 0, 0)
    ball.keyframe_insert('scale', frame=1)
    s.frame_set(shoot + 3)
    end = s.camera.matrix_world.translation + Vector((.4, .03, -.045))
    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=1, depth=1)
    beam = bpy.context.object
    beam.data.materials.append(kit.light('beam', (1, .04, .01, 1), 45))
    d = end - muzzle
    beam.location, beam.rotation_euler = muzzle + d / 2, d.to_track_quat('Z', 'Y').to_euler()
    for f, w in ((1, 0), (shoot - .6, 0), (shoot, .012), (shoot + 2, .02), (shoot + 5, .035), (last, .06)):
        beam.scale = (w, w, d.length * (w > 0))
        beam.keyframe_insert('scale', frame=f)


SAMPLES = {'a': 12, 'b': 20, 'c': 14}


def make(shot, work, w=1536, samples=0):
    s = fresh(w, round(w / 2.4 / 2) * 2, samples or SAMPLES[shot])
    forge.mats()
    c = s.collection
    {'a': shot_a, 'b': shot_b, 'c': lambda s, c: shot_c(s, c, work)}[shot](s, c)
    finish(s)
    s.eevee.shadow_pool_size = '1024'
    for o in bpy.data.objects:  # these only fill the hall, nobody sees their shadows
        if o.type == 'LIGHT' and o.name.startswith(('lamp', 'rim')):
            o.data.use_shadow = False
    s.render.use_motion_blur, s.render.motion_blur_shutter = True, .5
    s.eevee.motion_blur_steps = 1
    s.frame_start, s.frame_end = 1, LENGTH[shot]
    return s


if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:]
    work, shot = a[0].replace('\\', '/'), a[1]
    first, last, step = [int(x) for x in a[2:5]] if len(a) > 4 else (1, LENGTH[shot], 1)
    w, n = (int(a[5]), int(a[6])) if len(a) > 6 else (1536, 0)
    t = time.time()
    s = make(shot, work, w, n)
    print('BUILT', round(time.time() - t, 1), flush=True)
    out = f'{work}/{shot}{"" if w == 1536 else "_" + str(w)}'
    os.makedirs(out, exist_ok=True)
    for f in range(first, last + 1, step):
        p = f'{out}/{f:04d}.png'
        if os.path.exists(p) and w == 1536:
            continue
        t = time.time()
        if shot == 'c' and w == 1536:  # fire wants a finer grid than fog
            s.eevee.volumetric_tile_size = '4' if 13 < f < 45 else '8'
        s.frame_set(f)
        s.render.filepath = p + '.part.png'
        bpy.ops.render.render(write_still=True)
        os.replace(p + '.part.png', p)
        print('FRAME', shot, f, round(time.time() - t, 1), flush=True)
