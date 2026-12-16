import type { Enrollment, Settings, Student } from '../types';
import { CATEGORY_LABEL, enrCategory, fmtDate, SLOT_LABEL } from './format';
import { loadImage } from './image';

export const CARD_W = 638, CARD_H = 1011; // CR80 portrait @ 300 dpi

function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
const fit = (c: CanvasRenderingContext2D, t: string, max: number) => { let s = t; while (c.measureText(s).width > max && s.length > 3) s = s.slice(0, -2); return s === t ? t : s + '…'; };

export interface IdOptions { blankPhoto: boolean; /** date of admission (YYYY-MM-DD) shown on the card */ admission?: string; }

export async function drawIdCard(canvas: HTMLCanvasElement, st: Student, en: Enrollment | undefined, inst: Settings['institution'], opt: IdOptions = { blankPhoto: false }): Promise<void> {
  try { await Promise.all([document.fonts.load('700 40px "Noto Sans Devanagari"'), document.fonts.load('700 40px Inter'), document.fonts.load('400 30px Inter')]); } catch { /* fallback fonts */ }
  canvas.width = CARD_W; canvas.height = CARD_H;
  const c = canvas.getContext('2d')!;
  const NAVY = '#14284B', BLUE = '#3767C8', INK = '#17243A', MUTE = '#4a566b', GOLD = '#E99A32';
  c.fillStyle = '#fff'; c.fillRect(0, 0, CARD_W, CARD_H);
  // ---- header band ----
  const HH = 232;
  const g = c.createLinearGradient(0, 0, CARD_W, HH); g.addColorStop(0, NAVY); g.addColorStop(1, '#23427A');
  c.fillStyle = g; c.fillRect(0, 0, CARD_W, HH);
  c.fillStyle = 'rgba(255,255,255,.05)'; c.beginPath(); c.arc(CARD_W - 30, 10, 170, 0, 7); c.fill();
  c.fillStyle = 'rgba(255,255,255,.04)'; c.beginPath(); c.arc(CARD_W - 150, 230, 110, 0, 7); c.fill();
  c.fillStyle = GOLD; c.fillRect(0, HH, CARD_W, 6);
  // logo tile
  const LX = 34, LY = 40, LS = 132;
  c.save(); c.shadowColor = 'rgba(0,0,0,.28)'; c.shadowBlur = 16; c.shadowOffsetY = 5; c.fillStyle = '#fff'; rr(c, LX, LY, LS, LS, 22); c.fill(); c.restore();
  try { const lg = await loadImage('/logo.png'); const k = Math.min((LS - 22) / lg.width, (LS - 22) / lg.height); c.drawImage(lg, LX + (LS - lg.width * k) / 2, LY + (LS - lg.height * k) / 2, lg.width * k, lg.height * k); } catch { /* logo optional */ }
  // institute name (left aligned, clear gap after the logo)
  const TX = LX + LS + 28, TW = CARD_W - TX - 24;
  c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillStyle = '#fff';
  let mr = 44; c.font = `700 ${mr}px "Noto Sans Devanagari", Inter`; while (c.measureText(inst.nameMr).width > TW && mr > 28) { mr -= 2; c.font = `700 ${mr}px "Noto Sans Devanagari", Inter`; }
  c.fillText(inst.nameMr, TX, 94);
  c.font = '600 21px Inter'; c.fillStyle = 'rgba(255,255,255,.9)'; c.fillText(fit(c, inst.name.toUpperCase(), TW), TX, 134);
  c.fillStyle = GOLD; c.fillRect(TX, 150, 44, 3);
  c.font = '500 20px Inter'; c.fillStyle = '#F5BE70'; c.fillText(inst.tagline, TX, 184);

  // ---- title ----
  c.textAlign = 'center'; c.fillStyle = BLUE; c.font = '700 17px Inter'; c.fillText('S T U D E N T   I D E N T I T Y   C A R D', CARD_W / 2, 278);

  // ---- photo (passport style) ----
  const pw = 236, ph = 286, px = (CARD_W - pw) / 2, py = 300;
  c.save(); c.shadowColor = 'rgba(20,40,75,.22)'; c.shadowBlur = 18; c.shadowOffsetY = 6; c.fillStyle = '#fff'; rr(c, px - 10, py - 10, pw + 20, ph + 20, 22); c.fill(); c.restore();
  let drawn = false;
  if (st.photo && !opt.blankPhoto) {
    try {
      const im = await loadImage(st.photo);
      c.save(); rr(c, px, py, pw, ph, 14); c.clip();
      const k = Math.max(pw / im.width, ph / im.height); const w = im.width * k, h = im.height * k;
      c.drawImage(im, px + (pw - w) / 2, py + (ph - h) / 2, w, h); c.restore(); drawn = true;
      c.strokeStyle = NAVY; c.lineWidth = 4; rr(c, px, py, pw, ph, 14); c.stroke();
    } catch { /* blank box */ }
  }
  if (!drawn) {
    c.fillStyle = '#F6F8FC'; rr(c, px, py, pw, ph, 14); c.fill();
    c.setLineDash([12, 9]); c.strokeStyle = '#000'; c.lineWidth = 3; rr(c, px + 2, py + 2, pw - 4, ph - 4, 12); c.stroke(); c.setLineDash([]);
    c.fillStyle = '#000'; c.textAlign = 'center';
    c.font = '700 26px Inter'; c.fillText('PASTE PHOTO', CARD_W / 2, py + ph / 2 - 4);
    c.font = '500 19px Inter'; c.fillText('HERE', CARD_W / 2, py + ph / 2 + 24);
    c.font = '500 15px Inter'; c.fillStyle = '#444'; c.fillText('passport size', CARD_W / 2, py + ph - 22);
  }

  // ---- identity ----
  c.textAlign = 'center'; c.fillStyle = NAVY; c.font = '700 40px Inter'; c.fillText(fit(c, st.name, 580), CARD_W / 2, 650);
  c.font = '700 25px Inter'; const idw = c.measureText(st.id).width + 44;
  c.fillStyle = '#E8EEFB'; rr(c, (CARD_W - idw) / 2, 667, idw, 42, 21); c.fill();
  c.fillStyle = BLUE; c.fillText(st.id, CARD_W / 2, 696);

  // ---- details ----
  const rows: [string, string][] = [
    ['Desk No.', en ? `${en.deskId || 'No desk'}  ·  ${enrCategory(en)}` : '—'],
    ['Shift', en ? SLOT_LABEL[en.slot] : '—'],
    ['Mobile', st.mobile || '—'],
    ['Admission Date', opt.admission ? fmtDate(opt.admission) : en ? fmtDate(en.startDate) : '—'],
  ];
  let y = 724;
  rows.forEach(([k, v]) => {
    c.fillStyle = '#F6F8FC'; rr(c, 36, y, CARD_W - 72, 40, 11); c.fill();
    c.fillStyle = BLUE; rr(c, 36, y + 7, 5, 26, 3); c.fill();
    c.textAlign = 'left'; c.fillStyle = MUTE; c.font = '500 19px Inter'; c.fillText(k, 58, y + 27);
    c.textAlign = 'right'; c.fillStyle = INK; c.font = '700 21px Inter'; c.fillText(fit(c, v, 360), CARD_W - 54, y + 27);
    y += 46;
  });

  // ---- return note + signature ----
  c.strokeStyle = '#D5DCEA'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(36, 914); c.lineTo(CARD_W - 36, 914); c.stroke();
  c.textAlign = 'left'; c.fillStyle = NAVY; c.font = '700 16px Inter'; c.fillText('If found, please return to:', 36, 936);
  c.fillStyle = MUTE; c.font = '500 15px Inter'; c.fillText(inst.name, 36, 955); c.fillText(inst.phone, 36, 973);
  c.strokeStyle = '#000'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(360, 956); c.lineTo(CARD_W - 36, 956); c.stroke();
  c.textAlign = 'right'; c.fillStyle = MUTE; c.font = '500 14px Inter'; c.fillText('Holder signature / Authorised signatory', CARD_W - 36, 973);
  // ---- footer ----
  c.fillStyle = NAVY; c.fillRect(0, 983, CARD_W, 28); c.fillStyle = GOLD; c.fillRect(0, 983, CARD_W, 3);
  c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = '500 14px Inter'; c.fillText(`${inst.phone}  ·  ${inst.name}`, CARD_W / 2, 1002);
}


