"""Speaks everything that is said in the campaign, and the texts before and after the missions.

Collects the lines from godot/core/Campaign*.cs and godot/data/missions.json and writes godot/assets/sound/story.tape (an mp3) and story.json,
which gives start and length in seconds for every text. Lines that have not changed are taken from the cache folder.
python tools/story.py <kokoro.onnx> <voices.bin> <cache folder> [part of n, for example 1/3: only fills the cache]
"""
import glob, hashlib, json, pathlib, re, sys
import numpy as np, soundfile as sf
import voicelab
from voicelab import SR, band, elites, level, mix, mutants, robots, room, speak, survivors

ROOT = pathlib.Path(__file__).resolve().parent.parent
CACHE = pathlib.Path(sys.argv[3])
CACHE.mkdir(parents=True, exist_ok=True)


def plain(t, v, p, s):  # the narrator: close, warm, a little room
    x = speak(t, v, p, s)
    x = x / np.abs(x).max()
    low = band(x, 90, 240, 2)
    return room(np.concatenate([x + low * .35, np.zeros(2400)]), .5, .05, 200, 5000)


def machine(t, v, p, s):  # CUSTODIAN: a calm, kind voice that comes out of a very large house
    x = speak(t, v, p, s)
    x = np.concatenate([x / np.abs(x).max(), np.zeros(3600)])
    n = np.arange(len(x)) / SR
    y = mix((x, 1, 0), (x * np.sin(2 * np.pi * 62 * n), .35, 0), (x, .4, .009), (x, .3, .017))
    hum = (np.sin(2 * np.pi * 50 * n) + .5 * np.sin(2 * np.pi * 100 * n)) * .018
    return room(y + np.pad(hum, (0, len(y) - len(hum))), 1.1, .16, 120, 4200)


def deep(t, v, p, s):  # something very large, under water
    a, b = speak(t, v, p, s), speak(t, v, p * .98, s - 7)
    x = mix((a, 1, 0), (b, .8, .03))
    n = np.arange(len(x)) / SR
    x = x * (1 - .25 * (.5 + .5 * np.sin(2 * np.pi * 5 * n)))
    return room(np.concatenate([x / np.abs(x).max(), np.zeros(9600)]), 1.9, .34, 60, 2200)


def beast(t, v, p, s):  # Jonas: one hoarse man, and somebody larger who speaks along
    a, b = speak(t, v, p, s), speak(t, v, p, s - 6)
    return room(mix((a, 1, 0), (b, .45, .015)), .6, .14, 120, 3800)


CAST = {
    'Narrator': (plain, 'bm_lewis', .92, -1), 'Marta': (survivors, 'bf_emma', .98, -1.5), 'Driver': (survivors, 'am_puck', 1.02, -2), 'Dorn': (survivors, 'am_michael', 1.08, -1),
    'Hedda': (survivors, 'bf_isabella', .95, -2), 'Lorenz': (survivors, 'bm_fable', .92, -1.5), 'Child': (survivors, 'af_sky', 1.02, 4), 'Vahl': (elites, 'bm_george', 1.02, 0),
    'Celeste': (elites, 'bf_alice', .95, -1), 'Oro': (elites, 'am_eric', 1.06, 0), 'Voice': (beast, 'am_fenrir', .9, -3), 'Many': (mutants, 'af_nicole', 1.0, 0),
    'Deep': (deep, 'am_onyx', .8, -6), 'Cust': (machine, 'bm_daniel', .92, -1.5), 'Seven': (robots, 'am_echo', 1.02, -2),
}

lines = []
for m in json.loads((ROOT / 'godot/data/missions.json').read_text('utf8')):
    lines += [('Narrator', t) for t in m['brief'] + m['after']]
said = re.compile(r'\((?:g, )?(' + '|'.join(CAST) + r'), ("(?:[^"\\]|\\.)*")')
for f in sorted(glob.glob(str(ROOT / 'godot/core/Campaign*.cs'))):
    code = pathlib.Path(f).read_text('utf8')
    lines += [(w, json.loads(t)) for w, t in said.findall(code)]
    # who speaks depends on something else: s.Say(cond ? A : B, cond ? "..." : "...")
    lines += [('Cust' if 'Station t' not in t or 'three' in t else 'Seven', json.loads(t)) for t in re.findall(r'"Station (?:[^"\\]|\\.)*"', code)]
seen, todo = set(), []
for who, text in lines:
    if text not in seen:
        seen.add(text)
        todo.append((who, text))


def spoken(text):  # what a voice would stumble over
    for a, b in ((' ... ', ', ... '), ('MYSELF', 'myself'), ('THANK YOU. I WAS NOT ABLE TO DO THAT', 'Thank you. I was not able to do that'), ('UNTIL THEY CAN DO IT THEMSELVES', 'until they can do it themselves'),
                 ('CUSTODIAN', 'Custodian'), ('Mmmarta', 'Marta'), ('Vahl', 'Vaal'), ('Varn', 'Varn')):
        text = text.replace(a, b)
    return text


def path(who, text):
    fx, *how = CAST[who]
    return CACHE / (hashlib.sha1(json.dumps([fx.__name__, how, spoken(text)]).encode()).hexdigest()[:20] + '.npy')


part, of = map(int, sys.argv[4].split('/')) if len(sys.argv) > 4 else (1, 1)
missing = [(w, t) for w, t in todo if not path(w, t).exists()]
if missing:
    voicelab.load(*sys.argv[1:3])
for i, (who, text) in enumerate(missing):
    if i % of == part - 1:
        fx, *how = CAST[who]
        np.save(path(who, text), level(fx(spoken(text), *how)).astype(np.float32))
if len(sys.argv) > 4:
    print('part', sys.argv[4], 'done,', len(missing), 'were missing')
    sys.exit()
parts, index, at = [], {}, 0
for who, text in todo:
    y = np.load(path(who, text))
    index[text] = [round(at / SR, 3), round(len(y) / SR, 3)]
    gap = np.zeros(int(.2 * SR), np.float32)
    parts += [y, gap]
    at += len(y) + len(gap)
out = ROOT / 'godot/assets/sound'
sf.write(out / 'story.mp3', np.concatenate(parts), SR, format='MP3', compression_level=.7)
(out / 'story.mp3').replace(out / 'story.tape')
(out / 'story.json').write_text(json.dumps(index, ensure_ascii=False, indent=0), 'utf8')
print(len(todo), 'lines', round(at / SR / 60, 1), 'minutes', (out / 'story.tape').stat().st_size // 1024, 'KB')
