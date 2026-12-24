import { DurableObject } from 'cloudflare:workers';
import page from '../public/index.html';
import model from '../public/kerala.glb.gz';
import ground from '../public/ground.bin';
import three from '../public/three/three.module.jstxt';
import orbit from '../public/three/controls/OrbitControls.jstxt';
import gltf from '../public/three/loaders/GLTFLoader.jstxt';
import person from '../public/person.glb.gz';
import world from '../public/world.jstxt';
import SPOTS from './spots.json';
import { Brain, blocked, floor } from './bots.js';
import arena from '../public/arena.jstxt';
import roof from '../public/roof.bin';
import moves from '../public/moves.jstxt';
import icon192 from '../public/icon-192.png.bin';
import icon512 from '../public/icon-512.png.bin';
import mask512 from '../public/mask-512.png.bin';
import shot from '../public/shot.jpg.bin';
import roads from '../public/roads.jstxt';
import cars from '../public/cars.glb.gz';
import carjs from '../public/cars.jstxt';
import solid from '../public/solid.bin';
import buf from '../public/three/utils/BufferGeometryUtils.jstxt';
const JS = 'text/javascript; charset=utf-8', BIN = 'application/octet-stream';
const VERSION = '10';   // raise together with ?v= in index.html whenever a file changes
// the page can be installed as an app. Its service worker keeps the big files of this version; the page itself always comes fresh when there is a connection
const APP = JSON.stringify({
  id: '/', name: 'Mini Kerala', short_name: 'Mini Kerala', description: 'Fight your friends, drive and walk in a 3D Mini Kerala', lang: 'en', start_url: '/', scope: '/', display: 'standalone', display_override: ['fullscreen', 'standalone'], orientation: 'any', background_color: '#a9d8e4', theme_color: '#0d3038', categories: ['games'],
  icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/icon-512.png', sizes: '512x512', type: 'image/png' }, { src: '/mask-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }],
  screenshots: [{ src: '/shot.jpg', sizes: '720x1280', type: 'image/jpeg', form_factor: 'narrow', label: 'A match in Mini Kerala' }],
});
const SW = `const C='mk-${VERSION}';
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(a=>Promise.all(a.filter(k=>k.startsWith('mk-')&&k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
  const keep=r=>{if(r.ok){const c=r.clone();e.waitUntil(caches.open(C).then(k=>k.put(u.pathname==='/'?'/':e.request,c)).catch(()=>0))}return r};
  if(u.pathname==='/')e.respondWith(fetch(e.request).then(keep,()=>caches.match('/').then(r=>r||Response.error())));
  else if(u.searchParams.get('v')==='${VERSION}'||u.pathname.startsWith('/three/'))e.respondWith(caches.open(C).then(k=>k.match(e.request)).then(r=>r||fetch(e.request).then(keep)));
});`;
const FILES = {
  '/app.webmanifest': [APP, 'application/manifest+json'], '/sw.js': [SW, JS], '/icon-192.png': [icon192, 'image/png'], '/icon-512.png': [icon512, 'image/png'], '/mask-512.png': [mask512, 'image/png'], '/shot.jpg': [shot, 'image/jpeg'], '/moves.js': [moves, JS],
  '/': [page, 'text/html; charset=utf-8'], '/kerala.glb.gz': [model, BIN], '/ground.bin': [ground, BIN],
  '/three/three.module.min.js': [three, JS], '/three/controls/OrbitControls.js': [orbit, JS], '/three/loaders/GLTFLoader.js': [gltf, JS],
  '/person.glb.gz': [person, BIN], '/world.js': [world, JS],
  '/cars.glb.gz': [cars, BIN], '/cars.js': [carjs, JS], '/roads.js': [roads, JS], '/solid.bin': [solid, BIN], '/roof.bin': [roof, BIN], '/arena.js': [arena, JS], '/three/utils/BufferGeometryUtils.js': [buf, JS],
};
const MAX = 24, ROOM_MAX = 10, STALE = 20000, PHRASES = 4, COLORS = 6, SEATS = 4;
const HOME = [{ x: -1.6, z: -0.32, a: 3.14 }, { x: -0.25, z: -0.36, a: 3.14 }];   // where the cars are parked; same as HOME in index.html

// a match: some minutes of shooting on the island. 100 health, knocked out for three seconds, a point for whoever did it.
const MINUTES = [2, 3, 5], READY = 4000, DOWN = 3000, SAFE = 2000, KEEP = 600000, BOMBS = 2, TOP = 5.6;
// pistol, rifle, shotgun, sniper: harm, ms between shots, reach, rounds, how near the line counts. Same gap, reach and rounds in index.html
const GUNS = [{ harm: 12, gap: 320, reach: 4, wide: .13 }, { harm: 9, gap: 125, reach: 4.6, rounds: 40, wide: .13 }, { harm: 58, gap: 800, reach: 2, rounds: 10, wide: .2 }, { harm: 60, gap: 1300, reach: 9, rounds: 6, wide: .11 }];
const THINGS = [1, 1, 1, 2, 2, 4, 4, 5, 5, 5], HILL = [3.2, -7.98];   // lying about: 1-3 guns, 4 bombs, 5 first aid; a sniper always waits on the hilltop road
const health = (e, now = Date.now()) => Math.min(100, Math.round(e.hp + Math.max(0, now - e.hurt - 4000) * .01));   // heals after four quiet seconds; same in index.html
const KEY = /^[0-9a-f-]{36}$/, BOTS = ['Kuttan', 'Ammini', 'Chacko'];
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    const world = n => env.WORLD.get(env.WORLD.idFromName(n)), code = u.searchParams.get('room'), solo = u.searchParams.get('solo');
    if (u.pathname === '/new' && req.method === 'POST') {
      if (req.headers.get('Origin') !== u.origin) return json({}, 403);
      for (let i = 0; i < 12; i++) { const c = String(1000 + crypto.getRandomValues(new Uint32Array(1))[0] % 9000); if (await world('room-' + c).claim()) return json({ code: c }); }
      return json({}, 503);
    }
    if (u.pathname === '/room') return /^\d{4}$/.test(code) ? json(await world('room-' + code).look()) : json({ open: false });
    if (u.pathname !== '/ws') {
      const f = FILES[u.pathname];
      if (!f || (req.method !== 'GET' && req.method !== 'HEAD')) return new Response('not found', { status: 404 });
      const v = u.searchParams.get('v');
      if (v && v !== VERSION) return new Response('other version', { status: 409, headers: { 'cache-control': 'no-store' } });
      return new Response(req.method === 'HEAD' ? null : f[0], { headers: { 'content-type': f[1], 'x-content-type-options': 'nosniff', 'cache-control': u.pathname === '/' || u.pathname === '/sw.js' || u.pathname === '/app.webmanifest' ? 'no-cache' : 'public, max-age=86400' } });
    }
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('websocket only', { status: 426 });
    const o = req.headers.get('Origin');
    if (!o || new URL(o).host !== u.host) return new Response('forbidden', { status: 403 });
    if (code !== null) return /^\d{4}$/.test(code) ? world('room-' + code).fetch(req) : new Response('bad code', { status: 400 });
    if (solo !== null) return KEY.test(solo) ? world('solo-' + solo).fetch(req) : new Response('bad id', { status: 400 });
    return world('main').fetch(req);
  },
};

const num = (v, a, b) => (Number.isFinite(v) ? Math.round(Math.min(b, Math.max(a, v)) * 1000) / 1000 : 0);
const pub = ({ id, n, c, x, z, a, m, v = -1, q = 0 }) => ({ id, n, c, x, z, a, m, v, q });

// One world: the open one, a room behind a code, or a room of one's own with computer players. A player exists only while the socket is open. Only the two parking places are stored.
// v is the car a player sits in (-1 none), q the seat (0 drives). The driver's position is the car's position.
export class World extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('p', 'q'));
    this.swept = 0;
    ctx.blockConcurrencyWhile(async () => { 
      const m = await ctx.storage.get(['cars', 'claimed', 'kind']);
      this.cars = m.get('cars') || HOME.map(c => ({ ...c })); this.claimed = m.get('claimed') || 0; this.kind = m.get('kind') || '';
    });
    this.bots = []; this.game = null;   // a running match lives in memory: its messages keep the object awake
  }
  // rooms: a code is taken from its making until ten minutes after the last player left
  live() { return this.players().length > 0 || Date.now() - this.claimed < KEEP; }
  async hold() { this.claimed = Date.now(); await this.ctx.storage.put('claimed', this.claimed); await this.ctx.storage.setAlarm(this.claimed + KEEP + 1000); }
  async claim() { this.sweep(true); if (this.live()) return false; await this.hold(); return true; }
  look() { this.sweep(true); const n = this.players().length; return { open: this.live(), full: n >= ROOM_MAX, n }; }
  async alarm() {
    this.sweep(true);
    if (this.live()) return this.ctx.storage.setAlarm(Date.now() + KEEP);
    this.claimed = 0; await this.ctx.storage.deleteAll();
  }
  async fetch(req) {
    const u = new URL(req.url), kind = u.searchParams.has('room') ? 'room' : u.searchParams.has('solo') ? 'solo' : 'main';
    if (kind !== this.kind) { this.kind = kind; await this.ctx.storage.put('kind', kind); }
    if (kind === 'solo' && !this.claimed) await this.hold();
    const [client, server] = Object.values(new WebSocketPair());
    this.sweep(true);
    if (kind === 'room' && !this.live()) {
      server.accept(); server.send('{"t":"none"}'); server.close(4003, 'no such room');
    } else if (this.ctx.getWebSockets().length >= (kind === 'main' ? MAX : ROOM_MAX)) {
      server.accept(); server.send('{"t":"full"}'); server.close(4001, 'full');
    } else this.ctx.acceptWebSocket(server);
    return new Response(null, { status: 101, webSocket: client });
  }
  all(msg, skip) {
    const s = JSON.stringify(msg);
    for (const w of this.ctx.getWebSockets()) if (w !== skip && w.deserializeAttachment()?.n) try { w.send(s); } catch {}
  }
  players(skip) { return this.ctx.getWebSockets().map(w => w !== skip && w.deserializeAttachment()).filter(p => p?.n); }
  sock(id) { return this.ctx.getWebSockets().find(w => w.deserializeAttachment()?.id === id); }
  everyone() { return [...this.players(), ...this.bots]; }
  carNow(k, ps) { const d = ps.find(p => p.v === k && p.q === 0); return d ? { x: d.x, z: d.z, a: d.a } : this.cars[k]; }
  // ---------- match
  at(p) { if (p.v >= 0 && p.q > 0) { const c = this.carNow(p.v, this.players()); return [c.x, c.z]; } return [p.x, p.z]; }
  enter(p) { return this.game.sc[p.k] ? Object.assign(this.game.sc[p.k], { id: p.id }) : (this.game.sc[p.k] = { id: p.id, n: p.n, c: p.c, s: 0, d: 0, hp: 100, down: 0, safe: 0, shot: 0, hurt: 0, w: 0, am: 0, nb: BOMBS }); }
  // a place to appear: near the others, not on top of them
  place(others, a = 2.4, b = 5) {
    const ds = SPOTS.map(([x, z]) => Math.min(...others.map(o => Math.hypot(o[0] - x, o[1] - z)))), fit = SPOTS.filter((_, i) => ds[i] > a && ds[i] < b);
    return others.length && fit.length ? fit[Math.floor(Math.random() * fit.length)] : SPOTS[Math.floor(Math.random() * SPOTS.length)];
  }
  save(p) { if (!p.bot) { const w = this.sock(p.id); if (w) w.serializeAttachment(p); } }
  gameNow() {
    const g = this.game, now = Date.now();
    return g && now < g.end ? { wait: Math.max(0, g.start - now), left: g.end - Math.max(now, g.start), sc: Object.values(g.sc).map(e => [e.id, e.s, health(e, now), e.down ? 1 : 0]), items: g.items } : null;
  }
  begin(p, minutes) {
    if (this.game || this.kind === 'main' || !MINUTES.includes(minutes)) return;
    if (this.kind === 'room' && this.players().length < 2) return this.sock(p.id)?.send('{"t":"alone"}');
    const start = Date.now() + READY, g = this.game = { start, end: start + minutes * 60000, sc: {}, items: [] };
    for (const k of THINGS) g.items.push([k, ...this.lie()]);
    g.items.push([3, ...HILL]);
    if (this.kind === 'solo') this.bots = BOTS.map((n, i) => ({ id: 'bot' + i, k: 'bot' + i, bot: true, n, c: (p.c + 1 + i) % COLORS, x: 0, z: 0, a: 0, m: 0, v: -1, q: 0, brain: new Brain() }));
    for (const b of this.bots) this.all({ t: 'in', p: pub(b), quiet: 1 });
    const put = [];
    for (const o of this.everyone()) {
      this.enter(o); this.eject(o);
      const s = this.place(put.map(e => [e[1], e[2]]), 1.8, 4.5); [o.x, o.z] = s; o.y = floor(o.x, o.z); o.moved = Date.now(); this.save(o); put.push([o.id, ...s]);
    }
    this.all({ t: 'go', game: this.gameNow(), put });
    g.ender = setTimeout(() => this.finish(), g.end - Date.now());
    if (this.bots.length) g.tick = setInterval(() => this.think(), 150);
  }
  halt() { const g = this.game; if (g) { clearTimeout(g.ender); clearInterval(g.tick); } this.game = null; for (const b of this.bots) this.all({ t: 'bye', id: b.id, quiet: 1 }); this.bots = []; }
  finish() {
    const g = this.game; if (!g) return;
    const here = new Set(this.everyone().map(p => p.id)), top = Object.values(g.sc).filter(e => e.s || here.has(e.id)).sort((a, b) => b.s - a.s || a.d - b.d).map(e => [e.id, e.n, e.c, e.s, e.d]);
    this.halt(); this.all({ t: 'end', top });
  }
  playing() { const g = this.game, now = Date.now(); return g && now >= g.start && now < g.end ? g : null; }
  // out of the car, if in one
  eject(p) { if (p.v < 0) return; const [x, z] = this.at(p); this.park(p); Object.assign(p, { v: -1, q: 0, x, z }); this.save(p); this.all({ t: 'off', id: p.id, x, z }); }
  lie() { for (let i = 0; ; i++) { const q = SPOTS[Math.floor(Math.random() * SPOTS.length)]; if (i > 40 || !this.game.items.some(t => Math.hypot(t[1] - q[0], t[2] - q[1]) < 1.6)) return q; } }
  height(p) { return p.v >= 0 ? floor(...this.at(p)) + .1 : p.y ?? floor(p.x, p.z); }
  // a shot along yaw a and rise e: the first one near the line is hit, unless a house or hill is in between
  fire(p, a, e, seen) {   // seen: who was under the shooter's cross; screens lag a little, so that one may have moved on by a step
    const g = this.playing(), me = g?.sc[p.k], now = Date.now();
    if (!me || me.down || p.v >= 0) return;
    const gun = GUNS[me.w]; if (now - me.shot < gun.gap * .7) return;
    me.shot = now; me.safe = 0;
    const w = me.w; if (w && --me.am <= 0) me.w = 0;
    const y = this.height(p) + .2, c = Math.cos(e), dx = Math.sin(a) * c, dy = Math.sin(e), dz = Math.cos(a) * c;
    let hit = null, far = gun.reach;
    for (const o of this.everyone()) {
      if (o.k === p.k || !g.sc[o.k] || g.sc[o.k].down) continue;
      const [ox, oz] = this.at(o), X = ox - p.x, Y = this.height(o) + .16 - y, Z = oz - p.z, t = X * dx + Y * dy + Z * dz;
      if (t < 0 || t > far) continue;
      if (Math.hypot(X - dx * t, (Y - dy * t) * .75, Z - dz * t) < (o.id === seen ? .38 : gun.wide * .8) + (o.v >= 0 ? .1 : 0)) { far = t; hit = o; }
    }
    const wall = blocked(p.x, y, p.z, p.x + dx * far, y + dy * far, p.z + dz * far); if (wall !== null) { far *= wall; hit = null; }
    const r = v => Math.round(v * 100) / 100;
    this.all({ t: 'shot', id: p.id, w, x: r(p.x + dx * far), y: r(y + dy * far), z: r(p.z + dz * far) });
    if (hit) this.hurt(hit, p, w === 2 ? Math.round(gun.harm * (1 - far / 2.6)) : gun.harm);
  }
  // a coconut bomb: flies in a curve and bursts
  bomb(p, x, z) {
    const g = this.playing(), me = g?.sc[p.k];
    if (!me || me.down || p.v >= 0 || me.nb < 1) return;
    me.nb--; me.safe = 0;
    const d = Math.hypot(x - p.x, z - p.z), k = Math.min(1, 3 / Math.max(d, .01)); x = p.x + (x - p.x) * k; z = p.z + (z - p.z) * k;
    const y = Math.max(0, floor(x, z)), r = v => Math.round(v * 100) / 100, ms = 900;
    this.all({ t: 'bomb', id: p.id, x: r(x), y: r(y), z: r(z), ms });
    setTimeout(() => {
      if (this.game !== g) return;
      for (const o of this.everyone()) { if (!g.sc[o.k]) continue; const [ox, oz] = this.at(o), q = Math.hypot(ox - x, this.height(o) + .1 - y, oz - z); if (q < 1) this.hurt(o, p, Math.round((o.k === p.k ? 60 : 110) * (1 - q * .7))); }
    }, ms);
  }
  pick(p, i) {
    const g = this.playing(), e = g?.sc[p.k], q = g?.items[i];
    if (!e || e.down || p.v >= 0 || !q || !q[0] || Math.hypot(q[1] - p.x, q[2] - p.z) > .8 || this.height(p) - floor(q[1], q[2]) > .5) return;
    const k = q[0]; if (k === 5 && health(e) >= 100) return;
    if (k < 4) { e.w = k; e.am = GUNS[k].rounds; } else if (k === 4) e.nb = Math.min(5, e.nb + 2); else { e.hp = Math.min(100, health(e) + 50); e.hurt = Date.now(); }
    q[0] = 0;
    this.all({ t: 'got', i, id: p.id, k, hp: e.hp });
    setTimeout(() => { if (this.game !== g) return; const hill = q[1] === HILL[0]; if (!hill) [q[1], q[2]] = this.lie(); q[0] = hill ? 3 : k; this.all({ t: 'item', i, q }); }, 9000);
  }
  hurt(p, by, harm) {
    const g = this.playing(), e = g?.sc[p.k], f = g?.sc[by.k], now = Date.now();
    if (!e || !f || e.down || now < e.safe || harm < 1) return;
    e.hp = health(e, now) - harm; e.hurt = now;
    this.all({ t: 'hit', id: p.id, by: by.id, hp: Math.max(0, e.hp) });
    if (e.hp > 0) return;
    e.down = now; e.d++; if (p.k !== by.k) f.s++;
    this.eject(p);
    this.all({ t: 'ko', id: p.id, by: by.id, s: f.s });
    setTimeout(() => {
      if (this.game !== g) return;
      Object.assign(e, { hp: 100, down: 0, hurt: 0, w: 0, am: 0, nb: BOMBS, safe: Date.now() + SAFE });
      const o = this.everyone().find(o => o.k === p.k); if (!o) return;
      const s = this.place(this.everyone().filter(q => q.k !== o.k).map(q => this.at(q))); [o.x, o.z] = s; o.y = floor(o.x, o.z); o.moved = Date.now(); this.save(o);
      this.all({ t: 'back', id: o.id, x: s[0], z: s[1] });
    }, DOWN);
  }
  // a moving car bumps people on foot
  bump(p, speed) {
    const g = this.playing(); if (!g || !g.sc[p.k] || speed < 1.1 || speed > 8) return;
    for (const o of this.everyone()) { const e = g.sc[o.k]; if (o.v < 0 && e && Date.now() - e.hurt > 1500 && Math.hypot(o.x - p.x - Math.sin(p.a) * .15, o.z - p.z - Math.cos(p.a) * .15) < .3) this.hurt(o, p, 45); }
  }
  think() {
    const g = this.game; if (!g) return;
    const all = this.everyone().filter(o => g.sc[o.k]).map(o => { const [x, z] = this.at(o); return { k: o.k, id: o.id, x, y: this.height(o), z, out: !!g.sc[o.k].down || Date.now() < g.sc[o.k].safe }; });
    for (const b of this.bots) {
      const e = g.sc[b.k]; if (e.down || !this.playing()) { b.m = 0; continue; }
      const f = b.brain.step(b, all.filter(o => o.k !== b.k), .15, GUNS[e.w].gap / 1000); b.y = floor(b.x, b.z);
      g.items.forEach((q, i) => { if (q[0] && Math.hypot(q[1] - b.x, q[2] - b.z) < .25) this.pick(b, i); });
      this.all({ t: 's', id: b.id, x: num(b.x, -10, 10), z: num(b.z, -10, 10), a: num(b.a, -7, 7), m: b.m });
      if (f && e.nb && Math.random() < .06) this.bomb(b, f.x + (Math.random() - .5) * .8, f.z + (Math.random() - .5) * .8);
      else if (f) this.fire(b, b.a + (Math.random() - .5) * .34, Math.atan2(f.y - b.y - .04, Math.hypot(f.x - b.x, f.z - b.z)));
    }
  }
  // the driver is gone: the car stays where it is
  park(p) {
    if (p.v >= 0 && p.q === 0) {
      this.cars[p.v] = { x: p.x, z: p.z, a: p.a };
      this.ctx.storage.put('cars', this.cars);
      this.all({ t: 'car', k: p.v, ...this.cars[p.v] });
    }
  }
  drop(ws) {
    const p = ws.deserializeAttachment();
    if (!p?.n) return;
    ws.serializeAttachment(null); this.park(p); this.all({ t: 'bye', id: p.id }, ws);
    const left = this.players().length;
    if (!left) { this.halt(); if (this.kind !== 'main') this.hold(); }
    else if (this.game && this.kind === 'room' && left < 2) { const g = this.game; setTimeout(() => { if (this.game === g && this.players().length < 2) this.finish(); }, 8000); }   // a phone may come back
  }
  // phones that vanish without closing the socket
  sweep(force) {
    const now = Date.now();
    if (!force && now - this.swept < 5000) return;
    this.swept = now;
    for (const w of this.ctx.getWebSockets()) {
      const p = w.deserializeAttachment(), seen = Math.max(p?.at || 0, this.ctx.getWebSocketAutoResponseTimestamp(w)?.getTime() || 0);
      if (p?.n && now - seen > STALE) { this.drop(w); try { w.close(4002, 'idle'); } catch {} }
    }
  }
  webSocketMessage(ws, raw) {
    if (typeof raw !== 'string' || raw.length > 300) return ws.close(1009, 'too big');
    let d; try { d = JSON.parse(raw); } catch { return; }
    if (!d || typeof d !== 'object') return;
    let p = ws.deserializeAttachment();
    if (d.t === 'join' && !p) {
      const n = String(d.n ?? '').replace(/[\p{Cc}\p{Zl}\p{Zp}\u202a-\u202e\u2066-\u2069]/gu, '').trim();
      p = { id: crypto.randomUUID().slice(0, 8), k: KEY.test(d.k) && !this.players(ws).some(o => o.k === d.k) ? d.k : crypto.randomUUID(), n: [...n].slice(0, 14).join('') || 'Guest', c: num(Math.trunc(d.c), 0, COLORS - 1), x: num(d.x, -10, 10), z: num(d.z, -10, 10), a: num(d.a, -7, 7), m: 0, v: -1, q: 0, at: Date.now() };
      const others = this.players(ws);
      if (!others.length) { this.cars = HOME.map(c => ({ ...c })); this.ctx.storage.put('cars', this.cars); }   // an empty world tidies up
      ws.serializeAttachment(p);
      if (this.game) this.enter(p);
      ws.send(JSON.stringify({ t: 'hi', id: p.id, k: p.k, game: this.gameNow(), all: [...others, ...this.bots].map(pub), cars: this.cars.map((_, k) => this.carNow(k, others)) }));
      this.all({ t: 'in', p: pub(p) }, ws);
    } else if (p && d.t === 's') {
      if (p.v >= 0 && p.q > 0) return;   // passengers are where the car is
      if (this.game) {
        const e = this.game.sc[p.k], now = Date.now();
        if (e?.down || (now - p.moved < 1500 && Math.hypot(num(d.x, -10, 10) - p.x, num(d.z, -10, 10) - p.z) > 1.2)) return;   // still where they fell, or sent before they were moved
        if (p.v >= 0) this.bump(p, Math.hypot(d.x - p.x, d.z - p.z) / Math.max(.05, (now - p.at) / 1000));
      }
      Object.assign(p, { x: num(d.x, -10, 10), z: num(d.z, -10, 10), a: num(d.a, -7, 7), m: d.m ? 1 : 0, at: Date.now() });
      if (this.game) p.y = num(d.y, -.2, TOP); else delete p.y;
      ws.serializeAttachment(p);
      this.all({ t: 's', id: p.id, x: p.x, z: p.z, a: p.a, m: p.m, y: p.y }, ws);
    } else if (p && d.t === 'play') {
      this.begin(p, d.min);
    } else if (p && d.t === 'fire') {
      this.fire(p, num(d.a, -7, 7), num(d.e, -1.5, 1.5), d.o);
    } else if (p && d.t === 'bomb') {
      this.bomb(p, num(d.x, -10, 10), num(d.z, -10, 10));
    } else if (p && d.t === 'get') {
      this.pick(p, d.i);
    } else if (p && d.t === 'ride' && !this.game?.sc[p.k]?.down && Number.isInteger(d.k) && d.k >= 0 && d.k < HOME.length) {
      const ps = this.players(ws), c = this.carNow(d.k, ps), taken = ps.filter(o => o.v === d.k).map(o => o.q);
      if (p.v >= 0 ? p.v !== d.k || p.q === 0 : Math.hypot(p.x - c.x, p.z - c.z) > 1.6) return;
      let q = 0; while (taken.includes(q)) q++;
      if (p.v >= 0 && q > 0) return;   // already riding and somebody else drives
      if (q >= SEATS) return ws.send(JSON.stringify({ t: 'ride', id: p.id, v: -1 }));
      Object.assign(p, { v: d.k, q, at: Date.now() }, q === 0 ? c : {});
      ws.serializeAttachment(p);
      this.all({ t: 'ride', id: p.id, v: p.v, q });
    } else if (p && d.t === 'off' && p.v >= 0) {
      this.park(p);
      Object.assign(p, { v: -1, q: 0, x: num(d.x, -10, 10), z: num(d.z, -10, 10), at: Date.now() });
      ws.serializeAttachment(p);
      this.all({ t: 'off', id: p.id, x: p.x, z: p.z }, ws);
    } else if (p && d.t === 'horn' && p.v >= 0 && p.q === 0) {
      this.all({ t: 'horn', id: p.id }, ws);
    } else if (p && d.t === 'say' && Number.isInteger(d.k) && d.k >= 0 && d.k < PHRASES) {
      this.all({ t: 'say', id: p.id, k: d.k }, ws);
    }
    this.sweep();
  }
  webSocketClose(ws) { this.drop(ws); }
  webSocketError(ws) { this.drop(ws); }
}
