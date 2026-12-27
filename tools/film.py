"""The sound of the intro film. python tools/film.py <folder> voice|mix   (needs kokoro-onnx; the variable KOKORO names the folder of the model; mix score = only the music)

voice: speaks tools/film.json and writes <folder>/times.json, which tells tools/film.html how long every scene lasts.
mix:   adds the music and the effects that tools/film.html has written down (heard.json) and writes <folder>/film.wav.
"""
import json, os, pathlib, sys
import numpy as np, soundfile as sf

ROOT, OUT = pathlib.Path(__file__).resolve().parent.parent, pathlib.Path(sys.argv[1])
SR, KOKORO = 44100, pathlib.Path(os.environ.get('KOKORO', 'kokoro'))
film = json.loads((ROOT / 'tools/film.json').read_text('utf8'))
BAR = 240 / film['bpm']


def voice():
    from kokoro_onnx import Kokoro
    from scipy.signal import resample
    tts, k, t, words = Kokoro(str(KOKORO / 'kokoro-v1.0.onnx'), str(KOKORO / 'voices-v1.0.bin')), 2 ** (film['pitch'] / 12), 0, []
    scenes = []
    for s in film['scenes']:
        at, lines = s['lead'], []
        for text in s['lines']:
            x, r = tts.create(text, voice=film['voice'], speed=film['pace'] / k, lang='en-gb')
            on = np.flatnonzero(np.abs(x) > .012)
            x = x[max(0, on[0] - 300):on[-1] + 2400]
            x = resample(x, int(len(x) / k * SR / r))
            x[-1500:] *= np.linspace(1, 0, 1500)
            lines.append({'text': text, 'at': round(t + at, 3), 'd': round(len(x) / SR, 3)})
            words.append(x / np.sqrt(np.mean(x[np.abs(x) > .05 * np.abs(x).max()] ** 2)) * .1)
            at += len(x) / SR + .55
        d = np.ceil((at + s.get('tail', .9)) / (BAR / 2)) * BAR / 2  # the music changes on the beat
        scenes.append({'id': s['id'], 'at': round(t, 4), 'd': round(d, 4), 'title': s.get('title'), 'lines': lines})
        t += d
    y = np.zeros(int(t * SR))
    for l, x in zip((l for s in scenes for l in s['lines']), words):
        i = int(l['at'] * SR)
        y[i:i + len(x)] += x
    sf.write(OUT / 'voice.wav', y.astype(np.float32), SR)
    (OUT / 'times.json').write_text(json.dumps({'d': t, 'bar': BAR, 'scenes': scenes}, indent=1), 'utf8')
    for s in scenes:
        print(s['id'].ljust(8), s['at'], s['d'], round(s['d'] / BAR, 2), 'bars', [l['d'] for l in s['lines']])
    print('film', round(t, 1), 's')


def score(T):
    """the tune of the game once through all its colours; every scene is a number of half bars long"""
    import band as Z
    from music import HOME, THEME, tones
    from band import acid, bell, bone, boom, bowed, box, brass, choir, cymbal, drum, embers, growl, kick, metal, pad, piano, pluck, power, rise, \
        shake, slide, snare, spic, taiko, tick, tom, wind
    b, S = 60 / film['bpm'], {s['id']: s['at'] for s in T['scenes']}
    k = Z.Desk(T['d'], 1, 4.2, 3800)

    def put(x, scene, beat, g=1., pan=0., send=.3):
        k.add(x, S[scene] + beat * b, g, pan, send)

    def tune(f, scene, part=(0, 16), up=0, start=0, **o):
        old = None
        for at, l, n in THEME:
            if part[0] <= at < part[1]:
                put(f(50 + n + up, l * b, old), scene, at - part[0] + start, **o)
                old = 50 + n + up

    def low(ch):
        return 38 + ch[0] + (12 if ch[0] < -3 else 0)

    lens = {s['id']: round(s['d'] / b) for s in T['scenes']}
    # the city: wind, a piano that remembers it
    k.add(wind(T['d'], .5), 0, .16, -.3, .3)
    k.add(embers(16, .7), 0, .5, .3, .1)
    for i in range(5):
        ch = HOME[i % 4]
        put(bowed(low(ch), 4.6 * b, .3, 5, 1.2, 1.2, .5), 'smoke', 2 + i * 4, .34 + i * .04, .1, .5)
        for s, n in enumerate((0, 1, 2, 3, 2, 1, 2)):
            put(piano(tones(ch, 50, 5)[n], 3 * b, .3), 'smoke', 2 + i * 4 + .5 + s / 2, .22, -.2, .5)
    tune(lambda m, d, o: piano(m + 24, max(d, 3), .5), 'smoke', start=2, g=.42, pan=.15, send=.7)
    # the machine: cold bells, a pulse
    for i in range(3):
        for m in tones(HOME[4 + i], 57, 3):
            put(pad(m, 4.8 * b, .6, .25), 'machine', i * 4, .24, (m - 62) * .07, .6)
    tune(lambda m, d, o: bell(m + 24, 3.5, .7, 3.5, 1.5), 'machine', (16, 28), g=.3, pan=.2, send=.8)
    for s in range(lens['machine'] * 2 + lens['no'] * 2):
        put(acid(38, .3 * b, .6, .05 + s * .008, 3, .8), 'machine', s / 2, .16 + s * .004, 0, .1)
    # it says no
    for i, m in enumerate((50, 51, 57, 58)):
        put(bowed(m, lens['no'] * b * .95, .5, 5, 3.4, .1, 1.4, m - 1), 'no', 0, .24, i * .4 - .6, .5)
    no = next(s for s in T['scenes'] if s['id'] == 'no')['lines'][1]['at']
    k.add(boom(1), no - .1, 1.1, 0, .5)
    k.add(metal(1, 95, 5, .8, 6), no - .1, .8, 0, .6)
    # forty ships: strings and one horn, too beautiful for what it is
    for i in range(4):
        ch = HOME[i]
        for j, m in enumerate(tones(ch, 57, 3)):
            put(bowed(m, 4.3 * b, .35 + i * .12, 7, .5, .8), 'ships', i * 4, .27, (-.55, .1, .6)[j], .6)
        put(bowed(low(ch), 4.3 * b, .5, 5, .3, .7, .4), 'ships', i * 4, .5, .2, .4)
    tune(lambda m, d, o: brass(m + 12, d * 1.05, .5, 3, .1, .28), 'ships', (0, 14), g=.42, pan=-.2, send=.7)
    tune(lambda m, d, o: choir(m + 12, d * 1.1, .5, 'ah', 8, .2, .4), 'ships', (0, 14), g=.26, pan=.2, send=.8)
    # Survivors: strings of steel, boots
    for i in range(4):
        ch = HOME[i]
        for s, n in ((0, 0), (.5, 2), (1, 3), (1.5, 1), (2, 4), (2.5, 2), (3, 3), (3.5, 2)):
            put(pluck(tones(ch, 50, 5)[n], 2.6, .5, 4), 's', i * 4 + s, .34, -.3, .2)
        put(power(low(ch), 3.8 * b), 's', i * 4, .24 + .05 * i, -.7, .15)
        put(power(low(ch), 3.8 * b, False, 1), 's', i * 4, .24 + .05 * i, .7, .15)
        for s in range(4):
            put(drum(60, .5, .8, 30, 9, .9, 800) if s % 2 == 0 else metal(.8, 520, .9, 6, 4), 's', i * 4 + s, .5 if s % 2 == 0 else .3, 0, .25)
            put(shake(.9), 's', i * 4 + s + .5, .4, .4, .2)
    tune(lambda m, d, o: slide(m + 12, max(d * 1.25, .5), -2), 's', g=.48, pan=.25, send=.5)
    # Mutants: a heart, a music box, a throat
    for s in range(lens['m']):
        for e, v in ((0, 1), (.3, .6)):
            put(drum(43, .6, .8, 26, 8, .2, 320) * v, 'm', s + e, .8, 0, .15)
    put(choir(38, lens['m'] * b, .8, 'mm', 5, .8, 1, .75), 'm', 0, .75, -.1, .3)
    tune(lambda m, d, o: box(m + 24, 2.6, .8, -20 + 9 * np.sin(m)), 'm', (0, 14), g=.3, pan=.35, send=.8)
    for s in (2, 6.5, 10.5):
        put(growl(31, 2.4 * b), 'm', s, .55, -.4 + s * .08, .5)
    for i, m in enumerate((62, 63, 68, 69)):
        put(bowed(m, 7 * b, .5, 4, 4, .3, 1.5, m - .7), 'm', 7, .2, i * .5 - .75, .6)
    for s in range(12):
        put(taiko(.5 + s * .04, 2), 'm', 8 + s / 2, .5, -.3 + (s % 3) * .3, .3)
        put(bone(.8, s % 5), 'm', 8 + s / 2 + .25, .4, .5, .3)
    # Robots: a hammer that does not miss
    line = (0, 0, 12, 0, 1, 0, 12, 7)
    for s in range(lens['r'] * 4):
        if s % 2 == 0:
            put(kick(1, .8), 'r', s / 4, .55 if s % 4 == 0 else .25, 0, .05)
        put(np.tanh(acid(38 + HOME[s // 16 % 4][0] % 12 - (12 if HOME[s // 16 % 4][0] < 0 else 0) + line[s % 8], .22 * b, .9, .2 + s * .009, 4, .6) * 2) * .5, 'r', s / 4, .42, (s % 3 - 1) * .3, .08)
        put(tick(.6, 7500, 100), 'r', s / 4, .4, -.35, .1)
        if s % 8 == 4:
            put(snare(.9, .12) + metal(.5, 410, .5, 9, 14), 'r', s / 4, .4, .1, .25)
    tune(lambda m, d, o: brass(m, d, .95, 4), 'r', g=.4, pan=0, send=.4)
    # Elites: strings that run, brass that stands
    for s in range(lens['e'] * 4):
        T4 = tones(HOME[s // 16 % 4], 50, 4)
        put(spic(T4[(0, 0, 1, 0, 2, 0, 1, 3)[s % 8]] + 12, .9 if s % 4 == 0 else .6), 'e', s / 4, .5, -.4, .3)
        if s % 4 == 0:
            put(spic(low(HOME[s // 16 % 4]), 1, .36), 'e', s / 4, .8, .35, .2)
    for i in range(4):
        for m in tones(HOME[i], 57, 3):
            put(choir(m, 4.3 * b, .7, 'ah', 7, .4, .7), 'e', i * 4, .22, (m - 62) * .07, .7)
    tune(lambda m, d, o: brass(m + 12, d * 1.04, .85, 4, .06, .2), 'e', g=.46, pan=.1, send=.55)
    for s in range(8):
        put(snare(.4 + s * .07, .14), 'e', 14 + s / 4, .4, .1, .3)
    put(rise(3 * b, 1), 'e', 13, .5, 0, .4)
    # everybody, until the bomb
    bomb, n = 14.5, int(14.5 / b * 4)
    for i in range(0, n // 16 + 1):
        ch = HOME[i % 8]
        for side in (-1, 1):
            put(power(low(ch), 3.9 * b, False, side), 'war', i * 4, .32, side * .75, .1)
        for m in tones(ch, 50, 3):
            put(brass(m, 3.8 * b, .9, 3, .05, .3, .5), 'war', i * 4, .24, (m - 56) * .06, .4)
        put(growl(26, 1.6 * b), 'war', i * 4, .4, 0, .2)
    for s in range(n):
        T4 = tones(HOME[s // 16 % 8], 50, 4)
        put(spic(T4[(0, 0, 1, 0, 2, 0, 1, 3)[s % 8]] + 12, .95 if s % 4 == 0 else .65), 'war', s / 4, .5, -.45, .25)
        if 'X..x..X.x..x..x.'[s % 16] != '.':
            put(taiko(1), 'war', s / 4, .7, -.1, .3)
        if 'x.ooX.ooxoooX.oo'[s % 16] != '.':
            put(snare(.8 if s % 4 == 0 else .45, .14), 'war', s / 4, .36, .15, .25)
        if s % 8 == 0:
            put(kick(1, .4), 'war', s / 4, .7, 0, .05)
    tune(lambda m, d, o: brass(m + 12, d * 1.02, 1, 4, .035, .12), 'war', (0, 17), g=.5, pan=.1, send=.45)
    tune(lambda m, d, o: choir(m + 12, d * 1.05, 1, 'ah', 9, .07, .2), 'war', (0, 17), g=.45, pan=-.1, send=.6)
    k.add(cymbal(1, 4), S['war'], .7, 0, .4)
    k.add(rise(4 * b, 1.2), S['war'] + bomb - 4 * b, .6, 0, .4)
    k.dry[:, int((S['war'] + bomb) * Z.SR):] = 0  # then nobody plays any more
    k.wet[:, int((S['war'] + bomb) * Z.SR):] = 0
    k.add(boom(1), S['war'] + bomb, 1.6, 0, .8)
    k.add(wind(T['d'] - S['war'] - bomb, .8), S['war'] + bomb, .24, .2, .4)
    # what is left: the piano, the name
    k.add(boom(.9), S['end'] + .55, .9, 0, .6)
    for m in (38, 50, 57, 62, 65):
        put(choir(m, 9 * b, .7, 'oh', 8, .8, 3), 'end', .6, .34, (m - 54) * .03, .7)
    for at, m in ((.7, 62), (2.2, 69), (2.7, 70), (4.7, 65), (6.2, 64), (7.2, 62)):
        put(piano(m + 12, 4, .6), 'end', at, .5, .1, .7)
    put(piano(38, 6, .7), 'end', 7.2, .6, -.1, .6)
    return Z.master(k.done(False)[:, :int(T['d'] * SR)], .11, (-11, -6, -4.5, -8, -15, -24))


def effects(T, n):
    """what the scenes sounded like, played from the recordings of the game"""
    index = json.loads((ROOT / 'sfx/sfx.json').read_text('utf8'))['index']
    x, r = sf.read(ROOT / 'sfx/sfx.mp3')
    x = x if x.ndim == 1 else x.mean(1)
    from scipy.signal import resample_poly
    first, out = int(np.abs(x[:int(r * .4)]).argmax()), np.zeros((2, n + SR * 6))
    cut, last, g, quiet = {}, {}, np.random.default_rng(4), {'war': .8, 's': .5, 'm': .6, 'e': .7}
    for s in T['scenes']:
        for t, name, v, pan in json.loads((OUT / f"v_{s['id']}.json").read_text('utf8'))['sounds']:
            if name not in index or t - last.get(name, -9) < .09:
                continue
            last[name] = t
            i = int(g.integers(len(index[name])))
            if (name, i) not in cut:
                at, d = index[name][i][:2]
                a = max(0, first + round((at - .1) * r) - 40)
                cut[name, i] = resample_poly(x[a:a + int(d * r)], SR, r) if r != SR else x[a:a + int(d * r)]
            y, a, p = cut[name, i], (np.clip(pan, -.8, .8) + 1) * np.pi / 4, int(t * SR)
            y = y[:out.shape[1] - p] * v * quiet.get(s['id'], .4)
            out[0, p:p + len(y)] += y * np.cos(a)
            out[1, p:p + len(y)] += y * np.sin(a)
    return out[:, :n]


def mix():
    from scipy.signal import butter, sosfiltfilt
    T = json.loads((OUT / 'times.json').read_text('utf8'))
    v, _ = sf.read(OUT / 'voice.wav')
    from band import hall, peak
    from scipy.signal import fftconvolve
    if not (OUT / 'score.wav').exists() or 'score' in sys.argv:
        sf.write(OUT / 'score.wav', score(T).T.astype(np.float32), SR)
        if 'score' in sys.argv:
            return
    m, n = sf.read(OUT / 'score.wav')[0].T, len(v)
    m = np.pad(m, ((0, 0), (0, max(0, n - m.shape[1]))))[:, :n]
    talk = sosfiltfilt(butter(1, 1.6, 'lowpass', fs=SR, output='sos'), (np.abs(v) > .01).astype(float)).clip(0, 1)
    v = peak(peak(v, 180, .9, 2), 3200, 1, 3)
    room = [fftconvolve(v, h)[:n] * .05 for h in hall(1.6, 3000, 9)]
    e = effects(T, n)
    y = np.stack([m[c] * (1 - .5 * talk) + e[c] * .34 * (1 - .35 * talk) + v * 1.15 + room[c] for c in (0, 1)])
    y = np.tanh(y * 1.15) / 1.15
    y *= .89 / np.abs(y).max()
    y[:, -int(1.6 * SR):] *= np.linspace(1, 0, int(1.6 * SR)) ** 1.5
    sf.write(OUT / 'film.wav', y.T.astype(np.float32), SR)
    print('film.wav', round(n / SR, 1), 's; rms voice %.3f music %.3f effects %.3f' % tuple(float(np.sqrt(np.mean(a[..., talk > .5] ** 2))) for a in (v * 1.15, m * .5, e * .34)))


{'voice': voice, 'mix': mix}[sys.argv[2]]()
