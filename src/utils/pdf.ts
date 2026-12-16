import { jsPDF } from 'jspdf';
import type { Settings } from '../types';
import { inr, fmtDate, CATEGORY_LABEL, enrCategory, SLOT_LABEL, SLOT_NAME } from './format';
import type { receiptBreakdown } from '../services/demo/selectors';

/** Render text that jsPDF's built-in fonts cannot draw (Devanagari) to an image via canvas. */
export async function textImage(text: string, font: string, color: string, h: number): Promise<{ url: string; w: number; h: number }> {
  try { await document.fonts.load(font); } catch { /* ignore */ }
  const c = document.createElement('canvas'); const x = c.getContext('2d')!;
  x.font = font; const w = Math.ceil(x.measureText(text).width) + 8; c.width = w * 2; c.height = h * 2;
  const y = c.getContext('2d')!; y.scale(2, 2); y.font = font; y.fillStyle = color; y.textBaseline = 'middle'; y.fillText(text, 4, h / 2 + 1);
  return { url: c.toDataURL('image/png'), w, h };
}

const rs = (p: number): string => "Rs. " + (p / 100).toLocaleString("en-IN");

export function receiptText(r: ReturnType<typeof receiptBreakdown>, inst: Settings['institution'], collectedBy = '', link = ''): string {
  const { payment: p, student: s, enrollment: e } = r;
  const L: string[] = [
    `*${inst.name}* – Payment Receipt`,
    `Receipt No: ${p.receiptNo}`,
    `Student: ${s?.name} (${s?.id})`,
    `Desk: ${e ? e.deskId || 'No desk' : '—'}${e ? ' · ' + SLOT_NAME[e.slot] + ' shift' : ''}`,
    `Fee period: ${p.period ?? p.feeMonth}`,
  ];
  if (e) L.push(`Valid till: ${fmtDate(e.validTill)}`);
  L.push(`Total fees: ${inr(r.total)}`, `Paid now: ${inr(p.amount)} on ${fmtDate(p.date)} via ${p.method}${p.ref ? ' (' + p.ref + ')' : ''}`, `Balance: ${inr(r.balance)}`);
  if (p.kind === 'admission' && e && !e.imported && (e.regFee || e.deposit)) L.push(`Admission: Registration fee ${inr(e.regFee ?? 0)} + Deposit ${inr(e.deposit ?? 0)} (deposit is returned only after 3 months).`);
  if (link) L.push('', 'View / download your receipt:', link, '');
  L.push(`Collected by: ${collectedBy}`, 'Thank you!');
  return L.join('\n');
}
export const whatsappUrl = (mobile: string, text: string) => `https://wa.me/91${mobile}?text=${encodeURIComponent(text)}`;

export async function receiptPdf(r: ReturnType<typeof receiptBreakdown>, inst: Settings['institution'], collector: string): Promise<void> {
  const { payment: p, student: s, enrollment: e } = r;
  const doc = new jsPDF({ unit: 'mm', format: 'a5' });
  const W = 148; doc.setFillColor(20, 40, 75); doc.rect(0, 0, W, 34, 'F');
  const mr = await textImage(inst.nameMr, '700 30px "Noto Sans Devanagari", Inter', '#ffffff', 40);
  doc.addImage(mr.url, 'PNG', 12, 7, mr.w * 0.2, mr.h * 0.2);
  doc.setTextColor(255); doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.text(inst.name.toUpperCase(), 12, 21);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.text(inst.address, 12, 26, { maxWidth: 100 }); doc.text(`Phone: ${inst.phone}`, 12, 31);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.text('RECEIPT', W - 12, 14, { align: 'right' }); doc.setFontSize(8.5); doc.text(p.receiptNo, W - 12, 20, { align: 'right' });
  doc.setTextColor(23, 36, 58); let y = 46;
  const row = (k: string, v: string, bold = false) => { doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(104, 117, 138); doc.text(k, 14, y); doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.setTextColor(23, 36, 58); doc.text(v, W - 14, y, { align: 'right' }); y += 7.5; };
  row('Student', s?.name ?? '', true); row('Student ID', s?.id ?? ''); row('Mobile', s?.mobile ?? '');
  row('Desk', e ? `${e.deskId || 'No desk'} · ${enrCategory(e)} · ${SLOT_LABEL[e.slot]}` : '—');
  row('Payment date', fmtDate(p.date)); row('Fee period', p.period ?? p.feeMonth); row('Payment method', p.method + (p.ref ? ` (${p.ref})` : ''));
  y += 2; doc.setDrawColor(226, 231, 241); doc.line(14, y, W - 14, y); y += 8;
  const adm = p.kind === 'admission' && e && !e.imported && (e.regFee || e.deposit);
  if (adm) { row('Registration fee (in total)', rs(e!.regFee ?? 0)); row('Deposit (in total, returned after 3 months)', rs(e!.deposit ?? 0)); }
  row('Total fees', rs(r.total)); row('Previously paid', rs(r.previous)); row('Current payment', rs(r.current), true); row('Remaining balance', rs(r.balance), true);
  y += 4; doc.setFillColor(234, 240, 255); doc.roundedRect(14, y, W - 28, 14, 2, 2, 'F'); doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.setTextColor(20, 40, 75); doc.text(`Amount received: ${rs(p.amount)}`, W / 2, y + 9, { align: 'center' });
  y += 26; doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(104, 117, 138); doc.text(`Collected by: ${collector}`, 14, y);
  doc.text('Authorised signature', W - 14, y + 10, { align: 'right' });
  doc.setFontSize(7); doc.text('Computer generated receipt – Navnirman Abhyasika.', W / 2, 200, { align: 'center' });
  doc.save(`${p.receiptNo}.pdf`);
}

export function tablePdf(title: string, subtitle: string, headers: string[], rows: (string | number)[][], file: string): void {
  const doc = new jsPDF({ orientation: headers.length > 6 ? 'landscape' : 'portrait', unit: 'mm', format: 'a4' });
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), m = 10; const cw = (W - m * 2) / headers.length;
  const head = () => { doc.setFont('helvetica', 'bold'); doc.setFontSize(14); doc.setTextColor(20, 40, 75); doc.text(title, m, 14); doc.setFontSize(8); doc.setTextColor(104, 117, 138); doc.setFont('helvetica', 'normal'); doc.text(subtitle, m, 19); };
  const hdr = (y: number) => { doc.setFillColor(20, 40, 75); doc.rect(m, y, W - m * 2, 7, 'F'); doc.setTextColor(255); doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5); headers.forEach((h, i) => doc.text(h, m + i * cw + 1.5, y + 4.8, { maxWidth: cw - 3 })); };
  head(); let y = 24; hdr(y); y += 7; doc.setFont('helvetica', 'normal'); doc.setTextColor(23, 36, 58);
  rows.forEach((r, idx) => {
    if (y > H - 14) { doc.addPage(); head(); y = 24; hdr(y); y += 7; doc.setFont('helvetica', 'normal'); doc.setTextColor(23, 36, 58); }
    if (idx % 2) { doc.setFillColor(245, 247, 252); doc.rect(m, y, W - m * 2, 6.5, 'F'); }
    doc.setFontSize(7.5); r.forEach((v, i) => doc.text(String(v), m + i * cw + 1.5, y + 4.5, { maxWidth: cw - 3 })); y += 6.5;
  });
  doc.save(file + '.pdf');
}
