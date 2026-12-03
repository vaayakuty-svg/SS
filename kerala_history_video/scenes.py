# -*- coding: utf-8 -*-
"""One 3D explainer scene per article line: SCENES[(chapter, line)](lt, t) -> (objects, opts).

lt = seconds since this line appeared, t = global seconds. opts may set camera values
(yaw, pitch, dist, target) and stage=False.
"""
import math
from functools import lru_cache

import numpy as np

from engine3d import (Label, Lines, Mesh, Points, box, cyl, extrude, grid, lathe, merge,
                      poly3, rot, sphere, torus, xg)

PI = math.pi
# colours
WALL = (236, 226, 206)
LATERITE = (176, 92, 62)
TERRA = (186, 78, 48)
WOOD = (122, 78, 42)
GOLD = (244, 192, 64)
COPPER = (205, 116, 62)
STONE = (150, 142, 128)
DSTONE = (96, 90, 84)
LEAF = (64, 168, 72)
DLEAF = (36, 110, 52)
SEA = (38, 112, 196)
SAND = (222, 196, 140)
SKIN = (176, 120, 80)
WHITE = (240, 240, 240)
RED = (210, 50, 50)
BLACK = (40, 36, 34)
SILVER = (200, 205, 215)
SAFFRON = (255, 153, 51)
NAVY = (20, 40, 120)


# ------------------------------------------------------------- easing
def clamp(x, a=0.0, b=1.0):
    return a if x < a else b if x > b else x


def E(lt, d=0.0, dur=1.0):
    x = clamp((lt - d) / dur)
    return 1 - (1 - x) ** 3


def G(lt, d=0.0, dur=0.7):
    """Pop-in with overshoot (0 -> 1)."""
    x = clamp((lt - d) / dur)
    if x <= 0:
        return 0.0001
    c1 = 1.70158
    return 1 + (c1 + 1) * (x - 1) ** 3 + c1 * (x - 1) ** 2


def lerp(a, b, k):
    return a + (b - a) * k


def L(pos, text, size=32, color=(255, 255, 255), lt=99, d=0.0):
    a = E(lt, d, 0.6)
    return Label(pos, text, color, size, a) if a > 0.02 else None


# ------------------------------------------------------------- shapes
def frustum(w0, d0, w1, d1, h, c, y0=0.0):
    a, b, e, f = w0 / 2, d0 / 2, w1 / 2, d1 / 2
    V = [(-a, y0, -b), (a, y0, -b), (a, y0, b), (-a, y0, b),
         (-e, y0 + h, -f), (e, y0 + h, -f), (e, y0 + h, f), (-e, y0 + h, f)]
    F = [(0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    return Mesh(V, F, c)


@lru_cache(None)
def person(c=(70, 110, 170)):
    body = cyl(0.14, 0.46, 8, c, r2=0.09)
    head = sphere(0.1, 8, 5, SKIN).x(p=(0, 0.58, 0))
    return merge(body, head)


@lru_cache(None)
def palm():
    parts = [cyl(0.06, 1.7, 6, WOOD, r2=0.045).x(r=(0, 0, 0.08))]
    top = np.array([-0.13, 1.7, 0])
    for k in range(8):
        a = 2 * PI * k / 8
        d = np.array([math.cos(a), 0, math.sin(a)])
        pp = np.array([-d[2], 0, d[0]])
        tip = top + d * 0.95 + np.array([0, -0.4, 0])
        mid = top + d * 0.5 + np.array([0, 0.12, 0])
        parts.append(poly3([top, mid + pp * 0.14, tip, mid - pp * 0.14], LEAF if k % 2 else DLEAF))
    parts.append(sphere(0.07, 6, 4, (110, 80, 30)).x(p=(-0.08, 1.6, 0.05)))
    return merge(*parts)


@lru_cache(None)
def tree():
    return merge(cyl(0.06, 0.4, 6, WOOD), cyl(0.38, 0.7, 8, DLEAF, r2=0.0).x(p=(0, 0.3, 0)),
                 cyl(0.28, 0.55, 8, LEAF, r2=0.0).x(p=(0, 0.75, 0)))


@lru_cache(None)
def house(w=1.2, d=1.0, h=0.6, wall=WALL, roof=TERRA, tiers=1):
    parts = [box(w, h, d, wall)]
    y = h
    for k in range(tiers):
        s = 1.0 - 0.38 * k
        parts.append(frustum(w * s + 0.3, d * s + 0.3, w * s * 0.25, d * s * 0.05, 0.5 * s, roof, y))
        y += 0.5 * s
        if k < tiers - 1:
            parts.append(box(w * s * 0.55, 0.28, d * s * 0.55, wall, y - 0.2))
            y += 0.08
    parts.append(sphere(0.06, 6, 4, GOLD).x(p=(0, y + 0.04, 0)))
    return merge(*parts)


@lru_cache(None)
def church():
    nave = box(1.0, 0.8, 1.6, WALL)
    roof = extrude([(-0.62, 0), (0.62, 0), (0, 0.48)], 1.7, TERRA).x(p=(0, 0.8, 0.05))
    tower = box(0.62, 1.55, 0.55, WALL).x(p=(0, 0, -0.95))
    troof = frustum(0.72, 0.65, 0.0, 0.0, 0.45, TERRA, 1.55).x(p=(0, 0, -0.95))
    c1 = box(0.06, 0.42, 0.06, GOLD, 2.0).x(p=(0, 0, -0.95))
    c2 = box(0.26, 0.06, 0.06, GOLD, 2.27).x(p=(0, 0, -0.95))
    door = box(0.3, 0.5, 0.04, (90, 60, 40)).x(p=(0, 0, -1.24))
    return merge(nave, roof, tower, troof, c1, c2, door)


@lru_cache(None)
def masjid():
    return merge(house(1.5, 1.2, 0.6, WALL, (150, 70, 45), 2),
                 box(0.34, 0.45, 0.05, (60, 110, 80)).x(p=(0, 0, -0.62)))


@lru_cache(None)
def synagogue():
    hall = merge(box(1.1, 0.75, 1.4, (220, 228, 238)), frustum(1.35, 1.65, 0.3, 0.1, 0.45, (90, 110, 140), 0.75))
    tower = merge(box(0.45, 1.8, 0.45, (230, 235, 240)), frustum(0.6, 0.6, 0.0, 0.0, 0.5, (90, 110, 140), 1.8)).x(p=(0.85, 0, -0.4))
    clock = cyl(0.15, 0.03, 16, WHITE).x(r=(PI / 2, 0, 0), p=(0.85, 1.45, -0.64))
    return merge(hall, tower, clock)


@lru_cache(None)
def temple_round():
    return merge(cyl(0.8, 0.2, 20, STONE), cyl(0.6, 0.7, 20, LATERITE).x(p=(0, 0.2, 0)),
                 cyl(0.95, 0.65, 20, COPPER, r2=0.04).x(p=(0, 0.85, 0)),
                 lathe([(0.0, 0), (0.07, 0.02), (0.05, 0.15), (0.0, 0.25)], 8, GOLD).x(p=(0, 1.5, 0)))


@lru_cache(None)
def gate():
    return merge(box(0.3, 1.3, 0.3, WALL).x(p=(-0.75, 0, 0)), box(0.3, 1.3, 0.3, WALL).x(p=(0.75, 0, 0)),
                 box(2.0, 0.22, 0.5, WALL, 1.3), frustum(2.2, 0.8, 1.2, 0.1, 0.5, TERRA, 1.52))


@lru_cache(None)
def fort():
    parts = []
    s = 1.1
    for (x, z, w, d) in ((0, -s, 2 * s, 0.18), (0, s, 2 * s, 0.18), (-s, 0, 0.18, 2 * s), (s, 0, 0.18, 2 * s)):
        parts.append(box(w, 0.55, d, (170, 160, 140)).x(p=(x, 0, z)))
    for x in (-s, s):
        for z in (-s, s):
            parts.append(cyl(0.24, 0.85, 10, (160, 150, 130)).x(p=(x, 0, z)))
            parts.append(cyl(0.3, 0.3, 10, TERRA, r2=0.0).x(p=(x, 0.85, z)))
    for k in range(7):
        parts.append(box(0.14, 0.14, 0.2, (170, 160, 140), 0.55).x(p=(-0.75 + k * 0.25, 0, -s)))
    parts.append(box(0.4, 0.4, 0.05, (80, 55, 35)).x(p=(0, 0, -s - 0.1)))
    return merge(*parts)


@lru_cache(None)
def ship_hull(scale=1.0, sail=(240, 235, 220)):
    hull = extrude([(-1.1, 0.35), (1.25, 0.42), (0.85, -0.12), (-0.8, -0.12)], 0.55, WOOD, (100, 64, 34))
    deck = box(1.8, 0.05, 0.5, (150, 105, 60), 0.33)
    m1 = cyl(0.035, 1.6, 6, WOOD).x(p=(0.1, 0.35, 0))
    m2 = cyl(0.03, 1.1, 6, WOOD).x(p=(-0.65, 0.35, 0))
    s1 = box(0.04, 0.85, 0.95, sail, 0.75).x(p=(0.12, 0, 0))
    s2 = box(0.04, 0.6, 0.7, sail, 0.7).x(p=(-0.63, 0, 0))
    return merge(hull, deck, m1, m2, s1, s2).x(sc=scale)


def ship(scale=1.0, sail=(240, 235, 220), cross=None):
    g = [ship_hull(scale, sail)]
    if cross:
        for x in (0.16, 0.08):
            g.append(Lines([(x, 0.85, 0), (x, 1.5, 0)], cross, 6).x(sc=scale))
            g.append(Lines([(x, 1.2, -0.3), (x, 1.2, 0.3)], cross, 6).x(sc=scale))
    return g


@lru_cache(None)
def boat(c=(140, 90, 50)):
    return merge(extrude([(-0.6, 0.18), (0.65, 0.22), (0.45, -0.06), (-0.4, -0.06)], 0.3, c),
                 cyl(0.02, 0.7, 5, WOOD).x(p=(0, 0.15, 0)),
                 poly3([(0.02, 0.3, 0), (0.02, 0.85, 0), (0.45, 0.3, 0)], (230, 220, 200)))


@lru_cache(None)
def amphora():
    prof = [(0, 0), (0.07, 0.02), (0.17, 0.22), (0.25, 0.55), (0.22, 0.82), (0.09, 0.98),
            (0.07, 1.22), (0.11, 1.28), (0, 1.28)]
    body = lathe(prof, 14, (196, 110, 70))
    h1 = box(0.04, 0.3, 0.04, (186, 100, 62), 0.92).x(r=(0, 0, 0.5), p=(0.2, 0, 0))
    h2 = box(0.04, 0.3, 0.04, (186, 100, 62), 0.92).x(r=(0, 0, -0.5), p=(-0.2, 0, 0))
    return merge(body, h1, h2)


@lru_cache(None)
def urn():
    return lathe([(0, 0), (0.25, 0.04), (0.45, 0.4), (0.48, 0.7), (0.35, 0.95), (0.27, 1.04),
                  (0.32, 1.1), (0, 1.1)], 16, (150, 80, 50))


@lru_cache(None)
def kudakkallu():
    legs = [box(0.1, 0.75, 0.1, STONE).x(r=(0.12 * math.sin(a), 0, 0.12 * math.cos(a)),
                                          p=(0.32 * math.cos(a), 0, 0.32 * math.sin(a)))
            for a in (0.8, 2.4, 3.9, 5.5)]
    cap = lathe([(0, 0.72), (0.9, 0.72), (0.75, 0.9), (0.4, 1.05), (0, 1.1)], 18, (130, 124, 112))
    return merge(*legs, cap)


@lru_cache(None)
def thoppikkallu():
    return lathe([(0, 0), (0.75, 0), (0.7, 0.2), (0.5, 0.45), (0.25, 0.58), (0, 0.62)], 18, (120, 115, 105))


@lru_cache(None)
def coin():
    return cyl(0.26, 0.06, 16, GOLD)


@lru_cache(None)
def crown(c=GOLD):
    parts = [cyl(0.42, 0.25, 20, c), cyl(0.36, 0.02, 20, (200, 40, 50)).x(p=(0, 0.1, 0))]
    for k in range(6):
        a = 2 * PI * k / 6
        parts.append(cyl(0.08, 0.3, 5, c, r2=0).x(p=(0.38 * math.cos(a), 0.22, 0.38 * math.sin(a))))
        parts.append(sphere(0.045, 6, 4, (220, 40, 60)).x(p=(0.43 * math.cos(a), 0.12, 0.43 * math.sin(a))))
    return merge(*parts)


@lru_cache(None)
def lamp(h=1.4):
    return lathe([(0, 0), (0.36, 0), (0.3, 0.06), (0.08, 0.12), (0.06, h * 0.7), (0.3, h * 0.78),
                  (0.32, h * 0.82), (0.06, h * 0.84), (0.05, h), (0, h)], 14, GOLD)


def flames(pos, t, n=5, r=0.3, s=1.0):
    g = []
    for k in range(n):
        a = 2 * PI * k / n
        h = s * (0.22 + 0.06 * math.sin(t * 13 + k * 2))
        g.append(cyl(0.045 * s, h, 5, (255, 170, 40), r2=0).x(p=(pos[0] + r * math.cos(a), pos[1], pos[2] + r * math.sin(a))))
    return g


@lru_cache(None)
def linga():
    return merge(cyl(0.55, 0.18, 18, (60, 60, 64)),
                 lathe([(0, 0.18), (0.22, 0.18), (0.22, 0.6), (0.18, 0.72), (0.0, 0.78)], 16, (50, 50, 56)))


@lru_cache(None)
def ballot_box():
    return merge(box(1.0, 0.9, 0.8, (40, 90, 160)), box(0.5, 0.04, 0.08, (15, 15, 20), 0.9),
                 box(0.6, 0.3, 0.02, WHITE, 0.3).x(p=(0, 0, -0.41)))


@lru_cache(None)
def plane():
    fus = cyl(0.14, 1.8, 10, WHITE, r2=0.1).x(r=(0, 0, -PI / 2), p=(-0.9, 0, 0))
    nose = cyl(0.14, 0.25, 10, (200, 210, 220), r2=0).x(r=(0, 0, -PI / 2), p=(0.9, 0, 0))
    wing = box(0.45, 0.03, 2.0, (200, 205, 215)).x(p=(0.05, -0.04, 0))
    tail = box(0.25, 0.4, 0.03, (40, 120, 200)).x(p=(-0.8, 0.05, 0))
    stab = box(0.2, 0.03, 0.7, (200, 205, 215)).x(p=(-0.82, 0.02, 0))
    return merge(fus, nose, wing, tail, stab)


@lru_cache(None)
def cannon():
    return merge(cyl(0.12, 0.9, 10, (50, 50, 55), r2=0.08).x(r=(0, 0, -1.3), p=(-0.3, 0.25, 0)),
                 cyl(0.2, 0.06, 12, WOOD).x(r=(PI / 2, 0, 0), p=(0, 0.2, 0.2)),
                 cyl(0.2, 0.06, 12, WOOD).x(r=(PI / 2, 0, 0), p=(0, 0.2, -0.26)),
                 box(0.6, 0.12, 0.3, WOOD, 0.15))


@lru_cache(None)
def sword():
    blade = extrude([(-0.05, 0), (0.05, 0), (0.05, 1.2), (0, 1.4), (-0.05, 1.2)], 0.02, SILVER)
    guard = box(0.4, 0.06, 0.08, GOLD, -0.06)
    hilt = box(0.06, 0.3, 0.06, (90, 40, 30), -0.36)
    return merge(blade, guard, hilt)


@lru_cache(None)
def book_open(c=(150, 40, 40)):
    left = merge(box(0.6, 0.04, 0.85, c), box(0.56, 0.05, 0.8, WHITE, 0.03)).x(r=(0, 0, 0.18), p=(-0.3, 0, 0))
    right = merge(box(0.6, 0.04, 0.85, c), box(0.56, 0.05, 0.8, WHITE, 0.03)).x(r=(0, 0, -0.18), p=(0.3, 0, 0))
    return merge(left, right)


@lru_cache(None)
def cloud():
    return merge(*[sphere(r, 8, 5, (235, 238, 245)).x(p=p) for r, p in
                   ((0.35, (0, 0, 0)), (0.28, (0.35, -0.05, 0.05)), (0.26, (-0.35, -0.05, 0)), (0.22, (0.1, 0.18, 0.1)))])


@lru_cache(None)
def stage_mesh():
    return cyl(2.5, 0.16, 48, (30, 34, 42), ccap=(40, 46, 56)).x(p=(0, -0.16, 0)).lay(0)


def stage(accent):
    a = np.linspace(0, 2 * PI, 61)
    ring = Lines(np.stack([2.5 * np.cos(a), np.zeros_like(a), 2.5 * np.sin(a)], 1), accent, 3, 0)
    return [stage_mesh(), ring]


# ------------------------------------------------------------- flags
def flag(fn, t, w=1.1, h=0.7, pole=1.9, nx=18, ny=11):
    us = np.linspace(0, 1, nx)
    vs = np.linspace(0, 1, ny)
    U, Vv = np.meshgrid(us, vs, indexing="ij")
    X = U * w
    Y = pole - Vv * h
    Z = 0.08 * np.sin(U * 6 - t * 5) * U
    V = np.stack([X, Y, Z], -1).reshape(-1, 3)
    Q, C = [], []
    for i in range(nx - 1):
        for j in range(ny - 1):
            a = i * ny + j
            Q.append((a, a + ny, a + ny + 1, a + 1))
            C.append(fn((us[i] + us[i + 1]) / 2, (vs[j] + vs[j + 1]) / 2))
    cloth = Mesh(V, None, np.asarray(C, float), 1, np.asarray(Q, int))
    return [cloth, cyl(0.03, pole + 0.1, 6, (210, 210, 210))]


def f_india(u, v):
    du, dv = (u - 0.5) * 1.5, v - 0.5
    if v > 1 / 3 and v < 2 / 3 and abs(math.hypot(du, dv) - 0.11) < 0.045:
        return NAVY
    return SAFFRON if v < 1 / 3 else (WHITE if v < 2 / 3 else (19, 136, 8))


def f_portugal(u, v):
    return (0, 110, 40) if u < 0.4 else (220, 30, 30)


def f_dutch(u, v):
    return (174, 28, 40) if v < 1 / 3 else (WHITE if v < 2 / 3 else (33, 70, 139))


def f_uk(u, v):
    du, dv = abs(u - 0.5), abs(v - 0.5)
    if du < 0.06 or dv < 0.1:
        return (200, 16, 46)
    if du < 0.1 or dv < 0.16:
        return WHITE
    if abs(v - u) < 0.08 or abs(v - (1 - u)) < 0.08:
        return WHITE
    return (1, 33, 105)


def f_trav(u, v):
    return WHITE if math.hypot((u - 0.5) * 1.5, v - 0.5) < 0.22 else (180, 20, 30)


def f_red(u, v):
    return (210, 30, 30)


# ------------------------------------------------------------- maps
KERALA = [(74.86, 12.75), (75.2, 12.0), (75.6, 11.4), (75.8, 11.0), (76.0, 10.5), (76.2, 10.0),
          (76.3, 9.5), (76.45, 9.0), (76.6, 8.8), (76.95, 8.4), (77.15, 8.25), (77.25, 8.6),
          (77.2, 9.0), (77.25, 9.5), (77.2, 9.9), (76.9, 10.25), (76.85, 10.7), (76.4, 11.2),
          (76.5, 11.55), (76.2, 11.8), (75.8, 12.2), (75.4, 12.6), (75.05, 12.85)]
SOUTH_INDIA = [(74.5, 16.0), (80.3, 16.0), (80.3, 13.5), (79.8, 10.5), (78.2, 8.8), (77.5, 8.1),
               (77.15, 8.25), (76.6, 8.8), (76.0, 10.5), (75.2, 12.0), (74.7, 13.5)]
INDIA = [(68.5, 23.5), (70.0, 20.8), (72.8, 19.0), (73.5, 16.0), (74.8, 12.8), (76.0, 10.0),
         (77.5, 8.1), (78.2, 8.9), (79.8, 10.4), (80.3, 13.5), (81.5, 16.5), (84.5, 19.0),
         (87.0, 21.5), (89.0, 22.0), (89.0, 26.0), (92.0, 26.0), (95.5, 28.0), (92.0, 27.8),
         (88.5, 27.0), (85.0, 27.6), (81.0, 30.0), (79.0, 32.0), (77.5, 35.0), (74.5, 34.5),
         (74.0, 32.5), (71.0, 29.0), (69.5, 27.0), (70.0, 25.0)]


def clip_lat(poly, lo, hi):
    def clip(pts, val, keep_above):
        out = []
        n = len(pts)
        for i in range(n):
            a, b = pts[i], pts[(i + 1) % n]
            ina = a[1] >= val if keep_above else a[1] <= val
            inb = b[1] >= val if keep_above else b[1] <= val
            if ina:
                out.append(a)
            if ina != inb:
                k = (val - a[1]) / (b[1] - a[1])
                out.append((a[0] + (b[0] - a[0]) * k, val))
        return out
    return clip(clip(poly, lo, True), hi, False)


def map_slab(poly, c, lon0, lat0, k, h=0.22, cside=None):
    pts = [((lo - lon0) * k, (la - lat0) * k) for lo, la in poly]
    if len(pts) < 3:
        return None
    return extrude(pts, h, c, cside).x(r=(PI / 2, 0, 0), p=(0, h / 2, 0))


def map_pt(lon, lat, lon0, lat0, k, y=0.25):
    return np.array([(lon - lon0) * k, y, (lat - lat0) * k])


# Kerala map frame: centre 76.05E 10.55N, 0.85 units per degree
KL = (76.05, 10.55, 0.85)


def kerala_part(lo, hi, c, h=0.22):
    return map_slab(clip_lat(KERALA, lo, hi), c, *KL, h=h, cside=tuple(int(v * 0.7) for v in c))


# ------------------------------------------------------------- globe
LANDS = [(8, 20, 30, 22), (-20, 25, 15, 12), (50, 15, 12, 28), (52, 80, 18, 50), (35, 95, 15, 25),
         (21, 78, 9, 7), (14, 77, 6, 3), (24, 46, 10, 9), (15, 102, 10, 7), (-25, 134, 10, 16),
         (45, -100, 18, 30), (-15, -60, 22, 15), (40, -5, 4, 6)]


def land_col(la, lo):
    for (a, b, ra, rb) in LANDS:
        dl = (lo - b + 180) % 360 - 180
        if ((la - a) / ra) ** 2 + (dl / rb) ** 2 < 1:
            return (70, 150, 80) if la < 40 else (110, 150, 90)
    return (30, 90, 170)


@lru_cache(None)
def globe_mesh():
    return sphere(1.0, 36, 18, None, land_col)


def ll(la, lo, r=1.0):
    la, lo = math.radians(la), math.radians(lo)
    return np.array([r * math.cos(la) * math.sin(lo), r * math.sin(la), -r * math.cos(la) * math.cos(lo)])


def gpath(pts, n=30, r=1.03):
    out = []
    for (a, b) in zip(pts[:-1], pts[1:]):
        pa, pb = ll(*a), ll(*b)
        for k in range(n):
            v = pa + (pb - pa) * k / n
            out.append(v / np.linalg.norm(v) * r)
    out.append(ll(*pts[-1]) * r)
    return np.array(out)


def globe(spin, R=1.8, c=(0, 1.5, 0)):
    return globe_mesh().x(sc=R, r=(0, spin, 0), p=c)


# ------------------------------------------------------------- terrain
def kerala_terrain(X, Z, t, k=1.0):
    land = 1 / (1 + np.exp(-(X + 1.0) * 6))
    mount = np.clip(X - 0.6, 0, None) * (0.9 + 0.25 * np.sin(Z * 3.1) + 0.15 * np.cos(Z * 7 + X * 3))
    wave = 0.03 * np.sin(X * 6 + t * 2) * np.cos(Z * 4 - t)
    y = (land * 0.08 + mount) * k + (k - 1) * 0.8
    return np.maximum(y, wave)


def kerala_tcol(Y, X, Z):
    if Y < 0.045 and X < -0.6:
        return SEA
    if Y < 0.045:
        return (60, 130, 200) if abs(math.sin(Z * 5 + X * 2)) > 0.92 and X < 0.2 else (90, 175, 80)
    if X < -0.85:
        return SAND
    if Y < 0.5:
        return (70, 160, 70)
    if Y < 1.0:
        return (40, 120, 60)
    return (100, 120, 100)


def terrain(t, k=1.0, nx=34, nz=22):
    return grid(lambda X, Z: kerala_terrain(X, Z, t, k), kerala_tcol, -2.4, 2.4, -1.6, 1.6, nx, nz)


def sea(t, size=2.6, n=20, c=SEA, y=0.0):
    return grid(lambda X, Z: y + 0.035 * np.sin(X * 4 + t * 2) * np.cos(Z * 3 - t * 1.5),
                lambda Y, X, Z: tuple(int(v * (0.92 + Y * 2)) for v in c),
                -size, size, -size, size, n, n)


def beach(t):
    def fy(X, Z):
        w = 0.035 * np.sin(X * 4 + t * 2) * np.cos(Z * 3 - t * 1.5)
        land = np.clip((X - 0.3) * 0.25, 0, None)
        return np.maximum(land, w)
    return grid(fy, lambda Y, X, Z: SAND if X > 0.35 else SEA, -2.6, 2.6, -1.8, 1.8, 26, 18)


# ------------------------------------------------------------- glyphs
def reveal_lines(strokes, frac, color, width, z=0.0, sc=1.0, off=(0, 0)):
    """strokes: list of 2D polylines; reveal the first `frac` of their total length."""
    lens = [sum(math.dist(a, b) for a, b in zip(s[:-1], s[1:])) for s in strokes]
    total = sum(lens) * clamp(frac)
    out = []
    for s, ln in zip(strokes, lens):
        if total <= 0:
            break
        pts = [s[0]]
        for a, b in zip(s[:-1], s[1:]):
            d = math.dist(a, b)
            if total >= d:
                pts.append(b)
                total -= d
            else:
                k = total / d
                pts.append((a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k))
                total = 0
                break
        out.append(Lines([(off[0] + x * sc, off[1] + y * sc, z) for x, y in pts], color, width))
    return out


def circle2(cx, cy, r, n=14):
    return [(cx + r * math.cos(2 * PI * k / n), cy + r * math.sin(2 * PI * k / n)) for k in range(n + 1)]


STICKMAN = [circle2(0, 0.95, 0.12), [(0, 0.83), (0, 0.4)], [(-0.3, 0.75), (0, 0.65), (0.3, 0.75)],
            [(-0.2, 0.0), (0, 0.4), (0.2, 0.0)], [(-0.15, 1.1), (0, 1.25), (0.15, 1.1)]]
DEER = [[(-0.4, 0.5), (0.35, 0.5), (0.45, 0.75), (0.55, 0.7)], [(-0.3, 0.5), (-0.35, 0.1)],
        [(0.25, 0.5), (0.3, 0.1)], [(0.45, 0.75), (0.35, 1.0), (0.45, 1.1)], [(0.45, 0.75), (0.55, 1.0), (0.65, 1.05)],
        [(-0.4, 0.5), (-0.5, 0.6)]]
SUN = [circle2(0, 0.6, 0.22)] + [[(0.3 * math.cos(a), 0.6 + 0.3 * math.sin(a)), (0.45 * math.cos(a), 0.6 + 0.45 * math.sin(a))]
                                 for a in np.linspace(0, 2 * PI, 9)[:-1]]
SCRIPT = [[(x, 0.0), (x + 0.08, 0.15), (x + 0.16, 0.0)] for x in np.arange(-0.9, 0.9, 0.28)] + \
         [[(x, -0.35), (x + 0.1, -0.2), (x + 0.12, -0.42)] for x in np.arange(-0.9, 0.9, 0.24)]


# ------------------------------------------------------------- helpers
def walk_y(t, k=0):
    return 0.03 * abs(math.sin(t * 6 + k))


def crowd(n, t, lt, center=(0, 0, 0), spread=1.0, seed=1, c=None, flags=False, torches=False):
    rng = np.random.default_rng(seed)
    g = []
    for k in range(n):
        x = center[0] + rng.uniform(-spread, spread)
        z = center[2] + rng.uniform(-spread * 0.6, spread * 0.6)
        col = c or [(70, 110, 170), (200, 200, 200), (180, 80, 60), (90, 150, 90)][k % 4]
        s = G(lt, 0.1 * k, 0.5)
        y = center[1] + walk_y(t, k)
        g.append(person(col).x(sc=s, p=(x, y, z)))
        if flags and k % 3 == 0:
            g.append(cyl(0.015, 1.0, 4, (200, 200, 200)).x(sc=s, p=(x + 0.15, y, z)))
            g.append(poly3([(x + 0.15, y + 1.0 * s, z), (x + 0.5, y + 0.9 * s, z), (x + 0.15, y + 0.78 * s, z)], (210, 30, 30)))
        if torches and k % 2 == 0:
            g.append(cyl(0.015, 0.9, 4, WOOD).x(sc=s, p=(x + 0.14, y, z)))
            g += flames((x + 0.14, y + 0.9 * s, z), t + k, n=3, r=0.03, s=s * 0.8)
    return g


SCENES = {}


def scene(c, l):
    def deco(fn):
        SCENES[(c, l)] = fn
        return fn
    return deco


# ============================================================ chapter 1
@scene(0, 0)
def s00(lt, t):
    k = E(lt, 0, 2.5)
    return [terrain(t, k), L((-1.9, 0.4, 0.2), "അറബിക്കടൽ", lt=lt, d=1.5),
            L((1.7, 2.0, 0), "പശ്ചിമഘട്ടം", lt=lt, d=2.0),
            L((-0.3, 0.6, -0.3), "കേരളം", 40, (255, 220, 120), lt=lt, d=2.6)], {"stage": False}


@scene(0, 1)
def s01(lt, t):
    g = [terrain(t)]
    for i, z0 in enumerate(np.linspace(-1.3, 1.3, 6)):
        xs = np.linspace(2.2, -0.9, 30)
        zs = z0 + 0.15 * np.sin(xs * 3 + i)
        ys = kerala_terrain(xs, zs, t) + 0.04
        frac = E(lt, 0.3 * i, 2.0)
        m = max(2, int(30 * frac))
        P = np.stack([xs, ys, zs], 1)[:m]
        g.append(Lines(P, (80, 180, 255), 4))
        for q in range(3):
            s = ((t * 0.25 + q / 3 + i * 0.1) % 1) * frac
            j = min(int(s * 29), m - 1)
            g.append(Points(P[j:j + 1], (200, 240, 255), 3))
    g += [L((0.6, 1.8, 0), "44 നദികൾ", 44, (140, 210, 255), lt=lt, d=1.0),
          L((-0.9, 0.4, -1.0), "കായലുകൾ", lt=lt, d=2.0)]
    return g, {"stage": False}


@scene(0, 2)
def s02(lt, t):
    rise = E(lt, 2.6, 3.0)
    g = [terrain(t, rise if rise > 0.001 else 0.0001)]
    a = clamp(lt / 2.6)
    pos = (lerp(2.6, -0.3, a), 3.2 - 6.0 * (a - 0.35) ** 2 + 0.4, lerp(0.8, 0, a))
    if lt < 3.2:
        axe = merge(cyl(0.05, 1.2, 6, WOOD),
                    extrude([(0, 0), (0.45, -0.12), (0.58, 0.25), (0.45, 0.6), (0, 0.45)], 0.07, SILVER).x(p=(0.03, 0.85, 0)))
        g.append(axe.x(sc=0.9, r=(0, 0, -t * 9), p=pos))
    if lt > 2.6:
        r = (lt - 2.6) * 1.4
        aa = np.linspace(0, 2 * PI, 40)
        g.append(Points(np.stack([-0.3 + r * np.cos(aa), np.full(40, 0.1), r * np.sin(aa)], 1), (200, 230, 255), 2))
    g += [L((1.8, 2.6, 0), "പരശുരാമന്റെ മഴു", lt=lt, d=0.3),
          L((-0.2, 1.2, 0), "കടലിൽ നിന്ന് കേരളം", 38, (255, 220, 120), lt=lt, d=4.0)]
    return g, {"stage": False}


@scene(0, 3)
def s03(lt, t):
    g = [terrain(t)]
    for k, z in enumerate((-0.9, 0.2, 1.0)):
        g.append(cloud().x(sc=1.1, p=(1.5 + 0.2 * math.sin(t * 0.5 + k), 2.4, z)))
        for q in range(10):
            x = 1.2 + (q % 5) * 0.15
            zz = z - 0.3 + (q // 5) * 0.3
            y = 2.2 - ((t * 2.5 + q * 0.37) % 1.4)
            g.append(Lines([(x, y, zz), (x - 0.03, y - 0.2, zz)], (150, 200, 255), 2))
    p = (t * 0.35) % 1
    g += xg(ship(0.45), r=(0, PI / 2, 0), p=(-1.9, 0.05, lerp(1.5, -1.5, p)))
    g += [L((1.6, 3.0, 0), "മഴ", lt=lt, d=0.5), L((-1.9, 0.9, 0), "വ്യാപാരം", lt=lt, d=1.2)]
    return g, {"stage": False}


# ============================================================ chapter 2
def cave(lt):
    return [sphere(1.0, 8, 6, DSTONE).x(sc=(1.3, 1.1, 0.9), p=(-1.6, 0.6, 0.6)),
            sphere(1.0, 8, 6, (110, 100, 92)).x(sc=(1.4, 1.2, 1.0), p=(1.6, 0.7, 0.5)),
            box(3.6, 2.6, 0.4, (88, 80, 74)).x(p=(0, 0, 0.6)).lay(0),
            frustum(3.8, 1.6, 2.6, 1.0, 0.6, (100, 92, 86), 2.6).x(p=(0, 0, 0.4))]


@scene(1, 0)
def s10(lt, t):
    g = cave(lt)
    f = E(lt, 1.0, 5.0)
    g += reveal_lines(STICKMAN, f, (235, 205, 150), 5, z=0.38, sc=1.1, off=(-0.6, 0.5))
    g += reveal_lines(DEER, f, (235, 205, 150), 5, z=0.38, sc=0.9, off=(0.3, 0.7))
    g += reveal_lines(SUN, f, (235, 205, 150), 5, z=0.38, sc=0.7, off=(1.1, 1.3))
    g += [L((0, 3.4, 0), "എടക്കൽ ഗുഹ — വയനാട്", 36, (255, 220, 150), lt=lt, d=0.5)]
    return g, {"pitch": 0.18, "dist": 7.8, "target": (0, 1.3, 0), "yaw": 0.15 * math.sin(t * 0.3), "spin": 0}


@scene(1, 1)
def s11(lt, t):
    g = [box(4.2, 3.0, 0.3, (92, 84, 78)).x(p=(0, 0, 0.3)).lay(0)]
    g += reveal_lines(STICKMAN, E(lt, 0.2, 2.0), (240, 210, 160), 6, z=0.14, sc=1.2, off=(-1.4, 0.7))
    g += reveal_lines(DEER, E(lt, 2.2, 2.0), (240, 210, 160), 6, z=0.14, sc=1.2, off=(0.0, 0.6))
    g += reveal_lines(SUN, E(lt, 4.2, 2.0), (240, 210, 160), 6, z=0.14, sc=1.0, off=(1.4, 1.2))
    g += [L((-1.4, 0.4, 0), "മനുഷ്യൻ", lt=lt, d=1.5), L((0.1, 0.4, 0), "മൃഗം", lt=lt, d=3.5),
          L((1.4, 0.6, 0), "ചിഹ്നം", lt=lt, d=5.5)]
    return g, {"pitch": 0.08, "dist": 6.6, "target": (0, 1.3, 0), "stage": False, "yaw": 0.12 * math.sin(t * 0.3), "spin": 0}


@scene(1, 2)
def s12(lt, t):
    g = [kudakkallu().x(sc=G(lt, 0.2), p=(-1.4, 0, 0.3)),
         thoppikkallu().x(sc=G(lt, 1.2), p=(0, 0, -0.6)),
         urn().x(sc=G(lt, 2.2), p=(1.4, 0, 0.3))]
    g += [L((-1.4, 1.5, 0.3), "കുടക്കല്ല്", lt=lt, d=0.6), L((0, 1.0, -0.6), "തൊപ്പിക്കല്ല്", lt=lt, d=1.6),
          L((1.4, 1.5, 0.3), "നന്നങ്ങാടി", lt=lt, d=2.6)]
    return g, {}


@scene(1, 3)
def s13(lt, t):
    g = [house(0.9, 0.9, 0.4, (150, 120, 80), (120, 100, 60)).x(sc=G(lt, 0.2), p=(-1.3, 0, -0.7)),
         house(0.8, 0.8, 0.35, (150, 120, 80), (120, 100, 60)).x(sc=G(lt, 0.5), p=(1.3, 0, -0.8)),
         cyl(0.35, 0.08, 10, (80, 60, 40)).x(p=(0, 0, 0.3))]
    g += flames((0, 0.08, 0.3), t, 6, 0.12, 1.4)
    for k in range(5):
        a = 2 * PI * k / 5 + 0.4
        g.append(person((140, 100, 70)).x(sc=G(lt, 0.8 + 0.2 * k), p=(0.95 * math.cos(a), 0, 0.3 + 0.95 * math.sin(a))))
    g.append(L((0, 1.5, 0.3), "പുരാതന മനുഷ്യവാസം", lt=lt, d=1.5))
    return g, {}


# ============================================================ chapter 3
@scene(2, 0)
def s20(lt, t):
    pillar = merge(cyl(0.22, 2.2, 14, (205, 185, 150), r2=0.18),
                   lathe([(0.18, 2.2), (0.32, 2.35), (0.25, 2.5), (0, 2.5)], 14, (205, 185, 150)),
                   sphere(0.22, 10, 6, GOLD).x(p=(0, 2.68, 0)))
    rock = merge(box(1.8, 1.4, 0.5, STONE))
    g = [pillar.x(sc=G(lt, 0.1), p=(-1.2, 0, 0)), rock.x(sc=G(lt, 0.6), p=(0.7, 0, 0.2))]
    g += reveal_lines(SCRIPT, E(lt, 1.2, 3.0), (60, 50, 40), 3, z=-0.06, sc=0.9, off=(0.7, 0.9))
    g += [L((-1.2, 3.1, 0), "അശോക ശാസനം", lt=lt, d=0.8),
          L((0.7, 1.75, 0), "'കേരളപുത്ര'", 42, (255, 220, 120), lt=lt, d=3.5)]
    return g, {}


@scene(2, 1)
def s21(lt, t):
    g = []
    for k in range(7):
        a = (k - 3) * 0.16 * E(lt, 0.5, 1.5)
        g.append(box(2.2, 0.03, 0.32, (214, 182, 110)).x(r=(0, a, 0), p=(0, 0.1 + k * 0.035, 0)))
    g.append(Lines([(-0.05, 0.05, 0), (-0.05, 0.4, 0)], (120, 60, 30), 3))
    g.append(crown().x(sc=1.3 * G(lt, 1.5), r=(0.15, t * 0.8, 0), p=(0, 1.3 + 0.08 * math.sin(t * 2), 0)))
    g += [L((0, 0.6, 1.0), "സംഘകൃതികൾ (താളിയോല)", lt=lt, d=0.8),
          L((0, 2.2, 0), "ചേര രാജാക്കന്മാർ", 36, (255, 220, 120), lt=lt, d=2.0)]
    return g, {}


@scene(2, 2)
def s22(lt, t):
    k = 0.42
    base = map_slab(SOUTH_INDIA, (180, 140, 90), 77.4, 12.0, k, 0.2)
    up = E(lt, 2.5, 1.5)
    kl = map_slab(KERALA, (int(lerp(180, 80, up)), int(lerp(140, 190, up)), int(lerp(90, 90, up))), 77.4, 12.0, k, 0.24)
    g = [base.x(sc=G(lt, 0, 0.8), p=(0, 0, 0)), kl.x(p=(0, up * 0.5, 0))]
    g += [L((0.8, 0.5, 0.6), "തമിഴകം", 38, lt=lt, d=0.8),
          L((-1.4, 1.2, -0.2), "മലയാളം", 40, (150, 240, 150), lt=lt, d=3.2)]
    return g, {"yaw_add": 0.0}


@scene(2, 3)
def s23(lt, t):
    g = [sea(t, 2.5, 18).lay(0), box(1.4, 0.25, 0.9, WOOD).x(p=(1.4, 0, 0)), gate().x(sc=G(lt, 0.2), p=(0.3, 0, 0), r=(0, PI / 2, 0))]
    for k in range(3):
        p = ((lt * 0.25 + k / 3) % 1)
        s = 0.4 * (1 - 0.3 * p)
        g += xg(ship(s), r=(0, PI, 0), p=(lerp(0.5, -2.3, p), 0.05, (k - 1) * 0.6))
    g += [L((0.3, 2.3, 0), "ചേര തുറമുഖങ്ങൾ", lt=lt, d=0.6), L((-1.6, 1.2, 0), "ലോകവ്യാപാരം", 34, (255, 220, 120), lt=lt, d=1.6)]
    return g, {"stage": False}


# ============================================================ chapter 4
@scene(3, 0)
def s30(lt, t):
    tilt = 0.25 * math.cos(lt * 1.2) * math.exp(-lt * 0.25)
    beam = box(2.6, 0.08, 0.1, GOLD).x(r=(0, 0, tilt), p=(0, 1.9, 0))
    g = [cyl(0.4, 0.1, 16, WOOD), cyl(0.06, 1.95, 8, GOLD), beam]
    for side, sgn in ((-1, -1), (1, 1)):
        x = 1.2 * sgn
        y = 1.9 + 1.2 * sgn * math.sin(tilt) - 0.9
        g.append(cyl(0.45, 0.06, 16, GOLD).x(p=(x, y, 0)))
        g.append(Lines([(x - 0.4, y, 0), (x, y + 0.9, 0), (x + 0.4, y, 0)], GOLD, 2))
        if sgn < 0:
            rng = np.random.default_rng(3)
            n = int(60 * E(lt, 0.3, 3.0))
            pts = np.stack([x + rng.uniform(-0.3, 0.3, 60), y + 0.06 + rng.uniform(0, 0.25, 60), rng.uniform(-0.3, 0.3, 60)], 1)[:n]
            g.append(Points(pts, (30, 26, 24), 5))
        else:
            for c in range(int(8 * E(lt, 1.0, 3.0))):
                g.append(coin().x(sc=0.8, p=(x, y + 0.06 + c * 0.05, 0)))
    g += [L((-1.2, 0.5, 0), "കുരുമുളക്", lt=lt, d=0.8), L((1.2, 0.5, 0), "സ്വർണം", lt=lt, d=1.5),
          L((0, 2.7, 0), "കറുത്ത പൊന്ന്", 44, (255, 220, 120), lt=lt, d=3.0)]
    return g, {}


@scene(3, 1)
def s31(lt, t):
    g = [sea(t, 2.6, 18).lay(0), house(0.8, 0.7, 0.4).x(sc=0.8, p=(0, 0.05, 0)), box(0.8, 0.12, 0.8, WOOD).x(p=(0, 0, 0))]
    names = [("റോമൻ", (220, 60, 60), 0), ("ഗ്രീക്ക്", (90, 140, 230), PI / 2), ("അറബ്", (240, 240, 240), PI), ("ചൈനീസ്", (240, 190, 60), 3 * PI / 2)]
    for k, (nm, col, a) in enumerate(names):
        p = 1 - E(lt, 0.2 * k, 6.0) * 0.4
        pos = (2.3 * p * math.cos(a), 0.05, 2.3 * p * math.sin(a))
        g += xg(ship(0.4, col), r=(0, -a + PI, 0), p=pos)
        g.append(L((pos[0], 1.1, pos[2]), nm, 30, col, lt=lt, d=0.5 + 0.3 * k))
    g.append(L((0, 1.3, 0), "മുസിരിസ്", 40, (255, 220, 120), lt=lt, d=0.3))
    return g, {"stage": False, "pitch": 0.75, "dist": 7.0}


@scene(3, 2)
def s32(lt, t):
    g = [box(4.0, 0.5, 3.0, (120, 85, 55)).x(p=(0, -0.5, 0)).lay(0), box(1.4, 0.02, 1.2, (60, 40, 28)).x(p=(0, 0.0, 0)).lay(0)]
    for x in np.linspace(-2, 2, 6):
        g.append(Lines([(x, 0.01, -1.5), (x, 0.01, 1.5)], (200, 180, 120), 1))
    for z in np.linspace(-1.5, 1.5, 5):
        g.append(Lines([(-2, 0.01, z), (2, 0.01, z)], (200, 180, 120), 1))
    up = E(lt, 0.8, 3.0)
    g.append(amphora().x(sc=1.2, r=(0.25 * (1 - up), t * 0.2, 0), p=(0, lerp(-1.4, 0.05, up), 0)))
    rng = np.random.default_rng(5)
    for k in range(6):
        g.append(box(0.25, 0.04, 0.18, (190, 105, 66)).x(r=(0, rng.uniform(0, 3), 0.2), p=(rng.uniform(-1.5, 1.5), 0.02, rng.uniform(-1.2, 1.2))))
    g += [L((0, 2.0, 0), "റോമൻ ആംഫോറ", 38, (255, 220, 120), lt=lt, d=2.5), L((-1.5, 0.4, -1.2), "പട്ടണം ഖനനം", lt=lt, d=0.4)]
    return g, {"stage": False}


@scene(3, 3)
def s33(lt, t):
    g = [globe(math.radians(55 + lt * 3))]
    spin = math.radians(55 + lt * 3)
    dests = [((41.9, 12.5), "റോം"), ((21, 39), "അറേബ്യ"), ((31, 121), "ചൈന"), ((51, 0), "യൂറോപ്പ്")]
    src = (10.2, 76.2)
    cols = [(255, 200, 80), (200, 120, 60), (255, 230, 150), (240, 160, 90)]
    for k, (d, nm) in enumerate(dests):
        P = gpath([src, ((src[0] + d[0]) / 2 + 12, (src[1] + d[1]) / 2), d], 16, 1.03)
        m = max(2, int(len(P) * E(lt, 0.5 + 0.6 * k, 2.0)))
        PP = rot(P[:m] * 1.8, 0, spin, 0) + np.array([0, 1.5, 0])
        g.append(Lines(PP, cols[k], 4))
        g.append(Points(PP[-1:], (255, 255, 255), 5))
    for k, nm in enumerate(["ഏലം", "കറുവാപ്പട്ട", "ഇഞ്ചി"]):
        a = t * 0.5 + k * 2.1
        g.append(L((2.4 * math.cos(a), 1.5 + 0.9 * math.sin(a * 0.7), 2.4 * math.sin(a)), nm, 34, cols[k], lt=lt, d=1 + 0.5 * k))
    return g, {"stage": False, "pitch": 0.2, "target": (0, 1.5, 0), "dist": 7.6}


# ============================================================ chapter 5
@scene(4, 0)
def s40(lt, t):
    g = [beach(t)]
    p = E(lt, 0, 5.0)
    x = lerp(-2.4, -0.2, p)
    g += xg(ship(0.55), p=(x, 0.03, 0))
    cols = [(255, 230, 140), (160, 220, 255), (200, 255, 200)]
    for k in range(3):
        a = t * 1.2 + k * 2.1
        g.append(Points([(x + 0.3 * math.cos(a), 1.4 + 0.15 * math.sin(a * 2), 0.3 * math.sin(a))], cols[k], 9))
    g += [palm().x(p=(1.3, 0.25, -0.6)), palm().x(sc=0.9, p=(1.8, 0.35, 0.6))]
    g.append(L((x, 2.0, 0), "പുതിയ വിശ്വാസങ്ങൾ", lt=lt, d=1.0))
    return g, {"stage": False}


@scene(4, 1)
def s41(lt, t):
    g = [church().x(sc=G(lt, 0.2, 0.9), r=(0, 0.6, 0)), palm().x(p=(-1.6, 0, 0.5)), palm().x(sc=0.85, p=(1.6, 0, -0.6))]
    g += [L((0, 2.8, 0), "ക്രി.വ. 52 — കൊടുങ്ങല്ലൂർ", 36, (255, 220, 120), lt=lt, d=0.8),
          L((-1.2, 0.3, -1.4), "തോമാശ്ലീഹ (പാരമ്പര്യം)", 30, lt=lt, d=1.6)]
    return g, {}


@scene(4, 2)
def s42(lt, t):
    g = [masjid().x(sc=G(lt, 0.2, 0.9), r=(0, 0.5, 0)), palm().x(p=(-1.7, 0, -0.4)), palm().x(sc=0.9, p=(1.7, 0, 0.5))]
    g += lamp_pair(lt)
    g.append(L((0, 2.4, 0), "ചേരമാൻ ജുമാ മസ്ജിദ്", 36, (255, 220, 120), lt=lt, d=0.8))
    return g, {}


def lamp_pair(lt):
    return [lamp(0.7).x(sc=G(lt, 1.0), p=(-0.9, 0, -1.2)), lamp(0.7).x(sc=G(lt, 1.2), p=(0.9, 0, -1.2))]


@scene(4, 3)
def s43(lt, t):
    g = [synagogue().x(sc=G(lt, 0.2, 0.9), p=(0, 0, 0.2)),
         church().x(sc=0.55 * G(lt, 2.0), r=(0, 0.5, 0), p=(-1.65, 0, -0.6)),
         masjid().x(sc=0.55 * G(lt, 2.4), r=(0, -0.4, 0), p=(1.65, 0, -0.6))]
    a = np.linspace(0, 2 * PI, 60)
    rr = 2.2 * E(lt, 3.0, 1.5)
    g.append(Lines(np.stack([rr * np.cos(a), np.full(60, 0.05), rr * np.sin(a)], 1), (255, 220, 120), 3))
    g += [L((0, 2.8, 0.2), "പരദേശി സിനഗോഗ് — കൊച്ചി", 34, (255, 220, 120), lt=lt, d=0.8),
          L((0, 0.3, -2.0), "സഹവർത്തിത്വം", 36, lt=lt, d=3.2)]
    return g, {}


# ============================================================ chapter 6
@scene(5, 0)
def s50(lt, t):
    g = [house(1.8, 1.3, 0.7, WALL, TERRA, 2).x(sc=G(lt, 0.2, 0.9), p=(0, 0, 0.1))]
    for (x, z, w, d) in ((0, -1.6, 3.4, 0.15), (-1.7, 0, 0.15, 3.2), (1.7, 0, 0.15, 3.2)):
        g.append(box(w, 0.35 * E(lt, 0.8, 1.0) + 0.001, d, LATERITE).x(p=(x, 0, z)))
    g.append(crown().x(sc=1.2 * G(lt, 1.6), r=(0.2, t * 0.7, 0), p=(0, 2.4 + 0.08 * math.sin(t * 2), 0)))
    g += [L((0, 3.2, 0), "കുലശേഖര പെരുമാക്കൾ", 34, (255, 220, 120), lt=lt, d=2.0),
          L((0, 0.3, -2.0), "മഹോദയപുരം", 36, lt=lt, d=0.8)]
    return g, {}


@scene(5, 1)
def s51(lt, t):
    g = []
    for k in range(5):
        a = (k - 2) * 0.28 * E(lt, 0.6, 1.6)
        g.append(box(1.6, 0.6, 0.03, COPPER).x(r=(0, a, 0), p=(0, 0.6 + k * 0.01, k * 0.04)))
    g.append(torus(0.12, 0.025, 12, 6, GOLD).x(r=(0, 0, PI / 2), p=(-0.75, 0.9, 0.1)))
    g += reveal_lines(SCRIPT, E(lt, 2.2, 3.0), (90, 40, 20), 2, z=-0.03, sc=0.75, off=(0.05, 0.95))
    g += [L((0, 1.8, 0), "തരിസാപ്പള്ളി ചെപ്പേടുകൾ", 36, (255, 200, 140), lt=lt, d=0.8),
          L((0, 0.2, -1.2), "ക്രി.വ. 849", 40, lt=lt, d=1.8)]
    return g, {"target": (0, 0.8, 0), "dist": 6.2, "pitch": 0.25}


@scene(5, 2)
def s52(lt, t):
    g = [temple_round().x(sc=G(lt, 0.2), p=(0, 0, -0.4)),
         lamp(1.0).x(sc=G(lt, 1.2), p=(-1.5, 0, 0.6)),
         book_open().x(sc=G(lt, 2.0), r=(-0.3, 0.3, 0), p=(1.5, 0.3, 0.6))]
    g += flames((-1.5, 0.84, 0.6), t, 5, 0.27, 0.6)
    g += [L((0, 2.1, -0.4), "ക്ഷേത്രം", lt=lt, d=0.8), L((-1.5, 1.4, 0.6), "കല", lt=lt, d=1.6),
          L((1.5, 1.2, 0.6), "വിദ്യ", lt=lt, d=2.4)]
    return g, {}


@scene(5, 3)
def s53(lt, t):
    sp = E(lt, 1.0, 2.5)
    bands = [(11.9, 13.0), (11.0, 11.9), (10.1, 11.0), (9.2, 10.1), (8.0, 9.2)]
    cols = [(200, 120, 80), (110, 170, 90), (90, 140, 200), (200, 170, 70), (170, 100, 170)]
    g = []
    for k, ((lo, hi), c) in enumerate(zip(bands, cols)):
        m = kerala_part(lo, hi, c if sp > 0.05 else (120, 170, 110))
        if m is None:
            continue
        off = (k - 2) * 0.35 * sp
        g.append(m.x(p=(0.3, 0, -off)))
        cz = ((lo + hi) / 2 - KL[1]) * KL[2] - off
        g += [o.x(sc=0.35 * G(lt, 1.8 + 0.2 * k), p=(0.3 + ((76.2 - KL[0]) * KL[2]), 0.22, cz)) for o in flag(lambda u, v, c=c: c, t)]
    g.append(L((-1.6, 1.4, 0), "നാട്ടുരാജ്യങ്ങൾ", 36, (255, 220, 120), lt=lt, d=2.5))
    return g, {"yaw_add": -0.5}


# ============================================================ chapter 7
@scene(6, 0)
def s60(lt, t):
    k = 0.11
    g = [map_slab(INDIA, (170, 130, 90), 80.5, 21.0, k, 0.18)]
    src = map_pt(76.4, 10.2, 80.5, 21.0, k, 0.2)
    g.append(Points([src], (255, 255, 255), 9))
    for j, (lo, la, nm) in enumerate([(75.3, 13.4, "ശൃംഗേരി"), (69.0, 22.2, "ദ്വാരക"), (79.5, 30.7, "ബദരി"), (85.8, 19.8, "പുരി")]):
        dst = map_pt(lo, la, 80.5, 21.0, k, 0.2)
        f = E(lt, 0.8 + 0.5 * j, 1.5)
        pts = [src + (dst - src) * q + np.array([0, 0.8 * math.sin(PI * q), 0]) for q in np.linspace(0, f, 20)]
        g.append(Lines(pts, (255, 210, 120), 3))
        if f > 0.99:
            g.append(cyl(0.08, 0.6 * G(lt, 2.3 + 0.5 * j), 8, GOLD).x(p=dst))
            g.append(L(dst + np.array([0, 0.85, 0]), nm, 28, lt=lt, d=2.4 + 0.5 * j))
    g += [L(src + np.array([0, 0.5, 0]), "കാലടി", 34, (255, 220, 120), lt=lt, d=0.4),
          L((0, 2.4, 0), "അദ്വൈതം", 40, lt=lt, d=4.5)]
    return g, {"pitch": 0.75, "dist": 7.2, "target": (0, 0.2, 0)}


@scene(6, 1)
def s61(lt, t):
    g = []
    letters = ["അ", "ക", "മ", "ല", "ള"]
    for k, ch in enumerate(letters):
        x = (k - 2) * 0.85
        flip = E(lt, 0.8 + 0.5 * k, 0.8)
        g.append(box(0.7, 0.7, 0.12, (60, 70, 90) if flip < 0.5 else (230, 220, 190)).x(r=(0, PI * flip, 0), p=(x, 0.6, 0)))
        if flip > 0.55:
            g.append(Label((x, 0.95, -0.1), ch, (60, 30, 20), 56, 1.0))
    g += [L((0, 2.0, 0), "ഗ്രന്ഥലിപിയിൽ നിന്ന് മലയാള ലിപി", 36, (255, 220, 120), lt=lt, d=0.3)]
    return g, {"pitch": 0.25}


@scene(6, 2)
def s62(lt, t):
    g = [frustum(0.6, 0.5, 0.2, 0.2, 0.5, WOOD).x(sc=G(lt, 0.1)),
         book_open((120, 30, 30)).x(sc=G(lt, 0.4), r=(-0.5, 0, 0), p=(0, 0.6, 0))]
    py = 1.35 + 0.05 * math.sin(t * 3)
    s = G(lt, 1.3)
    parrot = merge(sphere(0.2, 8, 6, (60, 190, 80)).x(sc=(1.3, 1, 1)), sphere(0.13, 8, 5, (70, 210, 90)).x(p=(0.22, 0.15, 0)),
                   cyl(0.05, 0.12, 6, (230, 60, 50), r2=0).x(r=(0, 0, -PI / 2), p=(0.33, 0.15, 0)),
                   box(0.35, 0.04, 0.1, (40, 150, 70)).x(r=(0, 0, 0.4), p=(-0.35, -0.08, 0)))
    g.append(parrot.x(sc=s, r=(0, -0.6 + 0.2 * math.sin(t), 0), p=(0.2, py, 0)))
    g += [L((0, 2.2, 0), "തുഞ്ചത്ത് എഴുത്തച്ഛൻ", 36, (255, 220, 120), lt=lt, d=0.8),
          L((1.2, 1.0, 0), "കിളിപ്പാട്ട്", 30, lt=lt, d=1.8)]
    return g, {}


@scene(6, 3)
def s63(lt, t):
    g = [lamp(1.3).x(sc=G(lt, 0.1), p=(0, 0, 0.5))]
    g += flames((0, 1.09, 0.5), t, 5, 0.29, 0.7)
    head = merge(sphere(0.32, 10, 7, (60, 160, 80)),
                 cyl(0.62, 0.08, 20, GOLD).x(r=(PI / 2 - 0.2, 0, 0), p=(0, 0.25, 0.15)),
                 cyl(0.48, 0.09, 20, (200, 40, 40)).x(r=(PI / 2 - 0.2, 0, 0), p=(0, 0.25, 0.12)))
    g.append(head.x(sc=G(lt, 0.8), r=(0, 0.3 * math.sin(t * 0.8), 0), p=(-1.3, 1.1, -0.4)))
    theyyam = merge(sphere(0.3, 10, 7, (220, 120, 40)),
                    cyl(0.9, 0.06, 24, (210, 40, 30)).x(r=(PI / 2, 0, 0), p=(0, 0.6, 0.2)),
                    cyl(0.7, 0.07, 24, (240, 200, 80)).x(r=(PI / 2, 0, 0), p=(0, 0.6, 0.17)))
    g.append(theyyam.x(sc=G(lt, 1.6), r=(0, -0.3 * math.sin(t * 0.7), 0), p=(1.35, 1.0, -0.4)))
    g += [L((-1.3, 2.0, -0.4), "കഥകളി", 34, lt=lt, d=1.0), L((1.35, 2.25, -0.4), "തെയ്യം", 34, lt=lt, d=1.8),
          L((0, 0.3, 1.6), "കൂടിയാട്ടം", 32, (255, 220, 120), lt=lt, d=2.6)]
    return g, {}


# ============================================================ chapter 8
@scene(7, 0)
def s70(lt, t):
    g = [sea(t, 2.6, 18).lay(0), box(2.4, 0.2, 2.6, SAND).x(p=(1.3, 0, 0)).lay(0)]
    for k, z in enumerate((-0.9, 0, 0.9)):
        g.append(house(0.6, 0.6, 0.4).x(sc=G(lt, 0.2 * k), p=(1.6, 0.2, z)))
    for k in range(2):
        p = (t * 0.08 + k * 0.5) % 1
        g += xg(ship(0.4), r=(0, PI / 2, 0), p=(-1.0 - 0.7 * k, 0.03, lerp(1.8, -1.8, p)))
    g.append(crown().x(sc=1.1 * G(lt, 0.9), r=(0.2, t, 0), p=(1.6, 1.8, 0)))
    for k in range(int(6 * E(lt, 1.5, 3))):
        g.append(coin().x(r=(PI / 2, t + k, 0), p=(0.4, 0.5 + ((t * 0.6 + k * 0.3) % 1.5), (k - 3) * 0.2)))
    g += [L((1.6, 2.6, 0), "സാമൂതിരി — കോഴിക്കോട്", 34, (255, 220, 120), lt=lt, d=0.6)]
    return g, {"stage": False}


@scene(7, 1)
def s71(lt, t):
    g = [beach(t), palm().x(p=(1.5, 0.35, -0.8)), palm().x(sc=0.9, p=(2.0, 0.45, 0.7))]
    p = E(lt, 0, 5.5)
    g += xg(ship(0.75, cross=(210, 30, 30)), p=(lerp(-2.6, -0.1, p), 0.03, 0), r=(0, 0.05 * math.sin(t), 0))
    g += [L((-0.2, 1.8, 0), "വാസ്കോ ഡ ഗാമ", 34, lt=lt, d=1.0),
          L((1.4, 0.9, 0), "കാപ്പാട് — 20 മെയ് 1498", 34, (255, 220, 120), lt=lt, d=3.5)]
    return g, {"stage": False}


@scene(7, 2)
def s72(lt, t):
    spin = math.radians(lerp(10, 45, E(lt, 0, 7)))
    g = [globe(spin)]
    route = [(38.7, -9.1), (30, -15), (15, -20), (0, -10), (-15, 8), (-35, 18), (-30, 35), (-15, 42),
             (-4, 40), (5, 55), (11.3, 75.7)]
    P = gpath(route, 10, 1.02)
    m = max(2, int(len(P) * E(lt, 0.5, 6.0)))
    PP = rot(P[:m] * 1.8, 0, spin, 0) + np.array([0, 1.5, 0])
    g += [Lines(PP, (255, 210, 90), 4), Points(PP[-1:], (255, 255, 255), 7)]
    for (la, lo), nm, d in (((38.7, -9.1), "ലിസ്ബൺ", 0.3), ((-35, 18), "ഗുഡ് ഹോപ്പ്", 3.0), ((11.3, 75.7), "കോഴിക്കോട്", 6.2)):
        q = rot(ll(la, lo, 1.12)[None] * 1.8, 0, spin, 0)[0] + np.array([0, 1.5, 0])
        g.append(L(q, nm, 30, (255, 230, 160), lt=lt, d=d))
    return g, {"stage": False, "pitch": 0.15, "target": (0, 1.4, 0), "dist": 7.4, "spin": 0}


@scene(7, 3)
def s73(lt, t):
    g = [sea(t, 2.6, 18).lay(0)]
    g += xg(ship(0.85, cross=(210, 30, 30)), r=(0, 0.3, 0.05 * math.sin(t)), p=(0, 0.03, 0))
    for k in range(4):
        a = t * 0.5 + k * PI / 2
        g.append(boat().x(sc=0.8, r=(0, -a - PI / 2, 0), p=(1.9 * math.cos(a), 0.03, 1.6 * math.sin(a))))
        if (t * 1.5 + k) % 2 < 0.25:
            g.append(Points([(1.9 * math.cos(a) * 0.7, 0.6, 1.6 * math.sin(a) * 0.7)], (255, 160, 60), 14))
    g += [L((0, 2.2, 0), "കുഞ്ഞാലി മരയ്ക്കാർമാർ", 36, (255, 220, 120), lt=lt, d=0.8)]
    return g, {"stage": False}


# ============================================================ chapter 9
@scene(8, 0)
def s80(lt, t):
    up = E(lt, 0.2, 2.5)
    g = [fort().x(sc=(1, max(up, 0.01), 1))]
    if up > 0.95:
        g += xg(flag(f_portugal, t), sc=G(lt, 2.7), p=(1.1, 0.85, -1.1))
    g += [L((0, 2.6, 0), "മാനുവൽ കോട്ട — 1503", 36, (255, 220, 120), lt=lt, d=1.0),
          L((0, 0.3, -1.9), "കൊച്ചി", 32, lt=lt, d=1.8)]
    return g, {}


@scene(8, 1)
def s81(lt, t):
    sw = E(lt, 1.0, 2.5)
    g = [fort()]
    g += xg(flag(f_portugal, t), sc=1 - sw + 0.001, p=(1.1, 0.85, -1.1))
    g += xg(flag(f_dutch, t), sc=sw + 0.001, p=(1.1, 0.85, -1.1))
    g += [L((0, 2.7, 0), "1663 — ഡച്ചുകാർ", 38, (255, 220, 120), lt=lt, d=2.5)]
    return g, {}


@scene(8, 2)
def s82(lt, t):
    g = [sea(t, 2.6, 18).lay(0), box(1.8, 0.3, 5.2, SAND).x(p=(1.7, 0, 0)).lay(0)]
    sink = E(lt, 3.0, 4.0)
    g += xg(ship(0.75, (230, 230, 230)), r=(0.5 * sink, 0, 0.35 * sink), p=(-1.3, 0.03 - 0.9 * sink, 0))
    for k, z in enumerate((-0.8, 0.0, 0.8)):
        g.append(cannon().x(sc=0.9, r=(0, PI, 0), p=(1.4, 0.3, z)))
        ph = (lt * 0.8 + k * 0.33) % 1
        if lt > 0.5:
            x = lerp(1.0, -1.2, ph)
            g.append(Points([(x, 0.6 + 1.2 * math.sin(PI * ph), z * (1 - ph))], (40, 40, 40), 6))
            if ph < 0.12:
                g.append(Points([(1.0, 0.55, z)], (255, 180, 60), 16))
    g += xg(flag(f_trav, t), sc=0.8, p=(2.2, 0.3, 0))
    g += [L((0, 2.5, 0), "കുളച്ചൽ യുദ്ധം — 1741", 36, (255, 220, 120), lt=lt, d=0.5)]
    return g, {"stage": False}


@scene(8, 3)
def s83(lt, t):
    g = [sword().x(sc=G(lt, 0.2), r=(0, 0, 0.6), p=(-0.3, 0.5, 0)), sword().x(sc=G(lt, 0.4), r=(0, 0, -0.6), p=(0.3, 0.5, 0)),
         cyl(0.6, 0.08, 20, (200, 40, 40)).x(sc=G(lt, 0.8), r=(PI / 2, 0, 0), p=(0, 0.9, -0.2)),
         sphere(0.12, 8, 6, GOLD).x(sc=G(lt, 0.8), p=(0, 0.9, -0.28))]
    g += xg(flag(f_trav, t), sc=G(lt, 1.4), p=(-1.8, 0, 0.3))
    g.append(crown().x(sc=G(lt, 1.8), r=(0.2, t, 0), p=(1.5, 1.0 + 0.1 * math.sin(t * 2), 0)))
    g += [L((0, 2.4, 0), "മാർത്താണ്ഡവർമ്മയുടെ വിജയം", 36, (255, 220, 120), lt=lt, d=1.0)]
    return g, {}


# ============================================================ chapter 10
@scene(9, 0)
def s90(lt, t):
    g = []
    for k in range(9):
        r, c = divmod(k, 3)
        g.append(box(0.9, 0.15, 0.9, LATERITE).x(sc=G(lt, 0.1 * k, 0.4), p=((c - 1) * 0.92, 0, (r - 1) * 0.92)))
    g.append(house(2.2, 2.0, 0.8, WALL, TERRA, 2).x(sc=G(lt, 1.3, 0.9), p=(0, 0.15, 0)))
    g += [L((0, 3.0, 0), "ആധുനിക തിരുവിതാംകൂർ", 36, (255, 220, 120), lt=lt, d=1.8),
          L((0, 0.4, -2.0), "മാർത്താണ്ഡവർമ്മ", 32, lt=lt, d=0.6)]
    return g, {}


def kerala_three(lt, hl=None, sep=0.0):
    parts = [("മലബാർ", 10.6, 13.0, (200, 120, 80)), ("കൊച്ചി", 9.9, 10.6, (90, 150, 210)), ("തിരുവിതാംകൂർ", 8.0, 9.9, (200, 170, 70))]
    g = []
    for k, (nm, lo, hi, c) in enumerate(parts):
        if hl is not None and k != hl:
            c = (90, 90, 90)
        off = (k - 1) * sep
        g.append(kerala_part(lo, hi, c).x(p=(0, 0, -off)))
    return g, parts


@scene(9, 1)
def s91(lt, t):
    g, parts = kerala_three(lt, hl=0)
    for k in range(5):
        p = (lt * 0.3 + k * 0.2) % 1
        start = np.array([1.8, 0.4, 2.0 + 0.2 * k])
        end = np.array([0.2, 0.4, 1.2 + 0.1 * k])
        pos = start + (end - start) * p
        g.append(cyl(0.12, 0.4, 6, (220, 60, 50), r2=0).x(r=(0, 0, 0), p=pos))
    g += [L((1.8, 1.2, 2.2), "ഹൈദരലി / ടിപ്പു", 32, (255, 150, 120), lt=lt, d=0.6),
          L((-0.6, 0.8, 1.2), "മലബാർ", 34, lt=lt, d=1.2)]
    return g, {"pitch": 0.7, "yaw_add": -0.4}


@scene(9, 2)
def s92(lt, t):
    g = []
    rng = np.random.default_rng(9)
    for k in range(14):
        g.append(tree().x(sc=G(lt, 0.05 * k) * rng.uniform(0.8, 1.3), p=(rng.uniform(-2, 2), 0, rng.uniform(-1.6, 0.6))))
    g += xg(flag(f_uk, t, nx=16, ny=10), sc=G(lt, 0.8), p=(-1.9, 0, 1.0))
    g.append(person((240, 240, 240)).x(sc=1.4 * G(lt, 1.8), p=(0.8, 0, 1.0)))
    g += [L((-1.5, 2.3, 1.0), "1792 — ബ്രിട്ടീഷ് മലബാർ", 32, lt=lt, d=1.0),
          L((0.8, 1.4, 1.0), "പഴശ്ശിരാജ", 36, (255, 220, 120), lt=lt, d=2.2)]
    return g, {}


@scene(9, 3)
def s93(lt, t):
    g = [house(1.2, 1.0, 0.5, WALL, TERRA, 2).x(sc=G(lt, 0.2), p=(-1.2, 0, 0.2)),
         house(1.0, 0.9, 0.45, WALL, (150, 70, 45), 2).x(sc=G(lt, 0.4), p=(1.2, 0, 0.2)),
         crown((210, 210, 220)).x(sc=1.6 * G(lt, 1.2), r=(0.2, t * 0.5, 0), p=(0, 2.3 + 0.1 * math.sin(t * 1.5), 0))]
    g += xg(flag(f_uk, t, nx=16, ny=10), sc=0.7 * G(lt, 1.6), p=(0, 0, -1.4))
    g += [L((-1.2, 1.7, 0.2), "തിരുവിതാംകൂർ", 30, lt=lt, d=0.6), L((1.2, 1.6, 0.2), "കൊച്ചി", 30, lt=lt, d=0.8),
          L((0, 3.2, 0), "ബ്രിട്ടീഷ് മേൽക്കോയ്മ", 34, (255, 220, 120), lt=lt, d=1.6)]
    return g, {}


# ============================================================ chapter 11
@scene(10, 0)
def s100(lt, t):
    m = E(lt, 2.5, 2.5)
    g = []
    cols = [(255, 120, 90), (120, 200, 255), (255, 220, 120)]
    names = ["ജാതി", "മതം", "ദൈവം"]
    for k in range(3):
        a = t * 0.8 + k * 2 * PI / 3
        r = 1.5 * (1 - m)
        pos = (r * math.cos(a), 1.2, r * math.sin(a))
        g.append(sphere(0.45, 12, 8, cols[k]).x(sc=G(lt, 0.2 * k) * (1 - 0.6 * m), p=pos))
        if m < 0.6:
            g.append(L((pos[0], 1.9, pos[2]), "ഒരു " + names[k], 32, cols[k], lt=lt, d=0.4 + 0.3 * k))
    if m > 0.3:
        g.append(sphere(0.75, 16, 10, (255, 245, 220)).x(sc=G(lt, 3.4), p=(0, 1.2, 0)))
        g.append(L((0, 2.3, 0), "മനുഷ്യന്", 40, (255, 220, 120), lt=lt, d=4.0))
    return g, {}


@scene(10, 1)
def s101(lt, t):
    def fy(X, Z):
        return 0.03 * np.sin(X * 5 - t * 3)
    river = grid(fy, lambda Y, X, Z: (60, 130, 210) if abs(Z) < 0.9 else (70, 150, 70), -2.5, 2.5, -2.0, 2.0, 22, 16)
    drop = E(lt, 1.0, 1.5)
    g = [river, sphere(0.9, 8, 5, DSTONE).x(sc=(1.2, 0.35, 1.0)), linga().x(p=(0, lerp(2.5, 0.25, drop), 0))]
    if drop > 0.99:
        a = np.linspace(0, 2 * PI, 40)
        rr = 0.6 + 0.4 * ((lt - 2.5) % 1.5)
        g.append(Lines(np.stack([rr * np.cos(a), np.full(40, 0.35), rr * np.sin(a)], 1), (255, 220, 120), 3))
    g += [L((0, 1.8, 0), "അരുവിപ്പുറം പ്രതിഷ്ഠ — 1888", 36, (255, 220, 120), lt=lt, d=1.2),
          L((0, 0.6, -1.8), "ജാതിവ്യവസ്ഥയ്ക്കെതിരെ", 30, lt=lt, d=2.5)]
    return g, {"stage": False}


@scene(10, 2)
def s102(lt, t):
    g = [box(5.0, 0.05, 1.0, (90, 85, 80)).x(p=(0, 0, 0.3)).lay(0)]
    p = E(lt, 0, 7.0)
    x = lerp(-2.0, 1.2, p)
    cart = merge(box(0.9, 0.35, 0.6, WOOD, 0.35), frustum(1.0, 0.7, 0.8, 0.3, 0.3, (200, 190, 150), 0.7),
                 cyl(0.25, 0.05, 12, (80, 50, 30)).x(r=(PI / 2, 0, 0), p=(0, 0.25, 0.33)),
                 cyl(0.25, 0.05, 12, (80, 50, 30)).x(r=(PI / 2, 0, 0), p=(0, 0.25, -0.38)))
    bull = merge(box(0.55, 0.3, 0.25, (230, 225, 215), 0.3), box(0.2, 0.2, 0.18, (230, 225, 215), 0.5).x(p=(0.35, 0, 0)),
                 box(0.05, 0.3, 0.05, (230, 225, 215)).x(p=(-0.2, 0, 0.08)), box(0.05, 0.3, 0.05, (230, 225, 215)).x(p=(0.2, 0, -0.08)),
                 cyl(0.03, 0.15, 4, (60, 50, 40), r2=0).x(p=(0.4, 0.7, 0.07)), cyl(0.03, 0.15, 4, (60, 50, 40), r2=0).x(p=(0.4, 0.7, -0.07)))
    g += [cart.x(p=(x, walk_y(t) * 0.5, 0.3)), bull.x(p=(x + 0.95, walk_y(t), 0.15)), bull.x(p=(x + 0.95, walk_y(t, 1), 0.47))]
    g.append(person((240, 240, 240)).x(p=(x, 0.7, 0.3)))
    g += crowd(5, t, lt, center=(0, 0, -1.2), spread=1.5, seed=4)
    g += [L((0, 2.3, 0), "അയ്യങ്കാളി — വില്ലുവണ്ടി യാത്ര", 34, (255, 220, 120), lt=lt, d=0.6),
          L((0, 0.2, -2.3), "ചട്ടമ്പിസ്വാമികൾ, വാഗ്ഭടാനന്ദൻ", 28, lt=lt, d=2.0)]
    return g, {}


@scene(10, 3)
def s103(lt, t):
    op = E(lt, 2.0, 2.0)
    g = [gate().x(p=(0, 0, -0.4)), temple_round().x(sc=0.7, p=(0, 0, -1.8)),
         box(0.7, 1.2, 0.06, WOOD).x(r=(0, -1.4 * op, 0), p=(-0.6, 0, -0.4)),
         box(0.7, 1.2, 0.06, WOOD).x(r=(0, 1.4 * op, 0), p=(0.6, 0, -0.4))]
    for k in range(6):
        p = clamp((lt - 3.0 - k * 0.4) / 4.0)
        z = lerp(2.0, -1.2, p)
        g.append(person([(70, 110, 170), (200, 200, 200), (180, 80, 60)][k % 3]).x(p=((k % 2 - 0.5) * 0.4, walk_y(t, k), z + k * 0.25)))
    g += [L((0, 3.3, 0), "1924 വൈക്കം സത്യാഗ്രഹം", 30, lt=lt, d=0.6),
          L((0, 2.6, 0), "1936 ക്ഷേത്രപ്രവേശനം", 30, (255, 220, 120), lt=lt, d=2.4)]
    return g, {}


# ============================================================ chapter 12
@scene(11, 0)
def s110(lt, t):
    g = crowd(12, t, lt, center=(0, 0, 0.2), spread=1.8, seed=11, torches=True)
    rng = np.random.default_rng(int(t * 10))
    g.append(Points(np.stack([rng.uniform(-2, 2, 25), rng.uniform(0.8, 2.5, 25), rng.uniform(-1, 1, 25)], 1), (255, 150, 50), 3))
    g += [L((0, 2.6, 0), "മലബാർ കലാപം — 1921", 36, (255, 200, 120), lt=lt, d=0.6)]
    return g, {}


@scene(11, 1)
def s111(lt, t):
    g = [beach(t), frustum(1.0, 1.0, 0.0, 0.0, 0.8, (250, 250, 250)).x(sc=G(lt, 0.3), p=(1.6, 0.3, 0))]
    for k in range(8):
        p = clamp((lt * 0.12 + k * 0.05))
        x = lerp(-1.8, 1.0, p) - k * 0.35
        g.append(person([(240, 240, 240), (220, 210, 190)][k % 2]).x(p=(x, 0.25 + walk_y(t, k), 0.8 - 0.05 * k)))
    g += [L((1.6, 1.5, 0), "ഉപ്പ്", 34, lt=lt, d=0.8),
          L((-0.5, 2.0, 0), "ഉപ്പുസത്യാഗ്രഹം — പയ്യന്നൂർ 1930", 32, (255, 220, 120), lt=lt, d=1.2),
          L((-1.0, 1.2, 0.8), "കെ. കേളപ്പൻ", 30, lt=lt, d=2.0)]
    return g, {"stage": False}


@scene(11, 2)
def s112(lt, t):
    g = [palm().x(p=(-1.8, 0, -1.0)), palm().x(sc=1.1, p=(1.8, 0, -1.1)), palm().x(sc=0.9, p=(0, 0, -1.6))]
    g += crowd(10, t, lt, center=(0, 0, 0.5), spread=1.6, seed=21, flags=True)
    g += [L((0, 2.6, 0), "പുന്നപ്ര–വയലാർ — 1946", 36, (255, 200, 120), lt=lt, d=0.6),
          L((0, 1.6, 1.4), "ദിവാൻ ഭരണത്തിനെതിരെ", 30, lt=lt, d=1.5)]
    return g, {}


@scene(11, 3)
def s113(lt, t):
    g = xg(flag(f_india, t, w=1.6, h=1.05, pole=2.6, nx=16, ny=10), sc=G(lt, 0.2), p=(-0.8, 0, -0.6))
    m = E(lt, 4.0, 2.5)
    g += [kerala_part(9.9, 10.6, (90, 150, 210)).x(sc=0.8, p=(1.3, 0, 0.6 + 0.5 * (1 - m))),
          kerala_part(8.0, 9.9, (200, 170, 70)).x(sc=0.8, p=(1.3, 0, 0.6 - 0.5 * (1 - m)))]
    g += [L((-0.2, 3.0, -0.6), "1947 — സ്വാതന്ത്ര്യം", 36, (255, 200, 120), lt=lt, d=0.8),
          L((1.4, 0.4, 2.0), "1949 — തിരു-കൊച്ചി", 32, lt=lt, d=4.5)]
    return g, {}


# ============================================================ chapter 13
@scene(12, 0)
def s120(lt, t):
    sep = 0.8 * (1 - E(lt, 2.0, 3.0))
    g, parts = kerala_three(lt, sep=sep)
    for k, (nm, lo, hi, c) in enumerate(parts):
        z = ((lo + hi) / 2 - KL[1]) * KL[2] - (k - 1) * sep
        g.append(L((-0.9, 0.6, z), nm, 30, c, lt=lt, d=0.3 + 0.4 * k))
    g.append(L((0.6, 1.6, 0), "ഭാഷാടിസ്ഥാനത്തിൽ ഒന്നിച്ചു", 32, (255, 220, 120), lt=lt, d=4.5))
    return g, {"pitch": 0.75, "yaw_add": -0.5}


@scene(12, 1)
def s121(lt, t):
    up = E(lt, 0.2, 1.5)
    g = [map_slab(KERALA, (80, 190, 100), *KL, h=0.3, cside=(50, 130, 70)).x(p=(0, 0.3 * up, 0))]
    for k in range(5):
        ph = (lt * 0.5 + k * 0.23) % 1.6
        if ph < 1.0 and lt > 1.0:
            c = [(255, 200, 80), (255, 120, 120), (140, 220, 255), (200, 255, 160), (255, 160, 240)][k]
            ctr = np.array([(k - 2) * 0.8, 2.0 + 0.3 * math.sin(k), -0.5 + 0.3 * k])
            a = np.linspace(0, 2 * PI, 16, endpoint=False)
            pts = ctr + np.stack([np.cos(a), np.sin(a) * 0.8, np.sin(a * 1.3) * 0.5], 1) * (0.9 * ph)
            g.append(Points(pts, c, 4))
    g += [L((0, 1.2, 0), "കേരളപ്പിറവി", 44, (255, 220, 120), lt=lt, d=0.8),
          L((0, 0.6, -2.0), "1 നവംബർ 1956", 36, lt=lt, d=1.4)]
    return g, {"pitch": 0.6, "yaw_add": -0.4}


@scene(12, 2)
def s122(lt, t):
    g = [box(2.6, 0.25, 1.6, (210, 205, 195)).x(sc=G(lt, 0.1)), box(2.2, 0.9, 1.2, WALL, 0.25).x(sc=G(lt, 0.3)),
         lathe([(0.55, 0), (0.5, 0.3), (0.35, 0.5), (0.0, 0.6)], 18, (200, 200, 210)).x(sc=G(lt, 0.6), p=(0, 1.15, 0))]
    for k in range(6):
        g.append(cyl(0.07, 0.9, 8, WHITE).x(sc=G(lt, 0.5 + 0.08 * k), p=(-0.9 + 0.36 * k, 0.25, -0.68)))
    g.append(person((240, 240, 240)).x(sc=1.3 * G(lt, 1.2), p=(0, 0.25, -1.3)))
    g += [L((0, 2.3, 0), "1957 — ആദ്യ മന്ത്രിസഭ", 36, (255, 220, 120), lt=lt, d=0.8),
          L((0, 1.4, -1.6), "ഇ.എം.എസ്. നമ്പൂതിരിപ്പാട്", 30, lt=lt, d=1.6)]
    return g, {}


@scene(12, 3)
def s123(lt, t):
    g = [ballot_box().x(sc=1.3 * G(lt, 0.2))]
    for k in range(5):
        ph = (lt * 0.6 + k * 0.2) % 1
        g.append(box(0.3, 0.02, 0.4, WHITE).x(r=(0.3 * math.sin(t + k), t + k, 0.4), p=(0, lerp(2.6, 1.15, ph), 0)))
    g += crowd(6, t, lt, center=(0, 0, 1.4), spread=1.6, seed=7)
    g += [L((0, 2.8, 0), "ബാലറ്റിലൂടെ അധികാരത്തിലേക്ക്", 34, (255, 220, 120), lt=lt, d=0.8)]
    return g, {}


# ============================================================ chapter 14
@scene(13, 0)
def s130(lt, t):
    g = []
    cols = [(180, 50, 50), (50, 100, 180), (60, 150, 80), (200, 150, 50), (120, 70, 160)]
    for k in range(5):
        g.append(box(1.1 - 0.05 * k, 0.16, 0.8, cols[k]).x(sc=G(lt, 0.2 * k, 0.4), r=(0, 0.15 * k, 0), p=(-1.1, 0.17 * k, 0)))
    g.append(book_open().x(sc=G(lt, 1.0), r=(-0.4, 0, 0), p=(0.9, 0.8, 0)))
    f = E(lt, 1.5, 3.0)
    a = np.linspace(-PI / 2, -PI / 2 + 2 * PI * f, max(2, int(60 * f)))
    g.append(Lines(np.stack([0.9 + 0.9 * np.cos(a), 0.9 + 0.9 * np.sin(a), np.zeros_like(a) + 0.3], 1), (120, 230, 140), 6))
    g += [L((0.9, 0.9, 0.2), f"{int(100 * f)}%", 44, (140, 255, 160), lt=lt, d=1.5),
          L((0, 2.6, 0), "സമ്പൂർണ സാക്ഷരത — 1991", 34, (255, 220, 120), lt=lt, d=0.8)]
    return g, {}


@scene(13, 1)
def s131(lt, t):
    g = []
    items = [("ഭൂപരിഷ്കരണം", (200, 150, 70)), ("ആരോഗ്യം", (220, 70, 70)), ("വിദ്യാഭ്യാസം", (70, 140, 220))]
    for k, (nm, c) in enumerate(items):
        x = (k - 1) * 1.4
        h = (0.9 + 0.3 * k) * E(lt, 0.3 * k, 1.5)
        g.append(cyl(0.4, max(h, 0.01), 16, c).x(p=(x, 0, 0)))
        top = h
        s = G(lt, 1.2 + 0.3 * k)
        if k == 0:
            g.append(house(0.5, 0.5, 0.3).x(sc=s, p=(x, top, 0)))
        elif k == 1:
            g += [box(0.15, 0.5, 0.12, WHITE).x(sc=s, p=(x, top, 0)), box(0.5, 0.15, 0.12, WHITE).x(sc=s, p=(x, top + 0.17 * s, 0))]
        else:
            g.append(book_open().x(sc=0.6 * s, r=(-0.5, 0, 0), p=(x, top + 0.1, 0)))
        g.append(L((x, top + 0.9, 0), nm, 30, c, lt=lt, d=1.0 + 0.3 * k))
    g.append(L((0, 0.3, -2.0), "'കേരള മോഡൽ'", 38, (255, 220, 120), lt=lt, d=2.5))
    return g, {}


@scene(13, 2)
def s132(lt, t):
    A = np.array([-1.7, 0, 0.3])
    B = np.array([1.7, 0, -0.3])
    g = [map_slab(KERALA, (80, 180, 100), *KL, h=0.2).x(sc=0.5, p=tuple(A)),
         box(1.2, 0.2, 1.0, (220, 190, 130)).x(p=tuple(B)),
         box(0.25, 1.0, 0.25, (200, 210, 220)).x(p=(B[0] + 0.2, 0.2, B[2])),
         box(0.2, 0.7, 0.2, (180, 190, 200)).x(p=(B[0] - 0.25, 0.2, B[2] + 0.2))]
    ph = (lt * 0.25) % 1
    pos = A + (B - A) * ph + np.array([0, 0.6 + 1.4 * math.sin(PI * ph), 0])
    ang = math.atan2(1.4 * PI * math.cos(PI * ph), 3.4)
    g.append(plane().x(sc=0.55, r=(0, math.atan2(-(B - A)[2], (B - A)[0]), ang), p=tuple(pos)))
    for k in range(4):
        q = (lt * 0.4 + k * 0.25) % 1
        cp = B + (A - B) * q + np.array([0, 0.4 + 0.8 * math.sin(PI * q), 0])
        g.append(coin().x(sc=0.6, r=(PI / 2, t * 2 + k, 0), p=tuple(cp)))
    g += [L((A[0], 0.9, A[2]), "കേരളം", 32, lt=lt, d=0.5), L((B[0], 1.6, B[2]), "ഗൾഫ്", 32, lt=lt, d=0.8),
          L((0, 2.7, 0), "ഗൾഫ് കുടിയേറ്റം", 36, (255, 220, 120), lt=lt, d=1.2)]
    return g, {}


@scene(13, 3)
def s133(lt, t):
    g = []
    los = np.linspace(8.15, 12.85, 15)
    rng = np.random.default_rng(14)
    for k in range(14):
        c = (int(rng.uniform(70, 230)), int(rng.uniform(120, 220)), int(rng.uniform(80, 200)))
        h = 0.15 + 0.5 * G(lt, 0.1 * k, 0.6) * rng.uniform(0.3, 1.0)
        m = kerala_part(los[k], los[k + 1], c, h=h)
        if m is not None:
            g.append(m)
    g += crowd(8, t, lt, center=(1.4, 0, -0.6), spread=0.9, seed=3)
    g += [L((-1.0, 1.4, 0.5), "14 ജില്ലകൾ", 38, (255, 220, 120), lt=lt, d=1.5),
          L((1.4, 1.2, -0.6), "3 കോടി+ ജനങ്ങൾ", 32, lt=lt, d=2.3)]
    return g, {"pitch": 0.65, "yaw_add": -0.4}
