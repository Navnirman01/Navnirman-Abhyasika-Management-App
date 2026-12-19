import { useEffect, useRef, useState } from 'react';
import { Copy, Download, MessageCircle, Printer, Smartphone, Trash2 } from 'lucide-react';
import { jsPDF } from 'jspdf';
import { Button, ConfirmDialog, Spinner } from '../../components/ui';
import * as repo from '../../services/demo/repository';
import { drawIdCard, CARD_H, CARD_W } from '../../utils/idcard';
import { useApp } from '../../contexts/AppContext';
import { activeEnrollmentOf, admissionDate } from '../../services/demo/selectors';
import { openWhatsApp } from '../../utils/whatsapp';
import { WaFallback } from '../../components/WaFallback';
import { createIdCardLink, idCardUrl } from '../../services/idCardLinks';
import PhotoQrModal from './PhotoQrModal';
import type { Student } from '../../types';

export default function IdCardView({ student }: { student: Student }) {
  const { db, act, toast, branch } = useApp();
  const ref = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const [blank, setBlank] = useState(!student.photo);
  const [waMsg, setWaMsg] = useState<string | null>(null); const [qr, setQr] = useState(false); const [del, setDel] = useState(false);
  useEffect(() => { setBlank(!student.photo); }, [student.id, student.photo]);
  const en = activeEnrollmentOf(db, student.id);
  const inst = db.settings.institution; const adm = admissionDate(db, student.id);
  useEffect(() => {
    let live = true; setReady(false);
    if (ref.current) drawIdCard(ref.current, student, en, inst, { blankPhoto: blank, admission: adm }).then(() => live && setReady(true)).catch(() => toast('err', 'Could not draw the ID card.'));
    return () => { live = false; };
  }, [student, en, inst, blank, toast, adm]);
  const url = () => ref.current!.toDataURL('image/png');
  const log = (what: string) => act((d, by) => ({ db: { ...d, logs: [{ id: 'LOG' + Date.now(), staffId: by, action: 'ID Card ' + what, studentId: student.id, desc: `ID card ${what.toLowerCase()} for ${student.name}`, at: new Date().toISOString() }, ...d.logs] }, result: undefined }));
  const pdf = () => {
    const d = new jsPDF({ unit: 'mm', format: [54, 85.6] }); d.addImage(url(), 'PNG', 0, 0, 54, 85.6); d.save(`IDCard_${student.id}.pdf`); log('Downloaded');
  };
  const print = () => {
    const w = window.open('', '_blank', 'width=480,height=720'); if (!w) { toast('err', 'Pop-up blocked — allow pop-ups to print.'); return; }
    w.document.write(`<html><head><title>${student.id}</title><style>@page{size:54mm 85.6mm;margin:0}body{margin:0}img{width:54mm;height:85.6mm;display:block}</style></head><body><img src="${url()}" onload="setTimeout(()=>{print();close()},250)"></body></html>`);
    w.document.close(); log('Printed');
  };
  const msgWith = (link: string) => `Hello ${student.name}, your ${inst.name} ID card (ID ${student.id}${en ? `, desk ${en.deskId || 'No desk'}` : ''}) is ready.${link ? `\nView / download it here: ${link}` : ' Please collect it from the reception.'}`;
  const makeLink = async (): Promise<string> => { try { return idCardUrl(await createIdCardLink(student.id, branch)); } catch (er) { toast('err', (er as Error).message + ' Sending without the card link.'); return ''; } };
  const wa = async () => {
    const msg = msgWith(await makeLink());
    setWaMsg(msg); openWhatsApp(student.mobile, msg); toast('info', 'Opening the WhatsApp chat — press Send there.');
  };
  const copyLink = async () => {
    const link = await makeLink(); if (!link) return;
    try { await navigator.clipboard.writeText(link); toast('ok', 'ID card link copied.'); } catch { window.prompt('Copy this link:', link); }
  };
  return (
    <div className="flex flex-col items-center gap-4">
      {!en && <div className="text-xs text-warn bg-warn/10 rounded-lg px-3 py-2 text-center">This student has no active desk — desk, timing and validity show “—”.</div>}
      <div className="relative w-full max-w-[300px] rounded-2xl overflow-hidden shadow-xl border border-line bg-white" style={{ aspectRatio: `${CARD_W}/${CARD_H}` }}>
        <canvas ref={ref} className="w-full h-full block" />
        {!ready && <div className="absolute inset-0 bg-card"><Spinner label="Rendering…" /></div>}
      </div>
      <label className="flex items-start gap-2 text-sm max-w-[300px] cursor-pointer"><input type="checkbox" className="mt-1 accent-[#3767C8] w-4 h-4" checked={blank} onChange={e => setBlank(e.target.checked)} /><span><b>Leave photo space blank</b><span className="block text-xs text-mute">Print the card and let the student paste their own passport photo.{!student.photo && " (No photo is saved for this student.)"}</span></span></label>
      <div className="flex flex-wrap justify-center gap-2">
        <Button variant="secondary" icon={<Smartphone size={16} />} onClick={() => setQr(true)}>{student.photo ? 'Change photo (QR)' : 'Upload photo via mobile (QR)'}</Button>
        {student.photo && <Button variant="danger" icon={<Trash2 size={16} />} onClick={() => setDel(true)}>Delete photo</Button>}
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <Button variant="secondary" icon={<Printer size={16} />} onClick={print} disabled={!ready}>Print</Button>
        <Button icon={<Download size={16} />} onClick={pdf} disabled={!ready}>Download PDF</Button>
        <Button variant="success" icon={<MessageCircle size={16} />} onClick={wa} disabled={!ready}>WhatsApp (link)</Button>
        <Button variant="secondary" icon={<Copy size={16} />} onClick={copyLink} disabled={!ready}>Copy link</Button>
      </div>
      {waMsg && <WaFallback mobile={student.mobile} text={waMsg} onCopied={() => toast('ok', 'Message copied.')} />}
      {del && <ConfirmDialog title="Delete photo?" confirmLabel="Yes, delete photo" danger onClose={() => setDel(false)} onConfirm={() => { act((d, by) => repo.removeStudentPhoto(d, by, student.id), 'Photo deleted.'); setDel(false); }} message={<>Delete the saved photo of <b>{student.name}</b>? The ID card will show no photo until a new one is uploaded.</>} />}
      {qr && <PhotoQrModal student={student} onClose={() => setQr(false)} />}
    </div>
  );
}
