"""Cinderfront end title. python tools/cgi/title.py <folder> [path to georgiab.ttf] [preview]"""
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy.ndimage import distance_transform_edt, gaussian_filter

folder = Path(sys.argv[1]) / 'title'
folder.mkdir(exist_ok=True)
font = sys.argv[2] if len(sys.argv) > 2 and sys.argv[2] != 'preview' else 'georgiab.ttf'
rng = np.random.default_rng(42)
W, H = 1536, 608


def texture(w, h, k):
    grid = rng.standard_normal((h // k, w // k), dtype=np.float32)
    return np.asarray(Image.fromarray(grid).resize((w, h), Image.Resampling.BICUBIC))


def cast():
    name = 'CINDERFRONT'
    face = ImageFont.truetype(font, 131)
    lengths = [face.getlength(char) for char in name]
    x = (W - sum(lengths) - 16 * (len(name) - 1)) / 2
    mask = Image.new('L', (W, 160))
    pen = ImageDraw.Draw(mask)
    for char, length in zip(name, lengths):
        pen.text((x, 124), char, 255, font=face, anchor='ls')
        x += length + 16
    alpha = np.asarray(mask, np.float32) / 255
    bevel = gaussian_filter(np.minimum(3, distance_transform_edt(alpha > .5)), .9)
    dy, dx = np.gradient(bevel)
    y = np.arange(160, dtype=np.float32)[:, None]
    patina = 12 * texture(W, 160, 23) + 10 * texture(W, 160, 5) + 17 * texture(W, 160, 1)
    value = 262 - .75 * y + 71 * dy + 36 * dx + patina
    molten = np.exp(-abs(y - 117) / 12)
    return alpha, np.stack((value + 48 * molten, value * .89, value * .74 - 21 * molten), axis=2)


alpha, metal = cast()
halo = gaussian_filter(alpha, 10)
# Drifting dust comes from below the lens. Close particles are more out of focus.
sparks = []
for _ in range(255):
    depth = rng.uniform(.2, 1)
    sparks.append((rng.uniform(-180, W), rng.uniform(270, 1250), depth, rng.uniform(0, 6), rng.uniform(.3, 1)))
mist = sum(texture(624, 216, size) * g for size, g in [(65, .6), (30, .32), (14, .2), (6, .13), (3, .06)])
Y, X = np.ogrid[-76:76, -192:192]
heat = np.exp(-((X / 139) ** 2 + ((Y - 43) / 44) ** 2))
seam = texture(W, 80, 8)[0] * .7 + texture(W, 80, 27)[0] * 1.1 + texture(W, 80, 1)[0] * .32
dx = np.arange(W, dtype=np.float32) - W / 2


def frame(f):
    t = f / 24
    fade = min(1., (119 - f) / 23)
    drift = mist[1 + f // 2:154 + f // 2, 180 - f:564 - f]
    smoke = mist[36:188, 60:444] + (drift[:152] + drift[f % 2:152 + f % 2]) * .29
    air = (4 + 39 * heat * np.maximum(.05, 1 + .34 * smoke)) * (1 + .65 * math.exp(-t * 5))
    air *= np.minimum(1, (76 - abs(Y)) / 15)
    low = np.stack((air, air * .35 + 2, air * .17 + 3), axis=2)
    base = Image.fromarray(low.astype('uint8')).resize((W, H), Image.Resampling.BICUBIC)
    rgb = np.array(base, dtype=np.float32)
    for x, y, z, p, k in sparks:
        a = round(x + (32 * t + 16 * math.sin(t * 1.7 + p)) / z)
        b = round(y - (58 * t + 8 * t ** 2) / z + 15 * math.cos(p + t))
        size = .66 / z + .14
        r = math.ceil(size * 5)
        if r < a < W - r and r < b < H - r:
            u, v = np.ogrid[-r:r, -r:r]
            radius = np.hypot(u + .13 * v, v + .28 * u) / size
            flame = np.exp(-radius ** 2) + .13 * np.exp(-.14 * radius ** 2)
            v = k * (1 + .4 * math.sin(t * 5 + p)) * min(1, (H - b) / 85, b / 110, (W - a) / 80, a / 80)
            rgb[b-r:b+r, a-r:a+r] += flame[:, :, None] * v * (345, 122, 34)
    # Light glances across the bevel. A narrow, incandescent line cools underneath it.
    sweep = np.exp(-((dx + 1040 - t * 560) / 171) ** 2)[:, None]
    heatup = .35 + .65 * min(1., t * 3)
    letters = metal + sweep * (30, 43, 61)
    title = rgb[220:380]
    title += halo[:, :, None] * (98, 36, 12) * (1 + math.exp(-t * 3))
    title += (letters - title) * alpha[:, :, None] * heatup
    power = np.exp(-abs(dx / 546) ** 4) * (.5 + .55 * math.exp(-t * .67)) * (1 + .12 * seam)
    a = abs(np.arange(-40, 40)[:, None] - seam)
    line = (.95 * np.exp(-a / 1.2) + .26 * np.exp(-a / 14)) * power * np.clip((38 - a) / 16, 0, 1)
    rgb[369:449] += line[:, :, None] * (382, 129, 31)
    return Image.fromarray(np.uint8((rgb * fade).clip(0, 255)))


for i in ([0, 41, 98] if 'preview' in sys.argv else range(120)):
    frame(i).save(folder / f'{i + 1:04d}.png', compress_level=2)
