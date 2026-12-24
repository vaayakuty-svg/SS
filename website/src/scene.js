import * as THREE from 'three';
import { mergeGeometries } from 'three/utils';
import * as T from './textures.js';
import { drawMark, drawWord, WORD_W } from './brand.js';
import { carParts } from './car.js';

// Metres. +z faces the road, the yard runs back to the wash bays at -z.
const { rnd } = T;
const V = (...a) => new THREE.Vector3(...a);
const dummy = new THREE.Object3D();
const mtx = (x, y, z, ry = 0, s = 1, rx = 0) => { dummy.position.set(x, y, z); dummy.rotation.set(rx, ry, 0, 'YXZ'); Array.isArray(s) ? dummy.scale.set(...s) : dummy.scale.setScalar(s); dummy.updateMatrix(); return dummy.matrix.clone(); };
const std = (o, scale) => { const m = new THREE.MeshStandardMaterial({ roughness: .8, ...o }); m.userData.uv = scale; return m; };

export function buildScene(scene, { light = false } = {}) {
  const lamps = [];            // {mat|light, on, off} driven by the time of day
  const lampMat = (color, on, off = .15) => { const m = std({ color: '#fff', emissive: color, roughness: .5 }); lamps.push({ mat: m, on, off }); return m; };

  const pv = T.paver();
  const M = {
    paver: std({ map: pv.map, bumpMap: pv.bump, bumpScale: 1.2, roughness: .72 }, 1 / 3.2),
    asphalt: std({ map: T.noise('#3d4045', 20000, .16), roughness: .92 }, 1 / 5),
    path: std({ map: T.noise('#84705f', 14000, .16), roughness: .9 }, 1 / 3),
    grass: std({ map: T.noise('#46592f', 26000, .2), roughness: 1 }, 1 / 7),
    tiles: std({ map: T.tiles(), roughness: .42 }, 1 / 3.2),
    black: std({ map: T.panels('#25272b'), roughness: .5, metalness: .25 }, 1 / 2.4),
    ribs: std({ map: T.ribs('#4a4f57'), roughness: .5, metalness: .45 }, 1 / 2.4),
    dark: std({ color: '#1d1f22', roughness: .5, metalness: .4 }),
    concrete: std({ map: T.noise('#9b9893', 14000, .1), roughness: .85 }, 1 / 4),
    wall: std({ map: T.noise('#c9bba7', 6000, .05), roughness: .85 }, 1 / 4),
    wash: std({ map: T.tiles(), color: '#d8dde0', roughness: .25 }, 1 / 3),
    wood: std({ map: T.wood(), roughness: .55 }, 1 / 2),
    desk: std({ color: '#c9a77c', roughness: .5 }),
    yellow: std({ color: '#f0a81c', roughness: .6 }),
    blueLine: std({ color: '#1f55b8', roughness: .6 }),
    blue: std({ color: '#1549c4', roughness: .32, metalness: .3 }),
    red: std({ color: '#e8350e', roughness: .4 }),
    steel: std({ color: '#aab0b6', roughness: .3, metalness: .85 }),
    rubber: std({ color: '#17181a', roughness: .82 }),
    grate: std({ map: T.grate(), roughness: .5, metalness: .5 }, 1),
    white: std({ color: '#e9e9e6', roughness: .7 }),
    pot: std({ color: '#3b3f45', roughness: .7 }),
    soil: std({ color: '#2b2118', roughness: 1 }),
    glass: new THREE.MeshStandardMaterial({ color: '#9fb4bd', transparent: true, opacity: .16, roughness: .05, metalness: .4, depthWrite: false }),
    warm: lampMat('#ffc27a', 5, .8), cool: lampMat('#fff0d8', 4.5, 1), screen: lampMat('#3f8fd8', 1.4, 1),
    roof: std({ map: T.ribs('#4a4f57'), roughness: .5, metalness: .45, transparent: true }, 1 / 2.4),
  };

  // --- static geometry, collected per material and merged into one mesh each ---
  const bag = new Map();
  const put = (g, mat, m) => {
    g = g.index ? g.toNonIndexed() : g; if (m) g.applyMatrix4(m);
    for (const k of Object.keys(g.attributes)) if (!/^(position|normal|uv)$/.test(k)) g.deleteAttribute(k);
    if (mat.userData.uv) { // world-space texture mapping
      const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, k = mat.userData.uv;
      for (let i = 0; i < p.count; i++) {
        const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
        if (ay >= ax && ay >= az) u.setXY(i, p.getX(i) * k, p.getZ(i) * k); else if (ax > az) u.setXY(i, p.getZ(i) * k, p.getY(i) * k); else u.setXY(i, p.getX(i) * k, p.getY(i) * k);
      }
    }
    bag.has(mat) ? bag.get(mat).push(g) : bag.set(mat, [g]);
  };
  // box by its extents: x0..x1, y0..y1, z0..z1
  const B = (mat, x0, x1, y0, y1, z0, z1) => put(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat, mtx((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2));
  const cyl = (mat, r0, r1, h, x, y, z, ry = 0, rx = 0, seg = 16) => put(new THREE.CylinderGeometry(r0, r1, h, seg), mat, mtx(x, y, z, ry, 1, rx));
  const pool = [];                     // warm light pools: [matrix, strength]
  const floorGlow = (x, z, w, d = w, y = .035, k = 1) => pool.push([mtx(x, y, z, 0, [w, d, 1], -Math.PI / 2), k]);
  const wallGlow = (x, y, z, w, h, ry = 0, k = 1) => pool.push([mtx(x, y, z, ry, [w * 1.25, h * 1.25, 1]), k * .38]);
  const pots = [];
  const pot = (x, z, s = 1, y = 0) => { cyl(M.pot, .2 * s, .15 * s, .4 * s, x, y + .2 * s, z); pots.push(mtx(x, y + .72 * s, z, rnd(0, 6), .5 * s)); };

  // ground, road, yard
  B(M.grass, -90, 90, -.6, -.06, -90, 22.6); B(M.grass, -90, 90, -.6, -.06, 33.4, 90);
  B(M.asphalt, -90, 90, -.6, -.05, 24.6, 32); B(M.path, -90, 90, -.6, .02, 22.6, 24.6); B(M.path, -90, 90, -.6, 0, 32, 33.4);
  B(M.white, -90, 90, -.1, -.035, 24.75, 24.87);
  for (let x = -88; x < 88; x += 7) B(M.white, x, x + 3, -.1, -.035, 28.2, 28.36);
  B(M.paver, -15.6, 15.6, -.6, 0, -22, 22.6);
  B(M.wash, .2, 15.3, 0, .03, -21.9, -16.2); B(M.tiles, -15, 0, 0, .04, -14, 6);
  B(M.grate, .3, 15.2, 0, .05, -16.2, -15.75);

  // boundary walls, planting strips and garden lights
  const bushes = [];
  B(M.wall, 15.6, 15.85, 0, 2, -22, 21.6); B(M.dark, 15.52, 15.93, 2, 2.12, -22, 21.6);
  B(M.wall, -15.85, -15.6, 0, 1.6, 6, 21.6); B(M.dark, -15.93, -15.52, 1.6, 1.72, 6, 21.6);
  B(M.soil, 14.9, 15.6, 0, .12, -15, 21.6);
  for (let z = -14.4; z < 21; z += 1.15) bushes.push(mtx(15.25, .4, z, rnd(0, 6), rnd(.42, .62)));
  const garden = (x, z) => { cyl(M.dark, .035, .035, .34, x, .2, z, 0, 0, 8); cyl(M.warm, .06, .06, .1, x, .42, z, 0, 0, 10); floorGlow(x, z, 3.2); halo.push([x, .42, z, .9]); };
  const halo = [];
  for (let z = -13; z < 21; z += 3.1) { garden(14.75, z); wallGlow(15.58, .95, z, 2.6, 2.2, -Math.PI / 2, .9); }
  for (let z = 8; z < 21; z += 3.2) { garden(-15.2, z); wallGlow(-15.58, .8, z, 2.4, 1.8, Math.PI / 2, .8); }
  // front: low wall to the left, gateway, then the monument sign
  B(M.wall, -15.85, -1.4, 0, .5, 21.4, 21.65); B(M.dark, -15.9, -1.35, .5, .6, 21.35, 21.7);
  B(M.wall, -15.95, -14.95, 0, 1.9, 21.1, 22); B(M.wall, -1.6, -1, 0, 1.2, 21.2, 21.8);
  B(M.soil, -14.9, -1.7, 0, .1, 21.7, 22.5); B(M.soil, 6.5, 15.8, 0, .1, 22, 22.6);
  for (let x = -14.5; x < -1.8; x += .85) bushes.push(mtx(x, .3, 22.1, rnd(0, 6), rnd(.32, .46)));
  for (let x = 6.9; x < 15.6; x += .85) bushes.push(mtx(x, .26, 22.3, rnd(0, 6), rnd(.28, .4)));
  for (let x = -13.5; x < -2; x += 2.8) garden(x, 22.45);
  for (const x of [8, 10.8, 13.6]) garden(x, 22.5);
  B(M.black, 6.6, 15.4, 0, 2.7, 21.3, 21.85); B(M.dark, 6.5, 15.5, 2.7, 2.8, 21.22, 21.93);
  put(new THREE.PlaneGeometry(.22, 2.4), M.red, mtx(14.7, 1.35, 21.87).multiply(new THREE.Matrix4().makeRotationZ(-.42)));

  // parking lines
  const line = (x0, x1, z0, z1, m = M.yellow, y = 0) => B(m, x0, x1, y, y + .012, z0, z1);
  for (const z0 of [7.2, 14]) { for (let i = 0; i < 4; i++) line(-14.6 + i * 4, -14.5 + i * 4, z0, z0 + 6); line(-14.6, -2.5, z0 + 5.9, z0 + 6); }
  for (const z of [-9, -2.4, 4.2, 10.8]) { line(11.3, 11.4, z, z + 5.6); line(11.3, 14.4, z + 5.5, z + 5.6); line(11.3, 14.4, z, z + .1); }

  // --- wash block ---
  B(M.concrete, .2, 15.4, 0, 4, -22.2, -21.9); B(M.concrete, 0, .3, 0, 4.2, -22.2, -15.9); B(M.concrete, 15.2, 15.5, 0, 4.2, -22.2, -15.9);
  B(M.ribs, -.2, 15.7, 4, 4.3, -22.4, -16);
  B(M.black, -.25, 15.75, 3.7, 5.6, -16.1, -15.6); B(M.dark, -.3, 15.8, 5.6, 5.72, -16.2, -15.5);
  const bays = [2.75, 7.75, 12.75];
  for (const x of [5.25, 10.25]) {
    B(M.concrete, x - .22, x + .22, 0, 3.7, -16.4, -15.8);
    for (let i = 0; i < 4; i++) B(i % 2 ? M.yellow : M.dark, x - .24, x + .24, .1 + i * .25, .35 + i * .25, -16.42, -15.78);
    B(M.concrete, x - .06, x + .06, 0, 3.7, -21.9, -16.4);
  }
  for (const x of bays) {
    for (const s of [-2, 2]) { B(M.warm, x + s - .04, x + s + .04, .8, 3.3, -21.88, -21.8); B(M.warm, x + s * .98 - .04, x + s * .98 + .04, 3.62, 3.7, -20.5, -17); }
    wallGlow(x, 2.2, -21.86, 5, 4.4, 0, 1.2); floorGlow(x, -18.6, 5.4, 6.4, .06, 1.1); floorGlow(x, -14.4, 5, 4, .03, .9);
    line(x - 2, x - 1.9, -21, -16.4, M.yellow, .03); line(x + 1.9, x + 2, -21, -16.4, M.yellow, .03);
    B(M.blue, x + 2, x + 2.3, .7, 1.5, -18.6, -18.1); put(new THREE.TorusGeometry(.26, .045, 8, 22), M.blue, mtx(x + 1.95, 2, -18.3, Math.PI / 2));
    cyl(M.steel, .025, .025, 1.2, x + 1.95, 1.1, -17.5, 0, 0, 8);
  }

  // --- office and first floor ---
  B(M.wall, -15, 0, 0, 4.2, -14.2, -14); B(M.black, -15.1, -14.9, 0, 4.2, -14.2, -9); B(M.black, -.15, .05, 0, 4.2, -14.2, -9);
  B(M.black, -15.1, .1, 3.35, 4.45, -9.25, -8.95); B(M.dark, -15.2, .2, 4.4, 4.52, -14.3, -8.85);
  for (const x of [-15, -11.6, -8.3]) B(M.black, x, x + .5, 0, 3.4, -9.25, -8.98);
  B(M.wall, -8.2, -8.05, 0, 3.4, -14, -9.2); B(M.wall, -11.5, -11.4, 0, 3.4, -14, -9.4);
  B(M.wood, -8.04, -.16, .0, .06, -13.98, -9.2);
  for (let i = 0; i <= 4; i++) B(M.dark, -7.8 + i * 1.9 - .035, -7.8 + i * 1.9 + .035, 0, 3.35, -9.16, -9.06);
  B(M.dark, -7.8, -.15, 0, .07, -9.16, -9.06);
  put(new THREE.BoxGeometry(7.6, 3.25, .02), M.glass, mtx(-3.98, 1.7, -9.1));
  B(M.dark, -8, -.2, 0, 1.1, -13.99, -13.92);
  for (const x of [-13, -9.8, -6, -3.6, -1.4]) { B(M.cool, x - .5, x + .5, 3.3, 3.34, -11.7, -11.4); floorGlow(x, -11.4, 4.4, 4, .075, .8); wallGlow(x, 2, -13.9, 3.4, 3.6, 0, .9); }
  // desk, screen, chairs
  B(M.desk, -5.4, -2.2, .74, .8, -12.2, -11.3); for (const x of [-5.3, -2.35]) B(M.dark, x, x + .06, 0, .74, -12.1, -11.4);
  B(M.dark, -4.3, -3.6, .92, 1.36, -11.72, -11.68); B(M.screen, -4.27, -3.63, .95, 1.33, -11.74, -11.725); B(M.dark, -4, -3.9, .8, .95, -11.72, -11.66);
  const chair = (x, z, ry) => { const m = mtx(x, 0, z, ry); const b = (w, h, d, X, Y, Z) => put(new THREE.BoxGeometry(w, h, d), M.dark, m.clone().multiply(mtx(X, Y, Z))); b(.5, .08, .5, 0, .48, 0); b(.48, .6, .07, 0, .85, -.24); b(.06, .4, .06, 0, .25, 0); b(.5, .04, .08, 0, .06, 0); b(.08, .04, .5, 0, .06, 0); };
  chair(-4.8, -10.7, Math.PI); chair(-3.2, -10.7, Math.PI); chair(-3.9, -12.8, 0); chair(-7, -10.6, 1.9);
  pot(-.7, -9.8, 1.4); pot(-7.5, -13.2, 1.5); pot(-14, -9.7, 1.9); pot(-10.7, -9.7, 1.4); pot(-12.3, -9.7, 1.3);
  // display tyres in the showroom
  const tyres = [];
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { tyres.push(mtx(-1 - j * .9, .75 + i * .72, -13.75, Math.PI / 2, .95)); }
  B(M.steel, -2.4, -.5, .32, .36, -13.95, -13.55);

  // first floor: signboard block, washroom and deck
  B(M.black, -14.9, -5.4, 4.5, 9.4, -14.2, -8.95); B(M.ribs, -15.1, -5.2, 9.4, 9.62, -14.4, -8.75);
  B(M.black, -5.4, -.1, 4.5, 8.4, -14.2, -12); B(M.wall, -5.35, -.3, 4.5, 7.4, -12, -11.94);
  B(M.ribs, -5.4, .1, 8.3, 8.5, -14.4, -10.4); B(M.black, -5.4, .05, 7.35, 8.32, -10.7, -10.45); B(M.black, -.35, .02, 4.5, 7.4, -12, -10.45); B(M.black, -3, -2.7, 4.5, 7.4, -12, -10.45);
  B(M.wood, -5.4, 0, 4.5, 4.58, -12, -8.9); B(M.white, -2.1, -1, 4.58, 6.9, -11.95, -11.86); B(M.dark, -5, -3.6, 4.58, 6.9, -11.95, -11.86); cyl(M.steel, .03, .03, .18, -1.18, 5.7, -11.82, 0, 0, 8);
  for (const x of [-4.2, -1.5]) { B(M.warm, x - .25, x + .25, 7.3, 7.35, -11.5, -11.2); wallGlow(x, 6, -11.83, 2.6, 3, 0, 1.1); floorGlow(x, -10.6, 3, 3, 4.6, 1); }
  pot(-5, -9.9, 1.3, 4.58); pot(-.6, -9.9, 1.3, 4.58); pot(-3, -10, 1.1, 4.58);
  for (let i = 0; i < 5; i++) B(M.dark, -5.3 + i * 1.3, -5.26 + i * 1.3, 4.58, 5.5, -8.98, -8.94); B(M.dark, -5.4, 0, 5.5, 5.55, -9, -8.92);

  // --- workshop ---
  B(M.black, -15.2, -14.95, 0, 4.4, -9, 6.2); B(M.concrete, -14.95, -14.9, 0, 4.1, -9, 6);
  B(M.black, -15.2, .15, 3.25, 4.45, 5.95, 6.2); B(M.black, -.1, .15, 3.25, 4.45, -9, 6.2);
  for (const [x, z] of [[-.2, 5.9], [-7.75, 5.95], [-.2, -1.6]]) B(M.dark, x - .15, x + .3, 0, 3.3, z - .15, z + .25);
  B(M.red, -14.88, -14.8, 3.35, 4.05, -8.5, 5.5);
  for (const z of [-6.4, -1.6, 3.2]) for (const x of [-11.2, -4]) { floorGlow(x, z, 7, 6, .07, .75); }
  for (const z of [-6, -2, 2]) wallGlow(-14.86, 2.4, z, 5, 4, Math.PI / 2, .7);
  line(-7.75, -7.6, -8.8, -7.2, M.yellow, .04); line(-7.75, -7.6, -7.2, 1.4, M.blueLine, .04); line(-7.75, -7.6, 1.4, 5.8, M.yellow, .04);
  for (const z of [-8.75, -4, .75, 5.5]) line(-7.6, -.3, z, z + .1, M.yellow, .04);
  // tyre wall
  for (let r = 0; r < 5; r++) {
    for (let z = -8.6; z < 5.4; z += .27) tyres.push(mtx(-14.5, .42 + r * .7, z + rnd(-.02, .02), 0, rnd(.9, .98), 0));
    for (const x of [-14.72, -14.24]) B(M.steel, x, x + .04, .08 + r * .7, .12 + r * .7, -8.8, 5.6);
  }
  for (let z = -8.8; z < 5.7; z += 2.88) for (const x of [-14.8, -14.2]) B(M.steel, x, x + .05, 0, 3.5, z, z + .05);
  // two-post lift
  const Lx = -10.9, Lz = -5.4;
  for (const s of [-1, 1]) {
    B(M.blue, Lx + s * 1.6 - .16, Lx + s * 1.6 + .16, 0, 3.05, Lz - .2, Lz + .2); B(M.blue, Lx + s * 1.6 - .38, Lx + s * 1.6 + .38, .04, .09, Lz - .45, Lz + .45);
    B(M.steel, Lx + s * 1.6 - .2, Lx + s * 1.6 + .2, 1.25, 1.75, Lz - .24, Lz + .24);
    for (const d of [-1, 1]) put(new THREE.BoxGeometry(.13, .1, 1.5), M.dark, mtx(Lx + s * 1.12, 1.42, Lz + d * .65, -s * d * .62));
  }
  B(M.blue, Lx - 1.75, Lx + 1.75, 2.95, 3.1, Lz - .15, Lz + .15);
  // alignment ramp, clamps and console
  const Ax = -10.9, Az = 1.9;
  for (const s of [-1, 1]) {
    B(M.blue, Ax + s * .82 - .3, Ax + s * .82 + .3, .3, .42, Az - 2.6, Az + 2.6); B(M.grate, Ax + s * .82 - .27, Ax + s * .82 + .27, .42, .43, Az - 2.55, Az + 2.55);
    put(new THREE.BoxGeometry(.6, .05, 1.3), M.grate, mtx(Ax + s * .82, .2, Az + 3.15, 0, 1, .32));
    for (const z of [-2.4, 0, 2.4]) B(M.dark, Ax + s * .82 - .1, Ax + s * .82 + .1, .04, .3, Az + z - .1, Az + z + .1);
    for (const z of [1.41, -1.41]) { put(new THREE.BoxGeometry(.05, .5, .5), M.yellow, mtx(Ax + s * 1.06, .78, Az + z, 0).multiply(new THREE.Matrix4().makeRotationX(.78))); B(M.dark, Ax + s * 1.08 - .04, Ax + s * 1.08 + .1, .68, .88, Az + z - .1, Az + z + .1); }
  }
  B(M.blue, Ax - .35, Ax + .35, .04, 1.05, Az - 3.75, Az - 3.35); B(M.dark, Ax - .5, Ax + .5, 1.15, 1.8, Az - 3.6, Az - 3.52); B(M.screen, Ax - .46, Ax + .46, 1.19, 1.76, Az - 3.52, Az - 3.51);
  for (const s of [-1, 1]) { B(M.blue, Ax + s * 1.3 - .05, Ax + s * 1.3 + .05, .04, 2.1, Az - 3.6, Az - 3.5); B(M.dark, Ax + s * 1.3 - .16, Ax + s * 1.3 + .16, 1.9, 2.15, Az - 3.62, Az - 3.44); }
  // tyre changer and balancer
  B(M.blue, -8.9, -8.2, .04, .7, -7.9, -7.2); cyl(M.steel, .32, .32, .06, -8.55, .75, -7.55); B(M.blue, -8.62, -8.48, .7, 1.8, -7.95, -7.8); B(M.steel, -8.6, -8.5, 1.65, 1.75, -7.9, -7.4); tyres.push(mtx(-8.55, .9, -7.55, 0, .9, Math.PI / 2));
  B(M.yellow, -8.8, -8.25, .04, .9, -5.4, -4.6); B(M.dark, -8.7, -8.3, .9, 1.35, -5.35, -5.25);
  for (const [x, z] of [[-13.4, -8.2], [-12.6, -8.3]]) for (let i = 0; i < 4; i++) tyres.push(mtx(x, .16 + i * .23, z, i, .92, Math.PI / 2));
  // ceiling lights hang from thin beams, so they stay when the roof is lifted
  for (const x of [-11, -6.9, -1]) { B(M.dark, x - .04, x + .04, 3.95, 4.05, -8.9, 6); for (const z of [-6.2, -1.5, 3.2]) { B(M.cool, x - .08, x + .08, 3.88, 3.95, z - .8, z + .8); } }

  for (const [mat, list] of bag) {
    const m = new THREE.Mesh(mergeGeometries(list), mat);
    m.castShadow = mat !== M.glass && mat !== M.grass; m.receiveShadow = true; scene.add(m);
  }
  const roof = new THREE.Group(); {
    const g = new THREE.BoxGeometry(15.1, .22, 15); const u = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, p.getX(i) / 2.4, p.getZ(i) / 2.4);
    const m = new THREE.Mesh(g, M.roof); m.position.set(-7.5, 4.58, -1.4); m.castShadow = true; roof.add(m); scene.add(roof);
  }

  // --- signs ---
  const signs = [];
  function sign(w, h, x, y, z, ry, paint) {
    const mat = std({ transparent: true, emissive: '#fff', roughness: .5, polygonOffset: true, polygonOffsetFactor: -2 });
    const px = light ? 110 : 160, W = Math.min(2048, Math.round(w * px)), H = Math.round(W * h / w);
    const draw = () => { mat.map?.dispose(); mat.map = mat.emissiveMap = T.canvas(W, H, g => { g.scale(W / w, W / w); paint(g, w, h); }); mat.needsUpdate = true; };
    draw(); signs.push(draw); lamps.push({ mat, on: 1.5, off: .12 });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.y = ry; scene.add(m);
  }
  const txt = (g, s, x, y, size, color = '#fff', align = 'left') => { g.fillStyle = color; g.textAlign = align; g.textBaseline = 'alphabetic'; g.font = `600 ${size}px "Barlow Condensed","Arial Narrow",sans-serif`; g.fillText(s, x, y); };
  const list = (g, items, x, y, size, gap) => items.forEach((s, i) => { g.fillStyle = '#e8350e'; g.fillRect(x, y + i * gap - size * .75, .06, size * .8); txt(g, s, x + .25, y + i * gap, size); });
  const row = (g, w, items, y, size) => { g.font = `600 ${size}px "Barlow Condensed","Arial Narrow",sans-serif`; const gap = size * .7, ws = items.map(s => g.measureText(s).width); let x = (w - ws.reduce((a, b) => a + b) - gap * 2 * (items.length - 1)) / 2; items.forEach((s, i) => { txt(g, s, x, y, size); x += ws[i] + gap; if (i < items.length - 1) { g.fillStyle = '#e8350e'; g.fillRect(x - .03, y - size * .78, .06, size * .86); } x += gap; }); };
  sign(9, 4.6, -10.15, 6.95, -8.93, 0, (g) => { drawMark(g, 3.1, .3, 1.15); drawWord(g, 2.05, 1.65, .8); list(g, ['TYRES', 'WHEEL ALIGNMENT', 'CAR WASH'], 2.4, 3.1, .5, .56); });
  sign(15.4, 1.7, 7.75, 4.65, -15.58, 0, g => { drawMark(g, .7, .45, .75); drawWord(g, 2.35, .56, .52); [['WASHING BAY 1', 7.9], ['WASHING BAY 2', 10.75], ['CLEANING BAY', 13.45]].forEach(([s, x], i) => { txt(g, s, x, 1.02, .46, '#fff', 'center'); if (i) { g.fillStyle = '#e8350e'; g.fillRect(x - 1.38, .62, .05, .46); } }); });
  sign(7.6, .8, -3.95, 3.88, -8.93, 0, (g, w) => row(g, w, ['SHOWROOM', 'OFFICE'], .56, .52));
  sign(2.4, .7, -1.5, 7.84, -10.43, 0, (g, w) => txt(g, 'TOILET', w / 2, .5, .5, '#fff', 'center'));
  sign(14, 1.1, -7.5, 3.85, 6.22, 0, (g, w) => row(g, w, ['TYRES', 'WHEEL ALIGNMENT', 'CAR WASH'], .8, .74));
  sign(8, 1.1, .17, 3.85, -1.4, Math.PI / 2, (g) => { drawMark(g, 1.3, .2, .7); drawWord(g, 2.95, .28, .55); });
  sign(8.4, 2.5, 10.9, 1.38, 21.87, 0, g => { drawMark(g, .5, .75, 1); drawWord(g, 2.7, .92, .66); });
  sign(13.6, .62, -14.78, 3.7, -1.5, Math.PI / 2, (g, w) => { for (const x of [1, 5.6, 10.2]) { drawWord(g, x, .14, .34); } });

  // --- tyres ---
  const inst = (geo, mat, list, shadow = true) => { const m = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((x, i) => m.setMatrixAt(i, x)); m.castShadow = shadow; m.receiveShadow = true; m.computeBoundingSphere(); scene.add(m); return m; };
  const prof = [[.2, -.1], [.24, -.115], [.32, -.12], [.345, -.095], [.35, -.05], [.342, -.045], [.342, -.035], [.35, -.03], [.35, .03], [.342, .035], [.342, .045], [.35, .05], [.345, .095], [.32, .12], [.24, .115], [.2, .1], [.2, -.1]].map(p => new THREE.Vector2(...p));
  const tg = new THREE.LatheGeometry(prof, light ? 16 : 22); tg.rotateX(Math.PI / 2);
  inst(tg, M.rubber, tyres);

  // --- cars ---
  const CM = {
    paint: new THREE.MeshPhysicalMaterial({ color: '#fff', roughness: .32, metalness: .35, clearcoat: 1, clearcoatRoughness: .06 }),
    glass: std({ color: '#0a0d11', roughness: .06, metalness: .6 }), black: std({ color: '#0c0d0f', roughness: .6 }), metal: std({ color: '#c3c7cc', roughness: .28, metalness: .9 }),
    tyre: M.rubber, tail: lampMat('#ff1608', 1.2, .35), head: lampMat('#eaf2ff', .8, .4), plate: std({ color: '#f1f1ea', roughness: .6 }),
  };
  CM.tail.color.set('#7a0d08'); 
  const W = '#eef0f1', K = '#0d0f12', G = '#3a3f46', Pi = Math.PI;
  const cars = [ // type, colour, x, z, rotation, height
    [1, K, -12.6, 10.2, Pi], [1, W, -8.6, 10.2, Pi], [1, K, -4.6, 10.2, Pi], [0, W, -12.6, 17, Pi], [0, G, -8.6, 17, Pi], [0, W, -4.6, 17, Pi],
    [1, K, 12.9, -6.3, Pi], [0, W, 12.9, .3, Pi], [1, K, 12.9, 6.9, Pi], [0, W, 12.9, 13.5, Pi],
    [0, G, -3.9, -6.3, Pi / 2, .04], [0, W, -3.9, -1.6, -Pi / 2, .04], [0, K, -3.9, 3.2, -Pi / 2, .04],
    [1, K, bays[0], -18.7, Pi, .03], [0, W, bays[1], -18.7, Pi, .03], [1, G, bays[2], -18.7, Pi, .03],
    [0, W, Lx, Lz, Pi, 1.28], [1, G, Ax, Az, Pi, .43],
  ];
  const movers = [[0, '#b3202a', 27, 1, 8.5, -40], [1, W, 30.2, -1, 7.5, 30], [0, G, 27, 1, 8.5, 10]];
  const parts = [carParts(false), carParts(true)], movingSets = [];
  for (const type of [0, 1]) for (const [sets, move] of [[cars, false], [movers, true]]) {
    const L = sets.filter(c => c[0] === type);
    for (const k in parts[type]) {
      const m = inst(parts[type][k], CM[k], L.map(c => move ? mtx(0, 0, 0) : mtx(c[2], c[5] || 0, c[3], c[4])), !move && k !== 'plate');
      if (k === 'paint') L.forEach((c, i) => m.setColorAt(i, new THREE.Color(c[1])));
      if (move) { m.frustumCulled = false; movingSets.push([m, L]); }
    }
  }
  // soft contact shadow under every parked car
  const blob = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: T.glow(), color: '#000', transparent: true, opacity: .85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }), cars.length);
  cars.forEach((c, i) => blob.setMatrixAt(i, mtx(c[2], (c[5] || 0) > 1 ? .06 : (c[5] || 0) + .02, c[3], c[4], [3, 6.6, 1], -Pi / 2))); scene.add(blob);

  // --- plants ---
  const leafMat = std({ map: T.leaves(), alphaTest: .35, side: THREE.DoubleSide, roughness: .9 });
  const crown = (n, r, size) => { const L = []; for (let i = 0; i < n; i++) { const d = V(rnd(-1, 1), rnd(-.75, 1), rnd(-1, 1)).normalize(), g = new THREE.PlaneGeometry(size, size); const p = d.clone().multiplyScalar(r * rnd(.55, 1)); g.applyMatrix4(mtx(0, 0, 0, rnd(0, 6), 1, rnd(-1.2, 1.2)).setPosition(p)); const N = g.attributes.normal; for (let k = 0; k < 4; k++) N.setXYZ(k, d.x, d.y * .7 + .45, d.z); L.push(g); } return mergeGeometries(L); };
  inst(crown(light ? 34 : 60, 1, .95), leafMat, [...bushes, ...pots], false);
  const trees = [], palms = [];
  const spot = (x, z) => !(x > -17.5 && x < 17.5 && z > -25 && z < 23) && !(z > 20);
  for (let i = 0; i < (light ? 150 : 230); i++) { const a = rnd(0, 6.28), r = 20 + Math.pow(rnd(), 1.5) * 62, x = Math.cos(a) * r, z = Math.sin(a) * r - 6; if (spot(x, z)) trees.push([x, z, x > 15 && z > -8 ? rnd(1.3, 2) : rnd(2.3, 4.3)]); }
  for (let x = -20; x < 21; x += 2.9) trees.push([x, -26.5 + rnd(-1, 1), rnd(2.6, 3.8)]);
  for (let z = -22; z < 15; z += 3.2) { trees.push([-19.5 + rnd(-1, .6), z, rnd(2, 3.2)]); trees.push([19.8 + rnd(-.4, 1), z, z > -8 ? rnd(1.2, 1.7) : rnd(2, 3)]); }
  for (let x = -80; x < 84; x += 6.5) trees.push([x + rnd(-2, 2), 58 + rnd(-6, 8), rnd(2.6, 4)]);
  inst(crown(light ? 90 : 150, 1, .72), leafMat, trees.map(([x, z, s]) => mtx(x, s * 1.12, z, rnd(0, 6), [s, s * 1.05, s])));
  inst(new THREE.CylinderGeometry(.12, .2, 1, 7).translate(0, .5, 0), std({ color: '#4d3c2c', roughness: 1 }), trees.map(([x, z, s]) => mtx(x, -.1, z, 0, [1, s * .9, 1])));
  for (const p of [[-19, -12, 11], [-22, -5, 9.5], [-18.4, 9, 7.5], [-19.5, 15, 6.5], [-10, -25, 13], [-3, -27, 11], [6, -27.5, 13], [15, -26, 11.5], [22, -18, 11], [23, -9, 9], [-28, -16, 13], [-30, 4, 11], [30, -10, 12], [-26, 18, 9], [-14, -32, 14], [12, -34, 14], [-24, 40, 9], [26, 42, 10]]) palms.push([...p, rnd(0, 6.28)]);
  const bend = (h, t) => .12 * h * t * t;
  { const g = new THREE.CylinderGeometry(.13, .22, 1, 8, 10).translate(0, .5, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + .12 * p.getY(i) ** 2 * 8); inst(g, std({ color: '#7a6a56', roughness: 1 }), palms.map(([x, z, h, r]) => mtx(x, -.1, z, r, [1, h, 1]))); }
  { const L = []; for (let i = 0; i < 17; i++) { const len = rnd(3, 3.9), el = rnd(-.35, 1.05), g = new THREE.PlaneGeometry(1, 1, 9, 2), p = g.attributes.position; g.rotateX(-Pi / 2); for (let k = 0; k < p.count; k++) { const t = p.getX(k) + .5, w = p.getZ(k), d = 2.2 + el * .6; p.setXYZ(k, Math.cos(el * (1 - t * .7)) * t * len, Math.sin(el) * t * len - d * t * t * .95 - Math.abs(w) * .55, w * 1.7); } g.computeVertexNormals(); g.applyMatrix4(mtx(0, 0, 0, i * 2.4)); L.push(g); }
    const g = mergeGeometries(L), n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setY(i, Math.abs(n.getY(i)) + .4);
    inst(g, std({ map: T.frond(), alphaTest: .3, side: THREE.DoubleSide, roughness: .75 }), palms.map(([x, z, h, r]) => { const b = .96; return mtx(x + Math.cos(r) * b, h - .15, z - Math.sin(r) * b, r); })); }

  // --- light pools and lamp halos ---
  const gt = T.glow();
  const poolMat = new THREE.MeshBasicMaterial({ map: gt, color: '#ffab55', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, fog: false });
  const pm = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), poolMat, pool.length); pool.forEach(([m, k], i) => { pm.setMatrixAt(i, m); pm.setColorAt(i, new THREE.Color(k, k, k)); }); pm.frustumCulled = false; scene.add(pm);
  const hg = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(halo.flatMap(h => h.slice(0, 3)), 3));
  const haloMat = new THREE.PointsMaterial({ map: gt, color: '#ffbf73', size: 1.5, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }); scene.add(new THREE.Points(hg, haloMat));
  const pl = (x, y, z, i, d, c = '#ffd9a8') => { const l = new THREE.PointLight(c, 0, d, 1.6); l.position.set(x, y, z); scene.add(l); lamps.push({ light: l, on: i, off: i * .12 }); };
  pl(-10.9, 3.6, -3.5, 42, 14); pl(-4, 3.6, -1, 42, 14); pl(-4, 3, -11, 26, 10); pl(4.5, 3.4, -18.4, 38, 13); pl(11, 3.4, -18.4, 38, 13);
  if (!light) pl(-2.7, 7, -9.8, 16, 9);

  // --- water in the wash bays ---
  const N = light ? 220 : 420, wp = new Float32Array(N * 3), ws = [];
  for (let i = 0; i < N; i++) ws.push([bays[i % 2], i % 4 < 2 ? -1 : 1, rnd(-2.2, 2.2), rnd(), rnd(.8, 2.2), rnd(.5, 1)]);
  const wg = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(wp, 3));
  const water = new THREE.Points(wg, new THREE.PointsMaterial({ map: gt, color: '#dcefff', size: .13, transparent: true, opacity: .75, depthWrite: false })); water.frustumCulled = false; scene.add(water);

  return {
    roof, roofMat: M.roof, lamps, poolMat, haloMat, redrawSigns: () => signs.forEach(f => f()),
    tick(t, dt, still) {
      ws.forEach(([x, s, z, o, h, v], i) => { const k = (t * v + o) % 1; wp[i * 3] = x + s * (1.9 - k * 1.5); wp[i * 3 + 1] = .3 + h * (.55 + k * 1.5 - k * k * 1.9); wp[i * 3 + 2] = -18.7 + z + k * .25; });
      wg.attributes.position.needsUpdate = true;
      for (const [m, L] of movingSets) { L.forEach((c, i) => { const x = ((c[5] + (still ? 0 : t * c[4]) * c[3] + 88) % 176 + 176) % 176 - 88; m.setMatrixAt(i, mtx(x, -.05, c[2], c[3] * Pi / 2)); }); m.instanceMatrix.needsUpdate = true; }
    },
  };
}
