# -*- coding: utf-8 -*-
"""Render the "History of Kerala" motion graphics video (Malayalam, 16:9, 10 min).

Usage:
  python3 render.py preview SEG SECONDS [SECONDS...]   # write PNG stills to out/preview
  python3 render.py segments [N_WORKERS]               # render every segment to out/seg_XX.mp4
"""
import math
import os
import subprocess
import sys
from functools import lru_cache
from multiprocessing import Pool

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

import engine3d
import scenes as S3
from script import (CHAPTER_SEC, CHAPTERS, FPS, H, INTRO, INTRO_SEC, OUTRO,
                    OUTRO_SEC, W)

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "out")

F_ML_HEAD = "/usr/share/fonts/opentype/malayalam/Manjari-Bold.otf"
F_ML_BODY = "/usr/share/fonts/truetype/noto/NotoSansMalayalam-Regular.ttf"
F_ML_BOLD = "/usr/share/fonts/truetype/noto/NotoSansMalayalam-Bold.ttf"
F_LATIN_BLACK = "/usr/share/fonts/truetype/noto/NotoSans-Black.ttf"
F_LATIN_BOLD = "/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf"
if not os.path.exists(F_LATIN_BLACK):
    F_LATIN_BLACK = F_LATIN_BOLD

TOTAL_SEC = INTRO_SEC + OUTRO_SEC + CHAPTER_SEC * len(CHAPTERS)


@lru_cache(None)
def font(path, size):
    return ImageFont.truetype(path, size, layout_engine=ImageFont.Layout.RAQM)


# ----------------------------------------------------------------- helpers
def clamp(x, a=0.0, b=1.0):
    return a if x < a else b if x > b else x


def ease_out(x):
    x = clamp(x)
    return 1 - (1 - x) ** 3


def ease_in_out(x):
    x = clamp(x)
    return 3 * x * x - 2 * x * x * x


def mix(c1, c2, k):
    return tuple(int(a + (b - a) * k) for a, b in zip(c1, c2))


def scale(c, k):
    return tuple(int(clamp(v * k, 0, 255)) for v in c)


def wrap(text, fnt, max_w):
    words = text.split(" ")
    lines, cur = [], ""
    for w in words:
        trial = (cur + " " + w).strip()
        if cur and fnt.getlength(trial) > max_w:
            lines.append(cur)
            cur = w
        else:
            cur = trial
    if cur:
        lines.append(cur)
    return lines


def text_img(text, path, size, color, max_w=10000, shadow=True, spacing=1.12,
             align="left"):
    """Render (wrapped) text to an RGBA image with a soft drop shadow."""
    fnt = font(path, size)
    rows = wrap(text, fnt, max_w)
    asc, desc = fnt.getmetrics()
    lh = int((asc + desc) * spacing)
    widths = [int(fnt.getlength(r)) for r in rows]
    pad = 24
    w = max(widths) + pad * 2
    h = lh * len(rows) + pad * 2
    mask = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(mask)
    for i, r in enumerate(rows):
        x = pad if align == "left" else pad + (max(widths) - widths[i]) // 2
        d.text((x, pad + i * lh), r, font=fnt, fill=255)
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    if shadow:
        sh = mask.filter(ImageFilter.GaussianBlur(7)).point(lambda v: int(v * 0.8))
        shadow_img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        shadow_img.putalpha(sh)
        img = Image.alpha_composite(img, shadow_img.transform(
            (w, h), Image.AFFINE, (1, 0, -3, 0, 1, -5)))
    fg = Image.new("RGBA", (w, h), color + (0,))
    fg.putalpha(mask)
    img = Image.alpha_composite(img, fg)
    return img, pad


def paste(frame, img, x, y, alpha=1.0, crop_w=None):
    if alpha <= 0.003:
        return
    if crop_w is not None:
        crop_w = int(clamp(crop_w, 0, img.width))
        if crop_w <= 0:
            return
        img = img.crop((0, 0, crop_w, img.height))
    m = img.getchannel("A")
    if alpha < 0.997:
        m = m.point(lambda v: int(v * alpha))
    frame.paste(img.convert("RGB"), (int(x), int(y)), m)


def pill(text, color, txt_color=(10, 10, 10), size=30):
    fnt = font(F_ML_BOLD, size)
    tw = int(fnt.getlength(text))
    asc, desc = fnt.getmetrics()
    w, h = tw + 56, asc + desc + 18
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((0, 0, w - 1, h - 1), radius=h // 2, fill=color + (235,))
    d.text((28, 7), text, font=fnt, fill=txt_color + (255,))
    return img


# ----------------------------------------------------------- static layers
def gradient_bg(top, bottom):
    y = np.linspace(0, 1, H)[:, None, None]
    arr = np.array(top)[None, None, :] * (1 - y) + np.array(bottom)[None, None, :] * y
    arr = np.repeat(arr, W, axis=1)
    return Image.fromarray(arr.astype(np.uint8), "RGB")


@lru_cache(None)
def side_mask():
    x = np.linspace(0, 1, W)[None, :]
    y = np.linspace(-1, 1, H)[:, None]
    left = np.clip(1 - x / 0.72, 0, 1) ** 1.1 * 235
    xx = np.linspace(-1, 1, W)[None, :]
    vig = np.clip((np.sqrt(xx ** 2 * 0.8 + y ** 2) - 0.75) / 0.6, 0, 1) * 170
    return Image.fromarray(np.maximum(left, vig).astype(np.uint8), "L")


@lru_cache(None)
def center_mask():
    xx = np.linspace(-1, 1, W)[None, :]
    y = np.linspace(-1, 1, H)[:, None]
    r = np.sqrt(xx ** 2 + (y * 1.1) ** 2)
    centre = np.clip(1 - r / 0.55, 0, 1) * 120
    vig = np.clip((r - 0.85) / 0.6, 0, 1) * 190
    return Image.fromarray(np.maximum(centre, vig).astype(np.uint8), "L")


@lru_cache(None)
def spotlight(color):
    w, h = 1120, 920
    yy, xx = np.mgrid[0:h, 0:w]
    r = np.sqrt(((xx - w / 2) / (w / 2)) ** 2 + ((yy - h / 2) / (h / 2)) ** 2)
    a = (np.clip(1 - r, 0, 1) ** 2 * 70).astype(np.uint8)
    img = Image.new("RGBA", (w, h), color + (0,))
    img.putalpha(Image.fromarray(a, "L"))
    return img


@lru_cache(4096)
def label_img(text, size, color):
    fnt = font(F_ML_BOLD, size)
    tw = int(fnt.getlength(text))
    asc, desc = fnt.getmetrics()
    w, h = tw + 36, asc + desc + 14
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((0, 0, w - 1, h - 1), radius=12, fill=(8, 10, 16, 170))
    d.text((18, 6), text, font=fnt, fill=tuple(color) + (255,))
    return img


# ------------------------------------------------------------------ 3D fx
def rot(pts, ax, ay, az=0.0):
    x, y, z = pts[:, 0], pts[:, 1], pts[:, 2]
    ca, sa = math.cos(ax), math.sin(ax)
    y, z = y * ca - z * sa, y * sa + z * ca
    cb, sb = math.cos(ay), math.sin(ay)
    x, z = x * cb + z * sb, -x * sb + z * cb
    cc, sc = math.cos(az), math.sin(az)
    x, y = x * cc - y * sc, x * sc + y * cc
    return np.stack([x, y, z], axis=1)


class FX:
    def __init__(self, style, palette, seed, cx=1330, cy=540, size=1.0):
        self.style = style
        self.pal = palette
        self.rng = np.random.default_rng(seed)
        self.cx, self.cy, self.size = cx, cy, size
        r = self.rng
        if style in ("globe", "intro_globe"):
            n = 2200
            i = np.arange(n) + 0.5
            phi = np.arccos(1 - 2 * i / n)
            th = math.pi * (1 + 5 ** 0.5) * i
            self.sphere = np.stack([np.cos(th) * np.sin(phi), np.cos(phi),
                                    np.sin(th) * np.sin(phi)], axis=1)
            self.start = r.uniform(-4, 4, (n, 3))
            a = np.linspace(0, 2 * math.pi, 140)
            self.orbits = []
            for k in range(3):
                ring = np.stack([np.cos(a) * 1.45, np.zeros_like(a), np.sin(a) * 1.45], 1)
                self.orbits.append((rot(ring, 0.5 + k * 0.55, k * 1.1, 0.3 * k), 0.4 + 0.2 * k))
            self.dust = r.uniform(-1, 1, (260, 3)) * np.array([3.2, 1.8, 2.0])
        elif style == "cubes":
            cube_v = np.array([[x, y, z] for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)], float)
            cube_e = [(a, b) for a in range(8) for b in range(a + 1, 8)
                      if np.sum(np.abs(cube_v[a] - cube_v[b])) == 2]
            oct_v = np.array([[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], float) * 1.4
            oct_e = [(a, b) for a in range(6) for b in range(a + 1, 6) if a // 2 != b // 2]
            t = 1.0
            ico_p = (1 + 5 ** 0.5) / 2
            ico_v = np.array([[-1, ico_p, 0], [1, ico_p, 0], [-1, -ico_p, 0], [1, -ico_p, 0],
                              [0, -1, ico_p], [0, 1, ico_p], [0, -1, -ico_p], [0, 1, -ico_p],
                              [ico_p, 0, -1], [ico_p, 0, 1], [-ico_p, 0, -1], [-ico_p, 0, 1]], float) * 0.75
            ico_e = [(a, b) for a in range(12) for b in range(a + 1, 12)
                     if abs(np.linalg.norm(ico_v[a] - ico_v[b]) - 1.5) < 0.05]
            shapes = [(cube_v * 0.8, cube_e), (oct_v, oct_e), (ico_v, ico_e)]
            self.objs = []
            for k in range(9):
                v, e = shapes[k % 3]
                self.objs.append(dict(
                    v=v, e=e,
                    pos=np.array([r.uniform(0.6, 4.6), r.uniform(-2.0, 2.0), r.uniform(5.5, 11)]),
                    s=r.uniform(0.45, 1.0), sp=r.uniform(-0.5, 0.5, 3) + 0.15,
                    ph=r.uniform(0, 6.28), col=k % 2))
            self.dust = r.uniform(-1, 1, (400, 3)) * np.array([6, 3.5, 5]) + np.array([2, 0, 9])
        elif style == "tunnel":
            self.stars = np.stack([r.uniform(-9, 9, 700), r.uniform(-6, 6, 700),
                                   r.uniform(0.5, 20, 700)], 1)
        elif style == "bars":
            self.bars = [dict(x0=r.uniform(0, 2600), sp=r.uniform(25, 110), w=r.uniform(14, 140),
                              k=r.uniform(0.18, 0.55), c=k % 3) for k in range(18)]
            self.shapes = [dict(x=r.uniform(900, 1850), y=r.uniform(80, 1000), r=r.uniform(20, 70),
                                sp=r.uniform(-0.6, 0.6), n=int(r.integers(3, 7)), ph=r.uniform(0, 6))
                           for _ in range(14)]
        elif style == "rings":
            self.arcs = [dict(r=140 + 70 * k, sp=r.uniform(-50, 50) or 20, ext=r.uniform(60, 220),
                              w=int(r.integers(4, 12)), c=k % 2, ph=r.uniform(0, 360)) for k in range(7)]
        elif style == "outro":
            self.stars = np.stack([r.uniform(-9, 9, 500), r.uniform(-6, 6, 500),
                                   r.uniform(0.5, 20, 500)], 1)

    # projection helper
    def proj(self, p, f, cx, cy):
        z = np.maximum(p[:, 2], 0.05)
        return cx + f * p[:, 0] / z, cy - f * p[:, 1] / z, z

    def draw(self, d, t, seg_t):
        acc, acc2 = self.pal[2], self.pal[3]
        s = self.style
        if s in ("globe", "intro_globe"):
            R = 340 * self.size
            k = ease_in_out(seg_t / 4.5) if s == "intro_globe" else 1.0
            pts = self.start * (1 - k) + self.sphere * k
            p = rot(pts, 0.38, t * 0.22)
            persp = 3.4 / (3.4 + p[:, 2])
            sx = self.cx + p[:, 0] * R * persp
            sy = self.cy - p[:, 1] * R * persp
            b = np.clip(0.55 - p[:, 2] * 0.45, 0.12, 1.0)
            order = np.argsort(-p[:, 2])
            for i in order:
                rr = 1.2 + 2.0 * b[i]
                c = scale(mix(acc, acc2, 0.5 + 0.5 * math.sin(pts[i, 1] * 3 + t * 0.6)), b[i])
                d.ellipse((sx[i] - rr, sy[i] - rr, sx[i] + rr, sy[i] + rr), fill=c)
            for ring, spd in self.orbits:
                q = rot(ring, 0.38, t * 0.22)
                persp = 3.4 / (3.4 + q[:, 2])
                qx = self.cx + q[:, 0] * R * persp
                qy = self.cy - q[:, 1] * R * persp
                for j in range(len(q) - 1):
                    bb = clamp(0.5 - q[j, 2] * 0.4, 0.1, 1) * k
                    d.line((qx[j], qy[j], qx[j + 1], qy[j + 1]), fill=scale(acc2, bb * 0.8), width=2)
                j = int((t * spd * 25) % (len(q) - 1))
                rr = 7
                d.ellipse((qx[j] - rr, qy[j] - rr, qx[j] + rr, qy[j] + rr), fill=scale((255, 255, 255), k))
            q = rot(self.dust, 0.1, t * 0.05)
            dz = q[:, 2] + 4
            for i in range(len(q)):
                x = self.cx + q[i, 0] * 400 * 4 / dz[i]
                y = self.cy - q[i, 1] * 400 * 4 / dz[i]
                d.point((x, y), fill=scale(acc, 0.6))
        elif s == "terrain":
            f, cx, cy = 760, 1100, 430
            xs = np.linspace(-9, 9, 56)
            zs = np.linspace(1.2, 16, 30)
            speed = 0.9
            zoff = (t * speed) % (zs[1] - zs[0])
            Z = np.ones((len(xs), 1)) * (zs[None, :] - zoff)
            X = xs[:, None] * np.ones_like(Z)
            wz = Z + t * speed
            ridge = 1.0 / (1 + np.exp(-(X - 1.5) * 1.4))
            Y = (-1.55 + 0.18 * np.sin(0.7 * X + t * 1.1) * np.cos(0.6 * wz - t * 0.7)
                 + ridge * (0.9 + 0.7 * np.sin(0.55 * wz) * np.cos(0.8 * X) + 0.35 * np.sin(1.7 * wz + X)))
            SX = cx + f * X / Z
            SY = cy - f * Y / Z
            fog = np.clip(1.25 - Z / 15, 0, 1)
            hcol = np.clip((Y + 1.5) / 2.0, 0, 1)
            for i in range(len(xs)):
                for j in range(len(zs) - 1):
                    c = scale(mix(acc, acc2, hcol[i, j]), fog[i, j])
                    d.line((SX[i, j], SY[i, j], SX[i, j + 1], SY[i, j + 1]), fill=c, width=1)
            for j in range(len(zs)):
                for i in range(len(xs) - 1):
                    c = scale(mix(acc, acc2, hcol[i, j]), fog[i, j] * 0.85)
                    d.line((SX[i, j], SY[i, j], SX[i + 1, j], SY[i + 1, j]), fill=c, width=1)
            # sun
            sr = 90
            sxp, syp = 1500, 230 + 6 * math.sin(t * 0.4)
            d.ellipse((sxp - sr, syp - sr, sxp + sr, syp + sr), fill=scale(acc2, 0.55))
        elif s == "cubes":
            f, cx, cy = 900, 960, 540
            for o in self.objs:
                pos = o["pos"] + np.array([0, 0.25 * math.sin(t * 0.4 + o["ph"]), 0])
                v = rot(o["v"] * o["s"], *(o["sp"] * t + o["ph"])) + pos
                sx, sy, z = self.proj(v, f, cx, cy)
                b = clamp(1.4 - pos[2] / 11, 0.25, 1)
                col = scale(acc if o["col"] == 0 else acc2, b)
                for a, bb in o["e"]:
                    d.line((sx[a], sy[a], sx[bb], sy[bb]), fill=col, width=2)
                for i in range(len(v)):
                    d.ellipse((sx[i] - 3, sy[i] - 3, sx[i] + 3, sy[i] + 3), fill=scale((255, 255, 255), b))
            q = rot(self.dust - np.array([2, 0, 9]), 0, t * 0.04) + np.array([2, 0, 9])
            sx, sy, z = self.proj(q, f, cx, cy)
            for i in range(len(q)):
                d.point((sx[i], sy[i]), fill=scale(acc, clamp(1.3 - z[i] / 12, 0.1, 1) * 0.7))
        elif s in ("tunnel", "outro"):
            cx, cy = (1250, 540) if s == "tunnel" else (960, 540)
            f = 700
            sp = 3.2 if s == "tunnel" else 1.6
            st = self.stars.copy()
            st[:, 2] = (st[:, 2] - t * sp) % 19.5 + 0.5
            x1, y1, z1 = self.proj(st, f, cx, cy)
            st2 = st.copy()
            st2[:, 2] += 0.35 * sp / 3
            x2, y2, _ = self.proj(st2, f, cx, cy)
            for i in range(len(st)):
                b = clamp(1.2 - z1[i] / 18, 0, 1)
                d.line((x2[i], y2[i], x1[i], y1[i]), fill=scale((255, 255, 255) if i % 3 else acc2, b), width=2)
            if s == "tunnel":
                for k in range(14):
                    z = (k * 1.4 - t * 1.6) % 19.6 + 0.4
                    a = z * 0.18 + t * 0.25
                    sq = np.array([[-2.2, -1.4, 0], [2.2, -1.4, 0], [2.2, 1.4, 0], [-2.2, 1.4, 0]])
                    sq = rot(sq, 0, 0, a) + np.array([0, 0, z])
                    sx, sy, _ = self.proj(sq, f, cx, cy)
                    b = clamp(1.25 - z / 18, 0, 1) * clamp(z / 1.2, 0, 1)
                    col = scale(acc if k % 2 else acc2, b)
                    pts = list(zip(sx, sy)) + [(sx[0], sy[0])]
                    d.line(pts, fill=col, width=3)
        elif s == "rings":
            cx, cy = 1340, 540
            for k in range(10):
                rr = (k * 95 + t * 55) % 950
                b = clamp(1 - rr / 950, 0, 1) * 0.55
                d.ellipse((cx - rr, cy - rr, cx + rr, cy + rr), outline=scale(acc, b), width=2)
            for a in self.arcs:
                st = a["ph"] + t * a["sp"]
                r = a["r"]
                col = acc if a["c"] == 0 else acc2
                d.arc((cx - r, cy - r, cx + r, cy + r), st, st + a["ext"], fill=scale(col, 0.85), width=a["w"])
                ang = math.radians(st + a["ext"])
                px, py = cx + r * math.cos(ang), cy + r * math.sin(ang)
                d.ellipse((px - 9, py - 9, px + 9, py + 9), fill=(255, 255, 255))
            pr = 55 + 10 * math.sin(t * 2)
            d.ellipse((cx - pr, cy - pr, cx + pr, cy + pr), fill=scale(acc2, 0.9))
            for k in range(6):
                ang = t * 0.5 + k * math.pi / 3
                tx, ty = cx + 620 * math.cos(ang), cy + 420 * math.sin(ang)
                tri = [(tx + 22 * math.cos(ang * 2 + m * 2.094), ty + 22 * math.sin(ang * 2 + m * 2.094)) for m in range(3)]
                d.polygon(tri, fill=scale(acc, 0.6))
        elif s == "bars":
            sl = 0.36
            for b in self.bars:
                x = (b["x0"] + b["sp"] * t) % 2700 - 400
                col = scale([acc, acc2, (255, 255, 255)][b["c"]], b["k"])
                d.polygon([(x, -20), (x + b["w"], -20), (x + b["w"] - H * sl, H + 20), (x - H * sl, H + 20)], fill=col)
            for sh in self.shapes:
                ang = sh["ph"] + t * sh["sp"]
                y = sh["y"] + 30 * math.sin(t * 0.5 + sh["ph"])
                poly = [(sh["x"] + sh["r"] * math.cos(ang + m * 2 * math.pi / sh["n"]),
                         y + sh["r"] * math.sin(ang + m * 2 * math.pi / sh["n"])) for m in range(sh["n"])]
                d.polygon(poly, outline=(255, 255, 255), width=3)
        elif s == "dots":
            gap = 42
            c1 = (1300 + 320 * math.sin(t * 0.3), 540 + 220 * math.cos(t * 0.23))
            for gy in range(gap // 2, H, gap):
                for gx in range(gap // 2 + 940, W, gap):
                    dd = math.hypot(gx - c1[0], gy - c1[1])
                    v = 0.5 + 0.5 * math.sin(dd / 55 - t * 2.4)
                    fall = clamp(1.25 - dd / 1100, 0.15, 1)
                    rr = 1.5 + 11 * v * fall
                    col = scale(mix(acc, acc2, v), 0.35 + 0.65 * fall)
                    d.ellipse((gx - rr, gy - rr, gx + rr, gy + rr), fill=col)


# ----------------------------------------------------------- segment build
def segments():
    segs = [("intro", None, INTRO_SEC)]
    for i, ch in enumerate(CHAPTERS):
        segs.append(("chapter", i, CHAPTER_SEC))
    segs.append(("outro", None, OUTRO_SEC))
    return segs


def seg_start(idx):
    return sum(s[2] for s in segments()[:idx])


GLOW = {"globe": 1.0, "intro_globe": 1.0, "terrain": 0.9, "cubes": 1.0, "tunnel": 1.0,
        "rings": 0.6, "bars": 0.35, "dots": 0.6, "outro": 0.9}


class Segment:
    def __init__(self, idx):
        kind, ch_i, dur = segments()[idx]
        self.idx, self.kind, self.dur = idx, kind, dur
        self.t0 = seg_start(idx)
        if kind == "chapter":
            ch = CHAPTERS[ch_i]
            self.ch, self.ch_i = ch, ch_i
            self.pal = ch["palette"]
            self.fx = FX(ch["style"], self.pal, seed=idx)
            self.style = ch["style"]
            self.mask = side_mask()
            acc, acc2 = self.pal[2], self.pal[3]
            self.num = text_img(f"{ch_i + 1:02d}", F_LATIN_BLACK, 120, acc)[0]
            self.label = text_img("അധ്യായം", F_ML_BOLD, 30, (235, 235, 235))[0]
            self.tag = pill(ch["tag"], acc2)
            self.heading = text_img(ch["heading"], F_ML_HEAD, 74, (255, 255, 255), max_w=980)[0]
            self.ghost = text_img(ch["ghost"], F_LATIN_BLACK, 300, scale(acc, 0.16), shadow=False)[0]
            self.footer = text_img(f"കേരളത്തിന്റെ ചരിത്രം   |   {ch_i + 1:02d} / {len(CHAPTERS)}",
                                   F_ML_BOLD, 24, (170, 170, 170), shadow=False)[0]
            # auto-fit article lines
            for fs in (40, 38, 36, 34, 32):
                imgs = [text_img(l, F_ML_BODY, fs, (240, 240, 240), max_w=860)[0] for l in ch["lines"]]
                top = 200 + self.heading.height + 40
                total = sum(im.height - 48 for im in imgs) + 26 * (len(imgs) - 1)
                if top + total < H - 120:
                    break
            self.lines = imgs
            ys, y = [], top
            for im in imgs:
                ys.append(y)
                y += im.height - 48 + 26
            self.line_y = ys
            self.line_t = [4.0, 12.5, 21.0, 29.5]
        else:
            data = INTRO if kind == "intro" else OUTRO
            self.pal = ((6, 18, 26), (1, 4, 8), (90, 220, 200), (255, 190, 80))
            self.style = "intro_globe" if kind == "intro" else "outro"
            self.fx = FX(self.style, self.pal, seed=idx, cx=960, cy=540,
                         size=1.15 if kind == "intro" else 1.0)
            self.mask = center_mask()
            big = 132 if kind == "intro" else 190
            self.title = text_img(data["title"], F_ML_HEAD, big, (255, 255, 255), align="center")[0]
            self.subtitle = text_img(data["subtitle"], F_ML_BOLD, 50, self.pal[3], align="center")[0]
            self.small = text_img(data["small"], F_ML_BOLD, 36 if kind == "intro" else 60,
                                  (220, 220, 220), align="center")[0]
            if kind == "outro":
                self.years = [("ശിലായുഗം", None), ("1498", None), ("1741", None), ("1888", None),
                              ("1924", None), ("1947", None), ("1956", None), ("1991", None)]
                self.year_imgs = [text_img(y, F_ML_BOLD if not y.isdigit() else F_LATIN_BOLD, 30,
                                           (255, 255, 255), shadow=False)[0] for y, _ in self.years]
        self.bg = gradient_bg(self.pal[0], self.pal[1])

    def frame(self, n):
        st = n / FPS                # segment time
        t = self.t0 + st            # global time
        fr = self.bg.copy()
        acc, acc2 = self.pal[2], self.pal[3]

        if self.kind == "chapter":
            gx = W - self.ghost.width + 120 - st * 6
            paste(fr, self.ghost, gx, H - self.ghost.height + 40, ease_out(st / 2))

        fx = Image.new("RGB", (W, H))
        self.fx.draw(ImageDraw.Draw(fx), t, st)
        if self.kind == "chapter":
            fx = fx.point(lambda v: v * 45 // 100)
        fr = ImageChops.add(fr, fx)
        g = GLOW.get(self.style, 0.7)
        glow = fx.resize((W // 4, H // 4), Image.BILINEAR).filter(ImageFilter.GaussianBlur(5))
        glow = glow.point(lambda v: int(min(255, v * 1.6 * g))).resize((W, H), Image.BILINEAR)
        fr = ImageChops.screen(fr, glow)
        fr.paste((0, 0, 0), (0, 0, W, H), self.mask)
        if self.kind == "chapter":
            self.illustration(fr, st, t)
        d = ImageDraw.Draw(fr)

        if self.kind == "chapter":
            self.chapter_overlay(fr, d, st, t)
        else:
            self.title_overlay(fr, d, st)

        # global progress line
        prog = t / TOTAL_SEC
        d.line((100, H - 38, W - 100, H - 38), fill=(55, 55, 55), width=3)
        d.line((100, H - 38, 100 + (W - 200) * prog, H - 38), fill=acc, width=3)

        # fades
        k = 1.0
        if st < 0.6:
            k = st / 0.6
        if st > self.dur - 0.7:
            k = min(k, (self.dur - st) / 0.7)
        if self.kind == "intro" and st < 1.5:
            k = st / 1.5
        if self.kind == "outro" and st > self.dur - 2.5:
            k = min(k, (self.dur - st) / 2.5)
        if k < 1:
            fr = Image.eval(fr, lambda v, k=max(k, 0): int(v * k))
        return fr

    def illustration(self, fr, st, t):
        """3D explainer scene for the article line currently on screen."""
        lt_list = self.line_t
        i = -1
        for k, v in enumerate(lt_list):
            if st >= v - 0.2:
                i = k
        if i < 0:
            return
        start = lt_list[i] - 0.2
        end = lt_list[i + 1] - 0.2 if i + 1 < len(lt_list) else self.dur
        lt = st - start
        fn = S3.SCENES.get((self.ch_i, i))
        if fn is None:
            return
        res = fn(lt, t)
        objs, opts = (res if isinstance(res, tuple) else (res, {}))
        objs = [o for o in objs if o is not None]
        s_in = S3.G(lt, 0, 0.6)
        s_out = 1 - S3.E(st, end - 0.45, 0.45) if i + 1 < len(lt_list) else 1.0
        ws = max(0.001, s_in * s_out)
        yaw = opts.get("yaw", 0.28 * math.sin(t * 0.13)) + opts.get("spin", 0.05) * lt + opts.get("yaw_add", 0.0)
        cam = engine3d.Camera(yaw=yaw, pitch=opts.get("pitch", 0.42), dist=opts.get("dist", 7.5) * 0.92,
                              target=opts.get("target", (0, 0.9, 0)), f=1000, cx=1430, cy=600)
        # soft spotlight behind the scene
        paste(fr, spotlight(self.pal[2]), 1430 - 560, 600 - 460, 0.9 * min(1.0, ws))
        if opts.get("stage", True):
            objs = S3.stage(self.pal[2]) + objs
        labels = engine3d.render(ImageDraw.Draw(fr), objs, cam, ws)
        la = clamp(s_out) * clamp((lt - 0.3) / 0.4)
        for x, y, lab in labels:
            im = label_img(lab.text, lab.size, lab.color)
            paste(fr, im, x - im.width / 2, y - im.height / 2, lab.alpha * la)

    def chapter_overlay(self, fr, d, st, t):
        acc, acc2 = self.pal[2], self.pal[3]
        X = 110
        # chapter number + label + tag
        e = ease_out((st - 0.3) / 0.9)
        paste(fr, self.num, X - 24 - (1 - e) * 120, 40, e)
        e2 = ease_out((st - 0.7) / 0.8)
        paste(fr, self.label, X + self.num.width - 30, 52 + (1 - e2) * 20, e2)
        paste(fr, self.tag, X + self.num.width - 6 + (1 - e2) * 40, 126, e2)
        # heading wipe + underline
        hp = ease_in_out((st - 1.2) / 1.3)
        paste(fr, self.heading, X - 24, 190, 1.0, crop_w=hp * self.heading.width)
        ul = ease_out((st - 1.8) / 1.2) * 260
        y_ul = 190 + self.heading.height - 18
        if ul > 1:
            d.rectangle((X, y_ul, X + ul, y_ul + 6), fill=acc)
            d.rectangle((X + ul + 10, y_ul, X + ul + 10 + ul * 0.25, y_ul + 6), fill=acc2)
        # article lines
        active = -1
        for i, lt in enumerate(self.line_t):
            if st >= lt:
                active = i
        for i, (im, y) in enumerate(zip(self.lines, self.line_y)):
            lt = self.line_t[i]
            p = ease_out((st - lt) / 0.9)
            if p <= 0:
                continue
            a = p
            if i < active:
                a = 1 - 0.40 * ease_out((st - self.line_t[i + 1]) / 0.8)
            paste(fr, im, X + 14 - 24, y - 24 + (1 - p) * 36, a)
            if i == active:
                bar_h = (im.height - 48) * p
                d.rectangle((X - 6, y + 4, X, y + 4 + bar_h), fill=acc2)
        # footer
        paste(fr, self.footer, X - 24, H - 100, 0.9 * ease_out(st / 1.5))
        # wipe-in transition: two coloured panels slide away
        for k, col in ((0.0, acc2), (0.12, acc)):
            p = ease_in_out((st - k) / 0.85)
            if p < 1:
                x0 = int(p * (W + 300)) - 300
                d.polygon([(x0, 0), (W + 400, 0), (W + 400, H), (x0 - 300, H)], fill=col)

    def title_overlay(self, fr, d, st):
        acc, acc2 = self.pal[2], self.pal[3]
        if self.kind == "intro":
            tp = ease_in_out((st - 3.0) / 1.6)
            ty = 330
            paste(fr, self.title, (W - self.title.width) / 2, ty + (1 - tp) * 30, tp)
            sp = ease_out((st - 5.0) / 1.0)
            y2 = ty + self.title.height - 10
            lw = 380 * ease_out((st - 4.4) / 1.2)
            if lw > 1:
                d.rectangle((W / 2 - lw, y2, W / 2 + lw, y2 + 5), fill=acc)
            paste(fr, self.subtitle, (W - self.subtitle.width) / 2, y2 + 30 + (1 - sp) * 20, sp)
            s3 = ease_out((st - 7.0) / 1.0)
            paste(fr, self.small, (W - self.small.width) / 2, y2 + 30 + self.subtitle.height + (1 - s3) * 20, s3 * 0.9)
        else:
            tp = ease_out((st - 0.8) / 1.5)
            sc_y = 170
            paste(fr, self.title, (W - self.title.width) / 2, sc_y + (1 - tp) * 40, tp)
            sp = ease_out((st - 2.5) / 1.0)
            y2 = sc_y + self.title.height - 10
            paste(fr, self.subtitle, (W - self.subtitle.width) / 2, y2 + (1 - sp) * 20, sp)
            # timeline recap (2D infographic)
            ly = 760
            x0, x1 = 220, W - 220
            lp = ease_in_out((st - 3.5) / 2.0)
            if lp > 0:
                d.line((x0, ly, x0 + (x1 - x0) * lp, ly), fill=acc, width=4)
            n = len(self.year_imgs)
            for i, im in enumerate(self.year_imgs):
                x = x0 + (x1 - x0) * i / (n - 1)
                p = ease_out((st - 4.0 - i * 0.55) / 0.6)
                if p <= 0:
                    continue
                r = 14 * p
                d.ellipse((x - r, ly - r, x + r, ly + r), fill=acc2 if i % 2 else acc)
                paste(fr, im, x - im.width / 2, ly - 80 - (1 - p) * 20 if i % 2 == 0 else ly + 18 + (1 - p) * 20, p)
            s3 = ease_out((st - 12.0) / 1.2)
            paste(fr, self.small, (W - self.small.width) / 2, 880 + (1 - s3) * 20, s3)


# ---------------------------------------------------------------- outputs
def render_segment(idx):
    seg = Segment(idx)
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, f"seg_{idx:02d}.mp4")
    n_frames = int(round(seg.dur * FPS))
    cmd = ["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24",
           "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", "-c:v", "libx264", "-preset", "medium",
           "-crf", "20", "-pix_fmt", "yuv420p", "-threads", "2", path]
    p = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    for n in range(n_frames):
        p.stdin.write(seg.frame(n).tobytes())
    p.stdin.close()
    p.wait()
    print(f"segment {idx:02d} done ({n_frames} frames)", flush=True)
    return path


def main():
    mode = sys.argv[1]
    if mode == "preview":
        idx = int(sys.argv[2])
        seg = Segment(idx)
        os.makedirs(os.path.join(OUT, "preview"), exist_ok=True)
        for s in sys.argv[3:]:
            im = seg.frame(int(float(s) * FPS))
            im.save(os.path.join(OUT, "preview", f"seg{idx:02d}_{float(s):05.1f}.png"))
    elif mode == "segments":
        workers = int(sys.argv[2]) if len(sys.argv) > 2 else 4
        n = len(segments())
        order = sorted(range(n), key=lambda i: -segments()[i][2])
        with Pool(workers) as pool:
            for _ in pool.imap_unordered(render_segment, order):
                pass


if __name__ == "__main__":
    main()
