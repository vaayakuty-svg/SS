// The Gripco mark and wordmark as paths, traced from the shop's signboard.
export const MARK = [
  'M155 248L238 105Q270 50 335 50L546 48Q536 64 492 68L412 74L505 77Q492 90 465 88L465 95L362 95Q322 96 300 132L246 210L290 226L262 228L272 240L240 228L226 248Z',
  'M350 126L508 126L472 212Q456 248 424 248L270 248L255 232L292 226L270 207L380 207L408 168L322 168Z',
];
const L = {
  G: ['M125 14H40Q14 14 14 40V60Q14 86 40 86H112V50H64', 136],
  R: ['M14 100V14H94Q116 14 116 34Q116 57 94 57H42M68 57L112 100', 134],
  I: ['M14 0V100', 38],
  P: ['M14 100V14H94Q116 14 116 37Q116 63 94 63H32', 126],
  C: ['M125 14H40Q14 14 14 40V60Q14 86 40 86H118', 132],
  O: ['M40 14H96Q120 14 120 38V62Q120 86 96 86H40Q14 86 14 62V38Q14 14 40 14Z', 134],
};
export const WORD = [];
let x = 0;
for (const c of 'GRIPCO') { WORD.push([L[c][0], x]); x += L[c][1]; }
export const WORD_W = x + 20;

export function drawMark(g, px, py, h, color = '#e8350e') {
  g.save(); g.translate(px, py); g.scale(h / 200, h / 200); g.translate(-155, -48);
  g.fillStyle = color; MARK.forEach(d => g.fill(new Path2D(d))); g.restore();
} // width = h * 1.955
export function drawWord(g, px, py, h, color = '#fff') {
  g.save(); g.translate(px, py); g.scale(h / 100, h / 100); g.transform(1, 0, -0.2, 1, 20, 0);
  g.strokeStyle = color; g.lineWidth = 28; g.lineJoin = 'round';
  for (const [d, dx] of WORD) { g.save(); g.translate(dx, 0); g.stroke(new Path2D(d)); g.restore(); }
  g.restore();
} // width = h * WORD_W / 100

export const logoSVG = `<svg viewBox="0 0 1190 200" role="img" aria-label="Gripco"><g fill="#e8350e" transform="translate(-155 -48)">${MARK.map(d => `<path d="${d}"/>`).join('')}</g><g transform="translate(445 50) skewX(-11.3) translate(20 0)" fill="none" stroke="#fff" stroke-width="28" stroke-linejoin="round">${WORD.map(([d, dx]) => `<path transform="translate(${dx} 0)" d="${d}"/>`).join('')}</g></svg>`;
