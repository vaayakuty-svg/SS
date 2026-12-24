import * as THREE from 'three';
import { OrbitControls } from 'three/orbit';
import { buildScene } from './scene.js';
import { makeSky } from './sky.js';
import { logoSVG } from './brand.js';
import { TEXT } from './text.js';
import { SHOP } from './config.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };
let lang = store.get('gripco-lang') === 'en' ? 'en' : 'ml';
const t = () => TEXT[lang];

// pin: label on the model. cam/look: close view from above. eye/face: standing inside.
const PLACES = {
  tyres: { pin: [-13.6, 4.1, -4.5], cam: [2, 12.5, 6.5], look: [-11.6, .6, -4.6], eye: [-8, 1.65, -2.1], face: [-14, 1.5, -5.6] },
  align: { pin: [-10.9, 3.1, 2.2], cam: [-3.6, 8.6, 13.5], look: [-10.9, .7, 1.2], eye: [-8.3, 1.65, 5.2], face: [-11.6, 1, .6] },
  wash: { pin: [5.25, 6.3, -16], cam: [5.2, 5.6, .5], look: [5.2, 1.8, -18], eye: [5.2, 1.65, -11.2], face: [4.2, 1.7, -18] },
  clean: { pin: [12.8, 6.3, -16], cam: [8.4, 4.6, -4], look: [12.6, 1.6, -18], eye: [10.95, 1.65, -14.4], face: [12.9, 1.2, -19] },
  office: { pin: [-4, 5.1, -8.8], cam: [-2.6, 5, 3.4], look: [-4, 1.5, -10.6], eye: [-1.5, 1.62, -10], face: [-5.4, 1.3, -12.2] },
  yard: { pin: [3.4, 1.4, 9], cam: [12, 13, 34], look: [0, 0, 8], eye: [3.6, 1.7, 14], face: [-2, 2.4, -4] },
};
const IDS = Object.keys(PLACES), SERVICES = ['tyres', 'align', 'wash', 'clean'];
let place = null, inside = false, world, sky, renderer, camera, controls, fly = null, roofOpen = true, roofK = 1, envTimer = 0, shadowDirty = true, touched = false;
const scene = new THREE.Scene();

// ---------- text and controls ----------
$('#logo').innerHTML = $('#loadLogo').innerHTML = logoSVG;
$('#chips').innerHTML = ['', ...IDS].map(id => `<button data-go="${id}"></button>`).join('');
$('#spots').innerHTML = IDS.map(id => `<button class="spot" data-go="${id}" hidden><i></i><span></span></button>`).join('');
$('#serv').innerHTML = SERVICES.map(id => `<label><input type="checkbox" id="s-${id}" value="${id}"><span></span></label>`).join('');
$('#slot').innerHTML = [0, 1, 2].map(i => `<label><input type="radio" name="slot" id="t-${i}" value="${i}"${i ? '' : ' checked'}><span></span></label>`).join('');

function words() {
  document.documentElement.lang = lang;
  $$('[data-t]').forEach(e => { e.textContent = t()[e.dataset.t]; });
  $$('[data-l]').forEach(e => e.setAttribute('aria-label', t()[e.dataset.l]));
  $('#lang').textContent = lang === 'ml' ? 'English' : 'മലയാളം'; $('#lang').lang = lang === 'ml' ? 'en' : 'ml';
  $$('[data-go]').forEach(b => { (b.querySelector('span') || b).textContent = b.dataset.go ? t().places[b.dataset.go][0] : t().all; });
  $$('#serv span').forEach((s, i) => { s.textContent = t().places[SERVICES[i]][0]; });
  $$('#slot span').forEach((s, i) => { s.textContent = t().slots[i]; });
  $('#hour').setAttribute('aria-label', t().hour);
  if (!$('#load').dataset.failed) $('#loadT').textContent = t().loading;
  panels(); clock(); if (!$('#done').hidden) compose();
}
function panels() {
  const p = place && t().places[place];
  $('#intro').hidden = !!place; $('#card').hidden = !place || inside; $('#tour').hidden = !inside;
  if (p) { $('#card h2').textContent = $('#tour h2').textContent = p[0]; $('#card p').textContent = p[1]; $('#card ul').replaceChildren(...p[2].map(s => Object.assign(document.createElement('li'), { textContent: s }))); }
  $('#cardBook').hidden = !SERVICES.includes(place);
  $$('[data-go]').forEach(b => b.classList.toggle('on', b.dataset.go === (place || '')));
  $$('#chips button').forEach(b => { const on = b.classList.contains('on'); b.setAttribute('aria-pressed', on); if (on) $('#chips').scrollTo({ left: b.offsetLeft - $('#chips').offsetLeft - 40, behavior: still ? 'auto' : 'smooth' }); });
  $('#roof').textContent = roofOpen ? t().roofOn : t().roofOff; $('#roof').style.display = !place && world ? '' : 'none';
}
function clock() {
  const m = Math.round($('#hour').value * 12) * 5, h = Math.floor(m / 60), s = new Date(2024, 0, 1, h, m % 60).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true }).toUpperCase();
  $('#clock').textContent = s; $('#hour').setAttribute('aria-valuetext', s);
}

// ---------- booking ----------
const dlg = $('#dlg'), today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
function openBooking(id) { if (SERVICES.includes(id)) $('#s-' + id).checked = true; $('#b-date').min = today(); $('#form').hidden = false; $('#done').hidden = true; dlg.showModal(); }
const picked = () => SERVICES.filter(id => $('#s-' + id).checked), val = id => $('#b-' + id).value.trim();
function compose() {
  const row = (k, v) => v && `${t()[k].replace(/\s*\(.*\)|\?/g, '')}: ${v}`;
  const [y, m, d] = val('date').split('-');
  const text = [t().msg, '', picked().map(id => t().places[id][0]).join(', '), row('fName', val('name')), row('fPhone', val('phone')), row('fCar', val('car')), row('fSize', val('size')), row('fDate', `${d}-${m}-${y}, ${t().slots[$('[name=slot]:checked').value]}`)].filter(s => s === '' || s).join('\n');
  $('#msg').textContent = text; $('#wa').href = `https://wa.me/${SHOP.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`; $('#waNote').hidden = !!SHOP.whatsapp;
}
$('#form').addEventListener('submit', e => {
  e.preventDefault(); const n = val('phone').replace(/\D/g, '');
  const err = !picked().length || !val('name') || !n || !val('date') ? t().err : n.length < 10 || n.length > 13 ? t().errPhone : val('date') < today() ? t().errDate : '';
  $('#err').textContent = err; $('#err').hidden = !err; if (err) return;
  compose(); $('#form').hidden = true; $('#done').hidden = false; $('#wa').focus();
});
$('#back').onclick = () => { $('#form').hidden = false; $('#done').hidden = true; };
$('#copy').onclick = async () => { let ok = true; try { await navigator.clipboard.writeText($('#msg').textContent); } catch { ok = false; getSelection().selectAllChildren($('#msg')); } $('#copy').textContent = ok ? t().copied : t().copyFail; setTimeout(() => { $('#copy').textContent = t().copy; }, 2500); };
$('#dlgX').onclick = () => dlg.close(); dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
$$('[data-book]').forEach(b => { b.onclick = () => openBooking(place); }); $('#cardBook').onclick = () => openBooking(place);
{ // contact lines appear once they are filled in config.js
  const add = (text, href) => { if (!text) return; const e = document.createElement(href ? 'a' : 'span'); e.textContent = text; if (href) { e.href = href; if (/^http/.test(href)) { e.target = '_blank'; e.rel = 'noopener'; } } $('#contact').append(e); $('#contact').hidden = false; };
  add(SHOP.phone, 'tel:' + SHOP.phone.replace(/[^\d+]/g, '')); add(SHOP.address, SHOP.map); add(SHOP.hours);
}
$('#lang').onclick = () => { lang = lang === 'ml' ? 'en' : 'ml'; store.set('gripco-lang', lang); words(); };
words();

// ---------- 3D ----------
const HOME = { p: new THREE.Vector3(11, 31, 46), l: new THREE.Vector3(-1.5, 0, 1.5) };
const vec = a => new THREE.Vector3(...a);
function framed(cam, look, wide) { // step back on tall screens so the width still fits
  const k = Math.max(1, (wide ? 1.46 : 1.05) / camera.aspect); return look.clone().add(cam.clone().sub(look).multiplyScalar(Math.min(k, wide ? 2.1 : 1.7)));
}
function limits(mode) {
  const c = controls; c.enablePan = false; c.enableZoom = mode !== 'in';
  if (mode === 'in') { c.minDistance = 0; c.maxDistance = 1; c.minPolarAngle = .9; c.maxPolarAngle = 2.1; c.rotateSpeed = -.32; }
  else { c.minDistance = mode === 'home' ? 22 : 6; c.maxDistance = mode === 'home' ? 105 : 40; c.minPolarAngle = .2; c.maxPolarAngle = 1.46; c.rotateSpeed = .6; }
}
function travel(pos, look, fov, mode, secs = 1.7) {
  controls.enabled = false; controls.autoRotate = false; limits('free'); controls.minDistance = 0; controls.maxDistance = 999; controls.minPolarAngle = 0; controls.maxPolarAngle = Math.PI;
  fly = { a: camera.position.clone(), b: pos, la: controls.target.clone(), lb: look, fa: camera.fov, fb: fov, k: 0, secs: still ? .01 : secs, mode };
}
function cut(fn) { if (still) return fn(); $('#veil').classList.add('on'); setTimeout(() => { fn(); $('#veil').classList.remove('on'); }, 360); }
function go(id, enter = false) {
  if (!world) return; touched = true;
  const was = inside; place = id || null; inside = !!(id && enter); panels();
  if (inside) return cut(() => {
    const P = PLACES[id], e = vec(P.eye), f = vec(P.face).sub(e).normalize().multiplyScalar(.1);
    fly = null; roofK = roofOpen ? 1 : 0; setRoof(false, true); camera.fov = camera.aspect < 1 ? 78 : 66; camera.near = .05; camera.updateProjectionMatrix();
    limits('in'); controls.target.copy(e).add(f); camera.position.copy(e); controls.enabled = true; controls.update();
  });
  const out = () => { camera.near = .5; camera.updateProjectionMatrix(); setRoof(true, was); const P = id && PLACES[id]; const look = P ? vec(P.look) : HOME.l.clone(), pos = framed(P ? vec(P.cam) : HOME.p, look, !P); if (was) { camera.position.copy(look).add(pos.clone().sub(look).multiplyScalar(1.25)); controls.target.copy(look); } travel(pos, look, 38, P ? 'near' : 'home', was ? .9 : 1.7); };
  was ? cut(out) : out();
}
function setRoof(open, now) { roofOpen = open; if (now || still) roofK = open ? 1 : 0; applyRoof(); panels(); }
// slide the picture aside so the info card and the bottom bar never cover the subject
const shift = { x: 0, y: 0 };
function slide(dt) {
  const w = innerWidth, h = innerHeight, wide = w > 820, x = inside || !place || !wide ? 0 : 175, y = inside ? 0 : place && !wide ? h * .17 : wide ? 32 : -10, k = still || inside ? 1 : 1 - Math.exp(-dt * 4);
  shift.x += (x - shift.x) * k; shift.y += (y - shift.y) * k; camera.setViewOffset(w, h, shift.x, shift.y, w, h);
}
function applyRoof() { const e = roofK * roofK * (3 - 2 * roofK); world.roof.position.y = e * 9; world.roofMat.opacity = 1 - e; world.roof.visible = roofK < .995; world.roof.children[0].castShadow = roofK < .5; shadowDirty = true; }
function setTime() { clock(); if (!sky) return; sky.set(+$('#hour').value, world); shadowDirty = true; clearTimeout(envTimer); envTimer = setTimeout(() => sky.refreshEnv(), 90); }

$('#hour').addEventListener('input', setTime);
$$('[data-go]').forEach(b => { b.onclick = () => go(b.dataset.go, inside && !!b.dataset.go); });
$('#cardX').onclick = () => go(''); $('#enter').onclick = () => go(place, true); $('#leave').onclick = () => go(place);
$('#next').onclick = () => go(IDS[(IDS.indexOf(place) + 1) % IDS.length], true);
$('#roof').onclick = () => { touched = true; setRoof(!roofOpen); };
addEventListener('keydown', e => { if (e.key === 'Escape' && !dlg.open && place) go(inside ? place : ''); });

function start() {
  const light = matchMedia('(pointer: coarse)').matches || innerWidth < 700;
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  let dpr = Math.min(devicePixelRatio, light ? 1.75 : 2); renderer.setPixelRatio(dpr);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  const el = $('#stage'); el.append(renderer.domElement);
  camera = new THREE.PerspectiveCamera(38, 1, .5, 700); controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = !still; controls.dampingFactor = .07; controls.autoRotateSpeed = .35;
  controls.addEventListener('start', () => { touched = true; controls.autoRotate = false; });
  world = buildScene(scene, { light }); sky = makeSky(renderer, scene);
  const resize = () => { const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return; const first = !camera.userData.set; camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setSize(w, h, false); if (first || (!touched && !place)) { camera.userData.set = 1; controls.target.copy(HOME.l); limits('home'); camera.position.copy(framed(HOME.p, HOME.l, true)); controls.update(); } };
  const ro = new ResizeObserver(resize); ro.observe(el); resize();
  setTime(); sky.refreshEnv(); applyRoof(); panels(); controls.autoRotate = !still;
  document.fonts?.load('600 40px "Barlow Condensed"').then(f => { if (f.length) world.redrawSigns(); }, () => {});

  const spots = IDS.map(id => [$(`.spot[data-go=${id}]`), vec(PLACES[id].pin), id]), v = new THREE.Vector3(); let last = performance.now(), clockT = 0, slow = 0, frames = 0;
  renderer.setAnimationLoop(now => {
    const raw = (now - last) / 1000, dt = Math.min(raw, .05); last = now; clockT += dt;
    if (fly) {
      fly.k = Math.min(1, fly.k + dt / fly.secs); const k = fly.k, e = k < .5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2;
      camera.position.lerpVectors(fly.a, fly.b, e); camera.position.y += Math.sin(Math.PI * e) * 1.5; controls.target.lerpVectors(fly.la, fly.lb, e); camera.fov = fly.fa + (fly.fb - fly.fa) * e; camera.updateProjectionMatrix(); camera.lookAt(controls.target);
      if (k === 1) { const m = fly.mode; fly = null; limits(m); controls.enabled = true; }
    } else controls.update(dt);
    slide(dt);
    const goal = roofOpen ? 1 : 0; if (roofK !== goal) { roofK += Math.sign(goal - roofK) * Math.min(dt / 1.1, Math.abs(goal - roofK)); applyRoof(); }
    world.tick(clockT, dt, still); sky.dome.position.copy(camera.position); if (!still) sky.u.time.value = clockT;
    if (shadowDirty) { renderer.shadowMap.needsUpdate = true; shadowDirty = false; }
    renderer.render(scene, camera);
    // labels, hidden when they would cover each other or leave the view
    const w = el.clientWidth, h = el.clientHeight, taken = [], floor = h - $('footer').offsetHeight - 6, roof = $('#intro').hidden ? 60 : $('#intro').getBoundingClientRect().bottom;
    for (const [b, p, id] of spots) {
      v.copy(p).project(camera); const bw = b.offsetWidth || 110, x = (v.x * .5 + .5) * w - 16, y = (-v.y * .5 + .5) * h - 22;
      const show = !inside && !place && !fly && v.z < 1 && x > 4 && x + bw < w - 4 && y > (x < $('#intro').offsetWidth + 24 ? roof : 60) && y + 44 < floor && !taken.some(q => x < q[0] + q[2] && q[0] < x + bw && Math.abs(y - q[1]) < 46);
      b.hidden = !show; if (show) { taken.push([x, y, bw]); b.style.transform = `translate(${x}px,${y}px)`; }
    }
    if (++frames > 30 && raw < .5) { slow = raw > .034 ? slow + 1 : Math.max(0, slow - 1); if (slow > 45 && dpr > .8) { dpr = Math.max(.8, dpr * .8); renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); slow = 0; } }
    if (frames === 2) $('#load').classList.add('off');
  });
}
requestAnimationFrame(() => setTimeout(() => {
  try { start(); } catch (e) { console.error(e); world = null; $('#load').dataset.failed = 1; $('#loadT').textContent = t().fail; const b = Object.assign(document.createElement('button'), { className: 'red', textContent: t().book, onclick: () => openBooking() }); $('#load').append(b); }
}, 30));

// ---------- keep a half-filled form across a page reload ----------
{ const h = window.claude?.hot, F = () => $$('#form input'); h?.snapshot(() => ({ open: dlg.open, f: F().map(e => [e.id, e.type === 'checkbox' || e.type === 'radio' ? e.checked : e.value]) }));
  h?.ready?.(d => { d?.f?.forEach(([id, v]) => { const e = document.getElementById(id); if (e) typeof v === 'boolean' ? e.checked = v : e.value = v; }); if (d?.open) openBooking(); }); }
