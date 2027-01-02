"""Two shots of the boarding pass. blender -b --factory-startup -P tools/cgi/ticket.py -- <folder> [preview]"""
import math
import random
import sys
from pathlib import Path

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from kit import area, camera, fresh, light, metal, new_mat, node, rgb

args = sys.argv[sys.argv.index('--') + 1:]
work = Path(args[0]).resolve()
preview = 'preview' in args
s = fresh(1536, 608, 5 if preview else 8)
s.eevee.use_raytracing = False
s.render.image_settings.file_format = 'PNG'
s.render.image_settings.color_mode = 'RGB'
s.render.image_settings.compression = 12
c = s.collection
rng = random.Random(406)


def pass_mesh():
    m, tree, shader = new_mat('printed stock')
    ink = node(tree, 'ShaderNodeTexImage', image=bpy.data.images.load(str(work / 'paper.png')))
    bump = node(tree, 'ShaderNodeBump', Strength=.35, Distance=.0014)
    tree.links.new(ink.outputs[0], shader.inputs['Base Color'])
    tree.links.new(ink.outputs[0], bump.inputs['Height'])
    tree.links.new(bump.outputs[0], shader.inputs['Normal'])
    shader.inputs['Roughness'].default_value = .83
    mesh = bpy.data.meshes.new('ticket')
    pts, faces, uv = [], [], []
    w, h = 240, 96
    for j in range(h + 1):
        for i in range(w + 1):
            x, y = (i - w / 2) * .01, (j - h / 2) * .01
            uv.append((i / w, j / h))
            z = .014 + .006 * math.sin(8 * x + 2 * y) + .002 * math.cos(15 * y + 7 * x)
            z += .07 * max(0, abs(x) - .85) ** 2 + .46 * max(0, x + y - 1.28) ** 2
            for fold in (-.415, .383):
                z += .019 * math.exp(-28 * abs(x - fold - .025 * y))
            notch = max(0, 1 - abs(x - .64) * 21)
            if j in (0, h):
                y += rng.uniform(-.002, .002)
            if i in (0, w):
                x += rng.uniform(-.005, .005)
            if i and j and not (i == 184 and j % 4 == 0):
                k = len(pts)
                faces.append((k - w - 2, k - w - 1, k, k - 1))
            pts.append((x, y * (1 - .1 * notch * (y / .48) ** 6), z))
    mesh.from_pydata(pts, [], faces)
    layer = mesh.uv_layers.new()
    for loop in mesh.loops:
        layer.data[loop.index].uv = uv[loop.vertex_index]
    for f in mesh.polygons:
        f.use_smooth = True
    paper = bpy.data.objects.new('second ship', mesh)
    c.objects.link(paper)
    paper.modifiers.new('edge', 'SOLIDIFY').thickness = .0024
    mesh.materials.append(m)


def box(at, size, material, bevel=.01, angle=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=at)
    o = bpy.context.object
    o.dimensions = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.rotation_euler.z = angle
    o.data.materials.append(material)
    mod = o.modifiers.new('edges', 'BEVEL')
    mod.width, mod.segments = bevel, 3


pass_mesh()
iron = metal('worktop', rgb(0x29323A), .69, .42, .85, 1.5, .15, .55)
rubber = metal('radio', rgb(0x222124), .33, .54, .7, 2., .18)
brass = metal('brass', rgb(0xAD6838), .9, .34, .6, 4., .1)
led = light('receiver', (1, .17, .025, 1), 8)
for i in range(-4, 5):
    box((0, .74 * i + .16, -.09), (7, .735, .18), iron, .008)
box((-.69, 1.12, .23), (2.12, .94, .46), rubber, .07)
for i in range(22):
    box((-1.37 + .042 * i, .64, .25), (.019, .025, .24), iron)
for i in range(5):
    box((-.2 + .063 * i, .642, .22), (.04, .025, .094), led if i < 3 else brass)
for x, y, angle in ((1.38, .08, .68), (1.55, .28, .81), (-1.6, -.37, 1.13), (-1.22, -.8, -.4)):
    for radius, length, offset, mat in ((.09, .43, 0, brass), (.074, .04, -.23, iron), (.095, .026, -.261, brass)):
        loc = x + offset * math.sin(angle), y - offset * math.cos(angle), .095
        bpy.ops.mesh.primitive_cylinder_add(vertices=40, radius=radius, depth=length, location=loc, rotation=(math.pi / 2, 0, angle))
        ob = bpy.context.object
        ob.data.materials.append(mat)
        ob.modifiers.new('lip', 'BEVEL').width = .005

# A swinging workshop lamp and the blue light of engines coming in over the bench.
key = area(c, (-1, -.4, 1), (0, 0, 0), .72, 48, (1, .51, .20), size_y=.32)
fill = area(c, (1.5, 1.2, 1.1), (0, 0, 0), 2.1, 34, (.24, .52, 1), size_y=.36)
area(c, (-1.5, 1.6, .7), (-1, 0, 0), .7, 14, (1, .21, .03), size_y=.17)
cam = s.camera = camera(c, (0, -2, 2), (0, 0, 0), 72, 4, .35)
folder = work / ('check' if preview else 'ticket')
folder.mkdir(exist_ok=True)
for f in ([1, 97, 196, 197, 264, 328] if preview else range(1, 329)):
    path = folder / f'{f:04d}.png'
    if not preview and path.exists():
        continue
    if f <= 196:
        t = (f - 1) / 195
        t = t * (1.4 - .4 * t)
        aim = Vector((-.46 + .49 * t, -.11 + .105 * t, .01))
        direction = Vector((-.26 + .36 * t, -.9 + .35 * t, .75))
        dist = 3.25 + 3.46 * t
        focus = -.19 * max(0, 1 - 3 * t) + .01
        aperture = .44
    else:
        t = (f - 197) / 131
        t = t * t * (3 - 2 * t)
        aim = Vector((.45 - .26 * t, -.215 - .098 * t, .012))
        direction = Vector((.26 - .23 * t, -.62, 1))
        dist = 2.86 - 1.02 * t
        focus = .13 * max(0, 1 - t * 1.9)
        aperture = .72
    cam.location = aim + direction.normalized() * dist
    cam.rotation_euler = (-direction).to_track_quat('-Z', 'Y').to_euler()
    cam.data.dof.focus_distance = dist + focus
    cam.data.dof.aperture_fstop = aperture
    key.location = (-1.05 + .59 * t, -.56 + .23 * t, 1.08)
    key.data.energy = (48 if f <= 196 else 22) * (1 + .034 * math.sin(f * .29) + .019 * math.sin(f * .65))
    fill.data.energy = 33 if f <= 196 else 32 + 130 * math.exp(-36 * (t - .34) ** 2)
    s.render.filepath = str(path.with_suffix('.part.png'))
    bpy.ops.render.render(write_still=True)
    Path(s.render.filepath).replace(path)
