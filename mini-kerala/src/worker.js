import { DurableObject } from 'cloudflare:workers';
import page from '../public/index.html';
import model from '../public/kerala.glb.gz';
import ground from '../public/ground.bin';
import three from '../public/three/three.module.jstxt';
import orbit from '../public/three/controls/OrbitControls.jstxt';
import gltf from '../public/three/loaders/GLTFLoader.jstxt';
import person from '../public/person.glb.gz';
import world from '../public/world.jstxt';
import buf from '../public/three/utils/BufferGeometryUtils.jstxt';
const JS = 'text/javascript; charset=utf-8', BIN = 'application/octet-stream';
const VERSION = '5';   // raise together with ?v= in index.html whenever a file changes
const FILES = {
  '/': [page, 'text/html; charset=utf-8'], '/kerala.glb.gz': [model, BIN], '/ground.bin': [ground, BIN],
  '/three/three.module.min.js': [three, JS], '/three/controls/OrbitControls.js': [orbit, JS], '/three/loaders/GLTFLoader.js': [gltf, JS],
  '/person.glb.gz': [person, BIN], '/world.js': [world, JS], '/three/utils/BufferGeometryUtils.js': [buf, JS],
};
const MAX = 24, STALE = 20000, PHRASES = 4, COLORS = 6;

export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    if (u.pathname !== '/ws') {
      const f = FILES[u.pathname];
      if (!f || (req.method !== 'GET' && req.method !== 'HEAD')) return new Response('not found', { status: 404 });
      const v = u.searchParams.get('v');
      if (v && v !== VERSION) return new Response('other version', { status: 409, headers: { 'cache-control': 'no-store' } });
      return new Response(req.method === 'HEAD' ? null : f[0], { headers: { 'content-type': f[1], 'x-content-type-options': 'nosniff', 'cache-control': u.pathname === '/' ? 'no-cache' : 'public, max-age=86400' } });
    }
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('websocket only', { status: 426 });
    const o = req.headers.get('Origin');
    if (!o || new URL(o).host !== u.host) return new Response('forbidden', { status: 403 });
    return env.WORLD.get(env.WORLD.idFromName('main')).fetch(req);
  },
};

const num = (v, a, b) => (Number.isFinite(v) ? Math.round(Math.min(b, Math.max(a, v)) * 1000) / 1000 : 0);
const pub = ({ id, n, c, x, z, a, m }) => ({ id, n, c, x, z, a, m });

// One shared world. Nothing is stored: a player exists only while the socket is open.
export class World extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('p', 'q'));
    this.swept = 0;
  }
  async fetch() {
    const [client, server] = Object.values(new WebSocketPair());
    this.sweep(true);
    if (this.ctx.getWebSockets().length >= MAX) {
      server.accept(); server.send('{"t":"full"}'); server.close(4001, 'full');
    } else this.ctx.acceptWebSocket(server);
    return new Response(null, { status: 101, webSocket: client });
  }
  all(msg, skip) {
    const s = JSON.stringify(msg);
    for (const w of this.ctx.getWebSockets()) if (w !== skip && w.deserializeAttachment()?.n) try { w.send(s); } catch {}
  }
  drop(ws) {
    const p = ws.deserializeAttachment();
    if (p?.n) { ws.serializeAttachment(null); this.all({ t: 'bye', id: p.id }, ws); }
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
      p = { id: crypto.randomUUID().slice(0, 8), n: [...n].slice(0, 14).join('') || 'Guest', c: num(Math.trunc(d.c), 0, COLORS - 1), x: num(d.x, -10, 10), z: num(d.z, -10, 10), a: num(d.a, -7, 7), m: 0, at: Date.now() };
      const others = this.ctx.getWebSockets().map(w => w !== ws && w.deserializeAttachment()).filter(q => q?.n).map(pub);
      ws.serializeAttachment(p);
      ws.send(JSON.stringify({ t: 'hi', id: p.id, all: others }));
      this.all({ t: 'in', p: pub(p) }, ws);
    } else if (p && d.t === 's') {
      Object.assign(p, { x: num(d.x, -10, 10), z: num(d.z, -10, 10), a: num(d.a, -7, 7), m: d.m ? 1 : 0, at: Date.now() });
      ws.serializeAttachment(p);
      this.all({ t: 's', id: p.id, x: p.x, z: p.z, a: p.a, m: p.m }, ws);
    } else if (p && d.t === 'say' && Number.isInteger(d.k) && d.k >= 0 && d.k < PHRASES) {
      this.all({ t: 'say', id: p.id, k: d.k }, ws);
    }
    this.sweep();
  }
  webSocketClose(ws) { this.drop(ws); }
  webSocketError(ws) { this.drop(ws); }
}
