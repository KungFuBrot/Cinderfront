"""Figures of the game for the film: loads what export.mjs has written, gives it skin or steel, and lets it move."""
import bpy, json, pathlib
import numpy as np
from mathutils import Vector
from kit import node, math_, ramp, new_mat

FOLDER, SKINS = None, {}


def attr(t, name, out='Color'):
    return node(t, 'ShaderNodeAttribute', attribute_name=name).outputs[out]


def look(kind, team=(.32, .02, .01), wet=.5, glow=6.):
    """living: skin that lets light in, wet, with pores. tech: painted and worn metal. Colours come from the model"""
    k = (kind, team, wet, glow)
    if k in SKINS:
        return SKINS[k]
    m, t, b = new_mat(kind)
    L = t.links.new
    col, sep, pos = attr(t, 'col'), node(t, 'ShaderNodeSeparateColor'), node(t, 'ShaderNodeTexCoord').outputs['Object']
    L(attr(t, 'mat'), sep.inputs[0])
    metal, rough, shine, tint = sep.outputs[0], sep.outputs[1], sep.outputs[2], attr(t, 'mat', 'Alpha')
    big, mid, fine = (node(t, 'ShaderNodeTexNoise', Scale=s, Detail=d, Roughness=.62) for s, d in ((2.3, 5.), (9., 8.), (46., 5.)))
    for n in (big, mid, fine):
        L(pos, n.inputs[0])
    tc = node(t, 'ShaderNodeMix', data_type='RGBA', blend_type='MULTIPLY')
    tc.inputs[7].default_value = (*[min(1, c * 2.2) for c in team], 1)
    L(ramp(t, tint, .4, .6), tc.inputs[0])
    L(col, tc.inputs[6])
    dirt = node(t, 'ShaderNodeMix', data_type='RGBA', blend_type='MULTIPLY')
    L(tc.outputs[2], dirt.inputs[6])
    g = node(t, 'ShaderNodeMapRange')
    for q, v in zip(('From Min', 'From Max', 'To Min', 'To Max'), (.3, .7, .35, 1.25)):
        g.inputs[q].default_value = v
    L(math_(t, 'ADD', math_(t, 'MULTIPLY', big.outputs[0], .55), math_(t, 'MULTIPLY', mid.outputs[0], .45)), g.inputs[0])
    gray = node(t, 'ShaderNodeCombineColor')
    for i in range(3):
        L(g.outputs[0], gray.inputs[i])
    dirt.inputs[0].default_value = .85
    L(gray.outputs[0], dirt.inputs[7])
    out = dirt.outputs[2]
    if kind == 'tech':  # bare metal where the paint has gone
        st = node(t, 'ShaderNodeMapping')
        st.inputs['Scale'].default_value, st.inputs['Rotation'].default_value = (4, 60, 16), (.4, .3, .5)
        scr = node(t, 'ShaderNodeTexNoise', Scale=1.6, Detail=3.)
        L(pos, st.inputs[0])
        L(st.outputs[0], scr.inputs[0])
        bare = math_(t, 'MULTIPLY', ramp(t, scr.outputs[0], .60, .70), ramp(t, mid.outputs[0], .5, .62, 0, .7))
        w = node(t, 'ShaderNodeMix', data_type='RGBA')
        w.inputs[7].default_value = (.33, .31, .29, 1)
        L(bare, w.inputs[0])
        L(out, w.inputs[6])
        out = w.outputs[2]
        L(math_(t, 'MAXIMUM', metal, bare), b.inputs['Metallic'])
        L(math_(t, 'ADD', math_(t, 'MULTIPLY', rough, .75), ramp(t, mid.outputs[0], .35, .65, -.08, .18)), b.inputs['Roughness'])
    else:
        L(ramp(t, metal, .3, .9), b.inputs['Metallic'])
        L(math_(t, 'MAXIMUM', math_(t, 'SUBTRACT', rough, ramp(t, mid.outputs[0], .45, .6, 0, wet)), .16), b.inputs['Roughness'])
        b.inputs['Subsurface Weight'].default_value, b.inputs['Subsurface Scale'].default_value = .22, .05
        b.inputs['Subsurface Radius'].default_value = (1, .28, .14)
    bp = node(t, 'ShaderNodeBump', Strength=.45 if kind == 'living' else .12, Distance=.02)
    L(math_(t, 'ADD', math_(t, 'MULTIPLY', mid.outputs[0], .7), math_(t, 'MULTIPLY', fine.outputs[0], .5)), bp.inputs['Height'])
    L(bp.outputs[0], b.inputs['Normal'])
    L(out, b.inputs['Base Color'])
    L(col, b.inputs['Emission Color'])
    L(math_(t, 'MULTIPLY', ramp(t, shine, .25, 2.4, 0, 1), glow), b.inputs['Emission Strength'])
    SKINS[k] = m
    return m


def curves_for(ob, name):
    """an empty action on an object -> its place for curves"""
    a = bpy.data.actions.new(name)
    slot = a.slots.new(id_type='OBJECT', name=ob.name)
    ob.animation_data_create()
    ob.animation_data.action, ob.animation_data.action_slot = a, slot
    return a.layers.new('l').strips.new(type='KEYFRAME').channelbag(slot, ensure=True).fcurves


def curve(fc, path, i, frames, values):
    c = fc.new(path, index=i)
    c.keyframe_points.add(len(frames))
    c.keyframe_points.foreach_set('co', np.stack([frames, values], 1).astype(np.float32).ravel())
    c.keyframe_points.foreach_set('interpolation', np.ones(len(frames), np.int32))
    c.update()


class Figure:
    def __init__(self, id, kind=None, **o):
        h = self.h = json.loads((pathlib.Path(FOLDER) / f'{id}.json').read_text())
        self.raw = (pathlib.Path(FOLDER) / f'{id}.bin').read_bytes()
        self.id, self.sc, self.parts, self.n = id, h['sc'], h['parts'], 0
        self.mat = look(kind or ('living' if h['org'] else 'tech'), **o)
        self.meshes = [self.mesh(m, i) for i, m in enumerate(h['meshes'])]

    def arr(self, a, w):
        return np.frombuffer(self.raw, '<' + a[2], a[1], a[0]).reshape(-1, w)

    def mesh(self, m, i):
        v, f = self.arr(m['v'], 3), self.arr(m['f'], 3).astype(np.int32)
        a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]
        f = f[np.linalg.norm(np.cross(b - a, c - a), axis=1) > 1e-10]
        me = bpy.data.meshes.new(f'{self.id}{i}')
        me.vertices.add(len(v))
        me.vertices.foreach_set('co', v.ravel())
        me.loops.add(f.size)
        me.loops.foreach_set('vertex_index', f.ravel())
        me.polygons.add(len(f))
        me.polygons.foreach_set('loop_start', np.arange(0, f.size, 3, np.int32))
        me.polygons.foreach_set('use_smooth', np.ones(len(f), bool))
        me.update(calc_edges=True)
        c = np.ones((len(v), 4), np.float32)
        c[:, :3] = self.arr(m['c'], 3)
        for n, d in (('col', c), ('mat', self.arr(m['m'], 4))):
            me.attributes.new(n, 'FLOAT_COLOR', 'POINT').data.foreach_set('color', d.ravel())
        me.normals_split_custom_set_from_vertices(self.arr(m['n'], 3).tolist())
        me.materials.append(self.mat)
        return m, me

    def keys(self, clip, start, last, speed):
        n, a = self.h['clips'][clip]
        k = self.arr(a, 8).reshape(n, len(self.parts), 8)
        i = np.clip((np.arange(-1, last + 2) * speed + start), 0, n - 1)
        lo, hi, f = np.floor(i).astype(int), np.ceil(i).astype(int), (i % 1)[:, None, None]
        q = k[hi].copy()
        q[..., 3:7] *= np.where((k[lo][..., 3:7] * q[..., 3:7]).sum(-1, keepdims=True) < 0, -1, 1)
        q = k[lo] * (1 - f) + q * f
        for t in range(1, len(q)):  # neighbours on the same side, or it spins round
            q[t, :, 3:7] *= np.where((q[t - 1, :, 3:7] * q[t, :, 3:7]).sum(-1, keepdims=True) < 0, -1, 1)
        q[..., 3:7] /= np.linalg.norm(q[..., 3:7], axis=-1, keepdims=True)
        return np.arange(-1, last + 2, dtype=np.float32), q

    def rig(self, clip='idle', start=0., last=120, speed=1.):
        """-> collection with one moving figure, to be put on the stage as often as you like"""
        self.n += 1
        col, name = bpy.data.collections.new(f'{self.id}.{self.n}'), f'{self.id}.{self.n}'
        fr, k = self.keys(clip, start, last, speed)
        rigid = [m for m in self.meshes if m[0]['part'] >= 0]
        for m, me in rigid:
            o, p = bpy.data.objects.new(f"{name}.{self.parts[m['part']]}", me), m['part']
            col.objects.link(o)
            o.rotation_mode = 'QUATERNION'
            fc = curves_for(o, o.name)
            for path, j, w in (('location', 0, 3), ('rotation_quaternion', 3, 4)):
                for i in range(w):
                    curve(fc, path, i, fr, k[:, p, j + i])
            for i in range(3):
                curve(fc, 'scale', i, fr, k[:, p, 7])
        soft = [m for m in self.meshes if m[0]['part'] < 0]
        if soft:
            arm = bpy.data.armatures.new(name)
            ob = bpy.data.objects.new(name, arm)
            bpy.context.scene.collection.objects.link(ob)
            bpy.context.view_layer.objects.active = ob
            bpy.ops.object.mode_set(mode='EDIT')
            for n in self.parts:
                e = arm.edit_bones.new(n)
                e.head, e.tail = (0, 0, 0), (0, .1, 0)
            bpy.ops.object.mode_set(mode='OBJECT')
            bpy.context.scene.collection.objects.unlink(ob)
            col.objects.link(ob)
            fc = curves_for(ob, name)
            for p, n in enumerate(self.parts):
                ob.pose.bones[n].rotation_mode = 'QUATERNION'
                for path, j, w in (('location', 0, 3), ('rotation_quaternion', 3, 4)):
                    for i in range(w):
                        curve(fc, f'pose.bones["{n}"].{path}', i, fr, k[:, p, j + i])
                for i in range(3):
                    curve(fc, f'pose.bones["{n}"].scale', i, fr, k[:, p, 7])
            for m, me in soft:
                o = bpy.data.objects.new(name + '.body', me)
                col.objects.link(o)
                o.parent = ob
                B, W = self.arr(m['b'], 4).astype(int), self.arr(m['w'], 4)
                for p, n in enumerate(self.parts):
                    g = o.vertex_groups.new(name=n)
                    w = (W * (B == p)).sum(1)
                    lv = np.round(w * 24) / 24  # weights in 24 steps, so that whole lots can be set at once
                    for x in np.unique(lv[lv > 0]):
                        g.add(np.flatnonzero(lv == x).tolist(), float(x), 'REPLACE')
                o.modifiers.new('a', 'ARMATURE').object = ob
        return col


def put(col, rig, at, ang=0., k=1., to=None, frames=None):
    """places a rig. to: where it has got to in the last frame (frames: first, last)"""
    e = bpy.data.objects.new(rig.name + '.at', None)
    e.instance_type, e.instance_collection = 'COLLECTION', rig
    e.location, e.rotation_euler, e.scale = at, (0, 0, ang), (k, k, k)
    col.objects.link(e)
    if to is not None:
        a, b = frames
        fc = curves_for(e, e.name)
        d = (Vector(to) - Vector(at)) / (b - a)
        for i in range(3):
            curve(fc, 'location', i, [a - 2, b + 2], [at[i] - d[i] * 2, to[i] + d[i] * 2])
    return e
