import * as THREE from 'three';
// Every texture is painted on a canvas, so the site ships no image files.
let seed = 7;
export const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * (seed / 2147483647); };

export function canvas(w, h, draw, { srgb = true, repeat = false } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
function speckle(g, w, h, n, a) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = rnd() > .5 ? `rgba(255,255,255,${rnd(0, a)})` : `rgba(0,0,0,${rnd(0, a)})`;
    const s = rnd(1, 3); g.fillRect(rnd(0, w), rnd(0, h), s, s);
  }
}
export const paver = () => {
  const bumps = document.createElement('canvas'); bumps.width = bumps.height = 1024;
  const b = bumps.getContext('2d'); b.fillStyle = '#000'; b.fillRect(0, 0, 1024, 1024);
  const map = canvas(1024, 1024, (g, w, h) => {
    g.fillStyle = '#2f3033'; g.fillRect(0, 0, w, h);
    const cols = ['#73747a', '#66686f', '#7d7b7c', '#85796d', '#5b5e66', '#8a8078', '#6e7077'];
    for (let r = 0; r < 16; r++) for (let c = -1; c < 8; c++) {
      const x = c * 128 + (r % 2) * 64, y = r * 64, k = ((r * 7 + ((c + 8) % 8) * 13 + r * c * 3) % cols.length + cols.length) % cols.length;
      for (const q of [x, c === -1 ? x + 1024 : x]) {
        g.fillStyle = cols[k]; g.fillRect(q + 2, y + 2, 124, 60);
        b.fillStyle = '#ccc'; b.fillRect(q + 4, y + 4, 120, 56);
      }
    }
    speckle(g, w, h, 16000, .12);
  }, { repeat: true });
  const bump = new THREE.CanvasTexture(bumps); bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  return { map, bump };
};
export const noise = (base, n = 14000, a = .12, size = 512) => canvas(size, size, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h); speckle(g, w, h, n, a);
}, { repeat: true });
export const tiles = () => canvas(512, 512, (g, w, h) => {
  g.fillStyle = '#9a9189'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = `rgba(${rnd() > .5 ? '255,245,230' : '40,35,30'},${rnd(0, .1)})`; g.fillRect(i * 128, j * 128, 128, 128); }
  speckle(g, w, h, 9000, .07);
  g.strokeStyle = 'rgba(60,54,48,.55)'; g.lineWidth = 2;
  for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 128, 0); g.lineTo(i * 128, h); g.moveTo(0, i * 128); g.lineTo(w, i * 128); g.stroke(); }
}, { repeat: true });
export const ribs = (base) => canvas(256, 64, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 8; i++) { g.fillStyle = 'rgba(255,255,255,.13)'; g.fillRect(i * 32, 0, 4, h); g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(i * 32 + 4, 0, 5, h); }
}, { repeat: true });
export const panels = (base) => canvas(512, 512, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h); speckle(g, w, h, 4000, .04);
  g.strokeStyle = 'rgba(0,0,0,.7)'; g.lineWidth = 3; g.strokeRect(0, 0, w, h);
}, { repeat: true });
export const wood = () => canvas(512, 512, (g, w, h) => {
  for (let i = 0; i < 8; i++) {
    g.fillStyle = ['#8a5a38', '#7b4e30', '#95643f'][i % 3]; g.fillRect(0, i * 64, w, 64);
    for (let k = 0; k < 12; k++) { g.fillStyle = `rgba(50,25,10,${rnd(.04, .2)})`; g.fillRect(0, i * 64 + rnd(0, 62), w, rnd(1, 3)); }
    g.fillStyle = '#2d1a0e'; g.fillRect(0, i * 64, w, 3);
  }
}, { repeat: true });
export const grate = () => canvas(128, 128, (g, w, h) => {
  g.fillStyle = '#6b6f75'; g.fillRect(0, 0, w, h); g.fillStyle = '#0b0c0d';
  for (let i = 0; i < 4; i++) g.fillRect(8, i * 32 + 6, 112, 18);
}, { repeat: true });
export const frond = () => canvas(512, 256, (g, w, h) => {
  g.lineCap = 'round';
  for (let i = 0; i < 74; i++) {
    const t = i / 74, x = 8 + t * 480, len = h * .47 * Math.sin(Math.PI * Math.min(1, .16 + t * .86)) + 6;
    for (const s of [-1, 1]) {
      const c = rnd(-14, 14); g.strokeStyle = `rgb(${70 + c + t * 30 | 0},${112 + c | 0},${40 + c / 2 | 0})`; g.lineWidth = 5.5;
      g.beginPath(); g.moveTo(x, h / 2); g.quadraticCurveTo(x + 18, h / 2 + s * len * .6, x + 40 + rnd(-6, 6), h / 2 + s * len); g.stroke();
    }
  }
  g.strokeStyle = '#8c8a4a'; g.lineWidth = 6; g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w - 8, h / 2); g.stroke();
});
export const leaves = () => canvas(256, 256, (g, w) => {
  for (let i = 0; i < 95; i++) {
    const a = rnd(0, 6.28), r = Math.sqrt(rnd()) * 100, x = w / 2 + Math.cos(a) * r, y = w / 2 + Math.sin(a) * r, c = rnd(-26, 26);
    g.save(); g.translate(x, y); g.rotate(rnd(0, 6.28)); g.fillStyle = `rgb(${66 + c | 0},${102 + c | 0},${40 + c * .6 | 0})`;
    g.beginPath(); g.ellipse(0, 0, rnd(13, 21), rnd(5, 9), 0, 0, 7); g.fill(); g.restore();
  }
});
export const glow = () => canvas(128, 128, (g, w) => {
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(255,255,255,.42)'); r.addColorStop(.6, 'rgba(255,255,255,.09)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, w, w);
});
