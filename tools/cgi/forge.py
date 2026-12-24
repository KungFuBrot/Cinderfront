"""A small forge for hard surfaces: armour plates, joints, cables. Everything is built from numbers, forward is +X, up is +Z."""
import bpy, bmesh, math
from mathutils import Matrix, Vector
from kit import metal, new_mat, node, math_, ramp

M = {}


def wave():
    """Node group: 0 where the mind has not reached a place yet, 1 where it has. The value 'front' is how far it has come (world x)"""
    g = bpy.data.node_groups.new('wave', 'ShaderNodeTree')
    g.interface.new_socket('state', in_out='OUTPUT', socket_type='NodeSocketFloat')
    v, geo, sep, o = node(g, 'ShaderNodeValue'), node(g, 'ShaderNodeNewGeometry'), node(g, 'ShaderNodeSeparateXYZ'), node(g, 'NodeGroupOutput')
    v.name = 'front'
    v.outputs[0].default_value = -99
    n = node(g, 'ShaderNodeTexNoise', Scale=.7)
    g.links.new(geo.outputs['Position'], n.inputs[0])
    g.links.new(geo.outputs['Position'], sep.inputs[0])
    far = math_(g, 'ADD', math_(g, 'SUBTRACT', v.outputs[0], sep.outputs[0]), ramp(g, n.outputs[0], .3, .7, -1.2, 1.2))
    g.links.new(ramp(g, far, 0, .5), o.inputs[0])
    return g


def awake(name, calm, calm_power, angry, power):
    """a light that turns from calm to angry when the wave passes"""
    m, t, b = new_mat(name)
    b.inputs['Base Color'].default_value, b.inputs['Roughness'].default_value = (.004, .004, .005, 1), .12
    w = node(t, 'ShaderNodeGroup')
    w.node_tree = bpy.data.node_groups['wave']
    mix = node(t, 'ShaderNodeMix', data_type='RGBA')
    mix.inputs[6].default_value, mix.inputs[7].default_value = (*calm, 1), (*angry, 1)
    t.links.new(w.outputs[0], mix.inputs[0])
    t.links.new(mix.outputs[2], b.inputs['Emission Color'])
    t.links.new(ramp(t, w.outputs[0], 0, 1, calm_power, power), b.inputs['Emission Strength'])
    return m


def mats():
    M.clear()
    wave()
    red = (1, .012, .003)
    M.update(
        gun=metal('gun', (.030, .032, .036, 1), 1, .36, .7, 3, .3, .05), plate=metal('plate', (.085, .09, .098, 1), 1, .33, .9, 3, .35, .05),
        char=metal('char', (.010, .010, .011, 1), 0, .5, .1, 5, .25, .05), steel=metal('steel', (.45, .46, .48, 1), 1, .24, .3, 4, .2, .04),
        red=metal('red', (.23, .012, .007, 1), .2, .42, 1., 4, .3, .05), paint=metal('paint', (.42, .40, .36, 1), 0, .6, .9, 6, .5, .03),
        amber=metal('amber', (.48, .22, .03, 1), 0, .55, .9, 5, .4, .05),
        wall=metal('wall', (.045, .05, .056, 1), .8, .5, .8, .35, .6, .15), beam=metal('beam', (.07, .06, .052, 1), .7, .55, .9, .5, .6, .15),
        eye=awake('eye', (.25, .55, 1), .12, red, 9), slit=awake('slit', (.2, .5, 1), .5, red, 4),
        lamp=awake('lamp', (.45, .72, 1), 4, red, 1.6), core=awake('core', (.12, .42, 1), 5, red, 4.5), small=awake('small', (.3, .8, 1), 2.5, red, 4))
    return M


LIGHTS = ('eye', 'slit', 'lamp', 'core', 'small')


class Part:
    """Collects shapes, then melts them into one mesh with bevelled edges. Lights go into a mesh of their own."""
    def __init__(self, name):
        self.name, self.lots = name, []

    def add(self, bm, mat, bevel=0., smooth=False):
        self.lots.append((bm, mat, bevel, smooth))
        return bm

    # a plate: the hull around some points. both: mirrored points belong to the same plate, pair: a second plate on the other side.
    # cuts: planes (point, normal) along which the plate is split, leaving a gap
    def hull(self, mat, pts, bevel=.004, cuts=(), gap=.005, both=False, pair=False):
        if pair:
            self.hull(mat, [(x, -y, z) for x, y, z in pts], bevel, [((c[0], -c[1], c[2]), (n[0], -n[1], n[2])) for c, n in cuts], gap)
        if both:
            pts = list(pts) + [(x, -y, z) for x, y, z in pts]
        lots = [pts]
        for c, n in cuts:
            c, n, out = Vector(c), Vector(n).normalized(), []
            for p in lots:
                for s in (1, -1):
                    bm = self.cage(p)
                    g = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=c + n * gap / 2 * s, plane_no=n * s,
                                               clear_inner=True)
                    q = [tuple(v.co) for v in bm.verts]
                    bm.free()
                    if len(q) > 3:
                        out.append(q)
            lots = out
        for p in lots:
            self.add(self.cage(p), mat, bevel)

    @staticmethod
    def cage(p):
        bm = bmesh.new()
        for v in p:
            bm.verts.new(v)
        r = bmesh.ops.convex_hull(bm, input=bm.verts[:])
        bmesh.ops.delete(bm, geom=list({*[v for v in bm.verts if not v.link_faces]}), context='VERTS')
        bmesh.ops.dissolve_limit(bm, angle_limit=.02, verts=bm.verts[:], edges=bm.edges[:])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        return bm

    def box(self, mat, at, size, bevel=.003, rot=(0, 0, 0), pair=False):
        for s in ((1, -1) if pair else (1,)):
            bm = bmesh.new()
            bmesh.ops.create_cube(bm, size=1)
            R = Matrix.LocRotScale(Vector(at), None, None) @ (Matrix.Rotation(rot[2], 4, 'Z') @ Matrix.Rotation(rot[1], 4, 'Y')
                                                             @ Matrix.Rotation(rot[0], 4, 'X')) @ Matrix.Diagonal((*size, 1))
            bm.transform(R)
            if s < 0:
                self.flip(bm)
            self.add(bm, mat, bevel)

    @staticmethod
    def flip(bm):
        bm.transform(Matrix.Diagonal((1, -1, 1, 1)))
        bmesh.ops.reverse_faces(bm, faces=bm.faces[:])

    def turn(self, mat, a, b, prof, n=28, pair=False, ring=False):
        """turned on a lathe along a -> b. prof: [(where 0..1, radius), ...]. ring: open in the middle, the outline is closed"""
        a, b = Vector(a), Vector(b)
        for s in ((1, -1) if pair else (1,)):
            bm, d = bmesh.new(), b - a
            q = d.to_track_quat('Z', 'Y')
            rings = [[bm.verts.new(a + d * t + q @ Vector((math.cos(i / n * math.tau) * r, math.sin(i / n * math.tau) * r, 0))) for i in range(n)] for t, r in prof]
            for u, v in zip(rings, rings[1:] + rings[:1] if ring else rings[1:]):
                for i in range(n):
                    bm.faces.new((u[i], u[(i + 1) % n], v[(i + 1) % n], v[i]))
            if not ring:
                bm.faces.new(rings[0][::-1])
                bm.faces.new(rings[-1])
            if s < 0:
                self.flip(bm)
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
            self.add(bm, mat, min(.0025, max(r for _, r in prof) * .12), True)

    def rod(self, mat, a, b, r, pair=False, n=20):
        self.turn(mat, a, b, [(0, r), (1, r)], n, pair)

    def piston(self, a, b, r, pair=False):
        self.turn('gun', a, b, [(0, r), (.05, r * 1.25), (.1, r * 1.25), (.1, r), (.5, r), (.5, r * 1.3), (.58, r * 1.3), (.58, r * .7)], 20, pair)
        self.rod('steel', Vector(a).lerp(Vector(b), .55), b, r * .55, pair)
        for p in (a, b):
            self.rod('char', (p[0], p[1] - r * 1.3, p[2]), (p[0], p[1] + r * 1.3, p[2]), r * 1.25, pair, 16)

    def cable(self, mat, pts, r, pair=False, n=9, step=7):
        for s in ((1, -1) if pair else (1,)):
            P = [Vector(p) for p in pts]
            P = [P[0] * 2 - P[1], *P, P[-1] * 2 - P[-2]]
            line = []
            for i in range(1, len(P) - 2):
                for k in range(step):
                    t = k / step
                    a, b, c, d = P[i - 1:i + 3]
                    line.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
            line.append(P[-2])
            bm, rings, up = bmesh.new(), [], Vector((.3, .2, 1)).normalized()
            for i, p in enumerate(line):
                d = (line[min(i + 1, len(line) - 1)] - line[max(i - 1, 0)]).normalized()
                x = d.cross(up).normalized()
                y = d.cross(x)
                rings.append([bm.verts.new(p + (x * math.cos(j / n * math.tau) + y * math.sin(j / n * math.tau)) * r) for j in range(n)])
            for u, v in zip(rings, rings[1:]):
                for j in range(n):
                    bm.faces.new((u[j], u[(j + 1) % n], v[(j + 1) % n], v[j]))
            if s < 0:
                self.flip(bm)
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
            self.add(bm, mat, 0, True)

    def bolts(self, at, r=.005, nrm=(1, 0, 0), pair=False, mat='steel'):
        n = Vector(nrm).normalized()
        for p in at:
            p = Vector(p)
            self.turn(mat, p - n * r, p + n * r * .8, [(0, r), (.75, r), (1, r * .7)], 6, pair)

    def lens(self, at, r, nrm=(1, 0, 0), pair=False, glow='eye'):
        n, p = Vector(nrm).normalized(), Vector(at)
        self.turn('gun', p - n * r * 1.6, p + n * r * .5, [(0, r * 1.75), (.7, r * 1.75), (1, r * 1.5), (1, r * 1.12), (.0, r * 1.05)], 32, pair, True)
        self.turn('steel', p + n * r * .1, p + n * r * .34, [(0, r * 1.2), (.6, r * 1.2), (1, r * 1.1), (.9, r * 1.0), (0, r * 1.0)], 32, pair, True)
        self.turn(glow, p - n * r * .3, p + n * r * .28, [(0, r), (.45, r), (.7, r * .86), (.9, r * .5), (1, r * .15)], 28, pair)

    def text(self, mat, s, at, size, face, up=(0, 0, 1)):
        """stencil on a surface that faces `face`"""
        cu = bpy.data.curves.new('t', 'FONT')
        cu.body, cu.size, cu.extrude, cu.align_x, cu.align_y = s, size, .0004, 'CENTER', 'CENTER'
        o = bpy.data.objects.new('t', cu)
        bpy.context.scene.collection.objects.link(o)
        me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        z = Vector(face).normalized()
        x = Vector(up).cross(z).normalized()
        R = Matrix((x, z.cross(x), z)).transposed().to_4x4()
        bm = bmesh.new()
        bm.from_mesh(me)
        bm.transform(Matrix.Translation(at) @ R)
        self.add(bm, mat, 0)
        bpy.data.objects.remove(o)
        bpy.data.meshes.remove(me)

    def bake(self):
        """-> [mesh, mesh of the lights or None]"""
        out = []
        for lights in (False, True):
            lots = [l for l in self.lots if (l[1] in LIGHTS) == lights]
            if not lots:
                out.append(None)
                continue
            names, big = list(dict.fromkeys(l[1] for l in lots)), bmesh.new()
            tmp = bpy.data.meshes.new('tmp')
            for bm, mat, bevel, smooth in lots:
                if bevel:
                    es = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > .45]
                    if es:
                        bmesh.ops.bevel(bm, geom=es, offset=bevel, segments=2, profile=.6, affect='EDGES', clamp_overlap=True)
                for f in bm.faces:
                    f.material_index, f.smooth = names.index(mat), True
                bm.to_mesh(tmp)
                bm.free()
                big.from_mesh(tmp)
            me = bpy.data.meshes.new(self.name + ('_glow' if lights else ''))
            big.to_mesh(me)
            big.free()
            for n in names:
                me.materials.append(M[n])
            o = bpy.data.objects.new('t', me)
            bpy.context.scene.collection.objects.link(o)
            me.set_sharp_from_angle(angle=.9)
            w = o.modifiers.new('w', 'WEIGHTED_NORMAL')
            w.keep_sharp = True
            done = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
            done.name = me.name
            bpy.data.objects.remove(o)
            bpy.data.meshes.remove(tmp)
            out.append(done)
        self.lots = []
        return out
