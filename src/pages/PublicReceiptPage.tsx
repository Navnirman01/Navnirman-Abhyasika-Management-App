import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { AlertTriangle, Download, Loader2 } from 'lucide-react';
import { Logo } from '../components/Logo';
import { loadReceipt, type ReceiptData } from '../services/receiptLinks';
import { fmtDate, inr, SLOT_LABEL, enrCategory } from '../utils/format';
import { receiptPdf } from '../utils/pdf';

/** Opened on the student's phone from the WhatsApp message. No login: the secret link shows only this one receipt. */
export default function PublicReceiptPage() {
  const { token = '' } = useParams();
  const [r, setR] = useState<ReceiptData | null>(null); const [state, setState] = useState<'loading' | 'ok' | 'bad' | 'err'>('loading'); const [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    loadReceipt(token).then(d => { if (!live) return; if (d) { setR(d); setState('ok'); } else setState('bad'); }).catch(() => live && setState('err'));
    return () => { live = false; };
  }, [token]);

  if (state === 'loading') return <div className="min-h-screen grid place-items-center text-mute"><Loader2 className="animate-spin" /></div>;
  if (state !== 'ok' || !r) return (
    <div className="min-h-screen grid place-items-center p-6 text-center"><div><AlertTriangle className="mx-auto text-warn mb-3" size={32} />
      <div className="font-semibold">{state === 'err' ? 'Could not reach the server. Check your internet and try again. / इंटरनेट तपासा आणि पुन्हा प्रयत्न करा.' : 'This receipt link is not valid. / ही receipt लिंक बरोबर नाही.'}</div></div></div>);
  const { payment: p, student: s, enrollment: e, inst } = r;
  const L = ({ k, v, b }: { k: string; v: string; b?: boolean }) => <div className="flex justify-between gap-4 py-1.5 text-sm"><span className="text-[#68758A]">{k}</span><span className={b ? 'font-bold' : 'font-medium'} style={{ textAlign: 'right' }}>{v}</span></div>;
  return (
    <div className="min-h-screen bg-[#F4F6FB] p-3 sm:p-6">
      <div className="bg-white text-[#17243A] border border-[#E2E7F1] rounded-xl overflow-hidden max-w-lg mx-auto">
        <div className="bg-[#14284B] text-white p-4 flex items-center gap-3">
          <Logo size={48} />
          <div className="flex-1 min-w-0"><div className="font-mr font-bold text-base leading-tight">{inst.nameMr}</div><div className="text-[11px] tracking-wide">{inst.name.toUpperCase()}</div><div className="text-[11px] text-white/70">Phone: {inst.phone}</div></div>
          <div className="text-right shrink-0"><div className="text-[11px] text-white/70">RECEIPT</div><div className="font-bold text-sm">{p.receiptNo}</div></div>
        </div>
        <div className="p-5">
          <L k="Student" v={s?.name ?? ''} b /><L k="Student ID" v={s?.id ?? ''} />
          <L k="Desk" v={e ? `${e.deskId || 'No desk'} · ${enrCategory(e)} · ${SLOT_LABEL[e.slot]}` : '—'} />
          <L k="Payment date" v={fmtDate(p.date)} /><L k="Fee period" v={p.period ?? p.feeMonth} /><L k="Method" v={p.method + (p.ref ? ` (${p.ref})` : '')} />
          {e?.validTill ? <L k="Valid till" v={fmtDate(e.validTill)} /> : null}
          <div className="border-t border-dashed border-[#c9d2e3] my-3" />
          {p.kind === 'admission' && e && !e.imported && (e.regFee || e.deposit) ? <><L k="Registration fee (included)" v={inr(e.regFee ?? 0)} /><L k="Deposit (included, returned after 3 months)" v={inr(e.deposit ?? 0)} /></> : null}
          <L k="Total fees" v={inr(r.total)} /><L k="Previously paid" v={inr(r.previous)} /><L k="Current payment" v={inr(r.current)} b /><L k="Remaining balance" v={inr(r.balance)} b />
          <div className="mt-3 rounded-lg bg-[#EAF0FF] text-center py-3 font-bold text-[#14284B]">Amount received: {inr(p.amount)}</div>
          <div className="mt-5 text-xs text-[#68758A]">Collected by: <b className="text-[#17243A]">{r.by}</b></div>
        </div>
      </div>
      <div className="max-w-lg mx-auto mt-4 text-center">
        <button disabled={busy} onClick={async () => { setBusy(true); try { await receiptPdf(r, inst, r.by); } finally { setBusy(false); } }}
          className="inline-flex items-center gap-2 rounded-xl bg-[#3562C8] text-white font-semibold px-5 py-3 disabled:opacity-60"><Download size={18} /> Download PDF / PDF डाउनलोड करा</button>
        <div className="text-[11px] text-[#68758A] mt-3">Computer generated receipt – {inst.name}</div>
      </div>
    </div>);
}
