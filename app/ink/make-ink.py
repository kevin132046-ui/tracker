"""Draws the ink of the 水墨 opening: python3 make-ink.py <output folder>  (numpy and Pillow).

blot-a, blot-b   a drop of ink on washi: a dark body, a fringe where it bled along the fibres, spatters
stroke           one brush stroke across a 16:9 page, wet at the start and running dry
enso             a ring drawn in one go; its tail runs over its head, so it is closed
The alpha is the ink. The page only ever moves, scales or fades these (app/wafu-opening.css).
"""
import sys

import numpy as np
from PIL import Image

out = sys.argv[1] if len(sys.argv) > 1 else '.'


def noise(shape, scale, seed, beta=1.6):
    """Smooth noise in about -1..1 whose largest features are `scale` pixels (a pair stretches it: y, x)."""
    rng = np.random.default_rng(seed)
    h, w = shape
    sy, sx = scale if isinstance(scale, tuple) else (scale, scale)
    fy = np.fft.fftfreq(h)[:, None] * sy
    fx = np.fft.rfftfreq(w)[None, :] * sx
    f = np.sqrt(fy * fy + fx * fx)
    field = np.fft.irfft2(np.fft.rfft2(rng.standard_normal(shape)) / (1 + f ** (beta + 1)), s=shape)
    return (field / (2.2 * field.std())).astype(np.float32)


def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def save(name, alpha, colour, quality=62):
    rgba = np.zeros((*alpha.shape, 4), np.uint8)
    rgba[..., :3] = colour
    rgba[..., 3] = np.clip(alpha * 255 + 0.5, 0, 255).astype(np.uint8)
    Image.fromarray(rgba).save(f'{out}/{name}.webp', quality=quality, alpha_quality=quality, method=6)


def blot(name, size, seed, drops):
    y, x = np.mgrid[0:size, 0:size].astype(np.float32)
    half = size / 2
    x, y = (x - half) / half, (y - half) / half
    unit = size / 1024
    # Big lobes, then the ragged edge the fibres give it.
    warp = lambda s, amount, k: amount * noise((size, size), s * unit, seed + k)
    px, py = x + warp(300, 0.075, 1) + warp(70, 0.016, 2), y + warp(300, 0.075, 3) + warp(70, 0.016, 4)
    d = np.sqrt(px * px + py * py) + warp(16, 0.006, 5)
    r = 0.6
    body = step(r + 0.0035, r - 0.0035, d)
    # The bleed: thin fingers running outward, paler than the body, with a darker line where they dried.
    angle = np.arctan2(py, px)
    ring = noise((8, 4096), (4, 34), seed + 6)[0]
    fine = noise((8, 4096), (4, 9), seed + 7)[0]
    at = ((angle / (2 * np.pi)) % 1 * 4095).astype(np.int32)
    reach = 0.022 + 0.05 * np.clip(ring[at] + 0.25, 0, 1.4) + 0.018 * np.clip(fine[at], 0, 1)
    edge = r + reach + warp(22, 0.012, 8)
    bleed = step(edge + 0.012, edge - 0.02, d)
    dried = np.exp(-(((d - edge + 0.004) / 0.0055) ** 2))
    alpha = np.maximum(body, bleed * (0.4 + 0.12 * warp(50, 1, 9)) + 0.26 * dried)
    rng = np.random.default_rng(seed + 20)
    for _ in range(drops):
        a, far = rng.uniform(0, 2 * np.pi), r * rng.uniform(1.13, 1.55)
        big = 0.0035 + 0.02 * rng.random() ** 3.2
        dx, dy = x - far * np.cos(a), y - far * np.sin(a)
        along, across = dx * np.cos(a) + dy * np.sin(a), -dx * np.sin(a) + dy * np.cos(a)
        long = 1 + rng.random() * 1.1
        e = np.sqrt((along / long) ** 2 + across ** 2) + 0.0016 * noise((size, size), 24 * unit, seed + 40) * (big > 0.009)
        alpha = np.maximum(alpha, step(big + 0.0022, big - 0.0022, e) * rng.uniform(0.75, 1))
    save(name, alpha, (0, 0, 0))


def bristles(s, v, seed, dry, count):
    """How much ink each hair leaves: s along the stroke (0..1), v across it (-1..1), dry(s) how much has run out."""
    rows, cols = 1024, 2048
    streak = noise((rows, cols), (rows / count, cols * 0.9), seed, 1.1) + 0.45 * noise((rows, cols), (rows / count / 3, cols * 0.35), seed + 1, 1.1)
    grain = noise((rows, cols), (7, 90), seed + 2, 1.2)
    fy, fx = np.clip((v + 1) / 2 * (rows - 1), 0, rows - 1.001), np.clip(s * (cols - 1), 0, cols - 1.001)
    iy, ix = fy.astype(np.int32), fx.astype(np.int32)
    ky, kx = fy - iy, fx - ix
    at = lambda q: (q[iy, ix] * (1 - kx) + q[iy, ix + 1] * kx) * (1 - ky) + (q[iy + 1, ix] * (1 - kx) + q[iy + 1, ix + 1] * kx) * ky
    gone = dry(s) * 2.3 - 1.75 + 0.45 * np.abs(v) ** 3 * (0.4 + dry(s))
    return step(gone - 0.2, gone + 0.24, at(streak) + 0.16 * at(grain))


def stroke():
    w, h = 1920, 1080
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    t = np.linspace(-0.06, 1.06, 900, dtype=np.float32)
    p = np.array([[110, 740], [470, 560], [960, 660], [1640, 190]], np.float32) * 1.2
    curve = (1 - t) ** 3 * p[0][:, None] + 3 * t * (1 - t) ** 2 * p[1][:, None] + 3 * t * t * (1 - t) * p[2][:, None] + t ** 3 * p[3][:, None]
    slope = np.gradient(curve, axis=1)
    pace = np.hypot(*slope)
    slope /= pace
    wx, wy = x + 12 * noise((h, w), 300, 11), y + 12 * noise((h, w), 300, 12)
    near = np.zeros((h, w), np.int32)
    best = np.full((h, w), np.inf, np.float32)
    for i in range(0, len(t), 3):
        e = (wx - curve[0, i]) ** 2 + (wy - curve[1, i]) ** 2
        m = e < best
        best[m] = e[m]
        near[m] = i
    # The nearest sample, then the bit further along the line to the foot of the perpendicular, so nothing is stepped.
    dx, dy = wx - curve[0, near], wy - curve[1, near]
    along = dx * slope[0, near] + dy * slope[1, near]
    where = np.clip(near + along / pace[near], -40, len(t) + 40)
    i0 = np.clip(np.floor(where), 0, len(t) - 2).astype(np.int32)
    f = where - i0
    cx, cy = curve[0, i0] * (1 - f) + curve[0, i0 + 1] * f, curve[1, i0] * (1 - f) + curve[1, i0 + 1] * f
    nx, ny = slope[0, i0] * (1 - f) + slope[0, i0 + 1] * f, slope[1, i0] * (1 - f) + slope[1, i0 + 1] * f
    across = -(wx - cx) * ny + (wy - cy) * nx
    s = where / (len(t) - 1)
    q = np.clip(s, 0, 1)
    wide = 160 * (0.92 + 0.13 * np.sin(q * 5.2 + 0.5)) * (1 - 0.12 * step(0.75, 1, q))
    v = across / (wide + 8 * noise((h, w), (46, 190), 13))
    inside = step(1.014, 0.986, np.abs(v)) * (s > 0.085)
    ink = bristles(q, np.clip(v, -1, 1), 17, lambda k: 0.1 + 0.72 * step(0.28, 0.96, k), 54)
    # The head is wet: a rounded blob where the brush was set down.
    head = np.hypot((wx - curve[0, 60]) / 172, (wy - curve[1, 60]) / 166) + 0.05 * noise((h, w), 90, 14)
    alpha = np.maximum(inside * ink, step(1.015, 0.985, head))
    save('stroke', alpha, (255, 255, 255))


def enso():
    size = 720
    y, x = np.mgrid[0:size, 0:size].astype(np.float32)
    x, y = (x - size / 2) / (size / 2), (y - size / 2) / (size / 2)
    x, y = x + 0.012 * noise((size, size), 260, 21), y + 0.012 * noise((size, size), 260, 22)
    r, turn = np.hypot(x, y), (np.arctan2(x, -y) / (2 * np.pi)) % 1  # 0 at the top, clockwise
    # Where the brush was set down: a round, wet head.
    a = 0.012 * 2 * np.pi
    hx, hy = x - 0.822 * np.sin(a), y + 0.822 * np.cos(a)
    along, across = hx * np.cos(a) + hy * np.sin(a), hx * np.sin(a) - hy * np.cos(a)
    alpha = step(1.03, 0.97, np.hypot(along / 0.088, across / 0.079) + 0.05 * noise((size, size), 60, 24))
    total = 1.05
    for lap in (0, 1):
        s = (turn + lap) / total
        q = np.clip(s, 0, 1)
        wide = 0.074 * (1 - 0.42 * step(0.1, 0.9, q)) * (1 - 0.6 * step(0.97, 1.0, s)) * step(-0.004, 0.022, s)
        centre = 0.822 - 0.03 * step(0, 0.5, q) + 0.022 * step(0.5, 1, q)
        v = (r - centre) / (wide + 0.0035 * noise((size, size), 46, 23))
        inside = step(1.05, 0.95, np.abs(v)) * (s <= 1)
        ink = bristles(q, np.clip(v, -1, 1), 29, lambda k: 0.1 + 0.58 * step(0.3, 0.8, k) - 0.3 * step(0.86, 0.97, k), 13)
        alpha = np.maximum(alpha, inside * np.maximum(ink, 0.92 * step(0.5, 0.2, np.abs(v + 0.15))))
    save('enso', alpha, (221, 236, 235), 80)


which = sys.argv[2].split(',') if len(sys.argv) > 2 else ['blot-a', 'blot-b', 'stroke', 'enso']
if 'blot-a' in which:
    blot('blot-a', 1440, 3, 34)
if 'blot-b' in which:
    blot('blot-b', 1024, 12, 20)
if 'stroke' in which:
    stroke()
if 'enso' in which:
    enso()
