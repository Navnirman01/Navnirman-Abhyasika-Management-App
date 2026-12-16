import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Copy, RefreshCw, Smartphone } from 'lucide-react';
import { Button, Modal, Spinner } from '../../components/ui';
import { useApp } from '../../contexts/AppContext';
import { createLink, linkInfo } from '../../services/photoLinks';
import { cloudEnabled } from '../../services/supabase/client';
import type { Student } from '../../types';

/** Shows a QR code. The student scans it with their phone, picks a photo, and it appears on the ID card here. */
export default function PhotoQrModal({ student, onClose }: { student: Student; onClose: () => void }) {
  const { branch, reload, toast } = useApp();
  const [token, setToken] = useState<string | null>(null);
  const [qr, setQr] = useState('');
  const [err, setErr] = useState('');
  const [left, setLeft] = useState(0);
  const [done, setDone] = useState(false);
  const started = useRef(false);
  const url = token ? `${window.location.origin}/photo/${token}` : '';
  const local = /^(localhost|127\.|192\.168\.|10\.)/.test(window.location.hostname);

  const make = useCallback(async () => {
    setErr(''); setToken(null); setQr(''); setDone(false);
    try {
      const l = await createLink(student.id, branch);
      const link = `${window.location.origin}/photo/${l.token}`;
      const QR = await import('qrcode');
      setQr(await QR.toDataURL(link, { width: 280, margin: 1, errorCorrectionLevel: 'M' }));
      setToken(l.token); setLeft(l.secondsLeft);
    } catch (e) { setErr((e as Error).message); }
  }, [student.id, branch]);

  useEffect(() => { if (started.current) return; started.current = true; void make(); }, [make]);

  // countdown + waiting for the student to finish
  useEffect(() => {
    if (!token || done) return;
    const tick = setInterval(() => setLeft(s => Math.max(0, s - 1)), 1000);
    const poll = setInterval(async () => {
      try {
        const i = await linkInfo(token);
        if (!i.ok && i.reason === 'used') { setDone(true); await reload(); toast('ok', `Photo of ${student.name} uploaded.`); }
      } catch { /* network hiccup – try again */ }
    }, 2500);
    return () => { clearInterval(tick); clearInterval(poll); };
  }, [token, done, reload, toast, student.name]);

  useEffect(() => { if (!done) return; const t = setTimeout(onClose, 1400); return () => clearTimeout(t); }, [done, onClose]);

  const mm = String(Math.floor(left / 60)).padStart(2, '0'), ss = String(left % 60).padStart(2, '0');
  const expired = !!token && !done && left <= 0;
  return (
    <Modal onClose={onClose} size="sm" title={<span className="flex items-center gap-2"><Smartphone size={18} />Upload photo via mobile</span>}
      footer={<><Button variant="secondary" onClick={onClose}>{done ? 'Close' : 'Cancel'}</Button>{!done && <Button variant="secondary" icon={<RefreshCw size={15} />} onClick={() => void make()}>New QR</Button>}</>}>
      <div className="flex flex-col items-center text-center gap-3">
        <div className="text-sm"><b>{student.name}</b> <span className="text-mute">· {student.id}</span></div>
        {err && <div className="text-sm text-bad bg-bad/10 rounded-lg p-3 w-full">{err}</div>}
        {!err && !qr && <Spinner label="Making the QR code…" />}
        {qr && !done && (
          <>
            <div className={`rounded-2xl border border-line bg-white p-3 ${expired ? 'opacity-30' : ''}`}><img src={qr} alt="QR code to upload the photo" width={240} height={240} /></div>
            {expired
              ? <div className="text-sm text-bad font-medium">This QR has expired. Press “New QR”.</div>
              : <><div className="text-sm font-medium">Ask the student to scan this QR with their phone camera</div>
                <div className="text-xs text-mute">They pick a photo and press Upload. It appears on the ID card automatically. Valid for <b>{mm}:{ss}</b> · works once.</div>
                <div className="flex items-center gap-2 text-xs text-mute"><span className="relative flex h-2 w-2"><span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-brand opacity-60" /><span className="relative inline-flex rounded-full h-2 w-2 bg-brand" /></span>Waiting for the photo…</div></>}
            <button className="text-xs text-brand inline-flex items-center gap-1" onClick={() => { void navigator.clipboard?.writeText(url); toast('info', 'Link copied.'); }}><Copy size={12} />Copy link</button>
            {!cloudEnabled && <div className="text-[11px] text-warn bg-warn/10 rounded-lg px-3 py-2">Demo mode: the QR works only in this same browser. In the live app it works from any phone.</div>}
            {cloudEnabled && local && <div className="text-[11px] text-warn bg-warn/10 rounded-lg px-3 py-2">You are on a local address – a phone cannot open this QR. On the live website it works from any phone.</div>}
          </>)}
        {done && <div className="flex flex-col items-center gap-2 py-6 text-ok"><CheckCircle2 size={48} /><div className="font-semibold">Photo received ✓</div></div>}
      </div>
    </Modal>
  );
}
