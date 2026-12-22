// The wordmark, redrawn as strokes from the product photo. One entry per letter; x-height 30 to 100, stroke 17.
const ring = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
export const LETTERS = [
  { x: 0, w: 84, d: 'M8.5 30C8.5 66 26 90 58 91.5M39 30C39 58 50 84 74 91M75.5 30V100' },
  { x: 86, w: 72, d: ring(122, 65, 27) },
  { x: 156, w: 72, d: ring(192, 65, 27) + 'M219 0V100' },
  { x: 236, w: 42, d: 'M246 30V100M246 68C246 46 258 37 277 38.5' },
  { x: 276, w: 66, d: 'M287 53C290 42 299 38 309 38C323 38 331 45 331 58V100M331 63H309C295 63 287 69 287 78C287 88 295 92.5 305 92.5C319 92.5 331 86 331 73' },
  { x: 345, w: 86, d: ring(380, 65, 27) + 'M407 30V127.5H427' },
];
export const BOX = [0, 0, 428, 136];
export function drawLogo(ctx, W, color, width = .88) {
  const s = W * width / BOX[2]; ctx.save(); ctx.translate((W - BOX[2] * s) / 2, 6); ctx.scale(s, s);
  ctx.strokeStyle = color; ctx.lineWidth = 17; LETTERS.forEach(l => ctx.stroke(new Path2D(l.d))); ctx.restore(); return s;
}
export const letterSVG = l => `<svg viewBox="${l.x - 1} -2 ${l.w + 2} 140" aria-hidden="true"><path d="${l.d}" fill="none" stroke="currentColor" stroke-width="17"/></svg>`;
