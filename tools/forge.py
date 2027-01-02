"""Builds all sound effects of the game: sfx/sfx.mp3 plus sfx/sfx.json ({alias, index: {name: [[start, seconds, loudness], ...]}}), for both versions.

Usage: python tools/forge.py   (needs numpy and soundfile)
The raw material are cuts of real recordings, tools/takes.mp3 (docs/sounds.md). The tools are in tools/bench.py.
"""
import json
from concurrent.futures import ProcessPoolExecutor
import numpy as np, soundfile as sf
from bench import *
import bench

S = {}
def sound(level, n):
    """level = how loud the strongest 60 ms are, n = how many versions there are."""
    def put(f): S[f.__name__.strip('_')] = (level, n, f); return f
    return put
def keep(level, name, n, f=lambda x: x, p=1.): S[name] = (level, n, lambda i: f(take(name, i, p=p)))  # a recording that only gets a little care
fall_ = lambda a, b, d: lambda t: b + (a - b) * np.exp(-t / d)                             # from a to b within about d seconds
ramp = lambda *p: lambda t: np.interp(t, [q[0] for q in p], [q[1] for q in p])             # (second, value) points
SAW, SOFT = [1 / k for k in range(1, 14)], [1 / k ** 1.6 for k in range(1, 7)]
iron, hollow, steel, clean = (lambda x: through(x, 's', .3)), (lambda x: through(x, 'm', .4)), (lambda x: through(x, 'r', .3)), (lambda x: through(x, 'e', .35))
bits = lambda n, t0, t1, v, names, p=(.9, 1.5), **k: many(n, t0, t1, lambda l: take(pick(names), int(R(0, 6)), p=R(*p), v=l, **k), v)  # debris out of recordings
drops = lambda n, t0, t1, v: many(n, t0, t1, lambda l: thump(l, R(260, 500), R(800, 1700), R(.008, .02), .02, .003), v)              # bubbles bend upwards

# ==================== Survivors: powder, iron, steam. Dry and dirty, and the hills answer ====================
def barrel(i, p=1., k=0.):
    """One round out of a barrel. k = calibre, 0 .. 1."""
    s = .12 + .3 * k
    return drive(mix(s + .1, click(1.5, .0009, 2600), burst(s, .035 + .09 * k, .005 + .006 * k, 90, 13000, -1.2, 1.5),
                     take('broadside', i, p=p * (1 - .2 * k), sec=s, d=.03 + .07 * k, v=.55), thump(1.1 + k, 230 - 60 * k, 66 - 18 * k, .024 + .06 * k, .012 + .02 * k, h=.45)), 2.6)
@sound(.15, 6)
def mg(i, gap=.082, k=0.):
    """Four hard blows, and the bolt in between."""
    p = R(.93, 1.07)
    b = [(j * gap * R(.99, 1.01), barrel(i, p * R(.985, 1.015), k) * (1.08 if j == 0 else R(.86, 1))) for j in range(4)]
    b += [(j * gap + .034, take('rivet', i + j, p=1.5, sec=.05, d=.014, v=.1, lo=1800)) for j in range(4)]
    return land(iron(snap(mix(.95, *b), .35)), .13, .29, .5)
@sound(.09, 5)
def rivet(i): return land(iron(mix(.42, barrel(i, 1.25) * .8, take('rivet', i, v=.35))), .1, .22, v=.22)
@sound(.13, 5)
def broadside(i): return land(iron(mix(.8, barrel(i, .95, .45), take('broadside', i + 2, p=.85, v=.3))), .12, .3)
@sound(.25, 4)
def cannon(i): return land(iron(mix(1.6, take('cannon', i, p=.95), burst(.5, .14, .012, 60, 11000, -2, 1.1), thump(1.6, 170, 52, .09, .03, h=.5), (.17, plate(230, .1, .16)))), .19, .42, .8)
def pump(i, v=1.):
    """The slide of a shotgun: back, the empty case hits the edge, and forward again."""
    rack = lambda s, a, b: eq(noise(s, 900, 7500) * np.interp(T(s), [0, s * .15, s * .8, s], [0, a, b, 0])[:int(s * SR)], 700, 6500)
    return mix(.5, rack(.075, .25, .5) * .5, (.07, take('rivet', i, p=.82, sec=.12, d=.03, v=.55, lo=500)), (.072, modal([(R(1150, 1250), 1, .016), (R(2500, 2700), .7, .011), (R(4100, 4400), .4, .007)], v=.5)),
               (.185, rack(.07, .5, .25) * .5), (.25, take('rivet', i + 1, p=.95, sec=.14, d=.035, v=.7, lo=420)), (.251, modal([(R(820, 900), 1, .02), (R(1900, 2050), .7, .014), (R(3300, 3500), .4, .008)], v=.6))) * v
@sound(.27, 4)
def scatter(i):
    """A twelve-gauge: one broad, heavy bang that the chest hears too, the echo from the hills, and then the slide."""
    q = R(.95, 1.05)
    bang = mix(1.7, click(2.4, .0007, 1500), burst(.5, .15, .016, 55, 13000, -2.2, 2.2), thump(2.2, 190 * q, 47, .1, .022, h=.55), take('cannon', i, p=1.25 * q, sec=.7, d=.14, v=.75), take('broadside', i, p=.72 * q, sec=.4, d=.09, v=.5))
    return mix(1.75, land(fade(iron(drive(bang, 3)), .0004, .5), .2, .5, .95, dull=1300, v=.3), (R(.47, .5), pump(i, .085)))
@sound(.48, 3)
def shell(i): return land(mix(3.4, take('shell', i, v=1), burst(1, .3, .02, 40, 9000, -3, .7), thump(1.5, 120, 40, .2, .06, h=.4)), .38, .75, 1.3, dull=1100, v=.28)
@sound(.17, 4)
def rocket(i):
    """It catches fire, and it leaves: the roar gets lower and duller the further away it is."""
    c, q = R(1.1, 1.4), R(.9, 1.1)
    away = ramp((0, 0), (.02, 1), (.12, .85), (.5, .3), (1.15, 0))
    x = mix(1.2, click(.8, .0015, 1200), take('pop', i, p=1.2, sec=.25, d=.05, v=.4), thump(1, 180, 62, .05, h=.4),
            paint(1.2, lambda t, f: away(t) * (band(lambda t: 900 * q + 1900 * np.exp(-((t - .1) / .16) ** 2), .8)(t, f) + .5 * (f / 3000) ** -.8 * (f > 90))) * slow(1.2, 45, .25) * c,
            take('flame', i, p=.75, at=.2, sec=1.1, d=.35, v=.45, a=.01))
    return land(x, .16, .37, v=.25)
@sound(.24, 4)
def pop(i): return land(mix(1.3, take('pop', i, p=.92), burst(.5, .12, .012, 60, 9000, -2.5, .9), thump(1.2, 170, 50, .08, h=.4)), .22, .5, dull=1200, v=.24)
@sound(.5, 3)
def impact(i): return land(mix(3.2, take('impact', i), burst(1.2, .34, .02, 38, 8000, -3, .6), thump(1.4, 110, 36, .24, .07, h=.4), bits(10, .5, 2.1, .06, ['pop'], (1.8, 3), sec=.05, d=.02)), .45, .9, dull=1000, v=.2)
@sound(.45, 3)
def boom(i): return land(mix(3.4, take('boom', i), burst(1.2, .3, .02, 38, 8000, -3, .6), thump(1.3, 110, 36, .26, .07, h=.4)), .5, 1, dull=1000, v=.18)
@sound(.45, 2)
def crash(i): return land(take('crash', i), .4, .9, dull=1000, v=.18)
@sound(.47, 2)
def boiler(i): return land(mix(3.4, take('boiler', 0, p=1 - .1 * i), thump(1, 120, 38, .24, h=.4)), .42, .9, dull=1000, v=.18)
@sound(.38, 2)
def bombs(i): return land(take('bombs', 0, p=1 - .08 * i), .45, .95, dull=1000, v=.2)
keep(.15, 'flame', 4, p=.92)
keep(.18, 'ignite', 2)
keep(.13, 'steam', 3)
keep(.15, 'harpoon', 3, lambda x: land(iron(x), .15, v=.2))
keep(.14, 'pierce', 3, iron)
keep(.1, 'clang', 6, iron)
keep(.12, 'die', 5)
keep(.2, 'siege', 1, iron)

# ==================== Mutants: wet, breath, wood. Everything comes out of something hollow ====================
@sound(.07, 6)
def claw(i): return hollow(mix(.4, take('claw', i), take('gore', i + 2, p=1.35, sec=.16, d=.05, v=.35), thump(.6, 170, 80, .03)))
@sound(.09, 5)
def thorn(i):
    """A branch that was bent snaps back, and something flies."""
    x = mix(.5, creak(.05, (300, 420)) * .5, (.045, click(1, .002, 700)), (.045, modal([(R(300, 360), 1, .03), (R(720, 800), .7, .018), (R(1500, 1700), .4, .01)], noise(.004), .9)),
            (.045, take('melee', i, p=1.2, sec=.2, d=.05, v=.5)), (.06, paint(.3, band(fall_(2600, 700, .1), .45, lambda t: np.minimum(1, t / .015) * np.exp(-t / .07)))))
    return hollow(x)
@sound(.085, 4)
def sting(i):
    """A hornet next to your ear, and something leaves it with a snap."""
    q = R(.94, 1.06)
    buzz = sweep(.34, lambda t: q * (236 - 40 * t / .34), [1, .9, .75, .6, .5, .42, .34, .28, .2], lambda t: np.minimum(1, t / .02) * np.exp(-t / .12), det=.013)
    return hollow(mix(.5, fade(eq(buzz / 6, 170, 5200), .002, .4), (.03, click(1.1, .0012, 1100)), (.03, modal([(R(520, 600), 1, .02), (R(1250, 1400), .6, .012)], v=.5)), (.035, paint(.25, band(fall_(4600, 1500, .06), .4, lambda t: np.minimum(1, t / .004) * np.exp(-t / .045)))), (.05, drops(2, .0, .06, .2))))
@sound(.14, 2)
def web(i):
    """Something wet is thrown, unfolds with a rustle and sticks."""
    x = mix(1.1, take('gore', i, p=1.1, sec=.3, d=.08, v=.5), paint(.5, band(ramp((0, 700), (.12, 3200), (.5, 900)), .5, lambda t: np.interp(t, [0, .1, .5], [0, 1, 0]))), (.2, many(40, 0, .3, lambda l: click(l, .0009, 3200), .28)), (.3, thump(1, 150, 62, .05, h=.3)), (.3, take('gore', i + 1, p=.8, sec=.35, d=.1, v=.6)))
    return land(hollow(x), .14, .3, v=.25)
@sound(.075, 4)
def bees(i):
    """Three dozen of them, every one with its own pitch. The nest comes awake, and they pass."""
    n, L = int(1.1 * SR), 0
    go = ramp((0, 0), (.16, 1), (.45, .8), (1.1, 0))
    for _ in range(34):
        f0, a, b = R(168, 262), R(0, 6), R(.05, .5)
        v = np.exp(-((T(1.1)[:n] - b) / R(.12, .35)) ** 2) * slow(1.1, 60, .4)[:n]
        L = L + sweep(1.1, lambda t: f0 * (1.13 - .22 / (1 + np.exp(-(t - b) / .07))) * (1 + .03 * np.sin(38 * t + a)), [1, .9, .75, .6, .5, .42, .34, .28, .2])[:n] * v
    x = eq(L / 9, 170, 5200, dip=(900, 1.8, .7)) * go(T(1.1))
    return hollow(x + paint(1.1, band(3400, .5, lambda t: go(t) * .5)))
@sound(.06, 4)
def dust(i):
    """Two slow beats of large wings, and what falls out of them."""
    w = lambda t: np.exp(-((t - .09) / .05) ** 2) + .8 * np.exp(-((t - .33) / .06) ** 2)
    return hollow(paint(.8, lambda t, f: w(t) * (band(320, 1., 1.2)(t, f) + band(1300, .7, .4)(t, f)) + np.exp(-((t - .3) / .22) ** 2) * band(5500, .6, .13)(t, f)) + many(22, .1, .6, lambda l: click(l, .0006, 5000), .16)[:int(.8 * SR)])
@sound(.09, 4)
def spore(i): return hollow(mix(.7, thump(1, R(190, 240), R(420, 520), .035, .03, .004), drops(3, .02, .15, .25), take(95.87 + .66 * (i % 2), sec=.5, p=R(.8, 1.1), v=.5, a=.01), (.02, paint(.5, band(fall_(1700, 500, .15), .7, lambda t: np.minimum(1, t / .03) * np.exp(-t / .12))))))
@sound(.11, 4)
def mind(i):
    """Something breathes in inside your own head."""
    b = take(95.87 + .66 * (i % 2), sec=.55, p=.7, v=1)[::-1]
    q = R(.94, 1.06)
    x = mix(1, fade(b, .05, .02) * .8, sweep(.6, lambda t: q * (70 + 60 * t), SOFT, ramp((0, 0), (.5, .8), (.55, 0)), det=.03),
            (.5, thump(1.3, 120, 44, .11, h=.5)), (.5, take('cast_m', 0, p=1.5 * q, at=.75, sec=.4, d=.12, v=.45)), (.5, glass(430 * q, .3, .12)), (.5, glass(457 * q, .3, .1)))
    return land(hollow(x), .14, .3, v=.3)
@sound(.14, 4)
def glob(i): return eq(hollow(mix(.9, take('burst', i, p=.72, sec=.6, d=.16, v=.7), thump(.8, 90, 165, .1, .06, .01), take('gore', i, p=.7, v=.7), drops(8, .05, .4, .3))), 110)
@sound(.2, 3)
def splash(i): return mix(1.3, take('burst', i, p=.9), take('squish', i, p=.8, v=.5), (.08, take('sizzle', i, v=.25)), drops(16, .05, .8, .2))
@sound(.05, 5)
def grow(i):
    """Wood that stretches slowly, and a leaf that comes open."""
    rustle = lambda t, f: np.exp(-((t - .8) / .12) ** 2) * band(4200, .6, .22)(t, f)
    return hollow(mix(1.4, creak(R(.6, .85), (R(74, 90), R(120, 190))) * .8, (.1, take('gore', i, p=.6, sec=.5, d=.2, v=.2, a=.05)), paint(1.4, rustle) * slow(1.4, 70, .8), (.72, thump(.5, 230, 480, .025, .03, .004))))
@sound(.07, 4)
def eat(i): return hollow(mix(.6, take('gore', i, p=.85), (.05, creak(.16, (90, 160)) * .7), (.24, take('gore', i + 3, p=1.1, v=.7)), (.27, creak(.12, (110, 190)) * .5)))
@sound(.14, 2)
def cast_m(i): return land(eq(hollow(take('cast_m', 0, p=1 - .13 * i)), 110, shelf=(500, 1.6)), .2, .45, v=.25)
@sound(.3, 4)
def smash(i): return mix(1.6, take('smash', i), thump(1.2, 130, 42, .15, .05, h=.4), burst(.4, .1, .01, 50, 6000, -3, .7))
@sound(.36, 3)
def thud(i): return hollow(take('thud', 0, p=(1, .92, 1.07)[i]))
@sound(.14, 3)
def breath(i):
    """The dragon breathes out: a chest as large as a barn, then the fire, and dry leaves in it."""
    q, e = R(.94, 1.06), ramp((0, 0), (.06, 1), (.9, .85), (1.5, 0))
    fire = mix(1.6, take('flame', i, p=.62 * q, sec=1.5, a=.03, v=.9), (.1, take('flame', i + 1, p=.9 * q, sec=1.2, a=.05, v=.4)))
    chest = take('cast_m', 0, p=.55 * q, sec=1.5, a=.04, v=.5)
    wind = paint(1.6, lambda t, f: e(t) * ((f / 400) ** -.7 * (f > 70) + band(2600, .8, .5)(t, f))) * slow(1.6, 22, .25)
    return land(hollow(drive(mix(1.9, fire, chest, wind * .8, (.02, thump(.8, 120, 48, .12, h=.5)), many(22, .1, 1.3, lambda l: click(l, .0009, 2800), .18)), 1.7)), .2, .48, .85, dull=1500, v=.24)
@sound(.22, 2)
def roar(i):
    """Two animals in one throat: something old and wooden, and something that has just woken up."""
    q = (1, .9)[i]
    x = mix(3, take('cast_m', 0, p=.62 * q, v=1), (.03, take('cast_m', 0, p=.47 * q, v=.7)), (.1, creak(1.5, (95, 190), ((240, 1), (520, .8), (980, .5), (1900, .25))) * .5),
            (.05, sweep(1.9, ramp((0, 105 * q), (.5, 190 * q), (1.9, 92 * q)), SAW, lambda t: np.sin(np.pi * np.clip(t / 1.9, 0, 1)) ** .7, det=.02, bend=(.5, .8)) * .28), (.1, thump(.9, 90, 46, .4, h=.5)))
    return land(hollow(drive(eq(x, 60, 7000, shelf=(600, 1.4)), 2)), .3, .7, 1.2, dull=1300, v=.28)
keep(.11, 'acid', 4, hollow)
keep(.08, 'sizzle', 3)
keep(.07, 'melee', 3)
keep(.11, 'gore', 6, hollow)
keep(.13, 'squish', 5, hollow)
keep(.27, 'burst', 2, hollow)

# ==================== Robots: steel cable, current, gears. Hard, exact, metallic ====================
def struck(i, v=1.): return mix(.06, click(1, .0008, 500), take('clang', i, p=1.6, sec=.05, d=.012, v=.5), noise(.004, 300) * .4) * v  # what sets the cable swinging
@sound(.115, 6)
def laser(i):
    """The rifle of an Automaton: a blow on a tight steel cable, a dry crack, and weight behind it."""
    q = R(.92, 1.08)
    x = mix(.5, wire(struck(i), 1.15 * q, 3, .3, 9500, .5, .45), click(.9, .0008, 3000), thump(.8, 250 * q, 78, .036, .016, h=.55), take('zap', i, p=1.2, sec=.14, d=.03, v=.3, lo=900))
    return land(steel(drive(x, 1.9)), .085, .19, v=.2)
@sound(.11, 7)
def pulse(i):
    """One shot of the laser gatling: a knuckle of light."""
    q = R(.94, 1.06)
    return steel(drive(mix(.24, wire(struck(i), .62 * q, 2, .25, 10000, .6, .2), click(1, .0007, 2800), thump(.8, 260, 80, .028, .011, h=.5)), 2.1))
@sound(.12, 5)
def beam(i):
    """The ray of a Tripod stands in the air for a moment: it lights, it burns, it breaks off."""
    q, e = R(.95, 1.05), ramp((0, 0), (.006, 1), (.03, .75), (.2, .65), (.23, .1), (.4, 0))
    n = int(.4 * SR)
    burn = steel(noise(.4, 200, 9000) * (.5 + .5 * np.sign(np.sin(2 * np.pi * 174 * q * T(.4)))) * .5 + sweep(.4, 116 * q, SAW, det=.009) * .25 + arcs(.4, 232 * q, .3, .8, 1800) * .8)[:n]
    return land(drive(mix(.75, wire(struck(i), .9 * q, 2, .3, 9000, .5, .4) * .9, eq(burn, 180, 9500) * e(T(.4)), thump(1, 210, 62, .05, h=.4), (.22, wire(struck(i + 1), 1.3 * q, 1, 0, 6000, .8, .4) * .3)), 1.7), .1, .23, v=.2)
def hum(sec, f=108): return eq(noise(sec, 120, 2400) * (.62 + .38 * np.sin(2 * np.pi * f * T(sec))) * 1.1 + arcs(sec, f * 2, .35, .75, 1500) * .22 + sweep(sec, f, SAW, det=.012) * .22 + noise(sec, 40, 220) * .8, 60, 8000)
@sound(.11, 4)
def torch(i):
    """The beam of the Tetrapod while it burns. One starts in the middle of the other, so together they are one steady roar."""
    return steel(hum(1.)) * np.sin(np.pi * T(1.)) ** 2
@sound(.24, 3)
def sweep_(i):
    """The great beam goes on: it draws breath, then it is there."""
    b = ramp((0, 0), (.24, 1), (.25, 0))
    rise = sweep(.26, lambda t: 80 + 900 * (t / .25) ** 2.5, SAW[:6], b, det=.01) * .35 + paint(.26, band(lambda t: 500 + 5000 * (t / .25) ** 2, .5, b))
    x = mix(1.8, rise, (.25, wire(struck(i), 2.3 * R(.95, 1.05), 4, .45, 9000, .3, 1.2) * 1.2), (.25, burst(.6, .16, .015, 45, 11000, -2, 1.3)), (.25, thump(1.7, 170, 44, .16, h=.5)), (.25, hum(1.2) * ramp((0, 1), (.5, .7), (1.2, 0))(T(1.2)) * .7))
    return land(drive(x, 1.9), .2, .45, v=.22)
@sound(.3, 3)
def ray(i):
    """A railgun: lightning, the cable of a whole bridge, and the air falls back into the hole."""
    x = mix(2.2, take('ray', i, p=1 - .06 * (i // 2)), wire(struck(i, 1.3), 2.1 * R(.93, 1.07), 4, .5, 11000, .3, 1.3) * .75, click(1.6, .0012, 2000), thump(1.9, 180, 40, .15, h=.5), burst(.5, .14, .01, 50, 12000, -1.5, 1))
    return land(drive(x, 2.), .24, .52, .9, v=.26)
@sound(.3, 4)
def sniper(i):
    """The rifle of the Spectre: the slug is faster than its own bang. A crack like a whip, the blow behind it, and then it rolls from hill to hill until
    the bolt throws out the case."""
    q = R(.96, 1.04)
    crack = mix(.3, click(3, .00035, 2500), (.0009, click(-2.2, .0005, 1100)), burst(.16, .035, .006, 250, 16000, .8, 1.9))
    blow = mix(1.3, burst(.8, .2, .013, 45, 9000, -3, 1.9), thump(2, 165 * q, 41, .13, .024, h=.5), take('shell', i, p=1.45 * q, sec=1, d=.2, v=.85), take('broadside', i, p=.85, sec=.3, d=.06, v=.5))
    x = fade(drive(mix(2.6, crack, (.011, blow)), 3.2), .0003, .5)
    far = lambda s, k: eq(x, 90, k) * s
    hills = mix(3.1, x, (.19, far(.2, 2600)), (.37, far(.15, 1700)), (.62, far(.11, 1100)), (1.0, far(.07, 750)))
    bolt_ = mix(.45, modal([(1750, 1, .012), (3600, .6, .008)], v=.5), (.06, noise(.06, 1500, 7000) * .12), (.13, take('rivet', i, p=1.15, sec=.1, d=.025, v=.5, lo=700)), (.27, take('rivet', i + 2, p=1.3, sec=.1, d=.02, v=.6, lo=800)))
    return mix(3.4, land(hills, .22, .7, 1.7, dull=1500, v=.34), (1.05, bolt_ * .1))
@sound(.34, 4)
def rail(i):
    """The rifle of the Spectre: coils snap shut, a slug leaves faster than sound, and its crack rolls over the country."""
    q = R(.95, 1.05)
    x = mix(1.7, many(5, 0, .03, lambda l: click(l, .0006, 4200), .5), (.03, click(2.2, .0016, 1400)), (.03, burst(.32, .07, .008, 90, 15000, .4, 1.9)), (.03, thump(2.1, 260 * q, 52, .085, .016, h=.55)),
            (.03, take('ray', i, p=1.35 * q, sec=.5, d=.13, v=.8)), (.032, wire(struck(i, 1.5), 1.5 * q, 3, .45, 12000, .35, .9) * .8), (.05, glass(930 * q, .22, .16)),
            (.06, paint(1.2, band(fall_(5200, 700, .16), .7, lambda t: np.minimum(1, t / .01) * np.exp(-t / .2))) * .5))
    return land(clean(drive(x, 2.3)), .2, .46, .85, dull=1900, v=.3)
@sound(.36, 2)
def verdict(i):
    x = mix(2.8, take('ray', i, p=.8), wire(struck(i, 1.4), 3.6, 5, .6, 9000, .2, 2.2) * .9, thump(2, 150, 33, .3, .07, h=.5), burst(1, .3, .015, 40, 10000, -2, 1.1), (.03, hum(1.3, 86) * np.exp(-T(1.3) / .35) * .6))
    return land(drive(x, 2.2), .3, .7, 1.2, dull=1300, v=.26)
@sound(.13, 2)
def charge(i):
    """A flywheel that comes up to speed until something has to give."""
    s, e = 1.35, ramp((0, 0), (.3, .35), (1.28, 1), (1.33, 0))
    x = servo(s, lambda t: 110 + 480 * (t / s) ** 1.7, v=e) * 1.1 + arcs(s, 90, .5, .8, 1600, lambda t: e(t) ** 3) * .6 + sweep(s, lambda t: 82 + 50 * t, SAW, lambda t: e(t) * .35, det=.02) + paint(s, band(lambda t: 500 * 9 ** (t / s), .4, lambda t: e(t) * .7))
    return steel(eq(x, 60, 9000))
@sound(.1, 4)
def saw(i):
    """Teeth that bite into sheet metal until it screams."""
    f, e = R(380, 520), ramp((0, 0), (.02, 1), (.16, .8), (.4, 0))
    scream = plate(f, .05, 1, noise(.36, 500) * slow(.36, 80, .5) * e(T(.36))[:int(.36 * SR)])
    return steel(mix(.5, scream, servo(.4, lambda t: 330 - 110 * np.exp(-((t - .08) / .07) ** 2), v=e) * .8, take('clang', i, p=1.2, sec=.2, d=.04, v=.35), many(14, .01, .3, lambda l: click(l, .0008, 4000), .5)))
@sound(.18, 5)
def slug(i):
    """The autocannon: heavy, short, with a breech that slams."""
    x = drive(mix(.9, barrel(i, .8, .55), take('cannon', i, p=1.25, sec=.35, d=.07, v=.6)), 2)
    return land(steel(mix(.9, x, (.1, plate(R(300, 380), .05, .22)), (.105, take('clang', i, p=.8, sec=.12, d=.03, v=.2)))), .15, .34, v=.25)
@sound(.3, 2)
def missile(i):
    """The clamps let go, the motor lights with a blow, and a long roar climbs off the ramp and away."""
    away = ramp((0, 0), (.16, 0), (.2, 1), (.7, .95), (1.5, .45), (3, 0))
    roar = paint(3, lambda t, f: away(t) * (band(lambda t: 380 + 1500 * np.exp(-((t - .3) / .35) ** 2), 1.1)(t, f) + .8 * (f / 2000) ** -.9 * (f > 45))) * slow(3, 38, .3) * 1.5
    x = mix(3.2, (.0, take('clang', i, p=.6, v=.6)), (.05, take('rivet', i, p=.6, sec=.15, d=.05, v=.6)), (.17, thump(1.8, 140, 38, .26, .06, h=.5)), (.17, take('boiler', 0, p=1.3, sec=1.2, d=.3, v=.7)), roar, (.25, take('flame', i, p=.55, sec=2.2, d=.8, v=.7, a=.02)))
    return land(steel(x), .32, .75, 1.1, dull=1100, v=.26)
@sound(.09, 4)
def zap(i): return steel(mix(.5, take('zap', i), arcs(.22, 160, .7, .7, 1800, lambda t: np.exp(-t / .06)) * .7, thump(.6, 190, 70, .03)))
@sound(.14, 4)
def shatter(i): return mix(1.3, take('shatter', i), take('clang', i, p=.7, v=.4), (.06, arcs(.5, 70, .9, .6, 1500, lambda t: np.exp(-t / .16)) * .4), (.1, servo(.5, fall_(460, 95, .18), v=lambda t: np.exp(-t / .2)) * .4))
keep(.41, 'collapse', 2, lambda x: land(x, .4, .85, dull=1100, v=.18))
keep(.26, 'storm', 1, lambda x: land(x, .3, .7, dull=1200, v=.25))
keep(.1, 'glass', 3)
@sound(.27, 2)
def fall(i):
    """Out of orbit: far away it whistles, and then the sky tears open."""
    s, e = 1.75, lambda t: np.clip(t / 1.7, 0, 1) ** 2.2 * (t < 1.72)
    x = mix(s, engine(s, e, lambda t: 1.6 - .5 * t, .12), paint(s, lambda t, f: e(t) * 1.3 * (f / 800) ** -.55 * (f > 60)) * slow(s, 9, .45), arcs(s, 60, .9, .5, 700, lambda t: e(t) ** 2) * .5,
            sweep(s, lambda t: 2100 - 800 * t, SOFT, lambda t: .16 * np.clip(t / .5, 0, 1) * np.clip(1.6 - t, 0, 1), det=.012))
    return drive(x, 1.4)
@sound(.52, 2)
def slam(i):
    """It is down. The ground answers, dirt falls back, and then the plates fold out one by one."""
    x = mix(3.8, take('impact', i, p=.85), take('crash', i, p=.8, v=.5), thump(2, 105, 30, .34, .08, h=.5), burst(1.4, .4, .02, 35, 7000, -3, .9), (.02, plate(74, .5, .3)))
    parts = [(t, mix(.6, take('clang', j, p=.55, v=.1), thump(.25, 140, 50, .06, h=.4), take('pierce', j, p=.7, v=.09))) for j, t in enumerate((.72, .95, 1.2, 1.42))]
    return land(mix(3.8, drive(x, 1.8), *parts, (.5, servo(1.2, ramp((0, 140), (.4, 330), (1, 300), (1.2, 120)), v=ramp((0, 0), (.2, .12), (1, .12), (1.2, 0)))), (1.5, take('steam', i, v=.05))), .5, 1.1, dull=900, v=.2)
@sound(.055, 4)
def weld(i):
    """An arc that bites into steel."""
    e = ramp((0, 0), (.02, 1), (.55, .8), (.62, 0))
    return steel(mix(.9, arcs(.62, 100, .12, .92, 900, e) * .9 + eq(noise(.62, 1500, 8000) * (.5 + .5 * np.sin(2 * np.pi * 100 * T(.62))), 300) * e(T(.62)) * .35, take('zap', i, sec=.3, v=.4), many(10, .1, .8, lambda l: click(l, .0009, 3500), .3)))
@sound(.12, 2)
def cast_r(i): return steel(mix(1.1, servo(.6, ramp((0, 140), (.35, 520), (.6, 540)), v=ramp((0, 0), (.1, .8), (.45, .8), (.6, 0))), (.42, take('clang', i, p=.8, v=.5)), (.45, wire(struck(i), 1.6, 3, .4, 7000, .4, .6) * .5)))

# ==================== Elites: clean, deep, a lot of air. Nothing rattles ====================
@sound(.105, 6)
def ebeam(i):
    """The guns of a warship: a soft, deep blow with a bright edge, in a large clean room."""
    q = R(.94, 1.06)
    x = mix(.7, wire(mix(.02, click(1, .001, 300), noise(.006, 200, 5000) * .4), 1.9 * q, 2, .3, 6500, .7, .6) * .8, thump(.8, 420 * q, 92, .07, .035, h=.35), paint(.4, band(fall_(2600 * q, 420, .06), .5, lambda t: np.minimum(1, t / .004) * np.exp(-t / .07))) * 1.1, glass(1180 * q, .12, .1))
    return land(clean(drive(x, 1.4)), .11, .25, .43, dull=2600, v=.24)
@sound(.13, 5)
def bolt(i):
    """Plasma: a ball of light is pushed out. The air closes behind it."""
    q = R(.93, 1.07)
    x = mix(.6, click(.7, .001, 2000), thump(1.1, 330 * q, 74, .055, .03, h=.5), paint(.45, band(fall_(3400 * q, 600, .05), .8, lambda t: np.minimum(1, t / .002) * np.exp(-t / .06))) * 1.3,
            wire(click(1, .0012, 200), 1.25 * q, 2, .35, 7000, .7, .4) * .6, take('bolt', i, p=1.1, sec=.2, d=.05, v=.3), (.05, paint(.3, band(ramp((0, 500), (.3, 1500)), .4, lambda t: np.sin(np.pi * np.clip(t / .3, 0, 1)) * .25))))
    return land(clean(drive(x, 1.7)), .1, .23, dull=2400, v=.2)
@sound(.12, 6)
def gatling(i):
    """Coils instead of powder: every round snaps through three rings."""
    q = R(.95, 1.05)
    x = mix(.32, *[(j * .007, click(.9 - .2 * j, .0008, 2400)) for j in range(3)], burst(.14, .035, .006, 110, 14000, -.5, 1.2), take('broadside', i, p=1.35 * q, sec=.12, d=.025, v=.5), thump(1.4, 270 * q, 82, .026, .012, h=.5), glass(1500 * q, .04, .09))
    return clean(drive(x, 2.3))
@sound(.12, 5)
def arc(i):
    e = lambda t: np.exp(-t / .1)
    return land(clean(mix(.7, take('zap', i, p=.9), arcs(.4, 125, .6, .8, 1100, e), wire(click(1, .001, 400), 1., 3, .5, 9000, .5, .4) * .5, thump(1.1, 200, 58, .06, h=.5))), .12, .27, dull=2400, v=.22)
@sound(.1, 4)
def cryo(i):
    e = ramp((0, 0), (.03, 1), (.25, .6), (.6, 0))
    return clean(mix(1, take('steam', i, p=1.25, sec=.6, v=.7), paint(.65, band(fall_(7500, 4200, .2), .5, e)), bits(9, .1, .6, .16, ['glass'], (1.6, 2.6), sec=.2, d=.05), many(26, .08, .7, lambda l: click(l, .0005, 4500), .3)))
@sound(.09, 5)
def shield(i): return clean(mix(.6, take('shield', i, v=.5), glass(R(500, 560), .11, .4), sweep(.3, fall_(300, 180, .05), SOFT, lambda t: np.exp(-t / .07), det=.02) * .5, paint(.3, band(2600, .6, lambda t: np.exp(-t / .04)))))
keep(.11, 'blade', 5, clean)
def swell(sec, L, v): return fade(sum(glass(f, sec / 3, .3)[:int(sec * SR)] for f in L)[::-1], .05, .02) * v
@sound(.12, 2)
def cast_e(i): return land(clean(mix(1.5, swell(.4, (587, 880, 1175), .5), (.4, thump(1, 240, 82, .09, h=.4)), (.4, glass(587, .5, .4)), (.4, glass(880, .45, .25)), (.4, paint(.8, band(ramp((0, 900), (.8, 4200)), .4, lambda t: np.exp(-t / .22)))))), .2, .44, dull=2600, v=.25)
@sound(.3, 1)
def leapout(i):
    """A ship of the fleet leaves: space is drawn in like a breath, then it snaps shut behind it."""
    e = ramp((0, 0), (1.6, .8), (1.97, 1), (2, 0))
    rise = sweep(2, lambda t: 62 + 340 * (t / 2) ** 3, SAW[:7], e, det=.011) * .3 + paint(2, band(lambda t: 260 * 18 ** (t / 2), .45, e)) * .9
    x = mix(3.8, rise * .7, swell(2, (392, 587, 880), .35), (2, thump(2, 190, 36, .34, .06, h=.5)), (2, burst(.8, .22, .02, 40, 9000, -2, 1.1)), (2, wire(click(1, .0016, 200), 3.2, 4, .5, 8000, .3, 1.5) * .7))
    return land(clean(drive(x, 1.6)), .35, .8, dull=1500, v=.22)
@sound(.32, 1)
def leapin(i):
    """And arrives: a tear, a blow, and the hull goes on ringing."""
    tear = paint(.14, band(lambda t: 5200 * .2 ** (t / .14), .6, ramp((0, 0), (.08, 1), (.14, 0)))) * .8
    x = mix(3, tear, (.07, thump(2.1, 210, 40, .3, .05, h=.5)), (.07, burst(.9, .26, .02, 40, 10000, -1.8, 1.2)), (.07, glass(196, .9, .45)), (.09, glass(294, .7, .25)), (.15, paint(1.6, band(fall_(900, 180, .5), .8, lambda t: np.exp(-t / .45)))))
    return land(clean(drive(x, 1.6)), .35, .8, dull=1400, v=.22)
@sound(.4, 1)
def lance(i):
    """Out of orbit: it hums, it gathers, and then there is only light."""
    e, b = ramp((0, 0), (1.3, 1), (1.4, .1), (1.45, 0)), ramp((0, 0), (.01, 1), (.9, .8), (2.2, 0))
    rise = mix(1.45, sweep(1.45, lambda t: 70 + 220 * (t / 1.4) ** 2, SAW, e, det=.013) * .3, paint(1.45, band(lambda t: 400 * 10 ** (t / 1.4), .4, e)) * .8, swell(1.4, (440, 660, 990), .4))
    x = mix(3.9, rise * .5, (1.4, take('ray', 0, p=.7, v=.9)), (1.4, burst(1.6, .45, .03, 35, 11000, -2.2, 1.6)), (1.4, thump(2.2, 120, 34, .5, .1, h=.5)), (1.4, (paint(2.3, lambda t, f: b(t) * (f / 500) ** -.45 * (f > 50) * 1.4) * slow(2.3, 30, .3))), (1.4, hum(2.3, 74) * b(T(2.3)) * .8), (1.4, wire(click(1, .002, 200), 4.5, 5, .6, 8000, .2, 2.2) * .8))
    return land(drive(x, 1.8), .4, .9, dull=1300, v=.22)

# ---------- things that fly in, set down and leave ----------
@sound(.2, 2)
def haul(i):
    """A dropship comes in, brakes, hangs on its engines and lets something down."""
    s = 5
    v = ramp((0, 0), (1.2, .35), (2, 1), (2.7, .8), (4, .7), (5, 0))
    return land(engine(s, v, ramp((0, 1.35), (1.6, 1.3), (2.6, .92), (5, .85)), .24), .3, .7, dull=1100, v=.2)
@sound(.24, 2)
def setdown(i):
    """Dampers, a hiss, two notes that say: all is well. And the engines go away."""
    x = mix(3.4, thump(1.8, 115, 38, .17, h=.5), take('pierce', i, p=.6, v=.45), (.02, plate(128, .3, .2)), (.05, take('steam', i, p=.95, v=.4)), (.45, glass(587, .4, .22)), (.6, glass(880, .45, .2)), (.5, engine(2.8, ramp((0, 0), (.6, .6), (2.8, 0)), ramp((0, 1), (.8, 1.2), (2.8, .9)), .2) * .5))
    return land(clean(x), .25, .55, dull=1500, v=.2)
@sound(.24, 1)
def liftoff(i): return land(mix(3.4, thump(1.2, 130, 50, .1, h=.4), take('steam', 0, p=.8, v=.35), engine(3.3, ramp((0, 0), (.25, .5), (.9, 1), (1.6, .75), (3.3, 0)), ramp((0, .6), (1.1, 1.2), (3.3, 1.05)), .26, .5)), .3, .65, dull=1100, v=.2)
@sound(.14, 4)
def podland(i):
    """Small jets, a soft step, a hatch."""
    return clean(mix(1.5, engine(.42, ramp((0, .3), (.1, 1), (.26, .9), (.42, 0)), lambda t: 2.2 - .8 * t, .12, .75) * .7, (.24, thump(1.6, 135, 48, .08, h=.5)), (.24, take('melee', i, p=.7, v=.4)), (.45, take('steam', i, p=1.3, sec=.4, d=.12, v=.35)), (.62, take('clang', i, p=.85, sec=.3, d=.08, v=.25))))

# ---------- the building site ----------
@sound(.065, 5)
def hammer(i): return iron(mix(.6, take('clang', i, p=1.3), take('melee', i, p=1.1, v=.5), *([(R(.17, .21), take('clang', i + 1, p=1.45, v=.4))] if rng.random() < .5 else [])))
@sound(.075, 4)
def unfold(i):
    """A servo turns something heavy, it falls into its lock, air escapes."""
    t = R(.6, .8)
    return clean(mix(1.6, servo(t, ramp((0, 120), (.15, R(250, 330)), (t - .12, R(330, 410)), (t, 110)), v=ramp((0, 0), (.08, 1), (t - .06, .9), (t, 0))) * .9, (t, take('pierce', i, p=.75, v=.8)), (t, thump(1, 180, 58, .05, h=.5)), (t + .03, take('steam', i, p=1.4, sec=.4, d=.1, v=.4))))

# ==================== Interface: small, dry, quiet. No rattling, no ringing ====================
BRASS = lambda f, d=1.: [(f, 1, .3 * d), (f * 2.76, .5, .2 * d), (f * 5.4, .22, .1 * d)]
def note(f, d=.034, v=1.): return thump(v, f * 1.06, f, d, .01, .003) + thump(v * .25, f * 3, f * 3, d, .01, .002)
@sound(.036, 1)
def click_(i): return mix(.16, thump(1, 720, 430, .016, .012, .0015), thump(.4, 1750, 1300, .009, .01, .001), thump(.5, 210, 150, .022))
@sound(.036, 1)
def order(i): return mix(.3, note(392, v=.8), (.062, note(587)))
@sound(.06, 1)
def err(i): return mix(.4, *[(t, thump(1, 170, 105, .035, h=.25)) for t in (0, .11)])
@sound(.09, 1)
def built(i): return mix(1.5, take('clang', 2, p=.9, v=.25), modal(BRASS(392), v=.6), (.16, modal(BRASS(587, 1.2), v=.7)))
@sound(.11, 1)
def alarm(i): return land(mix(1.5, *[(t, sweep(.34, f, (1, .55, .5, .25, .2, .1), ramp((0, 0), (.03, v), (.22, v), (.34, 0)), det=.004)) for t in (0, .5) for f, v in ((196, .7), (294, .45))]), .14, .3, v=.25)
@sound(.045, 1)
def radio(i): return mix(.32, eq(noise(.12, 700, 2600), 0) * np.exp(-T(.12) / .035) * .35, thump(.7, 880, 870, .05, a=.004), (.09, thump(.6, 1175, 1165, .05, a=.004)))
@sound(.1, 1)
def objective(i): return mix(3, *[(t, modal(BRASS(f, d), v=v)) for t, f, d, v in ((0, 196, 2.4, .8), (.3, 294, 2, .6), (.6, 392, 2, .6))])
@sound(.045, 1)
def sel_s(i): return mix(.4, thump(1, 170, 95, .03, a=.003), take('melee', 0, p=.8, sec=.2, d=.04, v=.35), (.07, modal(BRASS(1480, .2), v=.1)))
@sound(.05, 1)
def sel_m(i): return hollow(mix(.6, take(95.87, sec=.45, p=.62, v=.9, a=.04), thump(.6, 105, 72, .08, .12, .05)))
@sound(.04, 1)
def sel_r(i): return mix(.3, sweep(.12, 880, (1, .3), lambda t: np.minimum(1, t / .003) * np.exp(-t / .03)), (.08, sweep(.2, 1320, (1, .3), lambda t: np.minimum(1, t / .003) * np.exp(-t / .045))))
@sound(.04, 1)
def sel_e(i): return mix(.7, glass(880, .16, .5), (.07, glass(1318, .18, .5)))

# Weapons that share a sound with another one
ALIAS = {'bite': 'claw', 'prism': 'ebeam', 'coconut': 'thorn', 'bird': 'sting', 'plasma': 'bolt', 'nova': 'ray', 'lash': 'claw', 'torpedo': 'rocket', 'resin': 'glob', 'cast_s': 'steam'}

def make(name, i=0, **style):
    level, _, f = S[name]
    seed(name, i)
    y = fade(eq(f(i, **style), 45, 16000, (1400, 1.9)), .0004, .1)  # small speakers need something to play
    y = y * level / loud(y)
    # tops are rounded off softly
    k = .8
    return np.where(np.abs(y) > k, np.sign(y) * (k + (.97 - k) * np.tanh((np.abs(y) - k) / (.97 - k))), y)
def versions(name): return [make(name, i) for i in range(S[name][1])]
def tape(names, file, small=.35):
    """One long file. The click at 0.1 s tells the game how far the mp3 decoder has shifted everything."""
    parts, index = [np.zeros(int(.1 * SR)), .9 * np.sin(np.linspace(0, 6 * np.pi, 66)), np.zeros(int(.5 * SR))], {}
    at = sum(map(len, parts))
    with ProcessPoolExecutor(6) as pool: made = dict(zip(names, pool.map(versions, names)))
    for name in names:
        for y in made[name]:
            index.setdefault(name, []).append([round(at / SR, 4), round(len(y) / SR, 3), round(float(loud(y)), 3)])
            parts += [y, np.zeros(int(.06 * SR))]
            at += len(y) + int(.06 * SR)
    sf.write(file, np.concatenate(parts).astype(np.float32), SR, format='MP3', bitrate_mode='VARIABLE', compression_level=small)
    return index, at / SR
if __name__ == '__main__':
    out = bench.HERE / 'sfx'
    index, s = tape(S, out / 'sfx.mp3')
    (out / 'sfx.json').write_text(json.dumps({'alias': ALIAS, 'index': index}, separators=(',', ':')) + '\n', newline='\n')
    for a, b in (('sfx.mp3', 'sfx.tape'), ('sfx.json', 'sfx.json')): (bench.HERE / 'godot/assets/sound' / b).write_bytes((out / a).read_bytes())
    print(len(index), 'sounds,', sum(map(len, index.values())), 'versions,', round(s), 's,', (out / 'sfx.mp3').stat().st_size // 1024, 'KB')
