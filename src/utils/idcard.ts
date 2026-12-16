import type { Enrollment, Settings, Student } from '../types';
import { CATEGORY_LABEL, enrCategory, fmtDate, SLOT_LABEL } from './format';
import { loadImage } from './image';

export const CARD_W = 638, CARD_H = 1011; // CR80 portrait @ 300 dpi

function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
const fit = (c: CanvasRenderingContext2D, t: string, max: number) => { let s = t; while (c.measureText(s).width > max && s.length > 3) s = s.slice(0, -2); return s === t ? t : s + '…'; };

export interface IdOptions { blankPhoto: boolean; }

export async function drawIdCard(canvas: HTMLCanvasElement, st: Student, en: Enrollment | undefined, inst: Settings['institution'], opt: IdOptions = { blankPhoto: false }): Promise<void> {
  try { await Promise.all([document.fonts.load('700 40px "Noto Sans Devanagari"'), document.fonts.load('700 40px Inter'), document.fonts.load('400 30px Inter')]); } catch { /* fallback fonts */ }
  canvas.width = CARD_W; canvas.height = CARD_H;
  const c = canvas.getContext('2d')!;
  const NAVY = '#14284B', BLUE = '#3767C8', INK = '#17243A', MUTE = '#4a566b';
  c.fillStyle = '#fff'; c.fillRect(0, 0, CARD_W, CARD_H);
  // header band
  const g = c.createLinearGradient(0, 0, CARD_W, 240); g.addColorStop(0, NAVY); g.addColorStop(1, '#203C68');
  c.fillStyle = g; c.fillRect(0, 0, CARD_W, 226);
  c.fillStyle = 'rgba(255,255,255,.06)'; c.beginPath(); c.arc(CARD_W - 40, 20, 140, 0, 7); c.fill();
  c.fillStyle = '#fff'; rr(c, 22, 24, 104, 96, 16); c.fill();
  try { const lg = await loadImage('/logo.png'); const k = Math.min(88 / lg.width, 82 / lg.height); c.drawImage(lg, 22 + (104 - lg.width * k) / 2, 24 + (96 - lg.height * k) / 2, lg.width * k, lg.height * k); } catch { /* logo optional */ }
  c.fillStyle = '#fff'; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  c.font = '700 40px "Noto Sans Devanagari", Inter'; c.fillText(inst.nameMr, 138, 72);
  c.font = '600 23px Inter'; c.fillStyle = 'rgba(255,255,255,.88)'; c.fillText(inst.name.toUpperCase(), 138, 106);
  c.font = '500 20px Inter'; c.fillStyle = '#F2B25C'; c.fillText(inst.tagline, 138, 136);
  c.fillStyle = 'rgba(255,255,255,.75)'; c.font = '600 16px Inter'; c.textAlign = 'center'; c.fillText('S T U D E N T   I D E N T I T Y   C A R D', CARD_W / 2, 190);

  // photo box (rectangular, passport style)
  const pw = 250, ph = 290, px = (CARD_W - pw) / 2, py = 206;
  c.fillStyle = '#fff'; rr(c, px - 8, py - 8, pw + 16, ph + 16, 20); c.fill();
  let drawn = false;
  if (st.photo && !opt.blankPhoto) {
    try {
      const im = await loadImage(st.photo);
      c.save(); rr(c, px, py, pw, ph, 14); c.clip();
      const s = Math.max(pw / im.width, ph / im.height); const w = im.width * s, h = im.height * s;
      c.drawImage(im, px + (pw - w) / 2, py + (ph - h) / 2, w, h); c.restore(); drawn = true;
      c.strokeStyle = NAVY; c.lineWidth = 4; rr(c, px, py, pw, ph, 14); c.stroke();
    } catch { /* blank box */ }
  }
  if (!drawn) {
    c.fillStyle = '#fafbfe'; rr(c, px, py, pw, ph, 14); c.fill();
    c.setLineDash([12, 9]); c.strokeStyle = '#000'; c.lineWidth = 3; rr(c, px + 2, py + 2, pw - 4, ph - 4, 12); c.stroke(); c.setLineDash([]);
    c.fillStyle = '#000'; c.textAlign = 'center';
    c.font = '700 26px Inter'; c.fillText('PASTE PHOTO', CARD_W / 2, py + ph / 2 - 6);
    c.font = '500 19px Inter'; c.fillText('HERE', CARD_W / 2, py + ph / 2 + 22);
    c.font = '500 15px Inter'; c.fillStyle = '#444'; c.fillText('passport size', CARD_W / 2, py + ph - 24);
  }

  // identity
  c.textAlign = 'center'; c.fillStyle = NAVY; c.font = '700 40px Inter'; c.fillText(fit(c, st.name, 570), CARD_W / 2, 556);
  c.fillStyle = BLUE; c.font = '700 27px Inter'; c.fillText(st.id, CARD_W / 2, 594);
  const rows: [string, string][] = [
    ['Desk No.', en ? `${en.deskId || 'No desk'}  ·  ${enrCategory(en)}` : '—'],
    ['Shift', en ? SLOT_LABEL[en.slot] : '—'],
    ['Valid Till', en ? fmtDate(en.validTill) : '—'],
  ];
  let y = 620;
  rows.forEach(([k, v]) => {
    c.fillStyle = '#fff'; c.strokeStyle = '#B9C4DA'; c.lineWidth = 2; rr(c, 36, y, CARD_W - 72, 52, 12); c.fill(); c.stroke();
    c.textAlign = 'left'; c.fillStyle = MUTE; c.font = '500 20px Inter'; c.fillText(k, 56, y + 34);
    c.textAlign = 'right'; c.fillStyle = INK; c.font = '700 22px Inter'; c.fillText(fit(c, v, 360), CARD_W - 56, y + 34);
    y += 60;
  });
  // signature
  c.strokeStyle = '#000'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(330, 900); c.lineTo(CARD_W - 36, 900); c.stroke();
  c.textAlign = 'right'; c.fillStyle = MUTE; c.font = '500 15px Inter'; c.fillText('Holder signature / Authorised signatory', CARD_W - 36, 925);
  c.textAlign = 'left'; c.fillStyle = NAVY; c.font = '600 17px Inter'; c.fillText('If found, please return to:', 36, 880); c.fillStyle = MUTE; c.font = '500 15px Inter'; c.fillText(inst.name, 36, 904); c.fillText(inst.phone, 36, 926);
  // footer
  c.fillStyle = NAVY; c.fillRect(0, 975, CARD_W, 36);
  c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = '500 15px Inter'; c.fillText(`${inst.phone}  ·  ${inst.name}`, CARD_W / 2, 999);
}


