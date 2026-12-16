import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { AlertTriangle, Camera, CheckCircle2, Image as ImageIcon, Loader2, UploadCloud } from 'lucide-react';
import { Logo } from '../components/Logo';
import { linkInfo, submitPhoto, type PhotoLinkInfo } from '../services/photoLinks';
import { compressPhoto, type PhotoResult } from '../utils/image';

type Stage = 'loading' | 'bad' | 'ready' | 'working' | 'preview' | 'sending' | 'done';
const BAD: Record<string, string> = {
  used: 'This link was already used. / ही लिंक आधीच वापरली आहे.',
  expired: 'This link has expired. Please ask the library for a new QR code. / ही लिंक संपली आहे. कृपया ग्रंथालयातून नवीन QR घ्या.',
  invalid: 'This link is not valid. Please scan the QR code again. / ही लिंक बरोबर नाही. कृपया QR पुन्हा स्कॅन करा.',
};

/** Opened on the student's phone from the QR code. No login: the secret link allows changing only this one student's photo. */
export default function PhotoUploadPage() {
  const { token = '' } = useParams();
  const [stage, setStage] = useState<Stage>('loading');
  const [info, setInfo] = useState<PhotoLinkInfo | null>(null);
  const [msg, setMsg] = useState('');
  const [res, setRes] = useState<PhotoResult | null>(null);
  const [preview, setPreview] = useState('');
  const cam = useRef<HTMLInputElement>(null); const gal = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let live = true;
    linkInfo(token).then(i => { if (!live) return; setInfo(i); if (i.ok) setStage('ready'); else { setMsg(BAD[i.reason ?? 'invalid']); setStage('bad'); } })
      .catch(() => { if (live) { setMsg('Could not reach the server. Check your internet and scan again. / इंटरनेट तपासा आणि पुन्हा स्कॅन करा.'); setStage('bad'); } });
    return () => { live = false; };
  }, [token]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const pick = async (f?: File | null) => {
    if (!f) return;
    setMsg(''); setStage('working');
    try {
      const r = await compressPhoto(f);
      setRes(r); setPreview(URL.createObjectURL(r.blob)); setStage('preview');
    } catch (e) { setMsg((e as Error).message); setStage('ready'); }
  };
  const send = async () => {
    if (!res) return;
    setMsg(''); setStage('sending');
    try { await submitPhoto(token, res.blob); setStage('done'); }
    catch (e) { setMsg((e as Error).message); setStage('preview'); }
  };

  const btn = 'w-full h-14 rounded-2xl font-semibold text-base flex items-center justify-center gap-2 active:scale-[.98] transition disabled:opacity-60';
  return (
    <div className="min-h-screen bg-tint flex flex-col items-center px-4 py-6">
      <div className="w-full max-w-sm">
        <div className="flex items-center justify-center gap-3 mb-5"><Logo size={56} /></div>
        <div className="bg-card rounded-3xl shadow-xl border border-line p-5">
          {stage === 'loading' && <div className="flex flex-col items-center gap-3 py-10 text-mute"><Loader2 className="animate-spin" size={32} />Please wait… / कृपया थांबा…</div>}

          {stage === 'bad' && (
            <div className="flex flex-col items-center text-center gap-3 py-6">
              <AlertTriangle size={44} className="text-warn" />
              <div className="font-semibold">{msg}</div>
            </div>)}

          {(stage === 'ready' || stage === 'working') && (
            <div className="space-y-4">
              <div className="text-center">
                <div className="text-xs text-mute">Hello / नमस्कार</div>
                <div className="text-xl font-bold">{info?.name}</div>
                <div className="font-mr text-sm mt-1">तुमचा पासपोर्ट फोटो अपलोड करा</div>
                <div className="text-sm text-mute">Upload your passport-size photo</div>
              </div>
              <ul className="text-xs text-mute bg-tint rounded-xl p-3 space-y-1 list-disc pl-5">
                <li>Face clearly visible, plain light background / चेहरा स्पष्ट, साधी पार्श्वभूमी</li>
                <li>No cap or sunglasses / टोपी किंवा गॉगल नको</li>
                <li>Only your face and shoulders / फक्त चेहरा आणि खांदे</li>
              </ul>
              {msg && <div className="text-sm text-bad bg-bad/10 rounded-xl p-3">{msg}</div>}
              <input ref={cam} type="file" accept="image/*" capture="user" className="hidden" onChange={e => { void pick(e.target.files?.[0]); e.target.value = ''; }} />
              <input ref={gal} type="file" accept="image/*" className="hidden" onChange={e => { void pick(e.target.files?.[0]); e.target.value = ''; }} />
              <button className={`${btn} bg-brand text-white`} disabled={stage === 'working'} onClick={() => cam.current?.click()}>
                {stage === 'working' ? <><Loader2 className="animate-spin" size={20} />Processing… / प्रक्रिया सुरू…</> : <><Camera size={20} />Take photo / फोटो काढा</>}
              </button>
              <button className={`${btn} bg-card border border-line text-ink`} disabled={stage === 'working'} onClick={() => gal.current?.click()}><ImageIcon size={20} />Choose from gallery / गॅलरीतून निवडा</button>
            </div>)}

          {(stage === 'preview' || stage === 'sending') && res && (
            <div className="space-y-4">
              <div className="text-center font-semibold">Check your photo / तुमचा फोटो तपासा</div>
              <div className="mx-auto rounded-2xl overflow-hidden border border-line bg-white" style={{ width: 200, aspectRatio: '4/5' }}><img src={preview} alt="Your photo" className="w-full h-full object-cover" /></div>
              <div className="text-center text-xs text-mute">Ready to upload · size {Math.max(1, Math.round(res.bytes / 1024))} KB / अपलोडसाठी तयार</div>
              {msg && <div className="text-sm text-bad bg-bad/10 rounded-xl p-3">{msg}</div>}
              <button className={`${btn} bg-brand text-white`} disabled={stage === 'sending'} onClick={() => void send()}>
                {stage === 'sending' ? <><Loader2 className="animate-spin" size={20} />Uploading… / अपलोड होत आहे…</> : <><UploadCloud size={20} />Upload / अपलोड करा</>}
              </button>
              <button className={`${btn} bg-card border border-line text-ink`} disabled={stage === 'sending'} onClick={() => { setStage('ready'); setRes(null); setPreview(''); }}>Choose another / दुसरा निवडा</button>
            </div>)}

          {stage === 'done' && (
            <div className="flex flex-col items-center text-center gap-3 py-8 text-ok">
              <CheckCircle2 size={64} />
              <div className="font-bold text-lg">Photo uploaded successfully ✓</div>
              <div className="font-mr font-semibold">फोटो यशस्वीरित्या अपलोड झाला</div>
              <div className="text-xs text-mute">You can close this page. / आता हे पान बंद करू शकता.</div>
            </div>)}
        </div>
        <div className="text-center text-[11px] text-mute mt-4">Navnirman Abhyasika · नवनिर्माण अभ्यासिका</div>
      </div>
    </div>
  );
}
