"""The first people: furs, skin and hair, each modelled out of round pieces that melt together. They look towards +x."""
import bpy, math, random
import numpy as np
from mathutils import Matrix, Vector
from kit import math_, new_mat, node, ramp

BALL = None


def ball():
    global BALL
    if BALL is None:
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1)
        o = bpy.context.object
        me = o.data
        BALL = np.array([v.co[:] for v in me.vertices]), np.array([p.vertices[:] for p in me.polygons])
        bpy.data.objects.remove(o)
    return BALL


def melt(name, chains, mat, size, rough=0., grain=.1):
    """chains of (x, y, z, radius); between two points the thickness changes evenly"""
    V, F = ball()
    vs, fs, n = [], [], 0
    for ch in chains:
        ch = [np.array(p, float) for p in ch]
        pts = [ch[0]]
        for a, b in zip(ch, ch[1:]):
            m = max(1, math.ceil(np.linalg.norm((b - a)[:3]) / (max(.012, min(a[3], b[3])) * .35)))
            pts += [a + (b - a) * i / m for i in range(1, m + 1)]
        for p in pts:
            vs.append(V * p[3] + p[:3])
            fs.append(F + n)
            n += len(V)
    me = bpy.data.meshes.new(name)
    me.from_pydata(np.concatenate(vs).tolist(), [], np.concatenate(fs).tolist())
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    r = o.modifiers.new('r', 'REMESH')
    r.mode, r.voxel_size, r.use_smooth_shade = 'VOXEL', size, True
    q = o.modifiers.new('s', 'SMOOTH')
    q.iterations, q.factor = 5, .5
    if rough:
        x = bpy.data.textures.new(name, 'CLOUDS')
        x.noise_scale, x.noise_depth = grain, 3
        d = o.modifiers.new('d', 'DISPLACE')
        d.texture, d.strength, d.mid_level = x, rough, .5
    out = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(o)
    out.materials.clear()
    out.materials.append(mat)
    return out


def mats():
    def make(name, a, b, scale, rough, bump, stretch=(1, 1, 1), sss=0.):
        m, t, p = new_mat(name)
        L = t.links.new
        mp = node(t, 'ShaderNodeMapping')
        mp.inputs['Scale'].default_value = stretch
        L(node(t, 'ShaderNodeTexCoord').outputs['Object'], mp.inputs[0])
        n, f = node(t, 'ShaderNodeTexNoise', Scale=scale, Detail=5., Roughness=.65), node(t, 'ShaderNodeTexNoise', Scale=scale * 7, Detail=3.)
        L(mp.outputs[0], n.inputs[0])
        L(mp.outputs[0], f.inputs[0])
        c = node(t, 'ShaderNodeMix', data_type='RGBA')
        c.inputs[6].default_value, c.inputs[7].default_value = (*a, 1), (*b, 1)
        L(ramp(t, n.outputs[0], .35, .65), c.inputs[0])
        L(c.outputs[2], p.inputs['Base Color'])
        p.inputs['Roughness'].default_value = rough
        p.inputs['Specular IOR Level'].default_value = .25
        if sss:
            p.inputs['Subsurface Weight'].default_value, p.inputs['Subsurface Scale'].default_value = sss, .012
        h = node(t, 'ShaderNodeBump', Strength=bump, Distance=.02)
        L(math_(t, 'ADD', n.outputs[0], math_(t, 'MULTIPLY', f.outputs[0], .6)), h.inputs['Height'])
        L(h.outputs[0], p.inputs['Normal'])
        return m
    return {'fur': make('fur', (.040, .024, .014), (.16, .10, .06), 9, .95, .9, (1, 1, .35)), 'hide': make('hide', (.09, .052, .028), (.20, .125, .072), 6, .85, .5),
            'skin': make('skin', (.22, .105, .06), (.32, .165, .10), 8, .55, .12, sss=.15), 'hair': make('hair', (.010, .007, .005), (.045, .026, .014), 14, .7, .9, (1, 1, .25))}


def person(M, pose, seed=0, hair='long', beard=False):
    """pose: legs (crossed), knees (pulled up), kneel (hands towards the fire), stand (leaning on a stick)"""
    r = random.Random(seed)
    fur, hide, skin, mane = [], [], [], []
    if pose == 'stand':
        hip, chest, head = Vector((-.02, 0, .92)), Vector((.0, 0, 1.36)), Vector((.09, 0, 1.66))
    elif pose == 'kneel':
        hip, chest, head = Vector((-.14, 0, .30)), Vector((.10, 0, .70)), Vector((.26, 0, .97))
    elif pose == 'knees':
        hip, chest, head = Vector((-.16, 0, .15)), Vector((-.06, 0, .58)), Vector((.08, .02, .86))
    else:
        hip, chest, head = Vector((-.08, 0, .16)), Vector((-.02, 0, .62)), Vector((.09, 0, .92))
    P = lambda v, k: (*v, k)
    up = chest + Vector((-.01, 0, .10))
    fur += [[P(hip, .19), P((hip + chest) / 2 + Vector((-.03, 0, 0)), .165), P(chest, .175)], [P(up + Vector((0, -.17, -.02)), .095), P(up, .11), P(up + Vector((0, .17, -.02)), .095)]]
    back = [Vector((hip.x - .10 + math.cos(a) * -.06, math.sin(a) * .20, 0)) for a in (-1.2, -.5, .2, .9, 1.4)]
    if pose == 'stand':  # a fur down to the knees
        for y in (-.16, -.06, .06, .16):
            fur.append([(chest.x - .05, y, 1.3, .11), (-.07, y * 1.25, .85, .11), (-.06 + r.uniform(-.02, .02), y * 1.35, .5 + r.uniform(-.05, .05), .075)])
        fur.append([(.05, .10, .9, .1), (.06, .12, .56, .07)])
        fur.append([(.05, -.10, .9, .1), (.06, -.12, .6, .07)])
        for s in (-1, 1):
            hide.append([(0, s * .10, .85, .085), (.03, s * .115, .48, .062), (-.01, s * .12, .10, .045)])
            hide.append([(-.03, s * .12, .045, .05), (.13, s * .14, .035, .038)])
        arms = {1: [(.0, .22, 1.40), (.10, .30, 1.13), (.30, .25, 1.18)], -1: [(.0, -.22, 1.40), (-.02, -.31, 1.12), (.10, -.24, .92)]}
    else:
        for b in back:
            fur.append([(chest.x - .07, b.y * .7, chest.z, .10), (hip.x - .10, b.y * .95, hip.z + .12, .12), (b.x - r.uniform(0, .05), b.y * 1.15, .05, .085)])
        if pose == 'legs':
            for s in (-1, 1):
                hide.append([(hip.x, s * .10, .14, .10), (.27, s * .34, .15, .078), (.32, s * .02 - .04, .075, .052)])
                skin.append([(.32, s * .02 - .04, .07, .042), (.38, -s * .10, .045, .034)])
            arms = {s: [(chest.x, s * .22, chest.z + .05), (.10, s * .31, chest.z - .22), (.27, s * .20 + r.uniform(-.05, .05), .24)] for s in (-1, 1)}
        elif pose == 'knees':
            for s in (-1, 1):
                hide.append([(hip.x, s * .09, .15, .10), (.22, s * .12, .47, .072), (.27, s * .10, .09, .05)])
                skin.append([(.26, s * .10, .05, .042), (.38, s * .11, .035, .034)])
            arms = {s: [(chest.x, s * .21, chest.z + .05), (.14, s * .26, .40), (.33, s * .02, .36 + s * .02)] for s in (-1, 1)}
        else:
            for s in (-1, 1):
                hide.append([(hip.x, s * .09, .28, .10), (.20, s * .15, .09, .078), (-.24, s * .13, .055, .05)])
                skin.append([(-.24, s * .13, .05, .042), (-.36, s * .13, .035, .034)])
            arms = {s: [(chest.x, s * .21, chest.z + .05), (.24, s * .27, .52), (.50, s * (.16 + r.uniform(-.02, .03)), .58)] for s in (-1, 1)}
    for s, (a, b, c) in arms.items():
        a, b, c = Vector(a), Vector(b), Vector(c)
        fur.append([P(a, .085), P(a.lerp(b, .7), .075)])
        skin.append([P(a, .05), P(b, .043), P(c, .030)])
        d = (c - b).normalized()
        skin.append([P(c, .032), P(c + d * .05, .036), P(c + d * .08, .028)])
        for q in (-1, 0, 1):
            skin.append([P(c + d * .08 + Vector((0, q * .018, 0)), .013), P(c + d * .145 + Vector((0, q * .026, -.01)), .009)])
        if s > 0 and pose == 'stand':
            stick = c + d * .08
    # the head looks at the fire, a little down
    f = Vector((1, 0, -.18 if pose == 'stand' else -.06)).normalized()
    u, y = Vector((-f.z, 0, f.x)), Vector((0, 1, 0))
    H = lambda x, s, z, k: P(head + f * x + y * s + u * z, k)
    skin += [[P(up + Vector((.0, 0, .06)), .062), H(-.02, 0, -.09, .055)], [H(-.02, 0, .02, .098), H(.012, 0, .015, .088)], [H(.02, 0, -.05, .066), H(.052, 0, -.082, .036)],
             [H(.075, -.035, .022, .020), H(.092, 0, .024, .020), H(.075, .035, .022, .020)], [H(.094, 0, .012, .011), H(.116, 0, -.022, .015)], [H(.080, -.015, -.056, .013), H(.080, .015, -.056, .013)]]
    for s in (-1, 1):
        skin += [[H(.058, s * .045, -.018, .026)], [H(-.01, s * .098, -.012, .020), H(-.012, s * .100, .012, .018)]]
    for a in range(9):
        t = -2.1 + a * .525
        s, x = math.sin(t), math.cos(t)
        mane.append([H(-.02, 0, .085, .050), H(-.03 - x * .062, s * .078, .055, .046), H(-.04 - x * .085, s * .092, -.03, .036)])
        if hair == 'long':
            mane.append([H(-.04 - x * .085, s * .092, -.03, .036), H(-.075 - x * .08, s * .105, -.14, .036), H(-.085 - x * .07 + r.uniform(-.02, .02), s * .12, -.25 + r.uniform(-.04, .04), .017)])
    mane.append([H(.052, -.05, .070, .024), H(.062, 0, .082, .026), H(.052, .05, .070, .024)])
    if hair == 'knot':
        mane.append([H(-.07, 0, .11, .035), H(-.10, 0, .15, .048)])
    if beard:
        mane += [[H(.012, s * .070, -.045, .020), H(.045, s * .045, -.085, .030), H(.068, 0, -.10, .032)] for s in (-1, 1)]
        mane.append([H(.068, 0, -.10, .034), H(.070, 0, -.17, .026), H(.055, 0, -.23, .010)])
    out = [melt('fur', fur, M['fur'], .022, .055, .07), melt('hide', hide, M['hide'], .018, .02, .1), melt('skin', skin, M['skin'], .0085), melt('hair', mane, M['hair'], .011, .02, .03)]
    if pose == 'stand':
        out.append(melt('stick', [[(stick.x + .02, stick.y, 0, .016), (stick.x + .005, stick.y + .01, 1.1, .018), (stick.x - .02, stick.y, 1.78, .021)]], M['hide'], .009, .012, .05))
    return out


# ---------- those who live thousands of years later ----------
def cloth():
    def make(name, a, b, rough=.85):
        m, t, p = new_mat(name)
        n = node(t, 'ShaderNodeTexNoise', Scale=5., Detail=6., Roughness=.6)
        w = node(t, 'ShaderNodeTexNoise', Scale=60., Detail=2.)
        L, o = t.links.new, node(t, 'ShaderNodeTexCoord').outputs['Object']
        L(o, n.inputs[0])
        L(o, w.inputs[0])
        c = node(t, 'ShaderNodeMix', data_type='RGBA')
        c.inputs[6].default_value, c.inputs[7].default_value = (*a, 1), (*b, 1)
        L(ramp(t, n.outputs[0], .35, .65), c.inputs[0])
        L(c.outputs[2], p.inputs['Base Color'])
        p.inputs['Roughness'].default_value = rough
        h = node(t, 'ShaderNodeBump', Strength=.45, Distance=.02)
        L(math_(t, 'ADD', n.outputs[0], math_(t, 'MULTIPLY', w.outputs[0], .12)), h.inputs['Height'])
        L(h.outputs[0], p.inputs['Normal'])
        return m
    M = mats()
    M['coats'] = [make(f'coat{i}', a, b, q) for i, (a, b, q) in enumerate((((.018, .024, .045), (.035, .045, .075), .8), ((.045, .042, .022), (.08, .075, .04), .85), ((.09, .028, .014), (.14, .05, .025), .8),
                                                                       ((.05, .05, .052), (.09, .09, .095), .85), ((.10, .075, .03), (.16, .12, .055), .75), ((.02, .035, .032), (.04, .065, .06), .6)))]
    M['jeans'], M['pack'], M['shoe'] = make('jeans', (.012, .016, .028), (.028, .036, .055)), make('pack', (.035, .032, .026), (.07, .06, .045), .7), make('shoe', (.01, .009, .008), (.03, .026, .022), .6)
    M['wool'] = make('wool', (.08, .03, .02), (.13, .06, .04), .95)
    return M


def citizen(M, seed, arms='down', hair='short', bag='pack', long=False, child=0, tall=1.):
    """somebody of today from head to foot. arms: down, pocket, strap, point, fence. hair: short, long, knot, hood, wool. child: age, 0 is grown up"""
    r = random.Random(seed)
    coat, legs, skin, mane, pack, shoe, wool = [], [], [], [], [], [], []
    b = r.uniform(.92, 1.12) if not child else 1.02
    lean = r.uniform(-.02, .03)
    P = lambda x, y, z, k: (x, y, z, k)
    step = r.uniform(-.06, .06)
    for s in (-1, 1):
        f = s * step
        legs.append([P(-.01, s * .085, .92, .095 * b), P(.015 + f * .5, s * .10, .50, .066), P(-.01 + f, s * .11, .12, .056)])
        shoe += [[P(-.03 + f, s * .112, .055, .052), P(.06 + f, s * .122, .05, .046), P(.13 + f, s * .130, .040, .038)]]
        coat.append([P(-.01, s * .075, .93, .118 * b), P(-.015, s * .07, 1.12, .112 * b), P(lean, s * .085, 1.32, .118 * b)])
        coat.append([P(lean, s * .05, 1.42, .085), P(lean - .005, s * .165, 1.425, .068 * b)])
        if long:
            coat.append([P(-.03, s * .08, .95, .12 * b), P(-.045, s * .115, .52 + r.uniform(-.04, .04), .10)])
            coat.append([P(.03, s * .09, .95, .11 * b), P(.04, s * .13, .56, .085)])
        e, w = {'down': ((-.03, .245, 1.16), (.05, .255, .93)), 'pocket': ((-.10, .275, 1.17), (.07, .20, .98)), 'strap': ((.06, .25, 1.17), (.13, .12, 1.34)),
                'point': ((.20, .20, 1.50), (.42, .16, 1.68)), 'fence': ((.20, .24, 1.33), (.38, .20, 1.55))}[arms if arms in ('pocket', 'strap') or s > 0 else 'down']
        a = Vector((lean, s * .175 * b, 1.415))
        e, w = Vector((e[0] + r.uniform(-.02, .02), s * e[1] * b, e[2])), Vector((w[0], s * w[1] * b, w[2]))
        coat.append([P(*a, .066), P(*e, .054), P(*w, .045)])
        d = (w - e).normalized()
        if arms != 'pocket':
            skin.append([P(*(w + d * .03), .030), P(*(w + d * .075), .036), P(*(w + d * .12), .024)])
            for q in ((0,) if arms == 'point' and s > 0 else (-1, 0, 1)):
                skin.append([P(*(w + d * .11 + Vector((0, q * .02, 0))), .014), P(*(w + d * .175 + Vector((0, q * .026, 0))), .010)])
    coat.append([P(lean - .01, 0, 1.44, .082), P(lean + .005, 0, 1.51, .070)])
    big = 1.0 if not child else 1 / (.62 + child * .03)
    head = Vector((lean + .03, 0, 1.56 + .085 * big))
    f = Vector((1, 0, r.uniform(.05, .3))).normalized()
    u, y = Vector((-f.z, 0, f.x)), Vector((0, r.choice([-1, 1]) * r.uniform(0, .12), 0))
    H = lambda x, s, z, k: P(*(head + (f * x + Vector((0, 1, 0)) * s + u * z + y * x) * big), k * big)
    skin += [[P(lean, 0, 1.48, .056), H(-.02, 0, -.08, .054)], [H(-.02, 0, .02, .096), H(.012, 0, .015, .086)], [H(.02, 0, -.05, .064), H(.05, 0, -.08, .035)], [H(.092, 0, .012, .011), H(.112, 0, -.02, .014)]]
    for s in (-1, 1):
        skin += [[H(-.01, s * .096, -.012, .020), H(-.012, s * .098, .012, .018)]]
    if hair == 'hood':
        for a in range(8):
            t = -2.0 + a * .571
            coat.append([H(-.02, 0, .10, .045), H(-.02 - math.cos(t) * .07, math.sin(t) * .09, .05, .045), H(-.03 - math.cos(t) * .09, math.sin(t) * .105, -.04, .042), P(lean - .03 - math.cos(t) * .06, math.sin(t) * .09, 1.48, .045)])
        coat.append([H(.05, -.08, .03, .028), H(.055, 0, .105, .030), H(.05, .08, .03, .028)])
    elif hair == 'wool':
        for a in range(12):
            t = a / 12 * math.tau
            wool.append([H(-.015, 0, .115, .035), H(-.015 + math.cos(t) * .075, math.sin(t) * .072, .07, .034), H(-.015 + math.cos(t) * .094, math.sin(t) * .086, .025, .024)])
        wool.append([H(-.02, 0, .15, .030)])
    else:
        for a in range(9):
            t = -2.1 + a * .525
            s, x = math.sin(t), math.cos(t)
            mane.append([H(-.02, 0, .080, .042), H(-.025 - x * .06, s * .074, .055, .038), H(-.03 - x * .078, s * .086, -.02, .028)])
            if hair == 'long' and abs(t) < 1.9:
                mane.append([H(-.03 - x * .078, s * .086, -.02, .030), H(-.06 - x * .07, s * .095, -.12, .032), H(-.07 - x * .055, s * .10, -.22 + r.uniform(-.03, .03), .016)])
        mane.append([H(.050, -.045, .070, .020), H(.058, 0, .082, .022), H(.050, .045, .070, .020)])
        if hair == 'knot':
            mane.append([H(-.09, 0, .07, .034), H(-.12, 0, .10, .044)])
    if hair != 'hood' and r.random() < .5:  # the hood hangs down
        coat.append([P(lean - .07, -.07, 1.46, .045), P(lean - .12, 0, 1.41, .060), P(lean - .07, .07, 1.46, .045)])
    if bag == 'pack':
        for z, k in ((1.02, .085), (1.18, .098), (1.36, .085)):
            pack.append([P(lean - .20, -.095, z, k), P(lean - .20, .095, z, k)])
        for q in (-.095, 0, .095):
            pack.append([P(lean - .20, q, 1.02, .085), P(lean - .20, q, 1.36, .085)])
        if r.random() < .6:
            pack.append([P(lean - .20, -.20, 1.50, .062), P(lean - .20, .20, 1.50, .062)])
        for s in (-1, 1):
            pack.append([P(lean - .13, s * .10, 1.42, .020), P(lean, s * .115, 1.505, .018), P(lean + .11, s * .115, 1.38, .018), P(lean + .11, s * .13, 1.18, .016)])
    elif bag == 'case':
        for z in (.36, .45, .54, .63):
            pack.append([P(-.20, -.29, z, .062), P(.28, -.29, z, .062)])
        pack.append([P(-.03, -.27, .68, .012), P(-.03, -.27, .79, .012), P(.11, -.27, .79, .012), P(.11, -.27, .68, .012)])
    k = tall * (1 if not child else .62 + child * .03)
    out = [melt('coat', coat, M['coats'][seed % len(M['coats'])], .016, .022, .09), melt('legs', legs, M['jeans'], .016, .012, .08), melt('skin', skin, M['skin'], .0095), melt('shoe', shoe, M['shoe'], .013)]
    out += [melt('hair', mane, M['hair'], .012, .014, .03)] if mane else []
    out += [melt('pack', pack, M['pack'], .014, .014, .1)] if pack else []
    out += [melt('wool', wool, M['wool'], .012, .006, .02)] if wool else []
    for me in out:
        me.transform(Matrix.Scale(k, 4))
    return out
