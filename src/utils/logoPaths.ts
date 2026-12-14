/** Shared emblem geometry (100×100 viewBox) used by the React logo, the ID-card canvas and the PWA icons. */
const rays = [20, 55, 90, 125, 160].map(a => {
  const r = (a * Math.PI) / 180; const p = (d: number) => `${(50 + d * Math.cos(r)).toFixed(1)} ${(53 - d * Math.sin(r)).toFixed(1)}`;
  return `M${p(17)}L${p(25)}`;
}).join('');
export const LOGO = {
  rays,
  sun: { cx: 50, cy: 53, r: 12 },
  bookLeft: 'M50 80C40 72 27 70 15 74V52C27 48 40 50 50 59Z',
  bookRight: 'M50 80C60 72 73 70 85 74V52C73 48 60 50 50 59Z',
  spine: 'M50 59V80',
  base: 'M15 78C27 74 40 76 50 84C60 76 73 74 85 78',
  navy: '#14284B', ring: '#E99A32', gold: '#F2B25C',
};

/** Draw the emblem on a canvas. `disc` is the circle fill (lighter when placed on a navy band). */
export function drawLogo(c: CanvasRenderingContext2D, x: number, y: number, size: number, disc = LOGO.navy): void {
  c.save(); c.translate(x, y); c.scale(size / 100, size / 100);
  c.fillStyle = disc; c.beginPath(); c.arc(50, 50, 48, 0, Math.PI * 2); c.fill();
  c.strokeStyle = LOGO.ring; c.lineWidth = 3; c.beginPath(); c.arc(50, 50, 45, 0, Math.PI * 2); c.stroke();
  c.strokeStyle = LOGO.gold; c.lineWidth = 3.4; c.lineCap = 'round'; c.stroke(new Path2D(LOGO.rays));
  c.fillStyle = LOGO.gold; c.beginPath(); c.arc(LOGO.sun.cx, LOGO.sun.cy, LOGO.sun.r, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#fff'; c.fill(new Path2D(LOGO.bookLeft)); c.fill(new Path2D(LOGO.bookRight));
  c.strokeStyle = LOGO.navy; c.lineWidth = 1.8; c.stroke(new Path2D(LOGO.spine));
  c.strokeStyle = LOGO.ring; c.lineWidth = 2.6; c.stroke(new Path2D(LOGO.base));
  c.restore();
}

export const logoSvgInner = (disc = LOGO.navy): string =>
  `<circle cx="50" cy="50" r="48" fill="${disc}"/><circle cx="50" cy="50" r="45" fill="none" stroke="${LOGO.ring}" stroke-width="3"/>` +
  `<path d="${LOGO.rays}" stroke="${LOGO.gold}" stroke-width="3.4" stroke-linecap="round" fill="none"/>` +
  `<circle cx="${LOGO.sun.cx}" cy="${LOGO.sun.cy}" r="${LOGO.sun.r}" fill="${LOGO.gold}"/>` +
  `<path d="${LOGO.bookLeft}" fill="#fff"/><path d="${LOGO.bookRight}" fill="#fff"/>` +
  `<path d="${LOGO.spine}" stroke="${LOGO.navy}" stroke-width="1.8" fill="none"/>` +
  `<path d="${LOGO.base}" stroke="${LOGO.ring}" stroke-width="2.6" stroke-linecap="round" fill="none"/>`;
