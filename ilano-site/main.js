{
const $ = id => document.getElementById(id), root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const TAU = Math.PI * 2, mix = (a, b, t) => a + (b - a) * t, clamp = x => Math.min(1, Math.max(0, x));
const ease = t => t * t * (3 - 2 * t);
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; // same layout on every visit

/* ---------- flavours: edit names, text and colours here ---------- */
const FLAVOURS = [
  {name:'Tender coconut', word:'Coconut', desc:'The original. Milky, light and barely sweet.', bg:'#b4d62f', ink:'#063a29', base:'#07583c', leaf:'#0f7a4c', sun:'#ff5a36', milk:'#fff6e6'},
  {name:'Palm jaggery', word:'Jaggery', desc:'Dark palm sugar, with a taste close to toffee.', bg:'#f6ae2d', ink:'#43200a', base:'#7a3410', leaf:'#9c4a18', sun:'#ffcf4a', milk:'#f3d3a2'},
  {name:'Pink guava', word:'Guava', desc:'Ripe guava on top of coconut. Fruity and a little sharp.', bg:'#ff9db0', ink:'#5a0826', base:'#b3173f', leaf:'#d23358', sun:'#c7e04a', milk:'#ffd0d3'},
  {name:'Filter coffee', word:'Coffee', desc:'Strong South Indian filter coffee, softened by coconut.', bg:'#e3c9a4', ink:'#2e1509', base:'#33190e', leaf:'#54301d', sun:'#ff7a3c', milk:'#d9b48c'}];
let fl = 0;

/* ---------- printed label ---------- */
const LW = 2560, LH = 1964, CREAM = '#fff3dc';
function drawLabel(f) {
  const c = document.createElement('canvas'); c.width = LW; c.height = LH;
  const g = c.getContext('2d'), M = LW / 2;
  const disc = (x, y, r, col) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
  const text = (s, x, y, font, col, al = 'center') => { g.font = font; g.fillStyle = col; g.textAlign = al; g.fillText(s, x, y); };
  g.fillStyle = f.base; g.fillRect(0, 0, LW, LH);
  g.fillStyle = f.leaf;
  for (const x0 of [M / 2, M * 1.5]) for (let k = -4; k <= 4; k++) {
    g.save(); g.translate(x0, LH + 60); g.rotate(k * .2);
    const L = 1750 - Math.abs(k) * 190; g.beginPath(); g.moveTo(0, 0);
    g.quadraticCurveTo(-95, -L * .55, 0, -L); g.quadraticCurveTo(95, -L * .55, 0, 0); g.fill(); g.restore();
  }
  disc(M, 660, 385, f.sun);
  g.save(); g.translate(M, 765); g.rotate(-.12); g.lineJoin = 'round';
  g.font = '318px Shrikhand'; g.textAlign = 'center';
  g.strokeStyle = f.base; g.lineWidth = 44; g.strokeText('Ilano', 0, 14); g.fillStyle = CREAM; g.fillText('Ilano', 0, 0); g.restore();
  const two = f === FLAVOURS[0] ? ['Tender coconut', 'milkshake'] : [f.name, 'coconut milkshake'];
  text(two[0], M, 1175, '800 78px Figtree', CREAM); text(two[1], M, 1265, '800 78px Figtree', CREAM);
  disc(M, 1580, 225, '#8dbb2a'); disc(M, 1580, 205, '#efe0b4'); disc(M, 1580, 152, '#8a5a30'); disc(M, 1580, 143, '#ffffff'); disc(M, 1580, 92, '#e4ecdc'); disc(M - 26, 1554, 50, '#f7faf2');
  text('with nata de coco', M, 1888, '700 54px Figtree', CREAM);
  for (const x of [0, LW]) {
    g.fillStyle = CREAM; g.beginPath(); g.roundRect(x - 400, 430, 800, 1160, 60); g.fill();
    text('Shake, chill, open.', x, 580, '76px Shrikhand', f.base);
    const rows = [['Whole milk', '62%'], ['Tender coconut', '18%'], ['Nata de coco', '13%'], ['Cane sugar', '7%']];
    if (f === FLAVOURS[0]) rows.forEach(([a, b], i) => { const y = 720 + i * 100; text(a, x - 330, y, '700 52px Figtree', f.base, 'left'); text(b, x + 330, y, '800 52px Figtree', f.base, 'right'); g.fillRect(x - 330, y + 26, 660, 4); });
    else ['Milk, tender coconut,', 'nata de coco, cane', 'sugar and natural', 'flavour.'].forEach((s, i) => text(s, x - 330, 720 + i * 90, '700 54px Figtree', f.base, 'left'));
    text('Contains milk. Keep cold.', x, 1190, '600 46px Figtree', f.base);
    text('250 ml', x, 1430, '170px Shrikhand', f.base);
  }
  return c;
}

const skipIntro = () => { introT = 99; };
let introT = calm || scrollY > 40 ? 99 : 0;
$('skip').onclick = skipIntro;
addEventListener('wheel', skipIntro, {passive:true, once:true}); addEventListener('touchmove', skipIntro, {passive:true, once:true});
addEventListener('keydown', skipIntro, {once:true});

/* ---------- flavour buttons ---------- */
let onFlavour = () => {};
$('picks').innerHTML = FLAVOURS.map((f, i) => `<button type="button" id="f${i}" aria-pressed="${!i}"><i style="background:${f.sun}"></i>${f.name}</button>`).join('');
$('picks').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  const i = +b.id.slice(1); if (i === fl) return; fl = i;
  [...$('picks').children].forEach((x, k) => x.setAttribute('aria-pressed', k === i));
  $('fname').textContent = FLAVOURS[i].name; $('fdesc').textContent = FLAVOURS[i].desc; $('fword').textContent = FLAVOURS[i].word; onFlavour();
};

function flat() { // no WebGL: the page still works, with a flat can
  introT = 99; document.body.classList.remove('intro'); $('skip').remove(); $('gl').remove(); $('fword').style.display = 'none';
  $('word').style.position = $('flat').style.position = 'absolute'; $('flat').style.display = 'block';
  onFlavour = () => { const f = FLAVOURS[fl], c = $('flat'); root.style.setProperty('--bg', f.bg); root.style.setProperty('--ink', f.ink); c.width = 880; c.height = LH; c.getContext('2d').drawImage(drawLabel(f), -(LW - 880) / 2, 0); };
  onFlavour();
}

function start() {
  let R;
  try { R = new THREE.WebGLRenderer({canvas:$('gl'), alpha:true, antialias:true, powerPreference:'high-performance'}); } catch { return flat(); }
  R.toneMapping = THREE.LinearToneMapping;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, 1, 1, 80); cam.position.z = 18;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  /* studio light: soft boxes rendered into an environment map */
  { const s = new THREE.Scene(), box = (w, h, x, y, z, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({color:new THREE.Color(i, i, i), side:2})); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
    s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 16, 12), new THREE.MeshBasicMaterial({color:new THREE.Color(.42, .43, .42), side:1})));
    box(5, 16, -9, 2, 4, 5); box(2.5, 16, 10, 0, 2, 4); box(12, 8, 0, 11, 2, 3); box(10, 4, 0, -10, 3, .8); box(3, 14, 7, 0, -9, 3);
    const p = new THREE.PMREMGenerator(R); scene.environment = p.fromScene(s, .03).texture; }
  const key = new THREE.DirectionalLight('#fff4e2', 1.5); key.position.set(-5, 7, 8); scene.add(key);

  const tex = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const lathe = (pts, seg = 96) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), seg);
  const metal = new THREE.MeshStandardMaterial({color:'#d9dcdd', metalness:1, roughness:.24, side:2});
  const rig = new THREE.Group(), can = new THREE.Group(); scene.add(rig); rig.add(can);

  /* ---------- can ---------- */
  const Y0 = -2.42, Y1 = 2.4, side = [];
  for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI / 2; side.push([.86 + .14 * Math.sin(a), Y0 + .26 * (1 - Math.cos(a))]); }
  for (let i = 1; i <= 12; i++) side.push([1, mix(Y0 + .26, 1.96, i / 12)]);
  for (let i = 1; i <= 14; i++) side.push([1 - .13 * ease(i / 14), mix(1.96, Y1, i / 14)]);
  const wallR = y => { for (let i = 1; i < side.length; i++) if (side[i][1] >= y) { const [a, b] = [side[i - 1], side[i]]; return mix(a[0], b[0], (y - a[1]) / (b[1] - a[1])); } return .87; };
  const bodyG = lathe(side, 128).rotateY(Math.PI), pos = bodyG.attributes.position;
  for (let i = 0; i < pos.count; i++) bodyG.attributes.uv.setY(i, (pos.getY(i) - Y0) / (Y1 - Y0));
  const labels = [], label0 = drawLabel(FLAVOURS[0]); labels[0] = tex(label0);
  const skin = new THREE.MeshPhysicalMaterial({map:labels[0], metalness:.15, roughness:.34, clearcoat:.7, clearcoatRoughness:.12});
  can.add(new THREE.Mesh(bodyG, skin), new THREE.Mesh(bodyG, new THREE.MeshStandardMaterial({color:'#b9bdbf', metalness:1, roughness:.35, side:1})));
  can.add(new THREE.Mesh(lathe([[0, -2.3], [.6, -2.36], [.68, -2.46], [.74, -2.51], [.8, -2.5], [.86, Y0]]), metal));
  const lid = new THREE.Group(); can.add(lid);
  lid.add(new THREE.Mesh(lathe([[.86, 2.38], [.9, 2.42], [.915, 2.47], [.9, 2.52], [.86, 2.535], [.825, 2.51], [.81, 2.4], [.78, 2.35], [.74, 2.36], [.72, 2.42], [.7, 2.43], [0, 2.43]]), metal));
  { const oval = (P, x, y, a, b, n) => { P.absellipse(x, y, a, b, 0, TAU, n); return P; };
    const s = oval(new THREE.Shape(), 0, 0, .2, .36, false); s.holes.push(oval(new THREE.Path(), 0, -.17, .11, .12, true));
    const tab = new THREE.Mesh(new THREE.ExtrudeGeometry(s, {depth:.02, bevelSize:.018, bevelThickness:.018, bevelSegments:3, curveSegments:32}), metal);
    tab.rotation.x = -Math.PI / 2; tab.position.set(0, 2.46, -.12); lid.add(tab);
    const mouth = new THREE.Mesh(new THREE.TorusGeometry(.27, .012, 8, 48), metal); mouth.rotation.x = Math.PI / 2; mouth.scale.y = 1.15; mouth.position.set(0, 2.435, .33); lid.add(mouth); }

  /* water beads: a dark side, a lit side and one highlight each */
  const beadM = new THREE.ShaderMaterial({transparent:true, depthWrite:false, uniforms:{uL:{value:1}},
    vertexShader:'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 p;uniform float uL;void main(){float r=length(p),d=dot(p,normalize(vec2(-.5,.85)));
      float rim=smoothstep(.35,1.,r),dark=rim*smoothstep(-.1,.9,d)*.5,lit=smoothstep(.2,-.95,d)*.55*smoothstep(.1,.8,r);
      float sp=smoothstep(.24,.1,length(p-vec2(-.3,.42)));float sh=rim*.12;float a=max(max(dark,lit),max(sp*.95,sh))*smoothstep(1.,.93,r);
      vec3 c=mix(vec3(0.,.06,.03),vec3(1.),clamp((lit+sp)/(lit+sp+dark+sh+.001),0.,1.));gl_FragColor=vec4(c*uL,a);}`});
  { const N = 620, m = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 20), beadM, N), o = new THREE.Object3D();
    for (let i = 0; i < N; i++) { const a = rnd() * TAU, y = mix(-2.1, 2.3, rnd()), s = .01 + .042 * Math.pow(rnd(), 3.2), r = wallR(y) + .008;
      o.position.set(Math.sin(a) * r, y, Math.cos(a) * r); o.rotation.set(0, a, 0); o.scale.set(s, s * (1 + rnd() * .5), 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }
    m.renderOrder = 2; can.add(m); }

  /* ---------- coconuts ---------- */
  const paint = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = tex(c); t.wrapS = THREE.RepeatWrapping; return t; };
  const huskTex = paint(1024, 512, (g, w, h) => {
    const k = g.createLinearGradient(0, 0, 0, h); k.addColorStop(0, '#b9b45a'); k.addColorStop(.16, '#93b83c'); k.addColorStop(.55, '#6fa32c'); k.addColorStop(1, '#4b7d1f'); g.fillStyle = k; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { g.fillStyle = rnd() < .5 ? 'rgba(200,220,110,.09)' : 'rgba(30,70,15,.08)'; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 5, 30 + rnd() * 160); }
    for (let i = 0; i < 260; i++) { g.fillStyle = 'rgba(110,80,30,.22)'; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 5, 0, 0, TAU); g.fill(); } });
  const huskM = new THREE.MeshPhysicalMaterial({map:huskTex, roughness:.42, clearcoat:.35, clearcoatRoughness:.3});
  const nutG = new THREE.SphereGeometry(1, 72, 48);
  { const p = nutG.attributes.position; for (let i = 0; i < p.count; i++) { const v = V().fromBufferAttribute(p, i), a = Math.atan2(v.z, v.x), q = Math.hypot(v.x, v.z), k = 1 + .055 * Math.cos(a * 3) * q; p.setXYZ(i, v.x * k, v.y * 1.13 - .09 * Math.pow(Math.max(0, -v.y), 6), v.z * k); } nutG.computeVertexNormals(); }
  const capM = new THREE.MeshStandardMaterial({color:'#8d7a3c', roughness:.85});
  const nut = () => { const g = new THREE.Group(); g.add(new THREE.Mesh(nutG, huskM));
    for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(.3, 16, 10), capM), a = i * TAU / 6; m.scale.set(1, .16, .8); m.position.set(Math.cos(a) * .2, 1.1 - (i % 2) * .02, Math.sin(a) * .2); m.rotation.set(0, -a, -.22); g.add(m); }
    const st = new THREE.Mesh(new THREE.CylinderGeometry(.07, .1, .22, 12), capM); st.position.y = 1.2; g.add(st); return g; };
  /* one lathe runs over the skin, across the cut husk and down into the flesh */
  const hp = []; for (let i = 0; i <= 26; i++) { const a = i / 26 * Math.PI / 2; hp.push([Math.sin(a), -1.1 * Math.cos(a)]); }
  hp.push([.985, .02]); for (let i = 1; i <= 6; i++) hp.push([mix(.985, .7, i / 6), .02]); hp.push([.67, .01], [.55, -.005], [.5, -.05]);
  for (let i = 1; i <= 16; i++) { const a = i / 16 * Math.PI / 2; hp.push([.5 * Math.cos(a), -.05 - .55 * Math.sin(a)]); }
  const hLen = [0]; for (let i = 1; i < hp.length; i++) hLen[i] = hLen[i - 1] + Math.hypot(hp[i][0] - hp[i - 1][0], hp[i][1] - hp[i - 1][1]);
  const tot = hLen.at(-1), halfG = lathe(hp, 72); { const u = halfG.attributes.uv, n = hp.length; for (let i = 0; i < u.count; i++) u.setY(i, hLen[i % n] / tot); }
  const halfTex = paint(1024, 1024, (g, w, h) => { const at = r => h * (1 - r / tot), a = hLen[27], b = hLen[33];
    const band = (from, to, col) => { g.fillStyle = col; g.fillRect(0, at(to), w, at(from) - at(to) + 1); };
    band(0, a - .02, '#74a62e'); for (let i = 0; i < 500; i++) { g.fillStyle = rnd() < .5 ? 'rgba(200,220,110,.12)' : 'rgba(30,70,15,.1)'; g.fillRect(rnd() * w, at(rnd() * a), 2 + rnd() * 5, 20 + rnd() * 120); }
    band(a - .02, a + .012, '#a9c052'); band(a + .012, b - .01, '#f0dfb2');
    for (let i = 0; i < 900; i++) { g.fillStyle = rnd() < .5 ? 'rgba(255,248,220,.5)' : 'rgba(190,140,70,.24)'; const y = mix(at(b - .02), at(a + .02), rnd()); g.fillRect(rnd() * w, y, 1 + rnd() * 2, 6 + rnd() * 26); }
    band(b - .02, b + .025, '#a8713c'); band(b + .025, tot, '#fffdf5');
    const k = g.createLinearGradient(0, at(b + .25), 0, 0); k.addColorStop(0, 'rgba(214,224,204,0)'); k.addColorStop(1, 'rgba(196,212,190,.75)'); g.fillStyle = k; g.fillRect(0, 0, w, at(b + .25)); });
  const halfM = new THREE.MeshPhysicalMaterial({map:halfTex, roughness:.45, clearcoat:.4, clearcoatRoughness:.25, side:2});
  const half = () => { const g = new THREE.Group(); g.add(new THREE.Mesh(halfG, halfM)); return g; };

  const nuts = [ // x is a share of half the view width
    {o:nut(), x:-.8, y:-1.35, z:-2.2, s:1.3, r:[.25, .3, .35]}, {o:nut(), x:.86, y:-.95, z:-2.8, s:1.4, r:[.3, 1, -.4]},
    {o:half(), x:-.66, y:-2.3, z:.9, s:.86, r:[1.0, .2, .3]}, {o:half(), x:.7, y:-2.2, z:1.1, s:.92, r:[1.05, -.2, -.38]}];
  nuts.forEach(n => rig.add(n.o));

  /* ---------- contents ---------- */
  const flesh = half(); can.add(flesh);
  const cubeG = new THREE.BoxGeometry(1, 1, 1, 6, 6, 6);
  { const p = cubeG.attributes.position, q = V(); for (let i = 0; i < p.count; i++) { const v = V().fromBufferAttribute(p, i); q.copy(v).clampScalar(-.36, .36); v.sub(q).normalize().multiplyScalar(.14).add(q); p.setXYZ(i, v.x, v.y, v.z); } cubeG.computeVertexNormals(); }
  const nataM = new THREE.MeshPhysicalMaterial({color:'#f6fbf3', roughness:.12, clearcoat:1, transparent:true, opacity:.74});
  const NN = 30, nata = new THREE.InstancedMesh(cubeG, nataM, NN), bits = []; can.add(nata);
  while (bits.length < NN) { const p = V(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1).multiply(V(1.35, 1.15, 1)); if (p.length() < 1.4 && bits.every(b => b.p.distanceTo(p) > .43)) bits.push({p, s:.3 + rnd() * .12, r:rnd() * 6, v:rnd() - .5}); else if (rnd() < .002) bits.push({p, s:.26, r:1, v:.3}); }
  const milkM = new THREE.MeshPhysicalMaterial({color:FLAVOURS[0].milk, roughness:.2, clearcoat:.8, clearcoatRoughness:.1});
  const milk = new THREE.Group(); can.add(milk);
  { const pts = []; for (let i = 0; i <= 60; i++) { const t = i / 60, a = t * TAU * 1.65 + 2.2, r = 1.42 + .16 * Math.sin(t * 9); pts.push(V(Math.cos(a) * r, mix(-1.35, 1.45, t) + .16 * Math.sin(t * 13), Math.sin(a) * r)); }
    const cv = new THREE.CatmullRomCurve3(pts), T = 260, S = 20, g = new THREE.TubeGeometry(cv, T, 1, S), p = g.attributes.position;
    for (let i = 0; i <= T; i++) { const t = i / T, c = cv.getPointAt(t), w = Math.pow(Math.sin(Math.PI * Math.min(1, t * .97 + .015)), .55) * (.17 + .075 * Math.sin(t * 21) + .05 * Math.sin(t * 47));
      for (let j = 0; j <= S; j++) { const k = i * (S + 1) + j, v = V().fromBufferAttribute(p, k).sub(c); v.multiplyScalar(w); v.y *= 1.7; v.add(c); p.setXYZ(k, v.x, v.y, v.z); } }
    g.computeVertexNormals(); milk.add(new THREE.Mesh(g, milkM));
    for (let i = 0; i < 22; i++) { const c = cv.getPointAt(rnd()), m = new THREE.Mesh(new THREE.SphereGeometry(.03 + .09 * rnd() * rnd(), 16, 12), milkM), k = 1.15 + rnd() * .3; m.position.set(c.x * k, c.y + rnd() * .8 - .3, c.z * k); milk.add(m); } }

  /* ---------- particles: they build the can in the intro and stream round it in the dark ---------- */
  const N = innerWidth < 700 ? 14000 : 22000, aT = new Float32Array(N * 3), aR = new Float32Array(N * 4), aL = new Float32Array(N);
  { const s = document.createElement('canvas'); s.width = 512; s.height = 392; const g = s.getContext('2d', {willReadFrequently:true}); g.drawImage(label0, 0, 0, 512, 392); const d = g.getImageData(0, 0, 512, 392).data;
    for (let i = 0; i < N; i++) { let u, v, l, k = 0; do { u = rnd(); v = rnd(); const q = (Math.floor((1 - v) * 391) * 512 + Math.floor(u * 511)) * 4; l = (d[q] * .5 + d[q + 1] * .4 + d[q + 2] * .1) / 255; } while (rnd() > l * l + .05 && ++k < 12);
      const a = u * TAU + Math.PI, y = mix(Y0, Y1, v), r = wallR(y) + .01; aT.set([Math.sin(a) * r, y, Math.cos(a) * r], i * 3); aR.set([rnd(), rnd(), rnd(), rnd()], i * 4); aL[i] = mix(.35, 1, l); } }
  const dustG = new THREE.BufferGeometry(); dustG.setAttribute('position', new THREE.BufferAttribute(aT, 3)); dustG.setAttribute('aR', new THREE.BufferAttribute(aR, 4)); dustG.setAttribute('aL', new THREE.BufferAttribute(aL, 1));
  const U = {uT:{value:0}, uForm:{value:0}, uSwirl:{value:0}, uA:{value:0}, uPx:{value:1}, uE:{value:0}, uM:{value:new THREE.Vector2(99, 99)}};
  const dust = new THREE.Points(dustG, new THREE.ShaderMaterial({uniforms:U, transparent:true, depthWrite:false,
    vertexShader:`attribute vec4 aR;attribute float aL;uniform float uT,uForm,uSwirl,uPx,uE;uniform vec2 uM;varying float vA;
    void main(){float a=aR.y*6.283+uT*(.12+.2*aR.x),r=1.6+4.*aR.x;
      vec3 far=vec3(cos(a)*r,sin(a)*r*.9+sin(a*3.+uT)*.3,(aR.w-.5)*4.);
      vec3 p=mix(far,position,smoothstep(aR.z*.55,aR.z*.55+.45,uForm));
      float b=floor(aR.x*4.),t=aR.y*6.283+uT*(.5+.12*b+.25*aR.z),j=(aR.w-.5);j=j*j*j*8.;
      vec3 s=vec3(cos(t),0.,sin(t))*(1.55+.32*b+.22*sin(t*3.+b*2.+uT*.4)+j*.28*(1.+uE*3.));
      s.y=(b-1.5)*.7+1.35*sin(t+b*1.7)+.3*sin(t*4.-uT)+(aR.z-.5)*.34+j*.5*(1.+uE*4.);
      p=mix(p,s,uSwirl);vec4 m=modelViewMatrix*vec4(p,1.);vec2 d=m.xy-uM;float f=exp(-dot(d,d)*1.6)*uSwirl;m.xy+=normalize(d+.0001)*f*.75;
      float front=smoothstep(-.1,.25,(normalMatrix*vec3(position.x,0.,position.z)).z);vA=mix(aL*mix(1.,front,smoothstep(.6,1.,uForm)),.35+.65*aR.w,uSwirl);gl_Position=projectionMatrix*m;gl_PointSize=uPx*(1.1+1.7*aR.w*aR.w)*18./-m.z;}`,
    fragmentShader:'uniform float uA;varying float vA;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(1.,.95,.86,smoothstep(.5,.25,d)*vA*uA);}'}));
  dust.frustumCulled = false; dust.renderOrder = 3; can.add(dust);

  /* palm shadow drifting over the backdrop */
  const palm = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({transparent:true, depthWrite:false, opacity:0, toneMapped:false, color:'#04301f',
    alphaMap:(() => { const big = document.createElement('canvas'); big.width = big.height = 512; const g = big.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 512, 512); g.fillStyle = '#fff';
      for (const [x, y, r] of [[-20, 90, .35], [540, 330, 3.5]]) { g.save(); g.translate(x, y); g.rotate(r); for (let i = 2; i < 24; i++) for (const s of [-1, 1]) { g.save(); g.translate(i * 17, i * i * .12); g.rotate(s * (1.15 - i * .025)); g.beginPath(); g.ellipse(75 - i, 0, 80 - i * 2, 5.5, 0, 0, TAU); g.fill(); g.restore(); } g.restore(); }
      const sm = document.createElement('canvas'); sm.width = sm.height = 80; const h = sm.getContext('2d'); h.imageSmoothingQuality = 'high'; h.drawImage(big, 0, 0, 80, 80); return new THREE.CanvasTexture(sm); })()}));
  palm.position.z = -14; palm.renderOrder = -1; scene.add(palm);

  /* ---------- the scroll story: one pose per section, in page order ---------- */
  const DARK = {bg:'#062118', ink:CREAM}, SOFT = {bg:'#fff3dc', ink:'#063a29'}, CORAL = {bg:'#ff7a52', ink:'#3a0d02'};
  const L = {flesh:4.5, nata:7.3, milk:10.6, lid:12.4}; // height of each part when the can is open
  const P = o => ({y:0, x:0, s:1, rx:.08, ry:0, rz:0, open:0, focus:0, nuts:0, orb:0, rib:0, fog:0, swirl:0, lit:1, palm:0, word:0, fword:0, ...o});
  const stops = [
    P({y:.12, s:.88, ry:-.12, rz:-.12, rx:.12, nuts:1, palm:.2, word:1}),
    P({y:.75, ry:2.75, rz:.12, rx:.1, s:1.02, nuts:.86, orb:.35, palm:.16}),
    P({c:SOFT, fog:1, y:.7, ry:3.9, rx:.34, open:1, focus:L.milk + .4, s:1.12, palm:.07}),
    P({c:CORAL, fog:1, y:.9, ry:4.7, rx:.3, open:1, focus:L.nata, s:1.25}),
    P({c:SOFT, fog:1, y:.9, ry:5.4, rx:.3, open:1, focus:L.flesh, s:1.35, palm:.07}),
    P({y:.85, ry:6.1, rx:.42, s:1, palm:.16}),
    P({c:DARK, y:1, ry:6.6, rz:.2, rx:.1, s:.86, swirl:1, lit:.42}),
    P({y:.5, ry:12.5, rz:-.1, s:.74, rib:1, palm:.16, fword:1}),
    P({c:SOFT, y:1.9, ry:14.1, rz:1.15, rx:.2, s:.76, palm:.07}),
    P({y:.12, ry:18.8, rz:.12, s:.88, rx:.1, nuts:1, palm:.2, word:1})];
  const secs = [...document.querySelectorAll('main section')], col = {}; const C = h => col[h] ||= new THREE.Color(h);
  let tops = [], W, H, wide, vh, vw, dpr = Math.min(devicePixelRatio || 1, 2);
  function size() { W = root.clientWidth; H = innerHeight; wide = W >= 860; cam.aspect = W / H; cam.updateProjectionMatrix(); R.setPixelRatio(dpr); R.setSize(W, H, false);
    vh = 2 * cam.position.z * Math.tan(14 * Math.PI / 180); vw = vh * cam.aspect; U.uPx.value = dpr * Math.max(1, H / 800); tops = secs.map(s => [s.offsetTop, s.offsetHeight]);
    const k = Math.max(vw, vh) * 2; palm.scale.set(k, k, 1); }
  size(); addEventListener('resize', size);
  const where = () => { const y = scrollY; for (let i = 0; i < tops.length; i++) { const [t, h] = tops[i], end = t + Math.max(0, h - H); if (y <= end) return i; const nx = tops[i + 1]; if (nx && y < nx[0]) return i + (y - end) / (nx[0] - end); } return tops.length - 1; };

  let p = where(), energy = 0, spin = 0, spinTo = 0, last = performance.now(), slow = 0, clock = 0, shown = 0; const bgNow = new THREE.Color(DARK.bg), inkNow = new THREE.Color(DARK.ink), flBg = C(FLAVOURS[0].bg).clone(), flInk = C(FLAVOURS[0].ink).clone();
  const tilt = {x:0, y:0, tx:0, ty:0};
  addEventListener('pointermove', e => { tilt.tx = e.clientX / W * 2 - 1; tilt.ty = e.clientY / H * 2 - 1; U.uM.value.set(tilt.tx * vw / 2, -tilt.ty * vh / 2); }, {passive:true});
  $('shk').onclick = () => { energy = calm ? .3 : 1; };
  onFlavour = () => { spinTo += calm ? 0 : TAU; shown = calm ? 1 : 0; if (calm) swap(); };
  const swap = () => { labels[fl] ||= tex(drawLabel(FLAVOURS[fl])); skin.map = labels[fl]; shown = 1; };
  shown = 1;
  const o = new THREE.Object3D(), A = new THREE.Color(), B = new THREE.Color();

  function frame(now) {
    requestAnimationFrame(frame);
    const raw = now - last, dt = Math.min(.05, raw / 1000); last = now; if (document.hidden) return;
    if (raw > 30 && raw < 200) { if (++slow > 50 && dpr > 1) { dpr = Math.max(1, dpr - .5); slow = 0; size(); } } else slow = Math.max(0, slow - .5); // ease off on slower phones
    clock += calm ? 0 : dt; introT += dt;
    const k = 1 - Math.exp(-dt * 7), goal = where(); p = calm || Math.abs(goal - p) > 3 ? goal : mix(p, goal, k);
    const i = Math.min(stops.length - 2, Math.floor(p)), t = ease(clamp(p - i)), a = stops[i], b = stops[i + 1], v = n => mix(a[n], b[n], t);

    /* intro: scatter, build, then the lights come up */
    const form = ease(clamp((introT - 1) / 2.3)), dawn = ease(clamp((introT - 3.5) / .9)), dark = 1 - dawn;
    if (introT > 3.5 && document.body.classList.contains('intro')) { document.body.classList.remove('intro'); $('skip').remove(); }

    const f = FLAVOURS[fl]; flBg.lerp(C(f.bg), calm ? 1 : k * .8); flInk.lerp(C(f.ink), calm ? 1 : k * .8); milkM.color.lerp(C(f.milk), k);
    const cb = s => s.c ? C(s.c.bg) : flBg, ci = s => s.c ? C(s.c.ink) : flInk;
    A.copy(cb(a)).lerp(cb(b), t); B.copy(ci(a)).lerp(ci(b), clamp((t - .4) * 5));
    bgNow.copy(A).lerp(C(DARK.bg), dark); inkNow.copy(B).lerp(C(CREAM), dark);
    root.style.setProperty('--bg', '#' + bgNow.getHexString()); root.style.setProperty('--ink', '#' + inkNow.getHexString());

    tilt.x = mix(tilt.x, tilt.tx, k * .5); tilt.y = mix(tilt.y, tilt.ty, k * .5);
    energy *= Math.exp(-dt * 1.3); const e = energy > .02 ? energy : 0;
    spin = mix(spin, spinTo, 1 - Math.exp(-dt * 4)); if (!shown && spinTo - spin < Math.PI) swap();
    const open = v('open'), s = v('s') * (wide ? 1.18 : 1), rx = v('rx') + tilt.y * .06, bob = calm ? 0 : Math.sin(clock * 1.1) * .05;
    rig.position.set(wide ? vw * .23 : 0, wide ? -.1 : 0, 0);
    can.scale.setScalar(s); can.rotation.set(rx, v('ry') + spin - (wide ? .24 : 0) + tilt.x * .18 + (calm ? 0 : Math.sin(clock * .5) * .07), v('rz') + Math.sin(clock * 34) * .13 * e, 'ZXY');
    can.position.set(Math.sin(clock * 29) * .12 * e, (wide ? v('y') * .3 : v('y')) + bob + Math.sin(clock * 41) * .35 * e - v('focus') * s * Math.cos(rx), -v('focus') * s * Math.sin(rx));

    lid.position.y = L.lid * open; lid.rotation.x = .3 * open; lid.rotation.y = open * 2;
    const inside = clamp(open * 5); flesh.visible = nata.visible = open > .01;
    flesh.position.y = L.flesh * open; flesh.scale.setScalar(mix(.7, 1.12, open) * inside); flesh.rotation.set(1.0 * open, 0, 0); flesh.rotation.y = 0;
    flesh.rotation.order = 'YXZ'; flesh.rotation.y = -can.rotation.y + .25 + Math.sin(clock * .6) * .15;
    nata.position.y = L.nata * open; nata.scale.setScalar(mix(.4, 1, open) * inside);
    bits.forEach((q, n) => { o.position.copy(q.p); o.position.y += Math.sin(clock * .9 + q.r) * .06; o.scale.setScalar(q.s); o.rotation.set(q.r + clock * q.v, q.r * 2 + clock * q.v * .7, 0); o.updateMatrix(); nata.setMatrixAt(n, o.matrix); }); nata.instanceMatrix.needsUpdate = true;
    const rib = Math.max(v('rib'), inside * ease(clamp(open * 1.6 - .4))); milk.visible = rib > .01; milk.position.y = L.milk * open; milk.scale.set(mix(.75, 1, rib), rib, mix(.75, 1, rib)); milk.rotation.y = clock * .35 - v('ry') * .4;

    const near = v('nuts'), orb = v('orb');
    nuts.forEach((n, j) => { const out = 1 + (1 - near) * 2.6, half = (wide ? Math.min(vw * .27, 4.2) : vw / 2); n.o.visible = near > .02;
      n.o.position.set(n.x * half * out + tilt.x * .1 * n.z, n.y * (wide ? 1.05 : 1) + (wide ? 0 : .62) - (1 - near) * 3 + orb * (j % 2 ? 1.6 : 2.4) + Math.sin(clock * .8 + j * 2) * .06, n.z);
      n.o.scale.setScalar(n.s * (wide ? 1.15 : .88)); n.o.rotation.set(n.r[0] + orb * .6, n.r[1] + orb * 2 + clock * .04, n.r[2] + Math.sin(clock * .5 + j) * .05); });

    const lit = v('lit') * dawn * .8; R.toneMappingExposure = lit; beadM.uniforms.uL.value = Math.min(1, lit * 1.1);
    const ready = introT > 3.5; can.children.forEach(m => { if (m !== dust && m !== flesh && m !== nata && m !== milk) m.visible = ready; }); if (!ready) nuts.forEach(n => n.o.visible = false);
    const swirl = v('swirl'); U.uT.value = clock; U.uForm.value = Math.max(form, swirl > 0 ? 1 : 0); U.uSwirl.value = ease(clamp(swirl * 1.3)); U.uE.value = e;
    U.uA.value = Math.max(clamp(introT / .8) * (1 - ease(clamp((introT - 3.7) / .8))), swirl); dust.visible = U.uA.value > .01;
    palm.material.opacity = v('palm') * dawn; palm.rotation.z = Math.sin(clock * .25) * .05; palm.position.x = Math.sin(clock * .18) * .7;

    const w = v('word'), fw = v('fword'), up = -(1 - w) * 40 - (1 - dawn) * 0;
    $('word').style.opacity = clamp(w * 1.6 - .6) * Math.max(dawn, clamp(1 - Math.abs(introT - .7) / .7)); $('word').style.transform = `translateY(${up}vh)`; $('word').style.visibility = w > .3 ? 'visible' : 'hidden';
    $('fword').style.opacity = clamp(fw * 1.6 - .6); $('fword').style.transform = `translateY(${(1 - fw) * -25}vh)`; $('fword').style.visibility = fw > .3 ? 'visible' : 'hidden';
    $('fog').style.opacity = wide ? 0 : v('fog');
    R.render(scene, cam);
  }
  requestAnimationFrame(frame);
  setTimeout(() => FLAVOURS.forEach((f, i) => setTimeout(() => { labels[i] ||= tex(drawLabel(f)); R.initTexture(labels[i]); }, i * 400)), 5500); // ready before the first tap
}
Promise.all(['40px Shrikhand', '800 40px Figtree'].map(x => document.fonts.load(x))).catch(() => {}).then(() => window.THREE ? start() : flat());
}
