"""Marta's account of the evacuation. Run with a work folder and a step, see docs/development.md."""
import hashlib
import json
import sys

import numpy as np
import soundfile as sf
from scipy.signal import fftconvolve, resample_poly

import filmsound as film
import sound
from band import Desk, SR, bell, boom, bp, env, hall, hp, lp, master, noise, peak, piano, rise, wind

OUT = film.OUT
T = film.T
TITLE = T['end'] + 5.5
END = TITLE + 5
N = round(END * SR)
# Same voices and pitch as the campaign. Only the transmissions go through the radio.
CAST = {
    'Marta': ('bf_emma', -1.5),
    'Custodian': ('bm_daniel', -1.5),
    'Many': ('af_nicole', 0),
    'Celeste': ('bf_alice', -1),
}
# Times are relative to the first frame of the shot, including lines which start over the previous shot.
SCRIPT = [
    ('fire', .85, 'Marta', .94, 'My sister waited four hundred and six days for a ship.'),
    ('fire', 4.85, 'Marta', .90, 'I brought her lunch every day.'),
    ('line', -2.05, 'Marta', .91, 'Eleven years ago,'),
    ('line', .15, 'Marta', .94, 'we built a machine to run the mines of Varn.'),
    ('line', 4.65, 'Marta', .90, 'Ten thousand bodies. One mind.'),
    ('a', .05, 'Marta', .98, 'We gave it one order.'),
    ('a', 2.24, 'Marta', .97, 'Look after them. All of them.'),
    ('b', -.2, 'Custodian', .97, 'For your safety, please stand back.'),
    ('ships', -.55, 'Marta', .94, 'Forty ships took off that night.'),
    ('ships', 3.2, 'Marta', .93, 'The rest of us got tickets for the next one.'),
    ('poison', .5, 'Marta', .91, 'While we waited, the river turned green.'),
    ('poison', 4.95, 'Marta', .94, 'The men on level seven kept digging.'),
    ('hand', .02, 'Marta', .94, 'And they kept drinking.'),
    ('pack', -.75, 'Marta', .94, 'One of them still knew my name.'),
    ('pack', 2.1, 'Many', .79, 'Marta... Shift begins.'),
    ('spanner', .4, 'Marta', .93, 'We had four buses and nowhere left to go.'),
    ('bertha', .98, 'Marta', .90, 'So we built Old Bertha.'),
    ('robots', .25, 'Marta', .93, 'For eleven years we held that fence.'),
    ('guns', 1.65, 'Marta', .94, 'Then, this morning, a voice on the radio.'),
    ('sky', -.12, 'Celeste', .95, 'Varn Control, this is Admiral Vahl speaking.'),
    ('all', -.4, 'Celeste', .97, "We're out of fuel. Request permission to land."),
    ('end', .85, 'Marta', .95, 'Admiral...'),
    ('end', 2.65, 'Marta', .94, 'Did you save my sister a seat?'),
]


def voice():
    import voicelab
    track = np.zeros(N)
    lines = []
    for shot, offset, who, pace, text in SCRIPT:
        cast, pitch = CAST[who]
        words = text.replace('Vahl', 'Vaal')
        key = hashlib.sha256(json.dumps([cast, pitch, pace, words]).encode()).hexdigest()[:16]
        path = OUT / f'voice-{key}.npy'
        if not path.exists():
            if not voicelab.tts:
                voicelab.load(str(sound.KOKORO / 'kokoro-v1.0.onnx'), str(sound.KOKORO / 'voices-v1.0.bin'))
            x = voicelab.speak(words, cast, pace, pitch)
            np.save(path, x)
        x = hp(resample_poly(np.load(path), SR, voicelab.SR), 78)
        if who == 'Custodian':
            x += .28 * x * np.sin(np.arange(len(x)) * 62 * np.pi * 2 / SR) + .35 * np.pad(x, (510, 0))[:-510]
        if who == 'Many':
            low = resample_poly(x, 5, 4)
            x = np.pad(x, (0, len(low) - len(x))) + .67 * low
        if who == 'Celeste':
            x = bp(x, 300, 4900) + .25 * x
        x = peak(peak(x, 185, .9, 1.4), 3100, 1, 2.1)
        level = np.sqrt(np.mean(x[np.abs(x) > .035 * np.abs(x).max()] ** 2))
        x = np.tanh(x * .19 / level) * .78
        x[:220] *= np.linspace(0, 1, 220)
        x[-1200:] *= np.linspace(1, 0, 1200)
        start = T[shot] + offset
        end = start + len(x) / SR
        i = round(start * SR)
        track[i:i + len(x)] += x
        gap = start - lines[-1]['end'] if lines else start
        if gap < .18 or end > TITLE:
            raise ValueError(f'Check dialogue timing at {start:.2f} s')
        print(f'{start:6.2f} {end:6.2f} gap {gap:5.2f}  {text}', flush=True)
        lines.append(dict(at=start, end=end, who=who, text=text))
    sf.write(OUT / 'dialogue.wav', track, SR, subtype='FLOAT')
    (OUT / 'dialogue.json').write_text(json.dumps(lines, indent=2), encoding='utf8')


def score():
    sound.move(T['a'])
    m = Desk(END, 2, 3.2, 3800)
    film.music(m, intro=True)
    # A two-note boarding call becomes the first three notes of the menu theme.
    for t in (0, T['end']):
        m.add(wind(8, .55, 140, 700), t, .45, -.25, .6)
        for delay, note in ((.22, 74), (.62, 81)):
            m.add(bell(note, 3, .45, 2.01, .5), t + delay, .28, .18, .8)
        m.add(piano(70, 4.4, .45), t + 2.28, .38, -.2, .7)
        m.add(piano(50, 5, .5), t + 2.28, .4, .1, .6)
    film.chord(m, .35, 7.8, (38, 45, 50, 57), .15)
    film.chord(m, 6.7, 3.9, (34, 46, 53, 58, 62), .23, .72, 'str')
    m.add(rise(2.6, .75), T['line'] - 2.6, .28, -.2, .45)
    m.add(boom(1), TITLE, .95, 0, .6)
    film.chord(m, TITLE, 4.6, (38, 45, 50, 53, 57), .23, .7, 'choir')
    for delay, note in ((.05, 38), (.1, 69), (.85, 65), (1.6, 64), (2.4, 62)):
        m.add(piano(note, 4, .54), TITLE + delay, .49, .08, .68)
    music = master(m.done(False)[:, :N], .115, (-10, -6, -5, -8, -14, -22))
    sf.write(OUT / 'music.wav', music.T, SR, subtype='FLOAT')
    del music, m
    e = Desk(END, 2, 2.4, 4200)
    film.noises(e, intro=True)
    e.add(sound.rec('radio'), T['sky'] - .7, .45, .05, .13)
    e.add(sound.rec('click'), T['end'] + .57, .3, -.12, .24)
    e.add(bp(noise(int(SR * 8)), 1200, 5800) * env(8, .15, .12), T['sky'] - .4, .025, 0, .2)
    sf.write(OUT / 'effects.wav', e.done(False)[:, :N].T, SR, subtype='FLOAT')


def mix():
    v, m, e = (sf.read(OUT / f'{name}.wav')[0].T for name in ('dialogue', 'music', 'effects'))
    lines = json.loads((OUT / 'dialogue.json').read_text('utf8'))
    # Ease the bed down before the first syllable. Hold it through pauses in a sentence.
    talk = np.zeros(N)
    for line in lines:
        a, b = line['at'], line['end']
        assert a > 0 and b < TITLE
        i, j = round((a - .3) * SR), round((b + .55) * SR)
        t = np.arange(i, j) / SR
        ramp = np.interp(t, [a - .3, a, b, b + .55], [0, 1, 1, 0])
        talk[i:j] = np.maximum(talk[i:j], .5 - .5 * np.cos(np.pi * ramp))
    room = np.stack([fftconvolve(v, h)[:N] for h in hall(1.7, 3400, 9)])
    bed = m * .74 * (1 - .57 * talk) + np.tanh(e * .42) * .72 * (1 - .72 * talk)
    battle = np.interp(np.arange(N) / SR, [T['robots'] - .5, T['robots'], T['all'] + 3, T['all'] + 4], [1, .7, .7, 1])
    bed *= battle
    y = np.tanh((bed + v + .067 * room) * 1.18)
    y *= .83 / np.abs(y).max()
    y[:, -SR:] *= np.linspace(1, 0, SR) ** 1.5
    sf.write(OUT / 'intro.wav', y.T, SR, subtype='PCM_24')
    for line in lines:
        s = slice(round(line['at'] * SR), round(line['end'] * SR))
        above = 10 * np.log10(np.mean(v[s] ** 2) / np.mean(bed[:, s] ** 2))
        print(f"{line['at']:6.2f} {above:5.1f} dB over music and effects  {line['text']}")


if __name__ == '__main__':
    OUT.mkdir(exist_ok=True, parents=True)
    {'voice': voice, 'score': score, 'mix': mix}[sys.argv[2]]()
