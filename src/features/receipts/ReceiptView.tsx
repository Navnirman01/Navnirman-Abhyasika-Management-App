import { useState } from 'react';
import { Download, MessageCircle, Printer } from 'lucide-react';
import { WaFallback } from '../../components/WaFallback';
import { Button } from '../../components/ui';
import { Logo } from '../../components/Logo';
import { useApp } from '../../contexts/AppContext';
import { receiptBreakdown, staffName } from '../../services/demo/selectors';
import { CATEGORY_LABEL, fmtDate, inr, SLOT_LABEL, enrCategory } from '../../utils/format';
import { receiptPdf, receiptText } from '../../utils/pdf';
import { openWhatsApp } from '../../utils/whatsapp';
import { createReceiptLink, receiptUrl } from '../../services/receiptLinks';

export default function ReceiptView({ paymentId }: { paymentId: string }) {
  const { db, toast, act, branch } = useApp();
  const [wa, setWa] = useState<string | null>(null);
  if (!db.payments.some(p => p.id === paymentId)) return <div className="text-sm text-mute">Receipt not found.</div>;
  const r = receiptBreakdown(db, paymentId); const { payment: p, student: s, enrollment: e } = r; const inst = db.settings.institution;
  const by = staffName(db, p.collectedBy);
  const log = (a: string) => act((d, u) => ({ db: { ...d, logs: [{ id: 'LOG' + Date.now(), staffId: u, action: a, studentId: p.studentId, desc: `${a} — ${p.receiptNo}`, at: new Date().toISOString() }, ...d.logs] }, result: undefined }));
  const L = ({ k, v, b }: { k: string; v: string; b?: boolean }) => <div className="flex justify-between gap-4 py-1.5 text-sm"><span className="text-mute">{k}</span><span className={b ? 'font-bold' : 'font-medium'} style={{ textAlign: 'right' }}>{v}</span></div>;
  return (
    <div>
      <div id="print-area" className="bg-white text-[#17243A] border border-line rounded-xl overflow-hidden max-w-lg mx-auto">
        <div className="bg-navy text-white p-4 flex items-center gap-3">
          <Logo size={52} />
          <div className="flex-1 min-w-0"><div className="font-mr font-bold text-lg leading-tight">{inst.nameMr}</div><div className="text-xs tracking-wide">{inst.name.toUpperCase()}</div><div className="text-[11px] text-white/70">{inst.address}</div><div className="text-[11px] text-white/70">Phone: {inst.phone}</div></div>
          <div className="text-right shrink-0"><div className="text-xs text-white/70">RECEIPT</div><div className="font-bold text-sm">{p.receiptNo}</div></div>
        </div>
        <div className="p-5">
          <L k="Student" v={s?.name ?? ''} b /><L k="Student ID" v={s?.id ?? ''} /><L k="Mobile" v={s?.mobile ?? ''} />
          <L k="Desk" v={e ? `${e.deskId || 'No desk'} · ${enrCategory(e)} · ${SLOT_LABEL[e.slot]}` : '—'} />
          <L k="Payment date" v={fmtDate(p.date)} /><L k="Fee period" v={p.period ?? p.feeMonth} /><L k="Method" v={p.method + (p.ref ? ` (${p.ref})` : '')} />
          <div className="border-t border-dashed border-[#c9d2e3] my-3" />
          {p.kind === 'admission' && e && !e.imported && (e.regFee || e.deposit) ? <><L k="Registration fee (included in total)" v={inr(e.regFee ?? 0)} /><L k="Deposit (included, returned after 3 months)" v={inr(e.deposit ?? 0)} /></> : null}
          <L k="Total fees" v={inr(r.total)} /><L k="Previously paid" v={inr(r.previous)} /><L k="Current payment" v={inr(r.current)} b /><L k="Remaining balance" v={inr(r.balance)} b />
          <div className="mt-3 rounded-lg bg-[#EAF0FF] text-center py-3 font-bold text-[#14284B]">Amount received: {inr(p.amount)}</div>
          <div className="flex justify-between items-end mt-5 text-xs text-[#68758A]"><span>Collected by: <b className="text-[#17243A]">{by}</b></span><span>Authorised signature</span></div>
        </div>
      </div>
      <div className="flex flex-wrap justify-center gap-2 mt-5 no-print">
        <Button variant="secondary" icon={<Printer size={16} />} onClick={() => { window.print(); log('Receipt Printed'); }}>Print</Button>
        <Button icon={<Download size={16} />} onClick={async () => { try { await receiptPdf(r, inst, by); log('Receipt Downloaded'); } catch { toast('err', 'PDF generation failed.'); } }}>Download PDF</Button>
        <Button variant="success" icon={<MessageCircle size={16} />} disabled={!s} onClick={async () => { let link = ''; try { link = receiptUrl(await createReceiptLink(paymentId, branch)); } catch (e) { toast('err', (e as Error).message + ' Sending without the receipt link.'); } const msg = receiptText(r, inst, by, link); setWa(msg); openWhatsApp(s!.mobile, msg); toast('info', `Opening WhatsApp chat with ${s!.name}… press Send there.`); }}>WhatsApp</Button>
      </div>
      {wa && s && <WaFallback mobile={s.mobile} text={wa} onCopied={() => toast('ok', 'Message copied.')} />}
    </div>
  );
}
