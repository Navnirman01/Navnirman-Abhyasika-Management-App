import sharp from 'sharp';
import fs from 'fs';
import { logoSvgInner } from './_logo.mjs';
// Full-bleed navy square; emblem at 70% keeps it inside the maskable safe zone.
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#14284B"/><g transform="translate(76.8 76.8) scale(3.584)">${logoSvgInner('#203C68')}</g></svg>`;
fs.writeFileSync('public/icon.svg', svg);
const buf = Buffer.from(svg);
for (const [n, s] of [['pwa-192.png', 192], ['pwa-512.png', 512], ['apple-touch-icon.png', 180]]) await sharp(buf).resize(s, s).png().toFile('public/' + n);
fs.rmSync('scripts/_logo.mjs');
