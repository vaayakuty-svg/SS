// Page behaviour: scroll position -> 3D shot, captions, intro and finish picker.
import { LETTERS, letterSVG } from './logo.js';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
$$('.logo').forEach(e => e.innerHTML = LETTERS.map(letterSVG).join(''));

let S; try { S = await import('./scene.js'); } catch (e) { console.warn(e); }
const small = Math.min(innerWidth, innerHeight) < 700, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
let stage; try { stage = S?.createStage($('#stage'), { ratio: Math.min(devicePixelRatio, small ? 2 : 1.5), shadow: small ? 1024 : 2048, points: small ? 34000 : 46000 }); } catch (e) { console.warn(e); }
if (!stage) { document.body.className = 'flat'; } else run();

function run() {
  const { track, FINISHES, clamp, ease } = S;
  const secs = $$('main section'), names = Object.keys(FINISHES);
  secs.forEach(s => s.style.height = s.dataset.h + 'vh');
  const caps = $$('.cap').map(e => ({ e, s: secs.indexOf(e.closest('section')), a: +e.dataset.in, b: +e.dataset.out }));
  const day = { bg1: '#e3d3bb', bg2: '#bfa585' };
  // key = section index + progress through that section
  const make = wide => {
    const side = wide ? { ox: .2, oy: 0 } : { ox: 0, oy: .02 }, low = wide ? { ox: .2, oy: -.04 } : { ox: 0, oy: -.03 };
    return track([
      [0, { ...low, drop: 1, lead: 0, coil: 0, yaw: -.62, zoom: wide ? 1.16 : 1 }],
      [.15, {}],
      [1, { yaw: -2.6, zoom: wide ? 1.3 : 1.12, el: .2, ...side }],
      [1.38, { drop: 0, yaw: -Math.PI * 2 + .45, zoom: wide ? 1.12 : 1, el: .15 }], // the iron comes down into the empty holder
      [1.58, { lead: 1, yaw: -Math.PI * 2 + .2 }], [1.9, { coil: 1, el: .13 }],
      [2, { yaw: -Math.PI * 2 - .3, sunX: -1.15, sunY: .1, wall: .3, floor: .2, bg1: '#e9d9c4', bg2: '#c3b4a4', tint: '#ffe2c0', rays: .25 }],
      [2.35, { yaw: -Math.PI * 2 - .15, sunX: -.55, sunY: .7, bg1: '#efe5d3', bg2: '#d4c3a8', tint: '#fff6e8' }],
      [2.5, { sunX: 0, sunY: 1.05 }],
      [2.68, { sunX: .6, sunY: .6, bg1: '#e8c9a0', bg2: '#c99a69', tint: '#ffe0b4' }],
      [2.97, { yaw: -Math.PI * 2 - .5, sunX: 1.15, sunY: .06, bg1: '#d99a63', bg2: '#9c5a31', tint: '#ffb676', sun: 3.2 }],
      [3.25, { yaw: -Math.PI * 2 + .35, el: .36, zoom: wide ? 1.05 : .86, sunX: -.7, sunY: .8, sun: 2.7, wall: 0, floor: .32, tint: '#fff0dc', ring: 1, rays: .6, ...day }],
      [3.8, { yaw: -Math.PI * 2 - .75, el: .3 }],
      [4, { ring: 0, yaw: -Math.PI * 2 - .6, floor: 0 }],
      [4.09, { ...(wide ? {} : { oy: .07 }), ex: 1, ty: 11.8, zoom: wide ? 1.1 : 1.2, el: .2 }],
      [4.19, { yaw: -Math.PI * 2 - .3 }],
      [4.27, { ty: 7.2 }], [4.36, { yaw: -Math.PI * 2 - .55 }],
      [4.43, { ty: 3.4 }], [4.52, { yaw: -Math.PI * 2 - .3 }],
      [4.59, { ty: .1, el: .3 }], [4.68, { yaw: -Math.PI * 2 - .6 }],
      [4.77, { ty: -2.6, el: .16, zoom: wide ? 1.35 : 1.5 }], [4.9, { yaw: -Math.PI * 2 - .85 }],
      [5, { ty: -2.6, bg1: '#3a2416', bg2: '#1a100a', sun: .8, env: .15, rays: .3 }],
      [5.1, { ...side, ex: 0, ty: 2.3, zoom: wide ? 1.02 : .92, out: 1, coil: 0, lead: 0, sun: .25, env: .05, ember: 0, steam: 0, bg1: '#1d120b', bg2: '#0a0604', el: .1, yaw: -Math.PI * 2 - .5 }],
      [5.17, { ember: 1, steam: 1 }], // glows only once it is clear of the wood
      [5.3, { spin: .1 }],
      [5.52, { ember: 0, steam: .5, spin: -.3, env: .16, sun: .9 }],
      [5.6, { spin: 0, steam: .2 }],
      [5.78, { out: 0, steam: 0, floor: .3 }],
      [6, { sun: 2.7, env: .42, ty: 2.05, el: .14, yaw: -Math.PI * 2 - .85, rays: .6, ...day }],
      [6.12, { lead: 0, coil: 0 }], [6.42, { lead: 1, yaw: -Math.PI * 2 - .95, zoom: wide ? 1.2 : 1.05 }], [6.78, { coil: 1 }],
      [7, { yaw: -Math.PI * 2 - .7, burst: 0, floor: .3, ...low, zoom: wide ? 1.16 : 1 }],
      [7.32, { burst: 1, yaw: -Math.PI * 2 - .62 }],
      [7.95, {}],
      [8.2, { yaw: -Math.PI * 2 - .3, ...(wide ? { ox: 0, oy: .09 } : { ox: 0, oy: .1 }), zoom: wide ? .97 : .95 }],
      [8.85, { yaw: -Math.PI * 2 + .5 }],
      [9.4, { yaw: -Math.PI * 2 - .62, ...low, zoom: wide ? 1.16 : 1 }], [10, {}],
    ]);
  };
  let shot, wide, vh = 1, squat = 1; // squat < 1: short or wide-ish portrait screens get a smaller, higher model
  const size = () => {
    const w = innerWidth, h = $('#stage').clientHeight || innerHeight; vh = innerHeight; wide = w >= 900 && w / vh >= 1.1;
    squat = wide ? 1 : clamp(vh / w / 2.1, .66, 1); shot = make(wide); stage.resize(w, h);
  };
  addEventListener('resize', size); size();

  // links land where the scene's text is showing
  const land = { parts: .13, care: .3, finishes: .5 };
  const go = (id, how) => { const s = document.getElementById(id); if (s) scrollTo({ top: s.offsetTop + s.offsetHeight * (land[id] || 0), behavior: how }); };
  addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (!a) return; e.preventDefault(); T0.on && endIntro(); go(a.hash.slice(1), calm ? 'instant' : 'smooth'); });
  if (location.hash.slice(1) in land) go(location.hash.slice(1), 'instant');

  // finishes
  let pick = 'amber', turn = 0, mixIn = 0; const from = { a: '#e3d3bb', b: '#bfa585' };
  $('#picks').innerHTML = names.map(k => `<button type="button" id="f-${k}" data-k="${k}"><i style="background:linear-gradient(135deg,${FINISHES[k].light},${FINISHES[k].dark})"></i>${FINISHES[k].name}</button>`).join('');
  const choose = (k, spin = true) => {
    if (spin && k !== pick) turn += Math.PI * 2; pick = k; stage.setFinish(k);
    $('#fname').textContent = FINISHES[k].name; $('#fline').textContent = FINISHES[k].line;
    $$('#picks button').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === k));
  };
  choose('amber', false); $('#picks').onclick = e => { const b = e.target.closest('button'); if (b) choose(b.dataset.k); };

  // intro
  const T0 = { on: !calm && scrollY < 40 && !location.hash, t: 0 };
  const endIntro = () => { T0.on = false; document.body.classList.remove('intro'); };
  if (!T0.on) endIntro();
  $('#skip').onclick = () => { T0.t = Math.max(T0.t, 5.6); };
  for (const ev of ['wheel', 'touchmove', 'keydown']) addEventListener(ev, e => { if (T0.on && T0.t > .6 && !(e.key === 'Tab')) T0.t = Math.max(T0.t, 5.6); }, { passive: true });
  document.body.classList.add('ready');

  addEventListener('pointermove', e => stage.pointer.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), { passive: true });
  addEventListener('pointerleave', () => stage.pointer.set(9, 9));
  const big = $$('.big').map(b => [...b.children]), clock = $('#clock'), scrim = $('#scrim');
  let p = -1, last = performance.now(), time = 0, spin = 0, ink = '';
  const inkFor = q => q > 4.94 && q < 5.88 ? '#fbe9d3' : '#24140a';
  const where = () => { let i = 0; const y = scrollY; while (i < secs.length - 1 && y >= secs[i + 1].offsetTop) i++; return i + clamp((y - secs[i].offsetTop) / secs[i].offsetHeight, 0, 1); };
  const c1 = new Map();
  const mixHex = (a, b, t) => { const n = h => c1.get(h) || (c1.set(h, [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))), c1.get(h)); return '#' + n(a).map((v, i) => Math.round(v + (n(b)[i] - v) * t).toString(16).padStart(2, '0')).join(''); };

  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now; time += calm ? 0 : dt;
    const goal = where(); p = p < 0 || calm || Math.abs(goal - p) > 2.5 ? goal : p + (goal - p) * (1 - Math.exp(-dt * 8));
    let intro = 3;
    if (T0.on) { T0.t += dt; const t = T0.t; intro = ease(.9, 2.9, t) + ease(2.7, 5, t) + ease(5.5, 7.2, t); if (t > 6) document.body.classList.remove('intro'); if (t > 7.3) endIntro(); }
    if (scrollY < $('footer').offsetTop - 2 || p < 9.9) {
      const k = shot(p); k.zoom *= squat; k.oy += (1 - squat) * .2;
      const inF = ease(7.22, 7.4, p) * (1 - ease(7.93, 8.1, p));
      mixIn += ((names.indexOf(pick) ? 1 : 0) - mixIn) * (1 - Math.exp(-dt * 6));
      const F = FINISHES[pick]; from.a = mixHex(from.a, F.bg[0], 1 - Math.exp(-dt * 6)); from.b = mixHex(from.b, F.bg[1], 1 - Math.exp(-dt * 6));
      k.bg1 = mixHex(k.bg1, from.a, inF); k.bg2 = mixHex(k.bg2, from.b, inF);
      spin += (turn - spin) * (1 - Math.exp(-dt * 4)); k.yaw += spin + (calm ? 0 : Math.sin(time * .5) * .03);
      stage.render(k, time, intro);
      const col = inF > .5 ? F.ink : inkFor(p); if (col !== ink) document.body.style.setProperty('--ink', ink = col);
    }
    for (const c of caps) { const q = p - c.s, o = c.a ? ease(c.a - .05, c.a + .03, q) * (1 - ease(c.b - .03, c.b + .05, q)) : 1 - ease(c.b - .1, c.b, q); c.e.style.opacity = o; c.e.style.visibility = o < .01 ? 'hidden' : 'visible'; }
    big[0].forEach((l, i) => { const q = ease(.1 + i * .02, .62 + i * .03, p); l.style.transform = `translate(${[-.2, .1, -.05, .12, -.1, .25][i] * q}em,${-(1.9 + [.2, .9, .3, 1.1, .1, .7][i]) * q}em) rotate(${[-20, 14, -8, 22, -16, 12][i] * q}deg)`; l.style.opacity = 1 - ease(.5, .72, p); });
    big[1].forEach((l, i) => { const q = 1 - ease(9.02 + i * .03, 9.4 + i * .04, p); l.style.transform = `translate(0,${-(1.4 + [.2, .9, .3, 1.1, .1, .7][i]) * q}em) rotate(${[-20, 14, -8, 22, -16, 12][i] * q}deg)`; l.style.opacity = ease(9.05, 9.3, p); });
    const d = p - 2, m = Math.round((7 * 60 + 10 + ease(.05, .95, d) * 11.6 * 60) / 5) * 5; clock.textContent = `${String(m / 60 | 0).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; clock.style.opacity = ease(0, .08, d) * (1 - ease(.92, .99, d));
    scrim.style.opacity = wide ? 0 : ease(4.04, 4.1, p) * (1 - ease(4.72, 4.8, p));
    $('#fname').style.opacity = ease(7.24, 7.36, p) * (1 - ease(7.93, 8.02, p));
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  window.__w = { get p() { return p; } };
}
