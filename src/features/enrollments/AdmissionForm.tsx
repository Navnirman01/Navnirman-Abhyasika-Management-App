import { useState } from 'react';
import { Printer } from 'lucide-react';
import { Button, Field, Select, Tabs } from '../../components/ui';
import { Logo } from '../../components/Logo';
import { useApp } from '../../contexts/AppContext';
import { enrollmentFin, staffName } from '../../services/demo/selectors';
import { CATEGORY_LABEL, fmtDate, inr, SLOT_LABEL, SLOT_NAME } from '../../utils/format';
import ReceiptView from '../receipts/ReceiptView';

const RULES = [
  'Fees once paid are not refundable or transferable.',
  'The desk is reserved only for the paid period and time slot.',
  'Silence must be maintained inside the study hall at all times.',
  'The ID card must be shown at entry; the library is not responsible for lost belongings.',
  'The management may cancel admission for misconduct without refund.',
];
const RULES_MR = [
  'एकदा भरलेली फी परत मिळणार नाही व दुसऱ्याला हस्तांतरित करता येणार नाही.',
  'डेस्क फक्त भरलेल्या कालावधीसाठी व निवडलेल्या वेळेसाठीच राखीव आहे.',
  'अभ्यासिकेत नेहमी शांतता राखावी.',
  'प्रवेशासाठी ओळखपत्र दाखवणे आवश्यक आहे; हरवलेल्या वस्तूंची जबाबदारी व्यवस्थापनाची नाही.',
  'गैरवर्तन केल्यास व्यवस्थापन प्रवेश रद्द करू शकते.',
];

/** Row: label + value with a bottom rule (prints cleanly in black & white). */
const Row = ({ k, v, w }: { k: string; v?: string; w?: string }) => (
  <div style={{ display: 'flex', gap: 6, alignItems: 'flex-end', width: w ?? '100%', marginBottom: 9, minWidth: 0 }}>
    <span style={{ fontSize: 10.5, whiteSpace: 'nowrap', fontWeight: 600 }}>{k}:</span>
    <span style={{ flex: 1, borderBottom: '1px solid #000', minHeight: 15, fontSize: 11.5, paddingBottom: 1, minWidth: 0, overflowWrap: 'anywhere' }}>{v || ''}</span>
  </div>
);
const Section = ({ t }: { t: string }) => (
  <div style={{ background: '#e6e6e6', color: '#000', border: '1px solid #000', fontSize: 10.5, fontWeight: 700, letterSpacing: 1, padding: '3px 8px', margin: '10px 0 8px', WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}>{t}</div>
);

export function AdmissionForm({ enrollmentId, filledBy }: { enrollmentId: string; filledBy: string }) {
  const { db } = useApp();
  const e = db.enrollments.find(x => x.id === enrollmentId);
  const s = db.students.find(x => x.id === e?.studentId);
  if (!e || !s) return <div className="text-sm text-mute">Enrollment not found.</div>;
  const inst = db.settings.institution; const fin = enrollmentFin(db, e.id);
  const plan = db.settings.plans.find(p => p.id === e.planId);
  const box = (n: number, text: string) => Array.from({ length: n }, (_, i) => (
    <span key={i} style={{ width: 17, height: 20, border: '1px solid #000', display: 'inline-block', textAlign: 'center', fontSize: 11, lineHeight: '19px', marginRight: i % 4 === 3 ? 8 : 2 }}>{text[i] ?? ''}</span>));
  return (
    <div className="overflow-x-auto bg-white rounded-lg border border-line">
      <div id="print-area" className="adm-form" style={{ background: '#fff', color: '#000', padding: '12mm 12mm 8mm', fontFamily: 'Inter, "Noto Sans Devanagari", sans-serif', boxSizing: 'border-box' }}>
        {/* header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, borderBottom: '2px solid #000', paddingBottom: 8 }}>
          <Logo size={52} />
          <div style={{ flex: 1, textAlign: 'center' }}>
            <div className="font-mr" style={{ fontSize: 22, fontWeight: 700, lineHeight: 1.3 }}>{inst.nameMr}</div>
            <div style={{ fontSize: 12.5, fontWeight: 700, letterSpacing: 1.5 }}>{inst.name.toUpperCase()}</div>
            <div style={{ fontSize: 9.5 }}>{inst.address} · Ph: {inst.phone}</div>
          </div>
          {/* photo space */}
          <div style={{ width: '32mm', height: '40mm', border: '1.5px solid #000', display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', fontSize: 9, flexShrink: 0 }}>
            Affix passport<br />size photo<br />(पासपोर्ट फोटो)
          </div>
        </div>
        <div style={{ textAlign: 'center', margin: '8px 0 2px' }}>
          <span style={{ fontSize: 15, fontWeight: 800, letterSpacing: 2, borderBottom: '1px solid #000' }}>ADMISSION FORM</span> <span className="font-mr" style={{ fontSize: 13 }}>/ प्रवेश अर्ज</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5, marginBottom: 2 }}>
          <span>Form No: <b>{e.id}</b></span><span>Student ID: <b>{s.id}</b></span><span>Date: <b>{fmtDate(e.startDate)}</b></span>
        </div>

        <Section t="STUDENT DETAILS / विद्यार्थ्याची माहिती" />
        <Row k="Full name" v={s.name} />
        <div style={{ display: 'flex', gap: 16 }}><Row k="Father's name" v={s.father} /><Row k="Mother's name" v={s.mother} /></div>
        <div style={{ display: 'flex', gap: 16 }}><Row k="Date of birth" v={s.dob ? fmtDate(s.dob) : ''} w="40%" /><Row k="Gender" v={s.gender === 'F' ? 'Female' : 'Male'} w="25%" /><Row k="Education" v={s.education} /></div>
        <div style={{ display: 'flex', gap: 16 }}><Row k="Mobile" v={s.mobile} /><Row k="Alternate mobile" v={s.altMobile} /></div>
        <Row k="Email" v={s.email} />
        <Row k="Address" v={s.address} />
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
          <span style={{ fontSize: 10.5, fontWeight: 600 }}>Aadhaar No.:</span><span>{box(12, s.aadhaar)}</span>
        </div>

        <Section t="DESK & FEE DETAILS / डेस्क व फी तपशील" />
        <div style={{ display: 'flex', gap: 16 }}><Row k="Category" v={CATEGORY_LABEL[e.category]} /><Row k="Desk No." v={e.deskId} /></div>
        <div style={{ display: 'flex', gap: 16 }}><Row k="Time slot" v={`${SLOT_NAME[e.slot]} (${SLOT_LABEL[e.slot]})`} /><Row k="Fee plan" v={plan?.name} w="45%" /></div>
        <div style={{ display: 'flex', gap: 16 }}><Row k="Start date" v={fmtDate(e.startDate)} /><Row k="Valid till" v={fmtDate(e.validTill)} /></div>
        <div style={{ display: 'flex', gap: 16 }}><Row k="Total fees" v={inr(fin.total)} /><Row k="Paid" v={inr(fin.paid)} /><Row k="Balance" v={inr(fin.pending)} /></div>

        <Section t="TERMS & CONDITIONS / नियम व अटी" />
        <ol style={{ fontSize: 9.5, margin: 0, paddingLeft: 16, lineHeight: 1.45, listStyle: 'decimal' }}>
          {RULES.map((r, i) => <li key={i}>{r}<div className="font-mr" style={{ fontSize: 9.5 }}>{RULES_MR[i]}</div></li>)}
        </ol>
        <p style={{ fontSize: 9.5, margin: '8px 0 0' }}>I have read and agree to the above terms and confirm that the information given is true.<span className="font-mr"> वरील सर्व माहिती खरी असून मला सर्व अटी मान्य आहेत.</span></p>

        {/* signatures */}
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 18, marginTop: 44 }}>
          {[['Student signature', 'विद्यार्थ्याची सही', s.name], ['Form filled by (staff)', 'कर्मचाऱ्याची सही', filledBy], ['Authorised signatory', 'व्यवस्थापक', '']].map(([a, b, n]) => (
            <div key={a} style={{ flex: 1, textAlign: 'center' }}>
              <div style={{ borderTop: '1px solid #000', paddingTop: 3, fontSize: 10, fontWeight: 600 }}>{a}</div>
              <div className="font-mr" style={{ fontSize: 9 }}>{b}</div>
              {n && <div style={{ fontSize: 9.5 }}>({n})</div>}
            </div>))}
        </div>
        <div style={{ textAlign: 'center', fontSize: 8.5, marginTop: 14, borderTop: '1px dashed #000', paddingTop: 4 }}>Office copy — {inst.name} · Printed {new Date().toLocaleDateString('en-IN')}</div>
      </div>
    </div>
  );
}

export default function AdmissionDocsModalBody({ enrollmentId, paymentId }: { enrollmentId: string; paymentId?: string }) {
  const { db, act } = useApp();
  const e = db.enrollments.find(x => x.id === enrollmentId);
  const [tab, setTab] = useState<'form' | 'receipt'>('form');
  const [by, setBy] = useState(e?.createdBy ?? db.staff[0].id);
  const logPrint = () => act((d, u) => ({ db: { ...d, logs: [{ id: 'LOG' + Date.now(), staffId: u, action: 'Admission Form Printed', studentId: e?.studentId, desc: `Admission form ${enrollmentId} printed (filled by ${staffName(d, by)})`, at: new Date().toISOString() }, ...d.logs] }, result: undefined }));
  return (
    <div>
      <div className="no-print">
        {paymentId && <Tabs value={tab} onChange={setTab} tabs={[{ id: 'form', label: 'Admission Form' }, { id: 'receipt', label: 'Payment Receipt' }]} />}
        {tab === 'form' && (
          <div className="flex flex-wrap items-end gap-3 my-4">
            <Field label="Form filled by (name printed above signature line)" className="min-w-56">
              <Select value={by} onChange={ev => setBy(ev.target.value)}>{db.staff.map(s => <option key={s.id} value={s.id}>{s.name}{s.id === e?.createdBy ? ' (admission creator)' : ''}</option>)}</Select>
            </Field>
            <Button icon={<Printer size={16} />} onClick={() => { window.print(); logPrint(); }}>Print admission form (A4)</Button>
          </div>)}
      </div>
      {tab === 'form' ? <AdmissionForm enrollmentId={enrollmentId} filledBy={staffName(db, by)} /> : paymentId && <ReceiptView paymentId={paymentId} />}
    </div>
  );
}
