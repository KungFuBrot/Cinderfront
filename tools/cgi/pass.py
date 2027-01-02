"""Print the prop for ticket.py. Pass the work folder and optionally a directory of TrueType fonts."""
import random
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

out = Path(sys.argv[1])
fonts = Path(sys.argv[2]) if len(sys.argv) > 2 else Path()
rng = random.Random(406)
W, H = 2400, 960
paper, red, ink = '#f1dfb7', '#a42e1e', '#14202a'
card = Image.new('RGB', (W, H), paper)
d = ImageDraw.Draw(card)


def text(x, y, msg, size, colour=ink, face='consolab'):
    font = ImageFont.truetype(str(fonts / (face + '.ttf')), size)
    d.text((x, y), msg, colour, font, anchor='lm')


def badge(x, y):
    # The wings on the departure board.
    for sign in (-1, 1):
        for i in range(3):
            a, b = 41 - i * 6, 123 - i * 22
            top = y - 28 + i * 25
            d.polygon([(x + sign * q, top + h) for q, h in ((a, 0), (b, 0), (b - 14, 17), (a, 17))], paper)
    d.polygon([(x, y - 65), (x + 31, y + 50), (x, y + 24), (x - 31, y + 50)], paper)


d.rectangle((38, 38, W - 38, H - 38), outline=ink, width=6)
d.rectangle((40, 40, 1840, 216), fill=ink)
badge(214, 127)
text(385, 130, 'V A R N    /    O R B I T A L   T R A N S I T', 53, paper)
text(104, 305, 'ALTHORA FIELD     /     EVACUATION', 60)
text(95, 490, 'BOARDING PASS', 242, ink, 'impact')
d.line((100, 660, 1780, 660), fill=ink, width=5)
for x, label, value in [(105, 'DEPARTURE', 'SECOND SHIP'), (875, 'GATE', '07'), (1320, 'SEAT', '—')]:
    text(x, 723, label, 52)
    text(x, 830, value, 100, red, 'consolab')
    if x > 105:
        d.line((x - 80, 660, x - 80, 920), ink, 5)
d.rectangle((1840, 38, 2360, 216), fill=red)
text(1955, 135, 'V A R N', 76, paper)
text(1924, 328, 'PASSAGE', 85)
text(1925, 545, '02', 348, red, 'impact')
for x in range(1920, 2295, 11):
    d.rectangle((x, 740, x + rng.randint(2, 9), 815), ink)
text(1920, 865, 'V-07-00318', 55)
for y in range(0, H, 36):
    d.line((1840, y, 1840, y + 20), ink, 4)
# Ink from a hand stamp, over the print.
seal = Image.new('RGBA', (550, 550))
d = ImageDraw.Draw(seal)
for size, width in ((232, 10), (211, 3), (145, 7)):
    d.ellipse((275 - size, 275 - size, 275 + size, 275 + size), outline=red, width=width)
d.rectangle((19, 201, 530, 355), fill=paper, outline=red, width=11)
text(57, 284, 'CLEARED', 108, red, 'impact')
text(204, 148, 'A T C', 52, red)
text(198, 407, '0 1 7', 52, red)
seal = seal.rotate(19, resample=Image.Resampling.BICUBIC)
card.paste(seal, (1280, 172), seal.getchannel('A').point(lambda a: a * .78))

# Paper fibres, worn edges, water stains and the two folds that fit it into a pocket.
g = np.random.default_rng(16)


def noise(scale):
    a = g.standard_normal((H // scale, W // scale), dtype=np.float32)
    return np.asarray(Image.fromarray(a).resize((W, H), Image.Resampling.BICUBIC))


y, x = np.ogrid[:H, :W]
grain = noise(1) * .055 + noise(3) * .05 + noise(11) * .036 + noise(37) * .039 + noise(150) * .054
edge = np.minimum(np.minimum(x, W - x), np.minimum(y, H - y)) + noise(12) * 9 + noise(3) * 3
age = np.exp(-np.maximum(edge, 0) / 42) * .52 + .16 * (noise(33) < -1.6)
r = np.hypot(x - 280, y - 956) + noise(18) * 4
age += np.exp(-abs(r - 390) / 9) * .4 + (r < 395) * .16
rgb = np.asarray(card).astype(np.float32)
for cx in (798, 1595):
    dist = x - cx + noise(11) * .7 + y * .025
    grain += .18 * np.sin(.3 * dist) * np.exp(-abs(dist) / 15)
    rgb += np.maximum(0, 1 - abs(dist) / 5)[:, :, None] * 85
rgb += np.maximum(0, grain - .09)[:, :, None] * 440
rgb *= (1 + grain - age)[:, :, None]
Image.fromarray(np.uint8(rgb.clip(0, 255))).save(out / 'paper.png')
