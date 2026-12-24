"""Building blocks for the CGI film: materials, lights, cameras, the simulated fire, and what a lens does to a picture."""
import bpy
from mathutils import Vector


def new_mat(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    return m, m.node_tree, m.node_tree.nodes['Principled BSDF']


def node(t, kind, **o):
    n = t.nodes.new(kind)
    for k, v in o.items():
        if k in n.inputs.keys():
            n.inputs[k].default_value = v
        else:
            setattr(n, k, v)
    return n


def rgb(h):
    f = lambda c: ((c / 255 + .055) / 1.055) ** 2.4 if c > 10 else c / 255 / 12.92
    return (f(h >> 16), f(h >> 8 & 255), f(h & 255), 1)


def ramp(t, src, a, b, lo=0., hi=1.):
    n = node(t, 'ShaderNodeMapRange')
    for k, v in zip(('From Min', 'From Max', 'To Min', 'To Max'), (a, b, lo, hi)):
        n.inputs[k].default_value = v
    t.links.new(src, n.inputs['Value'])
    return n.outputs['Result']


def math_(t, op, a, b):
    n = node(t, 'ShaderNodeMath', operation=op)
    for i, x in enumerate((a, b)):
        if isinstance(x, (int, float)):
            n.inputs[i].default_value = x
        else:
            t.links.new(x, n.inputs[i])
    return n.outputs[0]


def metal(name, col, metallic, rough, wear=.5, scale=1., dust=.35, bump=.12, coord='Object'):
    """Used metal: smudges in the gloss, fine scratches, bare streaks, and dust on whatever faces up"""
    m, t, b = new_mat(name)
    L = t.links.new
    co = node(t, 'ShaderNodeTexCoord').outputs[coord]
    big = node(t, 'ShaderNodeTexNoise', Scale=5. * scale, Detail=6., Roughness=.65)
    fine = node(t, 'ShaderNodeTexNoise', Scale=60. * scale, Detail=3.)
    st = node(t, 'ShaderNodeMapping')
    st.inputs['Scale'].default_value = (3 * scale, 90 * scale, 14 * scale)
    st.inputs['Rotation'].default_value = (.3, .5, .4)
    scr = node(t, 'ShaderNodeTexNoise', Scale=2., Detail=2.)
    for a, n in ((co, big), (co, fine), (co, st), (st.outputs[0], scr)):
        L(a, n.inputs[0])
    s = ramp(t, scr.outputs[0], .62, .72)
    worn = math_(t, 'MULTIPLY', s, ramp(t, big.outputs[0], .5, .7, 0, wear))
    mix = node(t, 'ShaderNodeMix', data_type='RGBA')
    mix.inputs[6].default_value = col
    mix.inputs[7].default_value = tuple(min(1, c * 2.2 + .12) for c in col[:3]) + (1,)
    L(worn, mix.inputs[0])
    geo = node(t, 'ShaderNodeNewGeometry')
    sep = node(t, 'ShaderNodeSeparateXYZ')
    L(geo.outputs['Normal'], sep.inputs[0])
    up = math_(t, 'MULTIPLY', ramp(t, sep.outputs[2], .35, 1), ramp(t, big.outputs[0], .35, .65, 0, dust))
    mix2 = node(t, 'ShaderNodeMix', data_type='RGBA')
    mix2.inputs[7].default_value = (.075, .062, .052, 1)
    L(up, mix2.inputs[0])
    L(mix.outputs[2], mix2.inputs[6])
    L(mix2.outputs[2], b.inputs['Base Color'])
    ro = math_(t, 'ADD', ramp(t, big.outputs[0], .3, .7, max(.08, rough - .16), rough + .16), math_(t, 'MULTIPLY', up, .5))
    L(ro, b.inputs['Roughness'])
    L(math_(t, 'MULTIPLY', math_(t, 'SUBTRACT', 1, up), metallic), b.inputs['Metallic'])
    bp = node(t, 'ShaderNodeBump', Strength=bump, Distance=.01)
    L(math_(t, 'ADD', math_(t, 'MULTIPLY', fine.outputs[0], .5), math_(t, 'MULTIPLY', worn, -1)), bp.inputs['Height'])
    L(bp.outputs[0], b.inputs['Normal'])
    return m


def light(name, col, power):
    """A glowing surface"""
    m, t, b = new_mat(name)
    b.inputs['Base Color'].default_value = (.01, .01, .01, 1)
    b.inputs['Roughness'].default_value = .25
    b.inputs['Emission Color'].default_value = col
    b.inputs['Emission Strength'].default_value = power
    return m


def area(col, at, to, size, power, color, name='area', shape='RECTANGLE', size_y=None):
    l = bpy.data.lights.new(name, 'AREA')
    l.shape, l.size, l.energy, l.color = shape, size, power, color
    if size_y:
        l.size_y = size_y
    o = bpy.data.objects.new(name, l)
    col.objects.link(o)
    o.location = at
    o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
    return o


def camera(col, at, to, lens, focus=None, fstop=2.8):
    c = bpy.data.cameras.new('cam')
    c.lens, c.sensor_width = lens, 36
    o = bpy.data.objects.new('cam', c)
    col.objects.link(o)
    o.location = at
    o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
    if focus:
        c.dof.use_dof, c.dof.focus_distance, c.dof.aperture_fstop = True, focus, fstop
    return o


def fresh(w=1536, h=640, samples=24):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'BLENDER_EEVEE'
    s.render.resolution_x, s.render.resolution_y, s.render.fps = w, h, 24
    s.eevee.taa_render_samples = samples
    s.eevee.use_raytracing = True
    s.view_settings.view_transform, s.view_settings.look = 'AgX', 'AgX - Medium High Contrast'
    s.world = bpy.data.worlds.new('w')
    s.world.use_nodes = True
    s.world.node_tree.nodes['Background'].inputs[0].default_value = (0, 0, 0, 1)
    return s


def fire(path, col, at=(0, 0, 0), glow=((1, 5.5),), smoke=((1, 7),)):
    """The simulated explosion (blast.py) as an object. glow, smoke: [(frame, how much), ...]"""
    with bpy.data.libraries.load(path) as (src, dst):
        dst.objects = ['domain']
    o = dst.objects[0]
    col.objects.link(o)
    o.location = Vector(at) + Vector(o.location)
    m = bpy.data.materials.new('fire')
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    v, out = node(t, 'ShaderNodeVolumePrincipled'), node(t, 'ShaderNodeOutputMaterial')
    v.inputs['Density Attribute'].default_value = v.inputs['Temperature Attribute'].default_value = ''
    v.inputs['Color'].default_value, v.inputs['Anisotropy'].default_value = (.17, .15, .14, 1), .2
    den, fl = (node(t, 'ShaderNodeAttribute', attribute_name=n) for n in ('density', 'flame'))
    pos = node(t, 'ShaderNodeNewGeometry').outputs['Position']
    n1 = node(t, 'ShaderNodeTexNoise', Scale=2.2, Detail=5., Roughness=.7)  # finer rags than the simulation has
    t.links.new(pos, n1.inputs[0])
    rag = ramp(t, n1.outputs[0], .35, .65, .25, 1.6)
    def over_time(keys):
        n = node(t, 'ShaderNodeValue')
        for f, k in keys:
            n.outputs[0].default_value = k
            n.outputs[0].keyframe_insert('default_value', frame=f)
        return n.outputs[0]
    t.links.new(math_(t, 'MULTIPLY', math_(t, 'MULTIPLY', den.outputs['Fac'], rag), over_time(smoke)), v.inputs['Density'])  # it thins out faster than the simulation lets it
    f = math_(t, 'MULTIPLY', fl.outputs['Fac'], rag)
    cr = node(t, 'ShaderNodeValToRGB')
    e = cr.color_ramp.elements
    e[0].position, e[0].color = .0, (.35, .012, .001, 1)
    e[1].position, e[1].color = 1, (1, .46, .10, 1)
    k = e.new(.5)
    k.color = (1, .13, .010, 1)
    t.links.new(f, cr.inputs[0])
    t.links.new(cr.outputs[0], v.inputs['Emission Color'])
    t.links.new(math_(t, 'MULTIPLY', math_(t, 'POWER', f, 1.7), over_time(glow)), v.inputs['Emission Strength'])
    t.links.new(v.outputs[0], out.inputs['Volume'])
    o.data.materials.clear()
    o.data.materials.append(m)
    return o


def finish(s, glare=.55):
    """What a lens does to a picture: glow around lights, a little colour fringing, dark corners, grain"""
    g = bpy.data.node_groups.new('lens', 'CompositorNodeTree')
    g.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor')
    s.compositing_node_group = g
    s.render.use_compositing = True
    rl, out = g.nodes.new('CompositorNodeRLayers'), g.nodes.new('NodeGroupOutput')
    gl = g.nodes.new('CompositorNodeGlare')
    for k, v in {'Type': 'Bloom', 'Quality': 'High', 'Threshold': 1., 'Smoothness': .5, 'Strength': glare, 'Size': .62, 'Saturation': 1.}.items():
        if k in gl.inputs.keys():
            gl.inputs[k].default_value = v
    ld = g.nodes.new('CompositorNodeLensdist')
    ld.inputs['Dispersion'].default_value, ld.inputs['Distortion'].default_value = .012, -.012
    ld.inputs['Fit'].default_value = True
    g.links.new(rl.outputs['Image'], gl.inputs['Image'])
    g.links.new(gl.outputs['Image'], ld.inputs['Image'])
    g.links.new(ld.outputs['Image'], out.inputs[0])
