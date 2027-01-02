"""Finish the intro at 24 fps. python tools/cgi/edit.py <work folder> <cgi-film.mp4> [varn|opening|answer|title|finish]"""
import json
import os
from pathlib import Path
import subprocess
import sys

from intro import END, T, TITLE

work = Path(sys.argv[1]).resolve()
source = Path(sys.argv[2]).resolve()
FFMPEG = os.environ.get('FFMPEG', 'ffmpeg')
FPS = 24
FIRST = 196
CUT = round(T['end'] * FPS)
LAST = round(TITLE * FPS)
FRAMES = round(END * FPS)
PARTS = [('opening', FIRST), ('varn', CUT - FIRST), ('answer', LAST - CUT), ('title', FRAMES - LAST)]


def run(*args):
    subprocess.run([FFMPEG, '-v', 'warning', '-nostdin', '-y', *args], cwd=work, check=True)


def captions():
    def clock(seconds):
        cs = round(seconds * 100)
        return f'0:{cs // 6000:02}:{cs // 100 % 60:02}.{cs % 100:02}'

    lines = json.loads((work / 'dialogue.json').read_text('utf8'))
    script = """[Script Info]
ScriptType: v4.00+
PlayResX: 1536
PlayResY: 864
WrapStyle: 2

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, \
ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Speech,Segoe UI Semibold,50,&H00DEF0FA,&H00FFFFFF,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,0,0,5,0,0,0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    # The projector has no subtitle track on Android. Use the same lower matte in both versions.
    colours = {'Custodian': 'B4BEFF', 'Many': 'BBE5D6', 'Celeste': 'FFE3BE', 'Marta': 'DEF0FA'}
    for i, line in enumerate(lines):
        start = clock(line['at'] - .08)
        next_at = lines[i + 1]['at'] if i + 1 < len(lines) else TITLE
        end = clock(min(line['end'] + .46, next_at - .13))
        who = line['who']
        style = r'{\pos(768,789)\fad(90,145)\c&H' + colours[who] + '&}'
        script += f"Dialogue: 0,{start},{end},Speech,{who},0,0,0,,{style}{line['text']}\n"
    (work / 'intro.ass').write_text(script, encoding='utf8')


def copies(name):
    run('-i', name + '.mp4', '-vf', 'scale=1280:720:flags=lanczos:in_color_matrix=bt709:out_color_matrix=bt601',
        '-c:v', 'libtheora', '-q:v', '7', '-g', '96', name + '.ogv')
    run('-i', name + '.mp4', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '16', name + '.preview.mp4')


def section(name, inputs, start, grade):
    count = dict(PARTS)[name]
    # The dialogue clock is global. Put each reel back on its own clock for the encoder.
    filters = ','.join([
        grade, 'setsar=1', 'format=yuv420p', 'pad=1536:864:0:128', 'settb=1/24',
        f'setpts=N+{start}', 'ass=intro.ass', 'setpts=N',
    ])
    print(f'{name}  {count} frames', flush=True)
    run(*inputs, '-an', '-vf', filters, '-frames:v', str(count), '-r', '24', '-map_metadata', '-1',
        '-colorspace', 'bt709', '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '0', name + '.mp4')
    run('-i', name + '.mp4', '-c:v', 'libvpx-vp9', '-row-mt', '1', '-tile-columns', '2', '-threads', '5',
        '-cpu-used', '4', '-crf', '25', '-b:v', '0', '-g', '96', '-colorspace', 'bt709', name + '.webm')
    copies(name)


def varn():
    # The 1536 x 640 trial print has a line of type in the bottom 64 pixels.
    # Take the clean part above it and trim the sides equally to match the macro shots.
    grade = (f'trim=start_frame={FIRST}:end_frame={CUT},crop=1440:570:48:4,scale=1536:608:flags=lanczos,'
             'eq=contrast=1.045:brightness=0.016:saturation=0.96,unsharp=5:5:0.36,vignette=PI/6:mode=forward:dither=0')
    section('varn', ['-i', source], FIRST, grade)


def render(name):
    directory = 'title' if name == 'title' else 'ticket'
    first = FIRST + 1 if name == 'answer' else 1
    for i in range(first, first + dict(PARTS)[name]):
        if not (work / directory / f'{i:04d}.png').is_file():
            raise FileNotFoundError(f'Missing {directory} frame {i}')
    camera = 'scale=out_color_matrix=bt709,format=yuv420p,vignette=PI/4:dither=0'
    start, grade = {
        'opening': (0, camera + ',fade=in:n=21'),
        'answer': (CUT, camera + ',fade=in:n=9,fade=out:s=116:n=15'),
        'title': (LAST, 'scale=out_color_matrix=bt709'),
    }[name]
    section(name, ['-framerate', '24', '-start_number', str(first), '-i', f'{directory}/%04d.png'], start, grade)


def finish():
    # No generation loss at the joins. A change to the mix only needs this step.
    for ext, options in [
        ('webm', ['-c:a', 'libopus', '-b:a', '160k']),
        ('ogv', ['-c:a', 'libvorbis', '-q:a', '5']),
        ('preview.mp4', ['-movflags', '+faststart', '-c:a', 'aac', '-b:a', '192k']),
    ]:
        reels = ''.join(f"file '{name}.{ext}'\nduration {n / FPS:.8f}\n" for name, n in PARTS)
        (work / 'reels.txt').write_text(reels, encoding='ascii')
        run('-f', 'concat', '-i', 'reels.txt', '-i', 'intro.wav', '-map', '0:v', '-map', '1:a', '-map_metadata', '-1',
            '-ar', '48000', '-c:v', 'copy', *options, 'intro.' + ext.split('.')[-1])


if __name__ == '__main__':
    captions()
    for step in (sys.argv[3:] or ['varn', 'opening', 'answer', 'title', 'finish']):
        if step == 'varn':
            varn()
        elif step == 'finish':
            finish()
        else:
            render(step)
