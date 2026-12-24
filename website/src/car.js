import * as THREE from 'three';
import { mergeGeometries } from "three/utils";

const strip = g => { const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (!/^(position|normal|uv)$/.test(k)) n.deleteAttribute(k); return n; };

// Skin a stack of equal-length closed rings, sharing vertices for smooth shading.
function loft(rings, capEnd = false) {
  const n = rings[0].length, p = [], ix = [];
  rings.forEach(r => r.forEach(v => p.push(...v)));
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < n; j++) {
    const a = i * n + j, b = i * n + (j + 1) % n, c = a + n, d = b + n; ix.push(a, b, d, a, d, c);
  }
  if (capEnd) {
    const l = rings.length - 1, c = rings[l].reduce((s, v) => s.map((q, i) => q + v[i] / n), [0, 0, 0]);
    p.push(...c); for (let j = 0; j < n; j++) ix.push(l * n + j, l * n + (j + 1) % n, p.length / 3 - 1);
  }
  // make sure the faces point outwards whichever way the rings run
  let vol = 0; const P = i => new THREE.Vector3(p[i * 3], p[i * 3 + 1] - .8, p[i * 3 + 2]);
  for (let i = 0; i < ix.length; i += 3) vol += P(ix[i]).dot(P(ix[i + 1]).cross(P(ix[i + 2])));
  if (vol < 0) ix.reverse();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2));
  g.setIndex(ix); g.computeVertexNormals(); return strip(g);
}
const roundRect = (hw, z0, z1, r, y) => {
  const out = [];
  for (const [cx, cz, a] of [[hw - r, z1 - r, 0], [-hw + r, z1 - r, 1], [-hw + r, z0 + r, 2], [hw - r, z0 + r, 3]])
    for (let i = 0; i < 6; i++) { const t = (a + i / 5) * Math.PI / 2; out.push([cx + Math.cos(t) * r, y, cz + Math.sin(t) * r]); }
  return out.reverse();
};
const at = (g, x, y, z, rx = 0, ry = 0, rz = 0) => strip(g).applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
const box = (w, h, d, ...r) => at(new THREE.BoxGeometry(w, h, d), ...r);
function bar(a, b, w, d) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), g = new THREE.BoxGeometry(w, A.distanceTo(B), d);
  return strip(g).applyMatrix4(new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()), new THREE.Vector3(1, 1, 1)));
}

// Front of the car points to +z.
export function carParts(suv) {
  const up = suv ? .16 : 0, S = suv
    ? [[-2.25, .7, .5, .95], [-2.2, .83, .4, 1.08], [-2, .9, .32, 1.1], [-1.2, .935, .28, 1.1], [0, .94, .26, 1.08], [1, .935, .28, 1.07], [1.6, .92, .3, 1.02], [2.05, .86, .34, .93], [2.24, .72, .42, .8]]
    : [[-2.34, .66, .42, .8], [-2.28, .8, .32, .94], [-2.05, .88, .25, .99], [-1.3, .91, .21, .97], [0, .915, .2, .94], [1, .91, .21, .92], [1.65, .895, .23, .86], [2.12, .83, .27, .75], [2.32, .68, .35, .62]];
  const ring = ([z, w, b, t]) => {
    const H = t - b, half = [[.84, b], [.965, b + .12 * H], [1, b + .42 * H], [.99, b + .68 * H], [.95, b + .87 * H], [.84, b + .98 * H], [.45, t + .02]];
    return [...half.map(([k, y]) => [k * w, y, z]), ...half.reverse().map(([k, y]) => [-k * w, y, z])];
  };
  const rings = S.map(ring), shut = (r, k) => { const cy = r.reduce((s, v) => s + v[1], 0) / r.length; return r.map(([x, y, z]) => [x * k, cy + (y - cy) * k, z]); };
  const paint = [loft([shut(rings[0], .01), shut(rings[0], .9), ...rings, shut(rings.at(-1), .9), shut(rings.at(-1), .01)].reverse())];

  const yb = .9 + up, yt = suv ? 1.6 : 1.4, B = suv ? [-2.02, .98] : [-1.78, 1.08], T = suv ? [-1.6, .18] : [-1.02, .22], tw = suv ? .66 : .6;
  const glass = [loft([roundRect(.83, ...B, .14, yb), roundRect((.83 + tw) / 2 + .03, (B[0] + T[0]) / 2 - .02, (B[1] + T[1]) / 2 + .03, .14, (yb + yt) / 2), roundRect(tw, ...T, .14, yt)])];
  paint.push(loft([roundRect(tw + .015, T[0] - .04, T[1] + .05, .15, yt - .03), roundRect(tw + .01, T[0] - .03, T[1] + .03, .16, yt + .02), roundRect(tw - .08, T[0] + .08, T[1] - .08, .15, yt + .06), roundRect(tw - .3, T[0] + .35, T[1] - .35, .12, yt + .075)], true));
  const black = [], metal = [], tyre = [], tail = [], head = [], plate = [], ez = S.at(-1)[0], rz = S[0][0];
  for (const s of [-1, 1]) {
    paint.push(bar([s * .79, yb, B[1] - .08], [s * (tw - .05), yt - .01, T[1] - .07], .06, .07), bar([s * .78, yb, B[0] + .12], [s * (tw - .05), yt - .02, T[0] + .16], .06, suv ? .18 : .22));
    black.push(bar([s * .835, yb, -.42], [s * (tw + .012), yt, -.42], .03, .1));
    if (suv) { black.push(bar([s * .825, yb, -1.4], [s * (tw + .012), yt, -1.3], .03, .1)); metal.push(box(.04, .04, 1.5, s * .52, yt + .1, -.72)); }
    paint.push(box(.2, .12, .1, s * .97, yb + .07, .72));
    metal.push(box(.012, .02, 2.4, s * .845, yb + .01, -.35));
    black.push(box(.02, .03, .16, s * .925, yb - .13, -.35), box(.02, .03, .16, s * .925, yb - .13, -1.15), box(.03, .1, 2.0, s * .9, .27 + up * .6, 0));
    head.push(box(.34, .1, .2, s * .56, .64 + up * 1.5, ez - .11, 0, s * .28));
    tail.push(box(.4, .13, .16, s * .56, .8 + up, rz + .06, 0, -s * .22));
    for (const z of [1.42, -1.4]) {
      const R = suv ? .37 : .335, y = R;
      black.push(at(new THREE.CylinderGeometry(R + .075, R + .075, .1, 26), s * (suv ? .895 : .872), y + .02, z, 0, 0, Math.PI / 2));
      tyre.push(at(new THREE.CylinderGeometry(R, R, .22, 26), s * .83, y, z, 0, 0, Math.PI / 2));
      metal.push(at(new THREE.TorusGeometry(R * .66, .022, 6, 24), s * .945, y, z, 0, Math.PI / 2, 0));
      for (let k = 0; k < 5; k++) { const a = k / 5 * 6.283; metal.push(box(.02, R * .66, .055, s * .945, y + Math.cos(a) * R * .33, z + Math.sin(a) * R * .33, a)); }
    }
  }
  black.push(box(1.0, .16, .1, 0, .5 + up, ez - .02), box(1.25, .14, .12, 0, .4 + up * .8, rz + .04), box(1.3, .08, .3, 0, .28 + up * .7, ez - .2));
  plate.push(box(.46, .11, .03, 0, .5 + up, ez + .04), box(.46, .11, .03, 0, .68 + up, rz - .015));
  return Object.fromEntries(Object.entries({ paint, glass, black, metal, tyre, tail, head, plate }).map(([k, v]) => [k, mergeGeometries(v)]));
}
