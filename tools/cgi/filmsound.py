"""Sound of the whole CGI film: python tools/cgi/filmsound.py <work folder>   (needs kokoro-onnx; the variable KOKORO names the folder of the model) -> film.wav, lines.json

CHAPTERS is the order of the film; cut.py follows it as well (order.json). A chapter is a shot of story.py, story2.py or shots.py with its number
of frames, or 'black'. Everything is placed relative to the shot it belongs to."""
import json, pathlib, sys
import numpy as np, soundfile as sf
from scipy.signal import fftconvolve

import sound as S
import band as Z
from band import SR, bell, bone, boom, bowed, box, bp, brass, choir, cymbal, drum, embers, env, growl, hall, hp, kick, lp, metal, noise, pad, peak, piano, pluck, \
    power, rise, shake, slow, snare, spic, taiko, tick, tom, wind
from sound import clunk, rec, servo, spark, speak, step, tone

OUT = pathlib.Path(sys.argv[1])
CHAPTERS = [('fire', 250), ('line', 200), ('a', 138), ('b', 68), ('c', 112), ('black', 34), ('ships', 200), ('poison', 220), ('hand', 108), ('pack', 130),
            ('spanner', 108), ('bertha', 130), ('robots', 84), ('guns', 84), ('beasts', 80), ('sky', 96), ('all', 120), ('end', 150)]
T, t = {}, 0
for n, d in CHAPTERS:
    T[n] = t / 24
    t += d
END = t / 24
LINES = [  # shot, seconds after its first picture, words
    ('fire', 1.0, 'First, we made fire.'), ('fire', 6.1, 'Then we made everything else.'),
    ('line', .7, 'When it all became too much for us, we built a mind.'), ('line', 5.2, 'And we gave it hands.'),
    ('a', .35, 'We told it one thing. Keep the lights on.'), ('black', .35, 'It did.'),
    ('ships', .8, 'Whoever could pay for a seat, left.'), ('ships', 5.0, 'They did not look back.'),
    ('poison', .8, 'The lights stayed on. For that, it burned the forests.'), ('poison', 6.0, 'Then it burned the rivers.'),
    ('hand', .5, 'Whatever drank from them should have died.'), ('pack', 1.2, 'It grew teeth.'),
    ('spanner', .5, 'And those who were left behind learned to build'), ('bertha', .5, 'with whatever was left.'),
    ('sky', .5, 'Then the others came home.'), ('all', .5, 'Now the whole world is burning.'), ('end', .9, 'But the lights are on.'),
]
at = lambda shot, f=1: T[shot] + (f - 1) / 24
r = np.random.default_rng(12)


def chord(k, t, d, notes, g=.2, v=.7, kind='pad'):
    for i, m in enumerate(notes):
        x = pad(m, d, v, .3, min(1.6, d * .4)) if kind == 'pad' else bowed(m, d, v, 6, min(.8, d * .3), min(.9, d * .3)) if kind == 'str' else \
            choir(m, d, v, 'oh', 8, min(.8, d * .3), min(1.4, d * .4)) if kind == 'choir' else brass(m, d, v, 4, .06, .3, .3)
        k.add(x, t, g, (m - 52) * .025, .55)


def fire_music(k):
    # 1: a small tune by the fire, then every century adds an instrument
    f = T['fire']
    tune = ((0, 62), (.75, 69), (1.5, 70), (2.25, 69), (3.0, 65), (3.75, 64), (4.5, 62), (5.25, 57))
    for a, m in tune:
        k.add(pluck(m, 2.6, .45, 3.2), f + .5 + a, .34, .15, .6)
    for i, (a, m) in enumerate(tune[:7]):
        k.add(piano(m + 12, 2.4, .5), f + 5.3 + a * .5, .4, -.15, .5)
        k.add(bowed(m, .55, .6, 6, .08, .2), f + 5.3 + a * .5, .2, .3, .5)
    chord(k, f + 2.4, 5, (38, 45, 50, 57), .16)
    chord(k, f + 6.0, 4.6, (34, 46, 53, 58, 62), .2, .8, 'str')
    for i in range(18):  # the city beats faster and faster
        q = f + 4.2 + 6.0 * (i / 18) ** .8
        k.add(kick(.6 + i * .02), q, .3 + i * .014, 0, .2)
        k.add(bone(.7, i % 5), q + .12, .3, -.4 + i % 3 * .4, .4)
    chord(k, f + 8.2, 2.3, (36, 48, 55, 60, 64, 67), .2, .95, 'brass')
    k.add(cymbal(1, 2.4), f + 8.2, .4, 0, .4)


def music(k, intro=False):
    S.music(k, False)  # hall, awakening, gate: they silence what comes after them, so they go first
    if not intro:
        fire_music(k)
    # 2: the line, a machine that likes its work
    l, b = T['line'], .255
    for i in range(32):
        m = (50, 50, 57, 50, 62, 50, 57, 53)[i % 8] - (2 if i >= 16 and i < 24 else 0)
        k.add(spic(m, .9 if i % 4 == 0 else .55), l + i * b, .36, -.4, .3)
        k.add(Z.acid(m - 12, .2, .6, .3 + i / 60), l + i * b, .13, .35, .2)
        if i % 4 == 2:
            k.add(snare(.5, .1), l + i * b, .2, .2, .2)
        if i % 4 == 0:
            k.add(kick(.9), l + i * b, .45, 0, .15)
    chord(k, l, 4, (38, 50, 57, 62), .16)
    chord(k, l + 4.0, 4.2, (36, 48, 55, 60), .18, .8, 'str')
    k.add(bell(86, 3, .6), l + 6.95, .3, .2, .8)
    # 4: the ones who leave. Nobody hurries
    s = T['ships']
    for i, ch in enumerate(((38, 50, 57, 65), (34, 50, 58, 65), (31, 50, 58, 67), (33, 49, 57, 64))):
        chord(k, s + i * 2.05, 2.7, ch, .24, .75, 'choir')
        chord(k, s + i * 2.05, 2.6, ch[1:], .15, .6, 'str')
        k.add(piano(ch[-1] + 12, 3, .5), s + i * 2.05 + .3, .4, .1, .7)
    # 5: it burns
    p = T['poison']
    for i, ch in enumerate(((26, 38, 45, 53), (26, 38, 46, 53), (25, 37, 45, 52), (24, 36, 43, 51))):
        chord(k, p + i * 2.25, 2.9, ch, .24, .85, 'brass')
        chord(k, p + i * 2.25, 2.9, [m + 12 for m in ch[1:]], .16, .8, 'str')
    for i in range(18):
        k.add(taiko(1 if i % 4 == 0 else .6, -i % 3), p + i * .5, .42, (-.2, .2)[i % 2], .4)
    k.add(growl(24, 3.4), p + 5.6, .35, 0, .5)
    # 6: water, and what is in it
    h = T['hand']
    for m in (62, 63, 68, 69):
        k.add(bowed(m + 12, 4.4, .35, 5, 2.2, .1), h, .09, (m - 65) * .1, .7)
    k.add(box(74, 2.6, .5, .3), h + .6, .3, .3, .8)
    k.add(box(75, 2.6, .5, .4), h + 1.5, .28, -.3, .8)
    k.add(boom(.9), at('hand', 47), .8, 0, .6)
    q = T['pack']
    for i in range(10):
        k.add(taiko(.9, -4), q + i * .54, .4 + .04 * i, 0, .5)
        k.add(tom(.7, -5 + i % 3), q + i * .54 + .27, .3, .3, .4)
    chord(k, q, 5.5, (26, 27, 38, 50), .2, .9, 'brass')
    chord(k, q + 2.4, 3.2, (62, 63, 69, 74), .2, .9, 'choir')
    k.add(growl(22, 2.8, 1.), at('pack', 84), .7, 0, .6)
    # 7: hammers find a beat, and the beat finds a guitar
    w = T['spanner']
    for i in range(36):
        if 'x..x..x.x..x.xx.'[i % 16] != '.':
            k.add(metal(.6, 520 + i % 3 * 170, .5, 12, i % 4), w + i * .2575 + .1, .16, (-.5, .5)[i % 2], .3)
        if i % 4 == 0:
            k.add(kick(.9, .3), w + i * .2575, .5, 0, .15)
        if i % 8 == 4:
            k.add(snare(.8, .16), w + i * .2575, .36, .1, .25)
    for i, m in enumerate((38, 38, 41, 36, 38, 38, 43, 45)):
        for side in (-1, 1):
            k.add(power(m, 1.0, i < 4, side > 0), w + i * 1.03 + .02, .2 + .02 * i, side * .7, .15)
    chord(k, T['bertha'] + 2.4, 3.2, (38, 50, 57, 62, 65), .24, .95, 'brass')
    k.add(cymbal(1, 3), T['bertha'] + 2.4, .5, 0, .4)
    # 8: all of it at once
    g, b = T['robots'], .25
    n = int((at('all', 96) - g) / b)
    for i in range(n):
        ch = ((38, 50, 57, 62), (34, 50, 58, 65), (36, 48, 55, 64), (33, 49, 57, 64))[i // 16 % 4]
        k.add(spic(ch[(0, 0, 1, 0, 2, 0, 1, 3)[i % 8]] + 12, .95 if i % 4 == 0 else .65), g + i * b, .42, -.45, .25)
        if 'X..x..X.x..x..x.'[i % 16] != '.':
            k.add(taiko(1), g + i * b, .6, -.1, .3)
        if 'x.ooX.ooxoooX.oo'[i % 16] != '.':
            k.add(snare(.85 if i % 4 == 0 else .45, .14), g + i * b, .32, .15, .25)
        if i % 8 == 0:
            k.add(kick(1, .4), g + i * b, .65, 0, .05)
        if i % 16 == 0:
            for side in (-1, 1):
                k.add(power(ch[0], 15 * b, False, side > 0), g + i * b, .24, side * .75, .1)
            chord(k, g + i * b, 15 * b, ch, .24, .95, 'brass')
            chord(k, g + i * b, 15 * b, [m + 12 for m in ch[1:]], .17, .95, 'choir')
    for a, m in ((0, 74), (1.5, 81), (3, 82), (4, 81), (5.5, 77), (7, 76), (8, 74), (9.5, 77), (11, 81), (12, 84), (13.5, 82), (15, 86)):
        k.add(brass(m - 12, .95, 1, 4, .035, .15), g + a, .3, .1, .45)
    k.add(rise(3.4, 1.3), at('all', 97) - 3.4, .5, 0, .4)
    e = at('end') + .02
    k.dry[:, int(e * SR):] = 0
    k.wet[:, int(e * SR):] = 0
    if intro:
        return
    # the name, and one string that remembers the fire
    k.add(boom(1), e + 3.0, .9, 0, .7)
    chord(k, e + 3.0, 3, (38, 45, 50, 53, 57), .2, .6, 'choir')
    for a, m in ((.2, 62), (.95, 69), (1.7, 70), (3.1, 62)):
        k.add(pluck(m, 2.8, .4, 3.4), e + a, .34, .1, .7)


def fire_noises(k):
    f = T['fire']
    k.add(embers(6, 1.2), f, .9, 0, .2)
    k.add(bp(noise(int(6 * SR)), 90, 700) * (.6 + .4 * slow(int(6 * SR), 8)).clip(.1) * env(6, .6, 2.4), f, .10, .1, .1)
    k.add(wind(10.4, .5, 150, 600), f, .4, -.3, .3)
    for i in range(38):  # houses shoot up
        q = f + 2.6 + i * .19
        k.add(drum(60 + r.uniform(0, 30), .5, .4, 24, 9, 1, 700) * r.uniform(.3, .8), q, .16 + i * .004, r.uniform(-.8, .8), .4)
    k.add(lp(noise(int(5 * SR)), 260) * env(5, 2.5, .3), f + 5.4, .25, 0, .3)


def noises(k, intro=False):
    S.noises(k)
    if not intro:
        fire_noises(k)
    l = T['line']
    for i in range(17):
        k.add(servo(r.uniform(.2, .5), r.uniform(80, 200), r.uniform(300, 700)), l + i * .48 + r.uniform(0, .2), .34, r.uniform(-.8, .8), .4)
        k.add(bp(noise(int(.4 * SR)), 1800, 9000) * (r.random(int(.4 * SR)) > .5) * env(.4, .01, .1) * .3, l + i * .5, r.uniform(.1, .4), r.uniform(-.7, .7), .4)
    for i in range(8):
        k.add(clunk(.7, 30 + i), l + .3 + i * 1.02, .32, -.6 + i * .17, .5)
    for q in (169, 176):
        k.add(tone(np.linspace(700, 1500, int(.12 * SR)), .12, (1, .3)) * env(.12, .004, .06) * .14, at('line', q), 1, .3, .5)
    s = T['ships']
    n = int(8.33 * SR)
    roar = lp(noise(n), 210) * 1.6 + bp(noise(n), 200, 1600) * .5
    k.add(roar * np.interp(np.arange(n) / SR, (0, .3, 1.6, 4.5, 8.33), (0, .10, .5, .9, .35)) * (1 + .15 * slow(n, 6)), s, .55, 0, .5)
    k.add(wind(8.3, .7, 200, 900), s, .4, .4, .4)
    for i in range(3):
        k.add(tone(np.geomspace(55, 150, int(5 * SR)), 5, (1, .5, .4, .2)) * env(5, 1.5, 2) * .13, s + .4 + i * 1.3, .8, (-.4, .3, 0)[i], .5)
    k.add(clunk(1, 50), at('ships', 111), .7, 0, .9)
    k.add(tone(np.geomspace(90, 24, int(.7 * SR)), .7, (1, .6, .4)) * env(.7, .01, .4) * .2, at('ships', 119), .9, 0, .5)
    p = T['poison']
    n = int(9.17 * SR)
    k.add((lp(noise(n), 130) * 1.8 + tone(42 * (1 + .01 * slow(n, 3)), 9.17, (1, .8, .5, .4, .2)) * .22) * env(9.17, .3, .3), p, .5, 0, .3)
    k.add(bp(noise(n), 90, 900) * (.6 + .5 * slow(n, 9)).clip(.1) * env(9.17, .4, .3), p, .22, -.3, .2)
    k.add(embers(9, 1.3), p, .7, .3, .2)
    for i in range(12):
        k.add(metal(.7, r.uniform(90, 200), 1.6, 4, 60 + i), p + i * .76, .2, r.uniform(-.8, .8), .7)
    # water
    h = T['hand']
    for i in range(16):
        d = r.uniform(.05, .12)
        k.add(tone(np.geomspace(r.uniform(300, 700), r.uniform(900, 1700), int(d * SR)), d, (1, .2)) * env(d, .004, d * .6) * .2, h + i * .28 + r.uniform(0, .2), r.uniform(.2, .7), r.uniform(-.7, .7), .7)
    k.add(rec('acid', 0), at('hand', 46), .8, 0, .5)
    k.add(rec('squish', 0), at('hand', 52), .6, .1, .5)
    k.add(growl(31, 1.7, .9), at('hand', 74), .7, .1, .4)
    q = T['pack']
    for i in range(22):
        k.add(rec('squish', i), q + i * .24 + r.uniform(0, .1), r.uniform(.15, .4), r.uniform(-.8, .8), .4)
    k.add(growl(29, 1.2, .8), q + .5, .5, -.5, .4)
    k.add(growl(33, 1.0, .8), q + 1.7, .5, .5, .4)
    k.add(rec('burst', 0), at('pack', 60), .6, 0, .7)
    k.add(lp(noise(int(3 * SR)), 180) * env(3, 1.2, 1.2), at('pack', 50), .7, 0, .5)
    # the shed
    w = T['spanner']
    for shot, n in (('spanner', 108), ('bertha', 40)):
        for i in range(int(n / 9)):
            if r.random() < .75:
                d = r.uniform(.15, .5)
                k.add(bp(noise(int(d * SR)), 1500, 10000) * (r.random(int(d * SR)) > .45) * env(d, .004, .06) * .34 + tone(100, d, (0, .5, 0, .5, 0, .3)) * env(d, .004, .05) * .1, T[shot] + i * .38, .34, r.uniform(-.4, .5), .35)
    for i in range(9):
        k.add(servo(.5, 90, 150, 1.3), at('bertha', 14) + i * .22, .22, 0, .5)
    k.add(clunk(1, 70), at('bertha', 62), .8, 0, .7)
    for q, d in ((28, .16), (34, 4.0)):  # a very large engine
        n = int(d * SR)
        f0 = np.interp(np.arange(n) / SR, (0, .4, d), (22, 34, 40)) if d > 1 else np.full(n, 26.)
        k.add(np.tanh((tone(f0, d, (1, 1, .8, .7, .6, .5, .4)) + lp(noise(n), 300) * 1.2) * 1.5) * env(d, .03, min(.5, d * .4)) * .5, at('bertha', q), .7, 0, .3)
    k.add(rec('steam', 0), at('bertha', 40), .6, .3, .5)
    # war
    hits = {'robots': (14, 38, 60), 'guns': (22, 50, 66), 'beasts': (10, 30, 54), 'sky': (22, 31, 40, 50, 60, 70, 76), 'all': tuple(range(3, 95, 7))}
    for shot, l in hits.items():
        for i, q in enumerate(l):
            for n, g in (('boom', .8), ('shell', .5), ('impact', .5)):
                k.add(rec(n, i), at(shot, q), g * (.55 if shot in ('all', 'sky') else .8), r.uniform(-.5, .5), .4)
            k.add(boom(.9), at(shot, q), .5 if shot != 'all' else .3, 0, .4)
    for shot, n, name, g in (('robots', 26, 'beam', .3), ('guns', 40, 'rivet', .34), ('guns', 9, 'zap', .2), ('beasts', 24, 'rivet', .3), ('sky', 10, 'bolt', .34), ('all', 34, 'beam', .2), ('all', 40, 'rivet', .22), ('all', 26, 'bolt', .24)):
        length = dict(CHAPTERS)[shot] / 24
        for i in range(n):
            x = rec(name, i)
            q = T[shot] + r.uniform(0, length - .2)
            k.add(x[:int((T[shot] + length + (0 if shot == 'all' else .2) - q) * SR)], q, g, r.uniform(-.8, .8), .3)
    for i in range(7):
        k.add(step(.9, i), at('robots', (i + .3) / .08125), .5, 0, .3)
    for q in (10, 19, 28, 37, 44, 53, 62, 71, 78):
        k.add(rec('cannon', q), at('guns', q), .8, r.uniform(-.3, .3), .4)
        k.add(boom(.7), at('guns', q), .45, 0, .3)
    n = int(3.33 * SR)
    k.add(lp(noise(n), 150) * (.7 + .5 * slow(n, 14)).clip(0) * env(3.33, .2, .1) * 1.4, T['beasts'], .8, 0, .2)
    for i in range(9):
        k.add(growl(r.uniform(27, 37), r.uniform(.6, 1.3), .9), T['beasts'] + r.uniform(0, 2.6), .45, r.uniform(-.7, .7), .3)
    for i, q in enumerate(hits['sky']):
        n = int(.6 * SR)
        k.add(bp(noise(n), 400, 5000) * np.linspace(0, 1, n) ** 2.5 * .5, at('sky', q) - .6, .5, (-.5, .5)[i % 2], .4)
    n = int(4 * SR)
    k.add(lp(noise(n), 200) * env(4, .5, .1), T['sky'], .5, 0, .4)
    # the last light: everything is swallowed
    n = int(1.0 * SR)
    k.add((noise(n) * .5 + tone(np.geomspace(60, 900, n), 1.0, (1, .6, .4, .3))) * np.linspace(0, 1, n) ** 1.6 * .5, at('all', 97), 1.0, 0, .3)
    k.add(boom(1), at('all', 97), 1.2, 0, .3)
    e = at('end') + .02
    k.dry[:, int(e * SR):] = 0
    k.wet[:, int(e * SR):] = 0
    k.add(metal(.5, 62, 3, 1.4, 2), e, .18, 0, .8)
    k.add(tone(50, 1.7, (.7, 1, .3, .6)) * env(1.7, .5, .02) * .10, e + 1.4, .7, 0, .1)  # and the hum of a lamp


def main():
    S.OUT = OUT
    S.move(T['a'])
    n = int(END * SR)
    said, v = [], np.zeros(n)
    for shot, s, text in LINES:
        x = speak(text)
        i = int((T[shot] + s) * SR)
        v[i:i + len(x)] += x[:n - i]
        said.append({'at': round(T[shot] + s, 2), 'end': round(T[shot] + s + len(x) / SR, 2), 'text': text})
    for a, b in zip(said, said[1:]):
        print(('  ' if a['end'] < b['at'] - .15 else '!!'), a['at'], a['end'], a['text'])
    print('  ', said[-1]['at'], said[-1]['end'], said[-1]['text'], '| film', round(END, 2))
    (OUT / 'lines.json').write_text(json.dumps(said, indent=1))
    (OUT / 'order.json').write_text(json.dumps(CHAPTERS))
    if 'voice' in sys.argv:
        return
    m, e = Z.Desk(END, 2, 3.2, 3800), Z.Desk(END, 2, 2.4, 4200)
    music(m)
    noises(e)
    m, e = Z.master(m.done(False)[:, :n], .12, (-10, -6, -5, -8, -14, -22)), e.done(False)[:, :n]
    v = peak(peak(v, 180, .9, 2), 3200, 1, 3)
    talk = lp((np.abs(v) > .01).astype(float), 2, 1).clip(0, 1)
    room = [fftconvolve(v, h)[:n] * .06 for h in hall(1.9, 3000, 9)]
    y = np.stack([m[c] * .8 * (1 - .55 * talk) + np.tanh(e[c] * .5) * .8 * (1 - .5 * talk) + v * 1.4 + room[c] for c in (0, 1)])
    y = np.tanh(y * 1.2) / 1.2
    y *= .78 / np.abs(y).max()
    y[:, -int(1.0 * SR):] *= np.linspace(1, 0, int(1.0 * SR)) ** 1.5
    sf.write(OUT / 'film.wav', y.T.astype(np.float32), SR)
    q = lambda a, b: round(float(20 * np.log10(np.sqrt(np.mean(y[:, int(a * SR):int(b * SR)] ** 2)) + 1e-9)), 1)
    print('dB', ' '.join(f'{c} {q(T[c], T[c] + d / 24)}' for c, d in CHAPTERS))


if __name__ == '__main__':
    main()
