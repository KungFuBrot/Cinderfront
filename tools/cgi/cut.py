"""Puts pictures, title, subtitles and sound together: blender -b --factory-startup -P tools/cgi/cut.py -- <work folder> <out.mp4> [film]

Without `film` only the scene in the hall and at the gate, with scene.wav. With it all chapters in the order of order.json, with film.wav and
the words of lines.json (both from filmsound.py)."""
import bpy, json, os, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from kit import finish, fresh, light

work, out, *what = [x.replace('\\', '/') for x in sys.argv[sys.argv.index('--') + 1:]]
order = json.load(open(work + '/order.json')) if what else [['a', 138], ['b', 68], ['c', 112], ['end', 96]]
lines = json.load(open(work + '/lines.json')) if what else []
NAME = 74 if what else 43  # frames of black before the title
END = sum(n for _, n in order)
GRADE = {'a': 1, 'b': 1, 'c': 1}  # shots with deeper shadows; the others are dark enough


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
for shot, n in order:
    if shot not in ('black', 'end'):
        names = sorted(f for f in os.listdir(f'{work}/{shot}') if f.endswith('.png') and 'part' not in f)
        assert len(names) == n, (shot, len(names), n)
        i = q.new_image(shot, f'{work}/{shot}/{names[0]}', 1, at)
        for f in names[1:]:
            i.elements.append(f)
        if shot in GRADE:
            m = i.modifiers.new('grade', 'CURVES')
            c = m.curve_mapping.curves[3]
            c.points.new(.18, .145)
            c.points.new(.62, .645)
            m.curve_mapping.update()
    elif shot == 'end':
        t = q.new_image('name', work + '/title.png', 2, at + NAME - 1)
        t.frame_final_duration = END - (at + NAME) + 2
        t.blend_type = 'ALPHA_OVER'
        for f, a, k in ((at + NAME, 0, 1), (at + NAME + 10, 1, 1.006), (END - 14, 1, 1.03), (END, 0, 1.036)):
            t.blend_alpha, t.transform.scale_x, t.transform.scale_y = a, k, k
            t.keyframe_insert('blend_alpha', frame=f)
            t.transform.keyframe_insert('scale_x', frame=f)
            t.transform.keyframe_insert('scale_y', frame=f)
    print('SHOT', shot, 'from', at, 'pictures', n, flush=True)
    at += n
font = bpy.data.fonts.load('C:/Windows/Fonts/georgiai.ttf')
for i, l in enumerate(lines):
    a, b = round(l['at'] * 24) + 1, round((l['end'] + .45) * 24)
    if i + 1 < len(lines):
        b = min(b, round(lines[i + 1]['at'] * 24))
    e = q.new_effect(f'line{i}', 'TEXT', 4, a, length=b - a)
    e.text, e.font, e.font_size, e.color, e.location = l['text'], font, 25, (.93, .89, .80, 1), (.5, .075)
    e.use_shadow, e.shadow_color, e.anchor_x, e.anchor_y, e.alignment_x = True, (0, 0, 0, .9), 'CENTER', 'CENTER', 'CENTER'
    e.blend_type = 'ALPHA_OVER'
q.new_sound('sound', work + ('/film.wav' if what else '/scene.wav'), 5, 1).volume = 1 if what else .86
r = s.render
r.image_settings.media_type = 'VIDEO'
r.image_settings.file_format = 'FFMPEG'
r.ffmpeg.format, r.ffmpeg.codec, r.ffmpeg.constant_rate_factor, r.ffmpeg.ffmpeg_preset, r.ffmpeg.gopsize = 'MPEG4', 'H264', 'HIGH' if what else 'PERC_LOSSLESS', 'GOOD', 24
r.ffmpeg.audio_codec, r.ffmpeg.audio_bitrate, r.ffmpeg.audio_mixrate = 'AAC', 224, 48000
r.use_sequencer, r.filepath = True, out
bpy.ops.render.render(animation=True)
print('FILM', out, round(os.path.getsize(out) / 1e6, 1), 'MB')
