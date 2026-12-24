"""Puts pictures, title and sound together: blender -b -P tools/cgi/cut.py -- <work folder> <out.mp4>"""
import bpy, os, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from kit import finish, fresh, light

work, out = [x.replace('\\', '/') for x in sys.argv[sys.argv.index('--') + 1:]]
CUT, END, NAME = 318, 414, 361


def title():
    s = fresh(1536, 640, 32)
    cu = bpy.data.curves.new('t', 'FONT')
    cu.body, cu.align_x, cu.align_y, cu.size, cu.space_character = 'CINDERFRONT', 'CENTER', 'CENTER', 1, 1.22
    cu.font = bpy.data.fonts.load('C:/Windows/Fonts/georgiab.ttf')
    cu.materials.append(light('t', (.92, .74, .50, 1), .85))
    s.collection.objects.link(bpy.data.objects.new('t', cu))
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c'))
    s.collection.objects.link(cam)
    cam.data.type, cam.data.ortho_scale, cam.location, s.camera = 'ORTHO', 19, (0, 0, 5), cam
    finish(s, .3)
    s.render.filepath = work + '/title.png'
    bpy.ops.render.render(write_still=True)


title()
bpy.ops.wm.read_factory_settings(use_empty=True)
s = bpy.context.scene
s.render.resolution_x, s.render.resolution_y, s.render.fps = 1536, 640, 24
s.frame_start, s.frame_end = 1, END
s.view_settings.view_transform = 'Standard'
q = s.sequence_editor_create().strips
at = 1
for shot in 'abc':
    names = sorted(n for n in os.listdir(f'{work}/{shot}') if n.endswith('.png') and 'part' not in n)
    i = q.new_image(shot, f'{work}/{shot}/{names[0]}', 1, at)
    for n in names[1:]:
        i.elements.append(n)
    print('SHOT', shot, 'from', at, 'pictures', len(names), flush=True)
    m = i.modifiers.new('grade', 'CURVES')  # deeper shadows
    c = m.curve_mapping.curves[3]
    c.points.new(.18, .145)
    c.points.new(.62, .645)
    m.curve_mapping.update()
    at += len(names)
assert at == CUT + 1, at
i = q.new_image('dark', work + '/title.png', 1, at)
i.frame_final_duration = END - CUT
i.blend_alpha = 0
i.mute = True
n = q.new_image('name', work + '/title.png', 2, NAME)
n.frame_final_duration = END - NAME + 1
n.blend_type = 'ALPHA_OVER'
for f, a, k in ((NAME, 0, 1), (NAME + 10, 1, 1.006), (END - 14, 1, 1.03), (END, 0, 1.036)):
    n.blend_alpha, n.transform.scale_x, n.transform.scale_y = a, k, k
    n.keyframe_insert('blend_alpha', frame=f)
    n.transform.keyframe_insert('scale_x', frame=f)
    n.transform.keyframe_insert('scale_y', frame=f)
q.new_sound('sound', work + '/scene.wav', 3, 1).volume = .86
r = s.render
r.image_settings.media_type = 'VIDEO'
r.image_settings.file_format = 'FFMPEG'
r.ffmpeg.format, r.ffmpeg.codec, r.ffmpeg.constant_rate_factor, r.ffmpeg.ffmpeg_preset, r.ffmpeg.gopsize = 'MPEG4', 'H264', 'PERC_LOSSLESS', 'GOOD', 24
r.ffmpeg.audio_codec, r.ffmpeg.audio_bitrate, r.ffmpeg.audio_mixrate = 'AAC', 224, 48000
r.use_sequencer, r.filepath = True, out
bpy.ops.render.render(animation=True)
print('FILM', out, round(os.path.getsize(out) / 1e6, 1), 'MB')
