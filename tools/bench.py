"""The workbench for sound effects: noise, blows, wires, engines, creaking wood and rooms. tools/forge.py builds the effects with it."""
import json, pathlib, zlib
import numpy as np, soundfile as sf
from scipy.fft import irfft, rfft, next_fast_len as fast

SR = 44100
HERE = pathlib.Path(__file__).resolve().parent.parent
rng = np.random.default_rng(1)
def seed(name, i): globals()['rng'] = np.random.default_rng(zlib.crc32(f'{name}{i}'.encode()))
def R(a, b): return float(rng.uniform(a, b))
def pick(l): return l[int(rng.integers(len(l)))]
def T(sec): return np.arange(int(sec * SR)) / SR

# ---------- recordings: the cuts in tools/takes.mp3 are the raw material ----------
class Takes:
    def __init__(self):
        self.x = sf.read(HERE / 'tools/takes.mp3', dtype='float32', always_2d=True)[0].mean(1).astype(float)
        self.o = int(np.argmax(np.abs(self.x[:int(.4 * SR)]))) - int(.1 * SR) - 40
        self.index = json.loads((HERE / 'tools/takes.json').read_text())
    def __call__(self, name, i=0, p=1., v=1., at=0., sec=None, lo=0, hi=0, d=None, a=.0015):
        """A piece of a recording. name: an effect or a second on the tape, p = pitch, d = decay in seconds, lo / hi = cuts in hertz."""
        s, n = self.index[name][i % len(self.index[name])][:2] if isinstance(name, str) else (name, sec * p)
        k = self.o + int((s + at) * SR)
        x = self.x[k:k + int((n - at) * SR) + 60]
        m = int(min(sec or 1e9, (n - at) / p) * SR)
        if p > 1.05: x = eq(x, 0, SR * .45 / p)
        y = np.interp(np.arange(m) * p, np.arange(len(x)), x)
        return fade(eq(y, lo, hi) * (np.exp(-T(m / SR + .01)[:m] / d) if d else 1), a) * v / (loud(y) + 1e-9)
take = Takes()

# ---------- treatment ----------
def eq(x, lo=0, hi=0, shelf=None, dip=None):
    """Low cut, high cut, shelf (hertz, factor above it), dip or bump (hertz, factor, width in octaves)."""
    if not (lo or hi or shelf or dip): return x
    n = fast(len(x) * 2 + 64, True)
    f = np.fft.rfftfreq(n, 1 / SR) + 1e-3
    g = np.ones_like(f)
    if lo: g /= np.sqrt(1 + (lo / f) ** 6)
    if hi: g /= np.sqrt(1 + (f / hi) ** 6)
    if shelf: g *= 1 + (shelf[1] - 1) / (1 + (shelf[0] / f) ** 2)
    if dip: g *= 1 + (dip[1] - 1) * np.exp(-(np.log2(f / dip[0]) / dip[2]) ** 2)
    return irfft(rfft(x, n) * g, n)[:len(x)]
def loud(x):
    """The strongest 60 ms without the lowest bass."""
    y, w = eq(x, 120), int(SR * .06)
    if len(y) <= w: return np.sqrt((y ** 2).sum() / w + 1e-12)
    c = np.cumsum(np.concatenate([[0], y ** 2]))
    return np.sqrt((c[w:] - c[:-w]).max() / w + 1e-12)
def fade(x, a=.0015, out=.12):
    x = x.copy()
    k, m = max(1, int(a * SR)), max(1, int(len(x) * out))
    x[:k] *= np.linspace(0, 1, k)[:len(x)]
    x[-m:] *= np.linspace(1, 0, m) ** 1.5
    return x
def drive(x, k): return np.tanh(x / (np.abs(x).max() + 1e-9) * k) / np.tanh(k)
def snap(x, k=.5, fast=.0015, slow=.03):
    """Transient shaper: what comes up suddenly gets louder, what stays gets quieter."""
    def follow(t):
        n = int(t * SR * 5)
        h = np.exp(-np.arange(n) / (t * SR))
        return np.sqrt(conv(x ** 2, h / h.sum())[:len(x)].clip(0) + 1e-12)
    return x * np.clip(follow(fast) / follow(slow), .3, 4) ** k
def conv(a, b):
    n = fast(len(a) + len(b), True)
    return irfft(rfft(a, n) * rfft(b, n), n)
def mix(sec, *layers):
    """layers: a sound, or (second, sound)."""
    b = np.zeros(int(sec * SR))
    for l in layers:
        t, y = l if isinstance(l, tuple) else (0, l)
        o = max(0, int(t * SR))
        y = y[:max(0, len(b) - o)]
        b[o:o + len(y)] += y
    return b

# ---------- sources ----------
def noise(sec, lo=0, hi=0): return eq(rng.standard_normal(int(sec * SR)), lo, hi)
def burst(sec, dl=.1, dh=.02, lo=60, hi=12000, tilt=0., v=1.):
    """A bang: noise in ten bands, and the higher a band the sooner it is gone. dl / dh = decay of the lowest and highest, tilt in dB per octave."""
    t, x = T(sec), rng.standard_normal(int(sec * SR))
    n = fast(len(x) * 2, True)
    X, f = rfft(x, n), np.fft.rfftfreq(n, 1 / SR) + 1e-3
    e, y = np.geomspace(lo, hi, 11), 0
    for k in range(10):
        c = np.sqrt(e[k] * e[k + 1])
        g = np.exp(-(np.log2(f / c) / np.log2(e[k + 1] / e[k]) * 1.35) ** 2)
        b = irfft(X * g, n)[:len(x)]
        y = y + b / (b.std() + 1e-9) * 10 ** (tilt * np.log2(c / 1000) / 20) * np.exp(-t / (dl * (dh / dl) ** (k / 9)))
    return y * v * .3 * np.minimum(1, t / .0004)
def click(v=1., d=.0012, lo=1500): return noise(d * 9, lo) * np.exp(-T(d * 9) / d) * v
def thump(v=1., f0=150, f1=48, d=.15, fd=.04, a=.002, h=0.):
    """The body of a blow: a tone that drops. h = second overtone, so that small speakers have something to play."""
    t = T(d * 6)
    p = 2 * np.pi * np.cumsum(f1 + (f0 - f1) * np.exp(-t / fd)) / SR
    return (np.sin(p) + h * np.sin(2 * p + .4) + h * .5 * np.sin(3 * p)) * np.exp(-t / d) * np.minimum(1, t / a) * v
def modal(modes, x=None, v=1.):
    """Something that rings, struck by x. modes: (hertz, level, seconds)."""
    t = T(max(m[2] for m in modes) * 6)
    h = sum(l * np.exp(-t / d) * np.sin(2 * np.pi * f * t + R(0, .4)) for f, l, d in modes)
    x = click(1, .0008, 300) if x is None else x
    y = conv(x, h)[:len(t) + len(x)]
    return y / (np.abs(y).max() + 1e-9) * v
def plate(f, d=.12, v=1., x=None, n=14, bright=.7):
    """Sheet steel: many partials that do not fit together, the higher ones die first."""
    return modal([(f * r * R(.98, 1.02), bright ** k, d * r ** -.8) for k, r in enumerate(np.sort(rng.uniform(1, 9, n)).tolist() + [1])], x, v)
GLASS = (1, 1.83, 2.61, 4.02, 5.3)
def glass(f, d=.2, v=1., x=None): return modal([(f * r * R(.99, 1.01), .8 ** k, d / r ** .7) for k, r in enumerate(GLASS)], x, v)
def wire(x, k=1.6, n=4, r=.5, top=9000, damp=.35, sec=.6):
    """A blow travels along a tight steel cable. High tones run faster than low ones, so it arrives as a falling chirp, and is thrown back at
    the ends. That is how the lasers of the cinema were recorded. k = length of the cable, n = echoes, r = how strong each comes back."""
    N = fast(int(len(x) + sec * SR * 2), True)
    f = np.fft.rfftfreq(N, 1 / SR)
    f[0] = f[1] / 2
    X, H = rfft(x, N), 0
    for i in range(n):
        m = 2 * i + 1
        # the delay of a tone is m k / sqrt(f); the phase is its integral. The common delay of the highest tone is taken away
        H = H + r ** i * np.exp(-2j * np.pi * (2 * m * k * np.sqrt(f) - f * k / np.sqrt(top))) * np.exp(-damp * m * f / 9000) / np.sqrt(1 + (45 / f) ** 6 + (f / top) ** 8)
    y = irfft(X * H, N)[:int(sec * SR)]
    y *= np.sqrt((T(sec) + .002) / .012).clip(0, 2.2)  # the high start is a needle, the falling tone is what the ear follows
    return y / (np.sort(np.abs(y))[-int(.004 * SR)] + 1e-9)
def sweep(sec, f, h=(1,), v=None, det=0., bend=None):
    """A tone with overtones. f and v are functions of time or numbers, det = a second voice next to it, bend = (ratio, depth) frequency modulation."""
    t = T(sec)
    F = np.broadcast_to(f(t) if callable(f) else f, t.shape)
    y = 0
    for q in ((0, det) if det else (0,)):
        p = 2 * np.pi * (np.cumsum(F * (1 + q)) / SR + R(0, 1))
        m = bend[1] * np.sin(p * bend[0]) if bend else 0
        y = y + sum(l * np.sin((k + 1) * p + m) * (F * (k + 1) < 15000) for k, l in enumerate(h))
    return y * (v(t) if callable(v) else 1 if v is None else v)
def paint(sec, g, w=1024):
    """Noise that is painted: g(t, f) says how loud every frequency is at every time."""
    n, h = int(sec * SR), w // 4
    m = n // h + 5
    x = rng.standard_normal(m * h + w)
    k = np.arange(m)[:, None] * h + np.arange(w)
    win = np.hanning(w + 1)[:w]
    f = np.fft.rfftfreq(w, 1 / SR) + 1
    y = irfft(rfft(x[k] * win) * g((np.arange(m) * h / SR)[:, None], f[None]), w) * win
    o = np.zeros(m * h + w)
    np.add.at(o, k, y)
    return o[w // 2:w // 2 + n]
def band(c, w=.7, v=1.):
    """For paint: a band around c hertz (number or function of time), w octaves wide."""
    return lambda t, f: (v(t) if callable(v) else v) * np.exp(-(np.log2(f / (c(t) if callable(c) else c)) / w) ** 2)
def slow(sec, hz, depth=1.):
    """Something unsteady: smooth random movement around 1."""
    n = max(4, int(sec * hz) + 4)
    return 1 + depth * np.interp(T(sec) * hz, np.arange(n), rng.uniform(-1, 1, n))
def many(n, t0, t1, f, v=1.):
    """Small things that happen often at first and seldom later: f(level) makes one."""
    out = []
    for _ in range(n):
        k = R(0, 1) ** 1.7
        out.append((t0 + (t1 - t0) * k, f((1 - k * .75) * R(.35, 1) * v)))
    return mix(t1 + .4, *out)
def arcs(sec, rate=110, jit=.5, dens=.7, lo=1200, v=None):
    """Electricity that jumps: sparks in the rhythm of the mains, never twice the same."""
    x = np.zeros(int(sec * SR))
    t = 0
    while t < sec:
        if rng.random() < dens: x[int(t * SR)] = rng.standard_normal() + 1.5 * np.sign(rng.standard_normal())
        t += (1 + R(-jit, jit)) / rate
    h = noise(.012) * np.exp(-T(.012) / .0016)
    y = eq(conv(x, h)[:len(x)], lo) * (v(T(sec)) if callable(v) else 1)
    return y / (np.abs(y).max() + 1e-9)
def creak(sec, f=(60, 110), res=((310, 1), (690, .7), (1240, .5), (2300, .25)), v=None):
    """Wood that sticks and slips: single small cracks in an uneven rhythm, heard through the trunk."""
    x, t = np.zeros(int(sec * SR)), 0
    rate = np.interp(np.linspace(0, 1, 200), np.linspace(0, 1, 5), [R(*f) for _ in range(5)])
    while t < sec - .002:
        x[int(t * SR)] = R(.4, 1)
        t += R(.75, 1.25) / rate[min(199, int(t / sec * 200))]
    q = R(.85, 1.2)
    y = modal([(a * q, l, 3.2 / a) for a, l in res], x)[:len(x)]
    return y * (v(T(sec)) if callable(v) else np.sin(np.pi * T(sec) / sec) ** .6)
def servo(sec, f, v=None):
    """An electric motor with a gear, f(t) = its pitch. Stays above 90 hertz: whatever is slower than that rattles like a broken loudspeaker."""
    t = T(sec)
    F = f(t)
    y = sweep(sec, f, [1 / k ** 1.3 for k in range(1, 9)], det=.004) * slow(sec, 30, .12)
    n = noise(sec, 900, 6000) * (.6 + .4 * np.sin(2 * np.pi * np.cumsum(F) / SR))
    y = eq(y, 150, 5200, dip=(1500, 2.2, .5)) * .3 + n * .3
    return y * (v(t) if callable(v) else 1)
def engine(sec, v, pitch=lambda t: 1 + 0 * t, whine=.2, low=.42):
    """A jet that carries something heavy: burning gas (a recorded flame, slowed down), rumble, turbine. v = thrust over time."""
    n, L = int(sec * SR), []
    k, t = 0, 0.
    while t < sec:  # pieces of the flame, laid over each other so that nobody hears a loop
        p = low * R(.92, 1.08)
        y = take('flame', k, p=p, at=.25, a=.3)[:int(1.6 * SR)]
        w = np.hanning(len(y))
        L.append((t - .4, y[int(.4 * SR):] * w[int(.4 * SR):]) if t == 0 else (t, y * w))
        t += .5 if t else .35
        k += 1
    t, P = T(sec), pitch(T(sec))
    g = v(t)
    y = eq(mix(sec, *L), shelf=(350, .38)) + noise(sec, 35, 150) * 7 * slow(sec, 14, .35) + paint(sec, band(lambda q: 700 + 1500 * np.interp(q, t, g), .9, .045))
    y = y + whine * sweep(sec, lambda q: 640 * P, (1, .3, .4, .1, .15), det=.011) * slow(sec, 9, .3)
    return y * g

# ---------- rooms ----------
def body(kind):
    """Every faction builds its things out of something: a short room of its own that all its sounds pass through.
    s = a barrel of iron plate, m = a hollow trunk, r = a hull of steel, e = a clean shell."""
    seed('body ' + kind, 0)
    t = T({'s': .16, 'm': .12, 'r': .22, 'e': .3}[kind])
    if kind == 's': h = sum(np.sin(2 * np.pi * f * t + R(0, 6)) * np.exp(-t / d) * l for f, l, d in ((180, 1, .03), (410, .8, .024), (760, .6, .018), (1330, .5, .014), (2250, .4, .01)))
    elif kind == 'm': h = sum(np.sin(2 * np.pi * f * t + R(0, 6)) * np.exp(-t / d) * l for f, l, d in ((140, 1, .022), (330, 1, .016), (590, .6, .012), (980, .3, .008)))
    elif kind == 'r': h = sum(np.sin(2 * np.pi * f * t + R(0, 6)) * np.exp(-t / .04) * .55 for f in np.geomspace(260, 5200, 22) * rng.uniform(.95, 1.05, 22))
    else: h = eq(rng.standard_normal(len(t)), 500, 7000) * np.exp(-t / .06) * .5
    return h / np.sqrt((h ** 2).sum())
BODY = {k: body(k) for k in 'smre'}
def through(x, kind, k=.35):
    y = conv(x, BODY[kind])[:len(x)]
    return x + y * k * np.sqrt((x ** 2).sum() / ((y ** 2).sum() + 1e-12))
def land(x, *at, dull=1600, v=.3):
    """Open country answers: at = seconds after which a hillside throws the sound back, each time duller and broader."""
    y = x.copy()
    for i, t in enumerate(at):
        n = int((.012 + .03 * t) * SR) * 4
        h = rng.standard_normal(n) * np.exp(-np.arange(n) / n * 4)
        r = eq(conv(x, h / np.sqrt((h ** 2).sum()))[:len(x)], 90, dull * .72 ** i)
        o = int(t * SR)
        y[o:] += r[:len(x) - o] * v * .7 * .65 ** i
    return y
