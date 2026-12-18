import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { AlertTriangle, Loader2, Printer } from 'lucide-react';
import { loadAdmission, type AdmissionData } from '../services/admissionLinks';
import { AdmissionSheet, type FormLang } from '../features/enrollments/AdmissionForm';

/** Opened on the student's phone from the WhatsApp message. No login: the secret link shows only this one admission form. */
export default function PublicAdmissionPage() {
  const { token = '' } = useParams();
  const [d, setD] = useState<AdmissionData | null>(null); const [state, setState] = useState<'loading' | 'ok' | 'bad' | 'err'>('loading'); const [lang, setLang] = useState<FormLang>('mr');
  useEffect(() => {
    let live = true;
    loadAdmission(token).then(r => { if (!live) return; if (r) { setD(r); setState('ok'); } else setState('bad'); }).catch(() => live && setState('err'));
    return () => { live = false; };
  }, [token]);

  if (state === 'loading') return <div className="min-h-screen grid place-items-center text-mute"><Loader2 className="animate-spin" /></div>;
  if (state !== 'ok' || !d) return (
    <div className="min-h-screen grid place-items-center p-6 text-center"><div><AlertTriangle className="mx-auto text-warn mb-3" size={32} />
      <div className="font-semibold">{state === 'err' ? 'Could not reach the server. Check your internet and try again. / इंटरनेट तपासा आणि पुन्हा प्रयत्न करा.' : 'This admission form link is not valid. / ही प्रवेश अर्जाची लिंक बरोबर नाही.'}</div></div></div>);
  return (
    <div className="min-h-screen bg-[#F4F6FB] p-3 sm:p-6">
      <div className="no-print max-w-3xl mx-auto mb-4 flex flex-wrap items-center justify-center gap-3">
        <div className="inline-flex rounded-xl border border-[#E2E7F1] bg-white overflow-hidden text-sm font-semibold">
          {(['mr', 'en'] as FormLang[]).map(l => <button key={l} onClick={() => setLang(l)} className={`px-4 py-2 ${lang === l ? 'bg-[#14284B] text-white' : 'text-[#17243A]'}`}>{l === 'mr' ? 'मराठी' : 'English'}</button>)}
        </div>
        <button onClick={() => window.print()} className="inline-flex items-center gap-2 rounded-xl bg-[#3562C8] text-white font-semibold px-5 py-2.5"><Printer size={18} /> Download / Print · डाउनलोड / प्रिंट</button>
      </div>
      <div className="no-print text-center text-[11px] text-[#68758A] mb-3">PDF साठी Print मध्ये “Save as PDF” निवडा. / Choose “Save as PDF” in the print window.</div>
      <div className="max-w-3xl mx-auto"><AdmissionSheet e={d.enrollment} s={d.student} inst={d.inst} branchNo={d.branchNo} lang={lang} /></div>
    </div>);
}
