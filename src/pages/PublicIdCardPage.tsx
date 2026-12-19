import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { AlertTriangle, Download, Loader2 } from 'lucide-react';
import { jsPDF } from 'jspdf';
import { loadIdCard, type IdCardData } from '../services/idCardLinks';
import { drawIdCard, CARD_H, CARD_W } from '../utils/idcard';

/** Opened on the student's phone from the WhatsApp message. No login: the secret link shows only this one ID card. */
export default function PublicIdCardPage() {
  const { token = '' } = useParams();
  const ref = useRef<HTMLCanvasElement>(null);
  const [d, setD] = useState<IdCardData | null>(null); const [state, setState] = useState<'loading' | 'ok' | 'bad' | 'err'>('loading'); const [ready, setReady] = useState(false);
  useEffect(() => {
    let live = true;
    loadIdCard(token).then(r => { if (!live) return; if (r) { setD(r); setState('ok'); } else setState('bad'); }).catch(() => live && setState('err'));
    return () => { live = false; };
  }, [token]);
  useEffect(() => {
    if (!d || !ref.current) return; let live = true;
    drawIdCard(ref.current, d.student, d.enrollment, d.inst, { blankPhoto: false, admission: d.admission }).then(() => live && setReady(true)).catch(() => undefined);
    return () => { live = false; };
  }, [d]);
  const png = () => { const a = document.createElement('a'); a.href = ref.current!.toDataURL('image/png'); a.download = `IDCard_${d?.student.id}.png`; a.click(); };
  const pdf = () => { const p = new jsPDF({ unit: 'mm', format: [54, 85.6] }); p.addImage(ref.current!.toDataURL('image/png'), 'PNG', 0, 0, 54, 85.6); p.save(`IDCard_${d?.student.id}.pdf`); };

  if (state === 'loading') return <div className="min-h-screen grid place-items-center text-mute"><Loader2 className="animate-spin" /></div>;
  if (state !== 'ok' || !d) return (
    <div className="min-h-screen grid place-items-center p-6 text-center"><div><AlertTriangle className="mx-auto text-warn mb-3" size={32} />
      <div className="font-semibold">{state === 'err' ? 'Could not reach the server. Check your internet and try again. / इंटरनेट तपासा आणि पुन्हा प्रयत्न करा.' : 'This ID card link is not valid. / ही ओळखपत्राची लिंक बरोबर नाही.'}</div></div></div>);
  return (
    <div className="min-h-screen bg-[#F4F6FB] p-4 flex flex-col items-center gap-4">
      <div className="w-full max-w-[320px] rounded-2xl overflow-hidden shadow-xl border border-[#E2E7F1] bg-white" style={{ aspectRatio: `${CARD_W}/${CARD_H}` }}>
        <canvas ref={ref} className="w-full h-full block" />
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <button disabled={!ready} onClick={pdf} className="inline-flex items-center gap-2 rounded-xl bg-[#3562C8] text-white font-semibold px-5 py-2.5 disabled:opacity-50"><Download size={18} /> PDF</button>
        <button disabled={!ready} onClick={png} className="inline-flex items-center gap-2 rounded-xl border border-[#E2E7F1] bg-white text-[#17243A] font-semibold px-5 py-2.5 disabled:opacity-50"><Download size={18} /> Image</button>
      </div>
    </div>);
}
