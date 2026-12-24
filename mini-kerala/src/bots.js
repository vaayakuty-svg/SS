// Computer players: they walk by the same height map as people, look for the nearest opponent and shoot.
import ground from '../public/ground.bin';
import roof from '../public/roof.bin';
const G = new Int16Array(ground), N = 200, OPEN = new Uint8Array(N * N);   // 10 cm cells
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * 800 + i * 2; OPEN[j * N + i] = G[a] > -32000 && G[a + 1] > -32000 && G[a + 400] > -32000 && G[a + 401] > -32000 ? 1 : 0; }
const id = (x, z) => Math.min(N - 1, Math.max(0, Math.floor((10 - z) * 10))) * N + Math.min(N - 1, Math.max(0, Math.floor((x + 10) * 10)));
// what one stands on in a match: ground, roof or water, in units. Same in index.html
const F = new Float32Array(400 * 400), H = new Int16Array(roof); for (let c = 0, k = 0; c < F.length; c++) F[c] = G[c] === -32768 ? H[k++] / 1000 : G[c] === -32767 ? -.12 : G[c] / 1000;
export const floor = (x, z) => { const i = Math.floor((x + 10) * 20), j = Math.floor((10 - z) * 20); return i < 0 || j < 0 || i > 399 || j > 399 ? -.12 : F[j * 400 + i]; };
// how far along the line (0-1) a house or hillside stops a shot, or null
export function blocked(x, y, z, X, Y, Z) {
  const d = Math.hypot(X - x, Z - z);
  for (let s = .12; s < d - .1; s += .05) { const t = s / d; if (floor(x + (X - x) * t, z + (Z - z) * t) > y + (Y - y) * t) return t; }
  return null;
}
const D = new Int32Array(N * N), Q = new Int32Array(N * N);
// steps to the target for every cell on the way
function field(from, to) {
  D.fill(-1); let h = 0, t = 0; Q[t++] = to; D[to] = 0;
  while (h < t) { const c = Q[h++]; if (c === from) break; const x = c % N; for (const n of [x ? c - 1 : -1, x < N - 1 ? c + 1 : -1, c - N, c + N]) if (n >= 0 && n < N * N && D[n] < 0 && (OPEN[n] || n === from)) { D[n] = D[c] + 1; Q[t++] = n; } }
  return D[from] >= 0;
}
export class Brain {
  constructor() { this.path = []; this.plan = 0; this.next = 1; this.side = Math.random() < .5 ? 1 : -1; this.turn = 1; }
  // moves b and returns whom to shoot at, if any
  step(b, foes, dt, gap) {
    this.next -= dt; this.plan -= dt; this.turn -= dt; b.m = 0;
    if (this.turn < 0) { this.side = -this.side; this.turn = .6 + Math.random() * 1.4; }
    let f = null, m = 1e9; for (const o of foes) { const d = Math.hypot(o.x - b.x, o.z - b.z) + (o.out ? 6 : 0); if (d < m) { m = d; f = o; } }
    if (!f) return null;
    const d = Math.hypot(f.x - b.x, f.z - b.z), sees = d < 3.2 && !blocked(b.x, floor(b.x, b.z) + .2, b.z, f.x, f.y + .16, f.z), face = Math.atan2(f.x - b.x, f.z - b.z);
    if (sees && !f.out) {   // circle around, nearer or farther to about 1.4
      this.path = []; this.plan = 0;
      this.go(b, face + this.side * (d > 1.7 ? .7 : d < 1 ? 2.3 : 1.5), .75 * dt) || (this.side = -this.side); b.a = face;
      if (this.next < 0) { this.next = gap + .2 + Math.random() * .7; return f; }
      return null;
    }
    if (this.plan < 0 || !this.path.length) {
      this.plan = 1 + Math.random() * .5; this.path = [];
      let c = id(b.x, b.z); if (field(c, id(f.x, f.z))) while (D[c] > 0 && this.path.length < 40) { let n = c; for (const q of [c - 1, c + 1, c - N, c + N, c - N - 1, c - N + 1, c + N - 1, c + N + 1]) if (D[q] >= 0 && D[q] < D[n] && OPEN[q]) n = q; if (n === c) break; c = n; this.path.push(c); }
    }
    let left = 1.05 * dt;
    while (left > 0 && this.path.length) {
      const c = this.path[0], x = (c % N + .5) / 10 - 10, z = 10 - (Math.floor(c / N) + .5) / 10, e = Math.hypot(x - b.x, z - b.z);
      if (e > .01) b.a = Math.atan2(x - b.x, z - b.z);
      if (e <= left) { b.x = x; b.z = z; left -= e; this.path.shift(); } else { b.x += (x - b.x) * left / e; b.z += (z - b.z) * left / e; left = 0; }
      b.m = 1;
    }
    return null;
  }
  go(b, a, s) { const x = b.x + Math.sin(a) * s, z = b.z + Math.cos(a) * s; if (!OPEN[id(x, z)] || !OPEN[id(x + Math.sin(a) * .08, z + Math.cos(a) * .08)]) return false; b.x = x; b.z = z; b.m = 1; return true; }
}
