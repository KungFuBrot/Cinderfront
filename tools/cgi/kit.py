"""Building blocks for the CGI film: brings models of the game into Blender (see export.mjs) and gives them real materials."""
import bpy, json, math, pathlib, random
from mathutils import Matrix, Vector, Euler

MODELS = None  # folder with the exported json files, set by the caller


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


def light(name, col, power, by_object=False):
    """A glowing surface. by_object: the colour of the object (animated) decides how bright it is"""
    m, t, b = new_mat(name)
    b.inputs['Base Color'].default_value = (.01, .01, .01, 1)
    b.inputs['Roughness'].default_value = .25
    b.inputs['Emission Color'].default_value = col
    b.inputs['Emission Strength'].default_value = power
    if by_object:
        o = node(t, 'ShaderNodeObjectInfo')
        t.links.new(o.outputs['Color'], b.inputs['Emission Color'])
        t.links.new(math_(t, 'MULTIPLY', o.outputs['Alpha'], power), b.inputs['Emission Strength'])
    return m


MATS = {}
LOOK = {  # material of the game: colour, metalness, roughness, wear
    'gun': ((.022, .024, .028, 1), 1, .34, .6), 'plate': ((.055, .06, .068, 1), 1, .3, .9), 'char': ((.008, .008, .009, 1), .3, .55, .1),
    'blade': ((.5, .52, .55, 1), 1, .2, .3), 'silver': ((.42, .44, .47, 1), 1, .22, .3), 'team': ((.16, .012, .008, 1), .4, .42, 1.),
    'warn': ((.3, .02, .01, 1), .2, .45, .8), 'track': ((.012, .012, .013, 1), .6, .6, .5),
}


def game_mat(n, spec):
    if n not in MATS:
        if n in LOOK:
            c, me, r, w = LOOK[n]
            MATS[n] = metal('g_' + n, c, me, r, w, 1.6)
        elif len(spec) > 3 and spec[3] > .3:
            MATS[n] = light('g_' + n, rgb(spec[0]), 9 if n == 'glowR' else 6, n == 'glowR')
        else:
            MATS[n] = metal('g_' + n, rgb(spec[0]), max(0, spec[1]), spec[2])
    return MATS[n]


class Model:
    """Meshes of a model, one or two per part (lights apart, so that they can be switched)"""
    def __init__(self, id):
        d = json.loads((pathlib.Path(MODELS) / f'{id}.json').read_text())
        self.id, self.sc, self.parts = id, d['sc'], []
        for p in d['parts']:
            meshes = []
            for glow in (False, True):
                by = {m: o for m, o in p['by'].items() if (m == 'glowR') == glow}
                if by:
                    meshes.append(self.mesh(f"{id}_{p['n']}{'_glow' if glow else ''}", by, d['mat']))
            self.parts.append((p['n'], p['parent'], Vector((p['p'][0], -p['p'][2], p['p'][1])), meshes))

    @staticmethod
    def mesh(name, by, spec):
        v, n, f, mi = [], [], [], []
        me = bpy.data.meshes.new(name)
        for k, (m, o) in enumerate(by.items()):
            at = len(v)
            V, N, F = o['v'], o['n'], o['f']
            v += [(V[i], -V[i + 2], V[i + 1]) for i in range(0, len(V), 3)]
            n += [(N[i], -N[i + 2], N[i + 1]) for i in range(0, len(N), 3)]
            tri = [(F[i] + at, F[i + 1] + at, F[i + 2] + at) for i in range(0, len(F), 3)]
            tri = [t for t in tri if len({v[j] for j in t}) == 3]
            f += tri
            mi += [k] * len(tri)
            me.materials.append(game_mat(m, spec[m]))
        me.from_pydata(v, [], f)
        me.polygons.foreach_set('material_index', mi)
        me.polygons.foreach_set('use_smooth', [True] * len(f))
        me.normals_split_custom_set_from_vertices(n)
        me.update()
        return me

    def spawn(self, name, col, at=(0, 0, 0), ang=0., k=None):
        root = bpy.data.objects.new(name, None)
        col.objects.link(root)
        root.location, root.rotation_euler, root.scale = at, (0, 0, ang), [k or self.sc] * 3
        obs = {}
        for i, (n, parent, p, meshes) in enumerate(self.parts):
            e = bpy.data.objects.new(f'{name}.{n}', meshes[0] if meshes else None)
            col.objects.link(e)
            e.parent = root if parent < 0 else obs[self.parts[parent][0]]
            e.location = p
            e.rotation_mode = 'XYZ'
            e['rest'] = tuple(p)
            obs[n] = e
            for m in meshes[1:]:
                g = bpy.data.objects.new(f'{name}.{n}.glow', m)
                col.objects.link(g)
                g.parent = e
                g.color = (1, .02, .004, 1)
        return root, obs


def pose(e, y=0., x=0., z=0., rx=0., ry=0., rz=0.):
    """Pose of the game (Y up) for one part"""
    r = e['rest']
    e.location = (r[0] + x, r[1] - z, r[2] + y)
    e.rotation_euler = (rx, -rz, ry)  # x stays, the game's z axis is -y here, its y axis is z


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
    MATS.clear()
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
