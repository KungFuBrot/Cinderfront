"""Simulates the explosion at the gate: blender -b -P blast.py -- <cache folder> <resolution> <last frame>
The gate stands at x = 0, 9 m wide and 6 m high, and is blown out along +x in frame 14.
With `burst` as a fourth word: a shell hits open ground instead, about 5 m across, in frame 1."""
import bpy, sys, math, random, time
out, res, last, *what = sys.argv[sys.argv.index('--') + 1:]
random.seed(5)
bpy.ops.wm.read_factory_settings(use_empty=True)
s = bpy.context.scene
s.render.fps, s.frame_start, s.frame_end = 24, 1, int(last)


def cube(name, at, size):
    bpy.ops.mesh.primitive_cube_add(size=1, location=at)
    o = bpy.context.object
    o.name, o.scale = name, size
    bpy.ops.object.transform_apply(location=False, scale=True)
    return o


dom = cube('domain', *(((0, 0, 4), (9, 9, 8.4)) if what else ((6, 0, 5), (18, 15, 10.4))))
m = dom.modifiers.new('fluid', 'FLUID')
m.fluid_type = 'DOMAIN'
d = m.domain_settings
d.domain_type, d.resolution_max, d.use_adaptive_domain = 'GAS', int(res), not what  # the files of a shrinking domain do not say where it is
d.cache_type, d.cache_directory, d.cache_frame_start, d.cache_frame_end = 'ALL', out, 1, int(last)
d.use_adaptive_timesteps, d.cfl_condition, d.timesteps_max, d.timesteps_min = True, 4, 4, 1
d.alpha, d.beta, d.vorticity = .5, 1.4, .28  # smoke rises a little, heat a lot
d.burning_rate, d.flame_smoke, d.flame_vorticity, d.flame_max_temp, d.flame_ignition = .5, 2.4, .9, 3., 1.4
d.use_dissolve_smoke, d.dissolve_speed, d.use_dissolve_smoke_log = True, 130, True
for b in ('back', 'front', 'left', 'right', 'top'):
    setattr(d, f'use_collision_border_{b}', False)
d.use_collision_border_bottom = True


def source(name, at, size, a, b, vel, fuel=1.6, kind='BOTH'):
    o = cube(name, at, size)
    f = o.modifiers.new('fluid', 'FLUID')
    f.fluid_type = 'FLOW'
    w = f.flow_settings
    w.flow_type, w.flow_behavior, w.fuel_amount, w.temperature, w.density = kind, 'INFLOW', fuel, 2., .9
    w.use_initial_velocity, w.velocity_coord, w.velocity_random = True, vel, 1.8
    w.smoke_color = (.12, .11, .1)
    for fr, on in ((0, False), (a, True), (b, False)):
        w.use_inflow = on
        w.keyframe_insert('use_inflow', frame=fr)


if what:
    for i in range(9):
        a, k = i / 9 * math.tau + random.random() * .5, random.uniform(.2, .9)
        source(f'jet{i}', (math.cos(a) * k * .5, math.sin(a) * k * .5, .25), (random.uniform(.3, .6),) * 3, 1, 4 + i % 3,
               (math.cos(a) * k * 9, math.sin(a) * k * 9, random.uniform(5, 13)), random.uniform(1., 2.))
    source('dust', (0, 0, .15), (1.6, 1.6, .3), 1, 7, (0, 0, 2.5), 0, 'SMOKE')
else:
    for i in range(11):  # the blast is not even: eleven jets of different strength
        y, z = -3.6 + i * .72 + random.uniform(-.3, .3), random.uniform(.8, 4.6)
        source(f'jet{i}', (.3, y, z), (.6, random.uniform(.35, 1.), random.uniform(.35, 1.)), 14 + i % 3, 18 + i * 5 % 6, (random.uniform(8, 21), y * random.uniform(.8, 2.4), random.uniform(-1, 7)), random.uniform(1., 2.))
    source('dust', (1, 0, .3), (1, 8, .4), 14, 30, (8, 0, .6), 0, 'SMOKE')
    for i in range(3):  # what keeps burning
        source(f'fire{i}', ((1.2, .4, 2.6)[i], (-3.9, 4.1, 5.2)[i], .25), (.8, .7, .3), 22, int(last), (.3, 0, 1.2), .75)
    for wall in (((-.2, 7.6, 5), (.8, 6, 10)), ((-.2, -7.6, 5), (.8, 6, 10)), ((-.2, 0, 8.6), (.8, 10, 5))):
        o = cube('wall', *wall)
        f = o.modifiers.new('fluid', 'FLUID')
        f.fluid_type = 'EFFECTOR'
bpy.context.view_layer.objects.active = dom
dom.select_set(True)
t = time.time()
print('BAKE', bpy.ops.fluid.bake_all(), round(time.time() - t, 1), flush=True)
bpy.ops.wm.save_as_mainfile(filepath=out + '/blast.blend')
