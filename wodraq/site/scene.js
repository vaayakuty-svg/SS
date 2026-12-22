// The Wodraq iron holder in 3D. Used by the website (index.html) and by the reel (../reel/reel.html).
// createStage(canvas) returns { resize, render(params, time, intro), setFinish, pointer }.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { drawLogo } from './logo.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export const FINISHES = {
  amber:  { name: 'Amber',  light: '#b8662f', dark: '#74340f', bg: ['#e3d3bb', '#bfa585'], ink: '#24140a', line: 'Warm orange-brown with a satin sheen, as in the photo.' },
  walnut: { name: 'Walnut', light: '#80502f', dark: '#3d2112', bg: ['#cdb9a2', '#94785d'], ink: '#24140a', line: 'Deep brown, for darker rooms and shelves.' },
  ash:    { name: 'Ash',    light: '#e6c99b', dark: '#bd935c', bg: ['#c3603a', '#8d3a1c'], ink: '#fff3e2', line: 'Pale and open-grained, the lightest of the four.' },
  ebony:  { name: 'Ebony',  light: '#3a302b', dark: '#15100e', bg: ['#4b423b', '#1f1a17'], ink: '#fff3e2', line: 'Near black, so the white iron stands out.' },
};

// every value a shot can set; keyframes list only what changes
export const BASE = {
  yaw: -.62, el: .16, zoom: 1, ox: 0, oy: 0, ty: 2.05, ex: 0, sunX: -.7, sunY: .8, sun: 2.7, env: .42,
  wall: .0, floor: .32, ember: 0, drop: 0, out: 0, spin: 0, steam: 0, lead: 1, coil: 1, burst: 0, ring: 0, rays: .6,
  bg1: '#e3d3bb', bg2: '#bfa585', tint: '#fff0dc',
};

const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ease = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const ca = new THREE.Color(), cb = new THREE.Color();

// keys: [[position, {changes}], ...]; changes carry forward to later keys
export function track(keys) {
  let acc = { ...BASE };
  const full = keys.map(([p, k]) => [p, acc = { ...acc, ...k }]);
  return p => {
    let i = 0;
    while (i < full.length - 2 && p >= full[i + 1][0]) i++;
    const [pa, a] = full[i], [pb, b] = full[i + 1], t = ease(pa, pb, p), o = {};
    for (const k in a) o[k] = typeof a[k] === 'string'
      ? '#' + ca.set(a[k]).lerp(cb.set(b[k]), t).getHexString() : lerp(a[k], b[k], t);
    return o;
  };
}

const NOISE = `
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float ns(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
  mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){return ns(p)*.5+ns(p*2.03)*.27+ns(p*4.1)*.15+ns(p*8.3)*.08;}`;

const W = 3, H = 2.2, D = 2.2, T = .17;

export function createStage(canvas, { ratio = 1, shadow = 2048, points = 46000 } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!window.REEL });
  renderer.setPixelRatio(ratio);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(28, 1, .1, 120);
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture;

  /* ---------- materials ---------- */
  const wood = { uLight: { value: new THREE.Color(FINISHES.amber.light) }, uDark: { value: new THREE.Color(FINISHES.amber.dark) } };
  const woodMat = (axis = 'xyz', off = 0) => {
    const m = new THREE.MeshPhysicalMaterial({ roughness: .46, clearcoat: .3, clearcoatRoughness: .38 });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, wood);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>\nvP=position.${axis}+${off.toFixed(2)};`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vP;uniform vec3 uLight,uDark;${NOISE}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          vec3 q=vP; float warp=ns(vec3(q.x*1.1,q.y*.45,q.z*1.1));
          float ring=.5+.5*sin((q.x*1.3+q.z*1.7+warp*1.5)*17.);
          float band=fbm(vec3(q.x*7.,q.y*.5,q.z*7.));
          float fib=ns(vec3(q.x*74.,q.y*1.3,q.z*74.));
          float pore=smoothstep(.66,.86,ns(vec3(q.x*150.,q.y*6.,q.z*150.)));
          float g=clamp(ring*.26+band*.62+fib*.3-.12,0.,1.);
          diffuseColor.rgb=mix(uLight,uDark,g*.8); diffuseColor.rgb*=1.-pore*.16;`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor+=(fib-.5)*.16;');
    };
    m.customProgramCacheKey = () => axis + off;
    return m;
  };
  const white = new THREE.MeshPhysicalMaterial({ color: '#f1f0ec', roughness: .34, clearcoat: .5, clearcoatRoughness: .25 });
  const dark = new THREE.MeshPhysicalMaterial({ color: '#10141a', roughness: .16, clearcoat: 1, clearcoatRoughness: .08 });
  const slate = new THREE.MeshPhysicalMaterial({ color: '#36424d', roughness: .38, clearcoat: .4 });
  const tank = new THREE.MeshPhysicalMaterial({ color: '#1d3447', roughness: .1, clearcoat: 1, clearcoatRoughness: .05 });
  const grey = new THREE.MeshPhysicalMaterial({ color: '#a3a9ad', roughness: .4 });
  const metal = new THREE.MeshStandardMaterial({ color: '#c9ccd0', roughness: .25, metalness: 1 });
  const sole = new THREE.MeshStandardMaterial({ color: '#31363c', roughness: .32, metalness: .75, emissive: '#ff3300', emissiveIntensity: 0 });
  sole.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vS;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvS=position.xy;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vS;')
      .replace('#include <emissivemap_fragment>', 'float hd=length((vS-vec2(0.,1.35))*vec2(1.5,.52));totalEmissiveRadiance*=mix(vec3(1.15,2.2,1.),vec3(.16,.05,.05),smoothstep(0.,1.15,hd));');
  };
  const hole = new THREE.MeshBasicMaterial({ color: '#120803' });

  const cordTex = (() => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 64;
    const x = c.getContext('2d'); x.fillStyle = '#f0eee8'; x.fillRect(0, 0, 64, 64);
    x.fillStyle = '#5d6370';
    for (const [a, b] of [[16, 16], [48, 48]]) { x.beginPath(); x.ellipse(a, b, 9, 6, .5, 0, 7); x.fill(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  })();
  const cord = (pts, r, seg, closed) => {
    const curve = pts.getPoint ? pts : new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'centripetal');
    const t = cordTex.clone(); t.needsUpdate = true; t.repeat.set(curve.getLength() / .2, 2);
    const m = new THREE.Mesh(new THREE.TubeGeometry(curve, seg, r, 12), new THREE.MeshStandardMaterial({ map: t, roughness: .85 }));
    m.userData.n = m.geometry.index.count; m.userData.row = 12 * 6; return m;
  };
  const drawTo = (m, k) => { m.visible = k > .002; m.geometry.setDrawRange(0, Math.round(m.userData.n * k / m.userData.row) * m.userData.row); };

  /* ---------- holder ---------- */
  const model = new THREE.Group(); scene.add(model);
  const part = (y, x = 0, z = 0) => { const g = new THREE.Group(); g.userData.to = new THREE.Vector3(x, y, z); model.add(g); return g; };
  const P = { iron: part(9.4), back: part(5.1, 0, .9), front: part(2.35, 0, -1), sides: part(0), base: part(-1), pad: part(-3.7, -1.9) };
  const add = (g, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  const slab = (shape, d, b = .012) => new THREE.ExtrudeGeometry(shape, { depth: d - 2 * b, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 3, curveSegments: 48 }).translate(0, 0, b);

  // front panel: two quarter curves falling to a gap for the handle and cord
  const f = new THREE.Shape(), n = .44, lo = .56, r = .1;
  f.moveTo(-W / 2, 0); f.lineTo(W / 2, 0); f.lineTo(W / 2, H); f.lineTo(1.3, H);
  f.bezierCurveTo(.86, H, n + .02, 1.62, n, lo + r); f.quadraticCurveTo(n, lo, n - r, lo);
  f.lineTo(-n + r, lo); f.quadraticCurveTo(-n, lo, -n, lo + r);
  f.bezierCurveTo(-n - .02, 1.62, -.86, H, -1.3, H); f.lineTo(-W / 2, H); f.closePath();
  add(P.front, slab(f, T), woodMat('xyz', 2), 0, 0, D / 2 - T);

  const rect = (w, h) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.closePath(); return s; };
  for (const s of [-1, 1]) add(P.sides, slab(rect(D - T, H), T), woodMat('zyx', 5 + s), s > 0 ? W / 2 - T : -W / 2, 0, -T / 2).rotation.y = Math.PI / 2;
  add(P.base, new RoundedBoxGeometry(W - 2 * T, T, D - T, 3, .02), woodMat('yxz', 8), 0, lo - T / 2, -T / 2); // shelf level with the gap: the iron stands on it
  add(P.back, slab(rect(W - 2 * T, H), T), woodMat('xyz', 11), 0, 0, -D / 2);
  const a = new THREE.Shape(), R = 1.16; a.moveTo(-R, 0); a.lineTo(R, 0); a.lineTo(R, 2.9); a.absarc(0, 2.9, R, 0, Math.PI); a.closePath();
  const hp = new THREE.Path(); hp.absarc(0, 3.35, .055, 0, 7); a.holes.push(hp);
  add(P.back, slab(a, T), woodMat('xyz', 14), 0, 0, -D / 2 + T);
  add(P.back, new THREE.CircleGeometry(.056, 20), hole, 0, 3.35, -D / 2 + T + .06);

  // spool for the cord
  const px = W / 2, py = 1.22;
  const rr = (w, h, q) => { const s = new THREE.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + q, y); s.lineTo(x + w - q, y); s.absarc(x + w - q, y + q, q, -Math.PI / 2, 0); s.lineTo(x + w, y + h - q); s.absarc(x + w - q, y + h - q, q, 0, Math.PI / 2); s.lineTo(x + q, y + h); s.absarc(x + q, y + h - q, q, Math.PI / 2, Math.PI); s.lineTo(x, y + q); s.absarc(x + q, y + q, q, Math.PI, Math.PI * 1.5); return s; };
  add(P.pad, slab(rr(1, 1.98, .24), .22, .025), woodMat('xyz', 17), px + .52, py, 0).rotation.y = Math.PI / 2;
  add(P.pad, new RoundedBoxGeometry(.56, 1.2, .5, 3, .08), woodMat('xyz', 20), px + .27, py, 0);
  add(P.pad, new THREE.CircleGeometry(.05, 20), hole, px + .742, py, 0).rotation.y = Math.PI / 2;
  class Coil extends THREE.Curve {
    getPoint(t, o = new THREE.Vector3()) {
      const k = t * 7, th = k * Math.PI * 2 + .2, two = ease(3.8, 4.2, k), g = two * .12;
      const x = px + (k < 4 ? .09 + k * .092 : .45 - (k - 4) * .1);
      const c = Math.cos(th), s = Math.sin(th), e = v => Math.sign(v) * Math.pow(Math.abs(v), .72);
      return o.set(x, py - e(s) * (.84 + g), e(c) * (.5 + g));
    }
  }
  const coil = cord(new Coil(), .062, 620); coil.castShadow = coil.receiveShadow = true; P.pad.add(coil);
  const tail = new THREE.Group(); P.pad.add(tail);
  const tl = cord([[px + .2, .5, .55], [px + .3, .2, .5], [px + .46, .11, .62], [px + .6, .12, .8]], .062, 40); tl.castShadow = true; tail.add(tl);
  const plug = new THREE.Group(); plug.position.set(px + .62, .14, .84); plug.rotation.y = .62; tail.add(plug);
  for (let i = 0; i < 4; i++) add(plug, new THREE.CylinderGeometry(.085, .085, .035, 16), white, 0, 0, i * .055).rotation.x = Math.PI / 2;
  add(plug, new RoundedBoxGeometry(.3, .18, .3, 3, .05), white, 0, 0, .34);
  for (const s of [-1, 1]) add(plug, new THREE.CylinderGeometry(.02, .02, .24, 10), metal, s * .07, 0, .58).rotation.x = Math.PI / 2;

  /* ---------- wordmark on the wood ---------- */
  const mark = document.createElement('canvas'); mark.width = 1024; mark.height = 320;
  const markTex = new THREE.CanvasTexture(mark); markTex.colorSpace = THREE.SRGBColorSpace; markTex.anisotropy = 8;
  const drawMark = (c, color) => { const x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height); drawLogo(x, c.width, color); };
  const label = new THREE.Mesh(new THREE.PlaneGeometry(.64, .2), new THREE.MeshStandardMaterial({ map: markTex, transparent: true, roughness: .5, polygonOffset: true, polygonOffsetFactor: -2 }));
  label.position.set(-1.03, .52, D / 2 + .004); P.front.add(label);

  /* ---------- iron: x across, y heel to tip, z sole to handle ---------- */
  const drop = (hw, L, y0 = 0) => {
    const o = [], N = 44, w = v => hw * Math.pow(1 - Math.pow(v, 2.1), .78) * Math.sqrt(1 - Math.pow(1 - clamp(v / .09), 2));
    for (let i = 0; i <= N; i++) { const v = Math.pow(i / N, 1.5); o.push([w(v), y0 + v * L]); }
    for (let i = N - 1; i > 0; i--) { const v = Math.pow(i / N, 1.5); o.push([-w(v), y0 + v * L]); }
    return o;
  };
  const loft = L => {
    const pos = [], idx = [], m = L[0].p.length;
    L.forEach(l => l.p.forEach(([x, y]) => pos.push(x, y, l.z)));
    for (let j = 0; j < L.length - 1; j++) for (let i = 0; i < m; i++) { const i2 = (i + 1) % m, A = j * m + i, B = j * m + i2; idx.push(A, B, B + m, A, B + m, A + m); }
    for (const [l, up] of [[L[0], 0], [L.at(-1), 1]]) {
      const b = pos.length / 3; l.p.forEach(([x, y]) => pos.push(x, y, l.z));
      const c = pos.length / 3; pos.push(0, l.p[0][1] + .4 * (l.p[m >> 1][1] - l.p[0][1]), l.z);
      for (let i = 0; i < m; i++) up ? idx.push(c, b + i, b + (i + 1) % m) : idx.push(c, b + (i + 1) % m, b + i);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  };
  const iron = P.iron, body = new THREE.Group(); iron.add(body);
  add(body, loft([{ z: 0, p: drop(.68, 3.86) }, { z: .02, p: drop(.71, 3.92, -.02) }, { z: .08, p: drop(.71, 3.92, -.02) }]), sole);
  add(body, loft([{ z: .08, p: drop(.66, 3.82) }, { z: .12, p: drop(.69, 3.86, -.01) }, { z: .26, p: drop(.685, 3.84, -.01) }, { z: .36, p: drop(.65, 3.74, 0) }, { z: .42, p: drop(.57, 3.6, .04) }]), white);
  add(body, loft([{ z: .38, p: drop(.56, 3.4, .1) }, { z: .65, p: drop(.53, 3.1, .1) }, { z: .9, p: drop(.46, 2.75, .1) }, { z: 1.12, p: drop(.36, 2.3, .14) }, { z: 1.28, p: drop(.24, 1.8, .3) }]), dark);
  const outer = new THREE.CatmullRomCurve3([[.36, 3.72], [.78, 3.2], [1.16, 2.55], [1.44, 1.85], [1.52, 1.2], [1.4, .55], [1.16, .06]].map(([z, y]) => new THREE.Vector3(z, y, 0)));
  const inner = [[1.0, .02], [.42, .02], [.42, .16], [.92, .2], [1.16, .6], [1.27, 1.2], [1.2, 1.8], [.93, 2.5], [.6, 3.05], [.34, 3.45]];
  const hs = new THREE.Shape(); outer.getPoints(50).forEach((p, i) => i ? hs.lineTo(p.x, p.y) : hs.moveTo(p.x, p.y)); hs.lineTo(...inner[0]); hs.lineTo(...inner[1]); hs.lineTo(...inner[2]); hs.splineThru(inner.slice(3).map(p => new THREE.Vector2(...p))); hs.closePath();
  const hw = .3, hg = new THREE.ExtrudeGeometry(hs, { depth: hw, bevelThickness: .12, bevelSize: .09, bevelOffset: -.09, bevelSegments: 8, curveSegments: 40 }).translate(0, 0, -hw / 2);
  add(body, hg, white).rotation.y = -Math.PI / 2;
  const onHandle = (geo, mat, u, lift, x = 0) => { const p = outer.getPointAt(u), t = outer.getTangentAt(u), m = add(body, geo, mat, x, p.y + t.x * lift, p.x - t.y * lift); m.rotation.x = Math.atan2(-t.x, -t.y); return m; };
  onHandle(new RoundedBoxGeometry(.36, .78, .1, 4, .05), tank, .33, .0);
  onHandle(new THREE.CylinderGeometry(.13, .14, .1, 32).rotateX(Math.PI / 2), slate, .32, .05).scale.x = .8;
  onHandle(new THREE.TorusGeometry(.135, .014, 8, 32), metal, .32, .1).scale.x = .8;
  onHandle(new RoundedBoxGeometry(.4, .14, .16, 4, .05), slate, .485, .05);
  for (const s of [-1, 1]) onHandle(new RoundedBoxGeometry(.2, .42, .2, 4, .05), slate, .575, .06, s * .105);
  for (const s of [-1, 1]) {
    const g = new THREE.Group(); g.position.set(s * .47, 1.4, .84); g.rotation.set(0, s * Math.PI / 2, 0); g.rotateX(-.14); g.scale.x = .98 / 1.2; body.add(g);
    add(g, new THREE.CylinderGeometry(.33, .34, .12, 48).rotateX(Math.PI / 2), white, 0, 0, .02);
    add(g, new THREE.CylinderGeometry(.27, .27, .1, 48).rotateX(Math.PI / 2), grey, 0, 0, .07);
    add(g, new THREE.TorusGeometry(.19, .008, 6, 48), slate, 0, 0, .122);
    add(g, new RoundedBoxGeometry(.035, .11, .02, 2, .008), slate, 0, .2, .122);
    for (let i = 0; i < 30; i++) { const t = i / 30 * Math.PI * 2, m = add(g, new THREE.BoxGeometry(.02, .02, .1), grey, Math.cos(t) * .335, Math.sin(t) * .335, .02); m.rotation.z = t; }
  }
  const relief = new THREE.Group(); relief.position.set(0, .2, 1.24); relief.rotation.x = Math.PI / 2 + .35; body.add(relief);
  for (let i = 0; i < 6; i++) add(relief, new THREE.TorusGeometry(.075 - i * .003, .02, 8, 18).rotateX(Math.PI / 2), white, 0, i * .055, 0);

  // seated: heel on the shelf, plate against the arch, right edge by the side wall, handle filling the gap
  const HOME = { p: new THREE.Vector3(.5, lo + .005, -.42), r: new THREE.Euler(0, -.4, 0) };
  body.scale.set(1.2, .98, 1.2); body.position.copy(HOME.p); body.rotation.copy(HOME.r); body.updateMatrix();
  const cp = (y, z) => new THREE.Vector3(0, y, z).applyMatrix4(body.matrix).toArray();
  const lead = cord([cp(.12, 1.48), cp(.04, 1.6), [-.22, .4, 1.42], [0, .23, 1.34], [.5, .15, 1.24], [1.1, .14, 1.22], [1.55, .2, 1.18], [1.72, .34, .95], [1.66, .62, .62], [px + .09, py - .2, .5]], .062, 260);
  lead.castShadow = lead.receiveShadow = true; model.add(lead);

  /* ---------- floor, wall, offcuts, orbiting words ---------- */
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), new THREE.ShadowMaterial({ color: '#2a1406', opacity: .3 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), new THREE.ShadowMaterial({ color: '#2a1406', opacity: .3 })); wall.position.set(0, 20, -2.4); wall.receiveShadow = true; scene.add(wall);

  const NB = 90, blocks = new THREE.InstancedMesh(new RoundedBoxGeometry(.85, .3, .3, 3, .05), woodMat('yxz', 23), NB); blocks.frustumCulled = false; scene.add(blocks);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const bl = Array.from({ length: NB }, () => ({ a: rnd() * 6.283, r: Math.sqrt(rnd()), z: rnd(), s: .6 + rnd() * .9, ax: new THREE.Vector3(rnd() - .5, rnd() - .5, rnd() - .5).normalize(), w: 2 + rnd() * 4 }));
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

  const ringC = document.createElement('canvas'); ringC.width = 4096; ringC.height = 160;
  const ringT = new THREE.CanvasTexture(ringC); ringT.colorSpace = THREE.SRGBColorSpace; ringT.anisotropy = 8;
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(3.05, 3.05, 19.16 * 160 / 4096, 128, 1, true), new THREE.MeshBasicMaterial({ map: ringT, transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false })); ring.rotation.z = .16; scene.add(ring);
  const drawText = () => {
    drawMark(mark, '#fff8ee'); markTex.needsUpdate = true;
    const x = ringC.getContext('2d'); x.clearRect(0, 0, 4096, 160); x.fillStyle = '#24140a'; x.font = '500 104px Outfit, sans-serif'; x.textBaseline = 'middle'; x.textAlign = 'center';
    ['one long curve', 'and its mirror', 'room for the handle'].forEach((s, i) => x.fillText(s, 4096 * (i + .5) / 3, 82)); ringT.needsUpdate = true;
  };

  /* ---------- lights ---------- */
  const sun = new THREE.DirectionalLight('#fff', 3); sun.castShadow = true; sun.shadow.mapSize.set(shadow, shadow); sun.shadow.radius = 5; sun.shadow.bias = -.0004; sun.shadow.normalBias = .025;
  Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 8, bottom: -7, near: 1, far: 50 }); scene.add(sun, sun.target);
  const rim = new THREE.DirectionalLight('#ffd9b0', 0); rim.position.set(5, 4, -6); scene.add(rim);
  const hot = new THREE.PointLight('#ff5a14', 0, 9, 1.6); scene.add(hot);

  /* ---------- backdrop: plaster, drifting window light ---------- */
  const bgU = { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, t: { value: 0 }, rays: { value: .6 }, rev: { value: 1 }, asp: { value: 1 } };
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: bgU, depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,1.,1.);}',
    fragmentShader: `varying vec2 v;uniform vec3 a,b;uniform float t,rays,rev,asp;${NOISE}
    void main(){vec2 p=(v-.5)*vec2(asp,1.);
      float w=fbm(vec3(p*1.3,t*.03))*.5;
      float d=p.x*.62+p.y*.8+w*.35+sin(t*.12)*.06;
      float beam=smoothstep(-.32,-.06,d)*(1.-smoothstep(.10,.30,d))+.75*smoothstep(.42,.6,d)*(1.-smoothstep(.74,.95,d));
      vec3 c=mix(b,a,clamp(mix(v.y*.55+.4,beam,rays),0.,1.));
      float pl=ns(vec3(p*150.,2.))*.5+ns(vec3(p*330.,5.))*.5; c*=1.+(pl-.5)*.055;
      float n=fbm(vec3(p*2.6,t*.12+3.))+(v.y-.5)*-.25;
      float r=smoothstep(0.,.24,rev*1.5-n-.12);
      c=mix(vec3(.0045,.003,.0022),c,rev>=1.?1.:r);
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
      gl_FragColor.rgb+=(h31(vec3(gl_FragCoord.xy,1.))-.5)/160.;}` }));
  bg.frustumCulled = false; bg.renderOrder = -10; scene.add(bg);

  /* ---------- particles: wordmark -> cloud -> holder ---------- */
  const place = (o, t = 0) => { o.position.copy(HOME.p); o.rotation.copy(HOME.r); };
  place(body); body.updateMatrix(); model.updateMatrixWorld(true);
  const samples = () => {
    const faces = [], edges = []; let A = 0, E = 0; const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
    // the intro forms the empty holder: no iron, no cord
    const skip = new Set([coil, lead]); for (const g of [iron, tail]) g.traverse(m => skip.add(m));
    model.traverse(m => {
      if (skip.has(m) || !m.isMesh || m === label || m.material === hole) return;
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry, p = g.attributes.position;
      for (let i = 0; i < p.count; i += 3) { v.forEach((q, j) => q.fromBufferAttribute(p, i + j).applyMatrix4(m.matrixWorld)); const ar = e1.subVectors(v[1], v[0]).cross(e2.subVectors(v[2], v[0])).length(); if (ar > 1e-7) { A += ar; faces.push([A, v.map(q => q.toArray())]); } }
      const q = new THREE.EdgesGeometry(m.geometry, 14).attributes.position;
      for (let i = 0; i < q.count; i += 2) { v[0].fromBufferAttribute(q, i).applyMatrix4(m.matrixWorld); v[1].fromBufferAttribute(q, i + 1).applyMatrix4(m.matrixWorld); const l = v[0].distanceTo(v[1]); if (l > 1e-4) { E += l; edges.push([E, v[0].toArray(), v[1].toArray()]); } }
    });
    const find = (arr, x) => { let lo = 0, hi = arr.length - 1; while (lo < hi) { const k = (lo + hi) >> 1; arr[k][0] < x ? lo = k + 1 : hi = k; } return arr[lo]; };
    const out = new Float32Array(points * 3);
    for (let i = 0; i < points; i++) {
      if (i % 5 < 2) { const [, p, q] = find(edges, rnd() * E), t = rnd(); for (let k = 0; k < 3; k++) out[i * 3 + k] = lerp(p[k], q[k], t) + (rnd() - .5) * .012; }
      else { const [, t] = find(faces, rnd() * A); let u = rnd(), w = rnd(); if (u + w > 1) { u = 1 - u; w = 1 - w; } for (let k = 0; k < 3; k++) out[i * 3 + k] = t[0][k] + (t[1][k] - t[0][k]) * u + (t[2][k] - t[0][k]) * w; }
    }
    return out;
  };
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(samples(), 3));
  const rs = new Float32Array(points * 4); for (let i = 0; i < rs.length; i++) rs[i] = rnd();
  pg.setAttribute('rs', new THREE.BufferAttribute(rs, 4));
  const wordA = new THREE.BufferAttribute(new Float32Array(points * 2), 2); pg.setAttribute('word', wordA);
  const pU = { t: { value: 0 }, k: { value: 0 }, al: { value: 1 }, mdl: { value: new THREE.Matrix4() }, ww: { value: 5 }, cy: { value: 2 }, px: { value: 2 } };
  const pts = new THREE.Points(pg, new THREE.ShaderMaterial({
    uniforms: pU, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    vertexShader: `attribute vec4 rs;attribute vec2 word;uniform float t,k,ww,cy,px;uniform mat4 mdl;varying float va;${NOISE}
    vec3 sw(vec3 p){return vec3(ns(p)-.5,ns(p+17.)-.5,ns(p+41.)-.5);}
    void main(){
      vec3 A=vec3(word.x*ww,cy+word.y*ww,1.5);
      float an=rs.x*6.283+t*(.7+rs.y*.5), ra=1.5+rs.z*1.5;
      vec3 B=vec3(cos(an)*ra,cy+sin(an)*ra*.8-.3,sin(an*2.+rs.w*6.)*1.4)+sw(vec3(rs.xy*5.,t*.4))*2.6;
      vec3 C=(mdl*vec4(position,1.)).xyz;
      float a1=smoothstep(0.,1.,clamp(k*1.7-(word.x+.5)*.7,0.,1.)), a2=smoothstep(0.,1.,clamp((k-1.)*1.6-rs.y*.6,0.,1.));
      vec3 p=mix(mix(A,B,a1),C,a2);
      p+=sw(p*.9+t*.3)*2.4*(a1*(1.-a1)*2.+a2*(1.-a2)*2.);
      vec4 mv=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv;
      gl_PointSize=px*(1.+rs.w*.9); va=mix(.75,mix(.5,.95,a2),a1)*(.45+rs.z*.55);}`,
    fragmentShader: `uniform float al;varying float va;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(1.,.86,.7)*va*al*smoothstep(.5,.2,d),1.);}` }));
  pts.frustumCulled = false; pts.renderOrder = 20; scene.add(pts);

  /* ---------- heat leaving the plate ---------- */
  const NS = 9000, sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NS * 3), 3));
  const s4 = new Float32Array(NS * 4); for (let i = 0; i < s4.length; i++) s4[i] = rnd(); sg.setAttribute('rs', new THREE.BufferAttribute(s4, 4));
  const sU = { t: pU.t, al: { value: 0 }, heat: { value: 0 }, px: pU.px, o: { value: new THREE.Vector3() }, m: { value: new THREE.Vector3(99, 99, 0) } };
  const steam = new THREE.Points(sg, new THREE.ShaderMaterial({
    uniforms: sU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    vertexShader: `attribute vec4 rs;uniform float t,px;uniform vec3 o,m;varying float va;varying float vh;${NOISE}
    void main(){float l=fract(rs.x+t*(.045+rs.y*.05));float st=floor(rs.z*9.);
      vec3 p=o+vec3((rs.w-.5)*1.1,l*7.5-.2+rs.z*1.2,(rs.y-.5)*.8);
      vec3 q=vec3(st*3.1,p.y*.42-t*.22,t*.08);
      p.x+=(ns(q)-.5)*5.2*l+(ns(q*2.7+7.)-.5)*1.5*l+(rs.w-.5)*.35; p.z+=(ns(q+23.)-.5)*3.6*l;
      vec2 d=p.xy-m.xy; float g=exp(-dot(d,d)*.9); p.xy+=normalize(d+1e-4)*g*1.1;
      vec4 mv=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=px*(.6+rs.y);
      vh=1.-l;va=smoothstep(0.,.08,l)*(1.-smoothstep(.55,1.,l))*(.25+rs.z*.5);}`,
    fragmentShader: `uniform float al,heat;varying float va,vh;void main(){float d=length(gl_PointCoord-.5);vec3 c=mix(vec3(.85,.8,.74),vec3(1.,.42,.12),heat*vh);gl_FragColor=vec4(c*va*al*smoothstep(.5,.15,d),1.);}` }));
  steam.frustumCulled = false; steam.renderOrder = 15; scene.add(steam);

  const sampleWord = () => {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 320; drawMark(c, '#fff');
    const d = c.getContext('2d').getImageData(0, 0, 1024, 320).data, on = []; let x0 = 1024, x1 = 0;
    for (let y = 0; y < 320; y += 2) for (let x = 0; x < 1024; x += 2) if (d[(y * 1024 + x) * 4 + 3] > 128) { on.push(x, y); x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
    const w = x1 - x0; for (let i = 0; i < points; i++) { const j = (rnd() * on.length / 2 | 0) * 2; wordA.setXY(i, (on[j] + rnd() * 2 - x0) / w - .5, -(on[j + 1] + rnd() * 2 - 150) / w); } wordA.needsUpdate = true;
  };
  drawText(); sampleWord();
  document.fonts?.load('600 100px Outfit').then(() => document.fonts.load('500 100px Outfit')).then(() => { drawText(); sampleWord(); });

  /* ---------- finish ---------- */
  const goal = { l: new THREE.Color(FINISHES.amber.light), d: new THREE.Color(FINISHES.amber.dark) };
  const setFinish = (k, now) => { goal.l.set(FINISHES[k].light); goal.d.set(FINISHES[k].dark); if (now) { wood.uLight.value.copy(goal.l); wood.uDark.value.copy(goal.d); } };
  const pointer = new THREE.Vector2(9, 9), ray = new THREE.Raycaster(), pl = new THREE.Plane(new THREE.Vector3(0, 0, 1), -1.5);

  let cw = 1, ch = 1;
  const resize = (w, h) => { cw = w; ch = h; renderer.setSize(w, h, false); cam.aspect = w / h; bgU.asp.value = w / h; pU.px.value = Math.max(1.5, Math.min(w, h) * ratio / 430); };

  // intro: 0 word, 1 cloud, 2 holder in points, 3 lit scene
  function render(p, time, intro = 3) {
    const rev = clamp(intro - 2);
    wood.uLight.value.lerp(goal.l, .09); wood.uDark.value.lerp(goal.d, .09);
    const fit = Math.max(14.6, 5.5 / (.4987 * cam.aspect)) / p.zoom;
    cam.position.set(0, p.ty + Math.sin(p.el) * fit, Math.cos(p.el) * fit); cam.lookAt(0, p.ty, 0);
    cam.setViewOffset(cw, ch, -p.ox * cw, p.oy * ch, cw, ch); cam.updateMatrixWorld();

    model.rotation.y = p.yaw;
    const e = p.ex;
    let i = 0; for (const k in P) { const s = ease(i * .07, .58 + i * .07, e); P[k].position.copy(P[k].userData.to).multiplyScalar(s); i++; }
    P.sides.children.forEach((m, j) => m.position.x = (j ? W / 2 - T : -W / 2) + (j ? .35 : -.35) * e);
    // iron out on the counter, or back in its place
    const o = p.out, arc = Math.sin(clamp(o) * Math.PI);
    const yw = Math.atan2(Math.sin(p.yaw), Math.cos(p.yaw)), away = V.set(-.62, .1, 2.9).applyAxisAngle(UP, -yw);
    body.position.set(lerp(HOME.p.x, away.x, ease(.35, 1, o)), lerp(HOME.p.y, away.y, ease(.5, 1, o)) + arc * 2.9, lerp(HOME.p.z, away.z, ease(.35, 1, o)));
    body.position.y += p.drop * 8; body.visible = p.drop < .99; // drop 1: iron waiting above the frame
    body.rotation.set(lerp(HOME.r.x, 0, o), lerp(HOME.r.y, -2.15 - yw + p.spin, ease(.1, 1, o)), 0);
    drawTo(lead, p.lead * (1 - ease(0, .12, e)) * (o < .02 ? 1 : 0)); drawTo(coil, p.coil); tail.visible = p.coil > .97;

    sun.position.set(p.sunX * 11, 3 + p.sunY * 10, 9); sun.target.position.set(0, p.ty - .4, 0); sun.position.y += p.ty - 2; sun.color.set(p.tint);
    sun.intensity = p.sun * rev; scene.environmentIntensity = p.env * rev; rim.intensity = (.35 + 1.6 * (1 - clamp(p.env / .4))) * rev;
    model.visible = rev > .01;
    sole.emissiveIntensity = p.ember * .85; hot.intensity = p.ember * 9;
    hot.position.set(.75, 1.7, -.45).applyEuler(body.rotation).add(body.position).applyEuler(model.rotation);
    floor.material.opacity = p.floor * rev; floor.visible = p.floor > .01 && e < .05; wall.material.opacity = p.wall * rev; wall.visible = p.wall > .01;

    bgU.a.value.set(p.bg1); bgU.b.value.set(p.bg2); bgU.t.value = time; bgU.rays.value = p.rays; bgU.rev.value = rev;
    ring.visible = p.ring > .01; ring.material.opacity = p.ring; ring.position.y = p.ty - .25; ring.rotation.y = -time * .16 - p.yaw * 1.4;

    blocks.visible = p.burst > .001 && p.burst < .999;
    if (blocks.visible) {
      bl.forEach((b, j) => { const k = p.burst, d = .5 + k * 9, z = lerp(-9 + b.z * 5, 12 + b.z * 8, k * k);
        V.set(Math.cos(b.a) * (.4 + b.r * d) * Math.min(1, cam.aspect + .35), p.ty + Math.sin(b.a) * (.3 + b.r * d * .85), z * .6); Q.setFromAxisAngle(b.ax, b.w * (k * 3 + b.z)); S.setScalar(b.s * ease(0, .18, k)); blocks.setMatrixAt(j, M.compose(V, Q, S)); });
      blocks.instanceMatrix.needsUpdate = true;
    }
    pU.t.value = time; pU.k.value = Math.min(2, intro); pU.al.value = 1 - ease(2.35, 2.95, intro); pU.ww.value = Math.min(6, fit * .4987 * cam.aspect * .5); pU.cy.value = p.ty;
    pts.visible = intro < 2.96; model.updateMatrixWorld(true); pU.mdl.value.copy(model.matrixWorld);
    sU.al.value = p.steam; sU.heat.value = clamp(p.ember); steam.visible = p.steam > .01; body.getWorldPosition(sU.o.value); sU.o.value.y = .6;
    if (steam.visible && pointer.x < 5) { ray.setFromCamera(pointer, cam); ray.ray.intersectPlane(pl, sU.m.value); } else sU.m.value.set(99, 99, 0);
    renderer.render(scene, cam);
  }
  return { resize, render, setFinish, pointer, renderer, model, body, HOME, frontShape: f, cam };
}
