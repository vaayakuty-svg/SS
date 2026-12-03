# -*- coding: utf-8 -*-
"""Tiny flat-shaded 3D engine drawn with PIL (painter's algorithm).

Objects: Mesh (solid faces), Lines (3D polylines), Points (3D dots), Label (text at a 3D point).
All objects support .x(sc, r, p): scale, rotate (x, y, z radians) and translate.
"""
import math

import numpy as np


def rot(V, ax=0.0, ay=0.0, az=0.0):
    V = np.asarray(V, float)
    x, y, z = V[..., 0], V[..., 1], V[..., 2]
    if ax:
        c, s = math.cos(ax), math.sin(ax)
        y, z = y * c - z * s, y * s + z * c
    if ay:
        c, s = math.cos(ay), math.sin(ay)
        x, z = x * c + z * s, -x * s + z * c
    if az:
        c, s = math.cos(az), math.sin(az)
        x, y = x * c - y * s, x * s + y * c
    return np.stack([x, y, z], axis=-1)


def _xf(V, sc, r, p):
    sc = (sc, sc, sc) if np.isscalar(sc) else sc
    V = np.asarray(V, float) * np.asarray(sc, float)
    if r and any(r):
        V = rot(V, *r)
    return V + np.asarray(p, float)


def _quads(F):
    out = []
    for f in F:
        f = list(f)
        if len(f) == 3:
            out.append(f + [f[2]])
        elif len(f) == 4:
            out.append(f)
        else:
            for k in range(1, len(f) - 1):
                out.append([f[0], f[k], f[k + 1], f[k + 1]])
    return out


class Mesh:
    def __init__(self, V, F, C, layer=1, quads=None):
        self.V = np.asarray(V, float)
        if quads is None:
            # C may be a single colour or a per-face list; fan-split n-gons
            percol = isinstance(C, list)
            q, cols = [], []
            for i, f in enumerate(F):
                qq = _quads([f])
                q += qq
                cols += [C[i] if percol else C] * len(qq)
            self.Q = np.asarray(q, int).reshape(-1, 4)
            self.C = np.asarray(cols, float).reshape(-1, 3)
        else:
            self.Q, self.C = quads, np.asarray(C, float)
        self.layer = layer

    def x(self, sc=1.0, r=(0, 0, 0), p=(0, 0, 0)):
        return Mesh(_xf(self.V, sc, r, p), None, self.C, self.layer, self.Q)

    def col(self, c):
        return Mesh(self.V, None, np.tile(np.asarray(c, float), (len(self.Q), 1)), self.layer, self.Q)

    def lay(self, layer):
        return Mesh(self.V, None, self.C, layer, self.Q)


def merge(*ms):
    V, Q, C = [], [], []
    off = 0
    for m in ms:
        V.append(m.V)
        Q.append(m.Q + off)
        C.append(m.C)
        off += len(m.V)
    return Mesh(np.concatenate(V), None, np.concatenate(C), ms[0].layer, np.concatenate(Q))


class Lines:
    def __init__(self, pts, color, width=3, layer=1):
        self.P = np.asarray(pts, float)
        self.color, self.width, self.layer = color, width, layer

    def x(self, sc=1.0, r=(0, 0, 0), p=(0, 0, 0)):
        return Lines(_xf(self.P, sc, r, p), self.color, self.width, self.layer)


class Points:
    def __init__(self, pts, color, radius=4, layer=1):
        self.P = np.asarray(pts, float).reshape(-1, 3)
        self.color, self.radius, self.layer = color, radius, layer

    def x(self, sc=1.0, r=(0, 0, 0), p=(0, 0, 0)):
        return Points(_xf(self.P, sc, r, p), self.color, self.radius, self.layer)


class Label:
    def __init__(self, pos, text, color=(255, 255, 255), size=34, alpha=1.0):
        self.pos = np.asarray(pos, float)
        self.text, self.color, self.size, self.alpha = text, color, size, alpha

    def x(self, sc=1.0, r=(0, 0, 0), p=(0, 0, 0)):
        return Label(_xf(self.pos[None], sc, r, p)[0], self.text, self.color, self.size, self.alpha)


def xg(group, sc=1.0, r=(0, 0, 0), p=(0, 0, 0)):
    """Transform a list of objects (a group)."""
    return [o.x(sc, r, p) for o in group]


# ------------------------------------------------------------- builders
def box(w, h, d, c, y0=0.0):
    x, z = w / 2, d / 2
    V = [(-x, y0, -z), (x, y0, -z), (x, y0, z), (-x, y0, z),
         (-x, y0 + h, -z), (x, y0 + h, -z), (x, y0 + h, z), (-x, y0 + h, z)]
    F = [(0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    return Mesh(V, F, c)


def cyl(r, h, n, c, r2=None, caps=True, ccap=None):
    r2 = r if r2 is None else r2
    a = np.linspace(0, 2 * math.pi, n, endpoint=False)
    V = [(r * math.cos(t), 0, r * math.sin(t)) for t in a] + \
        [(r2 * math.cos(t), h, r2 * math.sin(t)) for t in a]
    F = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    cols = [c] * n
    if caps:
        F.append(tuple(range(n)))
        cols.append(c)
        if r2 > 0:
            F.append(tuple(range(n, 2 * n)))
            cols.append(ccap or c)
    return Mesh(V, F, cols)


def sphere(r, nu, nv, c, cfn=None):
    V, F, cols = [], [], []
    for j in range(nv + 1):
        la = -math.pi / 2 + math.pi * j / nv
        for i in range(nu):
            lo = 2 * math.pi * i / nu
            V.append((r * math.cos(la) * math.sin(lo), r * math.sin(la), -r * math.cos(la) * math.cos(lo)))
    for j in range(nv):
        for i in range(nu):
            a, b = j * nu + i, j * nu + (i + 1) % nu
            F.append((a, b, b + nu, a + nu))
            if cfn:
                la = math.degrees(-math.pi / 2 + math.pi * (j + 0.5) / nv)
                lo = math.degrees(2 * math.pi * (i + 0.5) / nu)
                lo = lo - 360 if lo > 180 else lo
                cols.append(cfn(la, lo))
            else:
                cols.append(c)
    return Mesh(V, F, cols)


def lathe(profile, n, c):
    """profile: list of (radius, y) from bottom to top; revolved around Y."""
    V, F = [], []
    m = len(profile)
    for (r, y) in profile:
        for i in range(n):
            t = 2 * math.pi * i / n
            V.append((r * math.cos(t), y, r * math.sin(t)))
    for j in range(m - 1):
        for i in range(n):
            a, b = j * n + i, j * n + (i + 1) % n
            F.append((a, b, b + n, a + n))
    return Mesh(V, F, c)


def extrude(poly, depth, c, cside=None):
    """poly: list of (x, y) in the XY plane; extruded along Z, centred."""
    k = len(poly)
    d = depth / 2
    V = [(x, y, -d) for x, y in poly] + [(x, y, d) for x, y in poly]
    F = [tuple(range(k)), tuple(range(k, 2 * k))]
    cols = [c, c]
    for i in range(k):
        F.append((i, (i + 1) % k, k + (i + 1) % k, k + i))
        cols.append(cside or c)
    return Mesh(V, F, cols)


def grid(fy, fc, x0, x1, z0, z1, nx, nz, layer=0):
    xs = np.linspace(x0, x1, nx)
    zs = np.linspace(z0, z1, nz)
    X, Z = np.meshgrid(xs, zs, indexing="ij")
    Y = fy(X, Z)
    V = np.stack([X, Y, Z], -1).reshape(-1, 3)
    Q, C = [], []
    for i in range(nx - 1):
        for j in range(nz - 1):
            a = i * nz + j
            Q.append((a, a + nz, a + nz + 1, a + 1))
            C.append(fc((Y[i, j] + Y[i + 1, j + 1]) / 2, (X[i, j] + X[i + 1, j]) / 2, (Z[i, j] + Z[i, j + 1]) / 2))
    return Mesh(V, None, np.asarray(C, float), layer, np.asarray(Q, int))


def poly3(pts, c):
    return Mesh(pts, [tuple(range(len(pts)))], c)


def torus(R, r, n, m, c):
    prof = [(R + r * math.cos(2 * math.pi * k / m), r * math.sin(2 * math.pi * k / m)) for k in range(m + 1)]
    return lathe(prof, n, c)


# --------------------------------------------------------------- render
LIGHT = np.array([-0.45, 0.75, -0.55])
LIGHT = LIGHT / np.linalg.norm(LIGHT)


class Camera:
    def __init__(self, yaw=0.0, pitch=0.42, dist=7.5, target=(0, 0.9, 0), f=1050, cx=1440, cy=640):
        self.yaw, self.pitch, self.dist = yaw, pitch, dist
        self.target = np.asarray(target, float)
        self.f, self.cx, self.cy = f, cx, cy

    def cam(self, V):
        p = V - self.target
        x, y, z = p[..., 0], p[..., 1], p[..., 2]
        c, s = math.cos(self.yaw), math.sin(self.yaw)
        x, z = x * c - z * s, x * s + z * c
        c, s = math.cos(self.pitch), math.sin(self.pitch)
        y, z = y * c + z * s, -y * s + z * c
        return np.stack([x, y, z + self.dist], -1)

    def proj(self, P):
        z = np.maximum(P[..., 2], 0.05)
        return self.cx + self.f * P[..., 0] / z, self.cy - self.f * P[..., 1] / z


def render(draw, objs, cam, world_scale=1.0, outline=True):
    """Draw objects. Returns list of (x, y, Label) for the caller to draw text."""
    items = []
    labels = []
    for o in objs:
        if isinstance(o, Mesh):
            if len(o.Q) == 0:
                continue
            P = cam.cam(o.V * world_scale)
            Fp = P[o.Q]                      # (m, 4, 3)
            cen = Fp.mean(1)
            n1 = np.cross(Fp[:, 1] - Fp[:, 0], Fp[:, 2] - Fp[:, 0])
            n2 = np.cross(Fp[:, 2] - Fp[:, 0], Fp[:, 3] - Fp[:, 0])
            l1 = np.linalg.norm(n1, axis=1)
            l2 = np.linalg.norm(n2, axis=1)
            n = np.where((l1 >= l2)[:, None], n1, n2)
            ln = np.maximum(np.linalg.norm(n, axis=1), 1e-9)
            n = n / ln[:, None]
            flip = np.sum(n * cen, 1) > 0
            n[flip] *= -1
            sh = 0.40 + 0.72 * np.clip(n @ LIGHT, 0, 1)
            cols = np.clip(o.C * sh[:, None], 0, 255).astype(int)
            sx, sy = cam.proj(Fp)
            ok = Fp[..., 2].min(1) > 0.2
            for i in np.nonzero(ok)[0]:
                pts = [(sx[i, k], sy[i, k]) for k in range(4)]
                items.append((o.layer, -cen[i, 2], 0, pts, tuple(cols[i])))
        elif isinstance(o, Lines):
            P = cam.cam(o.P * world_scale)
            sx, sy = cam.proj(P)
            for k in range(len(P) - 1):
                if P[k, 2] > 0.2 and P[k + 1, 2] > 0.2:
                    items.append((o.layer, -(P[k, 2] + P[k + 1, 2]) / 2 + 0.01, 1,
                                  [(sx[k], sy[k]), (sx[k + 1], sy[k + 1])], (o.color, o.width)))
        elif isinstance(o, Points):
            P = cam.cam(o.P * world_scale)
            sx, sy = cam.proj(P)
            for k in range(len(P)):
                if P[k, 2] > 0.2:
                    r = o.radius * 7.5 / P[k, 2] * world_scale
                    items.append((o.layer, -P[k, 2] + 0.01, 2, (sx[k], sy[k], r), o.color))
        elif isinstance(o, Label):
            P = cam.cam(o.pos[None] * world_scale)
            sx, sy = cam.proj(P)
            labels.append((sx[0], sy[0], o))
    items.sort(key=lambda it: (it[0], it[1]))
    for layer, _, kind, g, c in items:
        if kind == 0:
            draw.polygon(g, fill=c, outline=c if outline else None)
        elif kind == 1:
            draw.line(g, fill=c[0], width=max(1, int(c[1])))
        else:
            x, y, r = g
            draw.ellipse((x - r, y - r, x + r, y + r), fill=c)
    return labels
