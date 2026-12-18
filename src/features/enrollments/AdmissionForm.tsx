import { useState } from 'react';
import { MessageCircle, Printer } from 'lucide-react';
import { Button, Field, Select, Tabs } from '../../components/ui';
import { Logo } from '../../components/Logo';
import { useApp } from '../../contexts/AppContext';
import { staffName } from '../../services/demo/selectors';
import { fmtDate, inr, SLOT_NAME, enrCategory } from '../../utils/format';
import { monthlyFee } from '../../utils/fees';
import { openWhatsApp } from '../../utils/whatsapp';
import { WaFallback } from '../../components/WaFallback';
import type { DB, Enrollment, Settings, Student } from '../../types';
import { createAdmissionLink, admissionUrl } from '../../services/admissionLinks';
import ReceiptView from '../receipts/ReceiptView';

export type FormLang = 'mr' | 'en';

/** Rules & conditions exactly as on the printed form (Marathi), with an English version. */
const RULES: Record<FormLang, string[]> = {
  mr: [
    'प्रत्येक महिन्याच्या 1 ते 3 तारखेदरम्यान मासिक शुल्क जमा करणे बंधनकारक आहे. 3 व 4 तारखेला विलंब शुल्क म्हणून ₹30/- प्रति दिवस दंड आकारला जाईल. तसेच, 5 तारखेपर्यंत मासिक शुल्क जमा न झाल्यास आपले सदस्यत्व रद्द करून आपली राखीव जागा काढून घेण्यात येईल.',
    'अभ्यासिकेत प्रवेश करताना मोबाईल सायलेंट किंवा स्विच ऑफ मोडवर ठेवावा.',
    'अभ्यासिकेत स्वच्छता व शांतता राखावी. खुर्ची ओढताना आवाज होणार नाही याची काळजी घ्यावी.',
    'अभ्यासिकेत मोबाईलवर संभाषण करू नये. आपल्या वर्तनामुळे इतर सदस्यांना कोणताही त्रास होणार नाही याची दक्षता घ्यावी.',
    'अभ्यासिकेत किंवा परिसरात कोणत्याही प्रकारचे गैरवर्तन केल्यास कोणतीही पूर्व सूचना न देता प्रवेश तात्काळ रद्द केला जाईल.',
    'अभ्यासिकेतील खुर्ची अथवा इतर कोणत्याही मालमत्तेचे नुकसान झाल्यास त्याची संपूर्ण भरपाई सदस्याकडून वसूल करून घेतली जाईल.',
    'एकदा सदस्यत्व घेतल्यानंतर नोंदणी शुल्क परत केले जाणार नाही.',
    'सदस्यत्व घेतल्यापासून 3 महिन्यांच्या आत सदस्यत्व रद्द केल्यास अनामत रक्कम (Deposit) परत मिळणार नाही.',
    'अभ्यासिकेतील वैयक्तिक वस्तूंची जबाबदारी संबंधित सदस्याची राहील. वस्तू हरवल्यास किंवा चोरीस गेल्यास व्यवस्थापन जबाबदार राहणार नाही.',
    'अनामत रक्कम परत मिळवण्यासाठी मूळ ओळखपत्र सादर करणे आवश्यक आहे. ओळखपत्र हरवल्यास ₹50/- दंड आकारला जाईल.',
    'एकदा मासिक शुल्क/फी भरल्यानंतर महिना पूर्ण होण्याच्या आधी प्रवेश रद्द केल्यास सदर मासिक शुल्क परत मिळणार नाही.',
  ],
  en: [
    'The monthly fee must be paid between the 1st and 3rd of every month. A late fee of ₹30/- per day will be charged on the 3rd and 4th. If the monthly fee is not paid by the 5th, the membership will be cancelled and the reserved seat will be taken back.',
    'Mobile phones must be kept on silent or switched off inside the study room.',
    'Keep the study room clean and silent. Take care that no noise is made while moving chairs.',
    'Do not talk on the mobile phone inside. Make sure your behaviour does not disturb other members.',
    'Any kind of misbehaviour inside the study room or its premises will lead to immediate cancellation of admission without prior notice.',
    'The full cost of any damage to chairs or other property of the study room will be recovered from the member.',
    'The registration fee is not refundable once the membership is taken.',
    'If the membership is cancelled within 3 months of joining, the deposit will not be returned.',
    'Members are responsible for their own belongings. The management is not responsible for lost or stolen items.',
    'The original ID card must be submitted to get the deposit back. A penalty of ₹50/- is charged if the ID card is lost.',
    'Once the monthly fee is paid, it is not refundable if the admission is cancelled before the month is completed.',
  ],
};

const T = {
  mr: {
    shakha: 'शाखा क्र.', rules: 'अभ्यासिकेचे नियम व अटी:', date: 'दिनांक', name: 'विद्यार्थ्याचे नाव', address: 'पत्ता', edu: 'शिक्षण / नोकरी', cat: 'संवर्ग (Category)', mobile: 'मोबाईल नं.',
    target: 'उद्दिष्ट (टार्गेट)', seat: 'बैठक क्रमांक', reg: 'नोंदणी शुल्क', dep: 'डिपॉझिट', shift: 'शिफ्ट', fee: 'मासिक शुल्क', till: 'वैधता', noDesk: 'डेस्क नाही', photo: 'पासपोर्ट फोटो',
    decl: 'स्वयं घोषणापत्र', studentSig: 'विद्यार्थ्याची स्वाक्षरी', dirSig: 'संचालकांची स्वाक्षरी व शिक्का', director: 'संचालक', form: 'प्रवेश अर्ज', admNo: 'प्रवेश क्र.',
    declText: (n: string) => <>मी, <b>{n || '______________________________'}</b>, आपल्या नवनिर्माण अभ्यासिकेचा सदस्य होत असून अभ्यासिकेतील सर्व नियम व अटी मला मान्य आहेत. अभ्यासिकेत अथवा परिसरात माझ्याकडून कोणत्याही प्रकारचे गैरवर्तन / चुकीचे कृत्य होणार नाही याची मी हमी देतो. तसे आढळल्यास मी स्वतः जबाबदार राहीन. तसेच माझे सदस्यत्व रद्द करण्याचा अधिकार संचालकांना राहील याची मला पूर्ण जाणीव आहे.</>,
  },
  en: {
    shakha: 'Branch No.', rules: 'Rules & Conditions of the Study Room:', date: 'Date', name: 'Name of student', address: 'Address', edu: 'Education / Job', cat: 'Category', mobile: 'Mobile No.',
    target: 'Aim (Target exam)', seat: 'Seat No.', reg: 'Registration fee', dep: 'Deposit', shift: 'Shift', fee: 'Monthly fee', till: 'Valid till', noDesk: 'No desk', photo: 'Passport photo',
    decl: 'Self Declaration', studentSig: "Student's signature", dirSig: "Director's signature & stamp", director: 'Directors', form: 'Admission Form', admNo: 'Admission No.',
    declText: (n: string) => <>I, <b>{n || '______________________________'}</b>, am becoming a member of Navnirman Abhyasika and I accept all the rules and conditions of the study room. I assure that there will be no misbehaviour or wrongful act by me inside the study room or its premises. If any is found, I will be personally responsible. I am fully aware that the Directors have the right to cancel my membership.</>,
  },
} as const;

const Line = ({ k, v, w, big }: { k: string; v?: string; w?: string; big?: boolean }) => (
  <div style={{ display: 'flex', gap: 6, alignItems: 'flex-end', width: w ?? '100%', marginBottom: 10, minWidth: 0 }}>
    <span className="font-mr" style={{ fontSize: 11.5, whiteSpace: 'nowrap', fontWeight: 700 }}>{k} :</span>
    <span className="font-mr" style={{ flex: 1, borderBottom: '1px solid #000', minHeight: 16, fontSize: big ? 13 : 12, paddingBottom: 1, minWidth: 0, overflowWrap: 'anywhere' }}>{v || ''}</span>
  </div>
);
const Box = ({ k, v, w }: { k: string; v?: string; w?: number }) => (
  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
    <span className="font-mr" style={{ fontSize: 11.5, fontWeight: 700, whiteSpace: 'nowrap' }}>{k} :</span>
    <span style={{ width: w ?? 62, height: 24, border: '1.5px solid #000', borderRadius: 5, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 700 }}>{v || ''}</span>
  </div>
);

/** The admission details as a WhatsApp message (the PDF/printed form itself cannot be attached by a link). */
export function admissionText(db: DB, enrollmentId: string, lang: FormLang, link = ''): string {
  const e = db.enrollments.find(x => x.id === enrollmentId); const s = db.students.find(x => x.id === e?.studentId);
  if (!e || !s) return '';
  const inst = db.settings.institution; const mr = lang === 'mr';
  const seat = e.deskId || (mr ? 'डेस्क नाही' : 'No desk');
  const L = mr ? [
    `*${inst.nameMr}* – प्रवेश तपशील`, `नाव: ${s.name}`, `सदस्य क्र.: ${s.id}`, ...(e.target ? [`उद्दिष्ट: ${e.target}`] : []), `बैठक क्रमांक: ${seat}`, `शिफ्ट: ${SLOT_NAME[e.slot]}`, `मासिक शुल्क: ${inr(monthlyFee(e.deskId))}`,
    ...(e.regFee || e.deposit ? [`नोंदणी शुल्क: ${inr(e.regFee ?? 0)} · डिपॉझिट: ${inr(e.deposit ?? 0)} (३ महिने पूर्ण झाल्यावरच परत)`] : []),
    `वैधता: ${fmtDate(e.validTill)}`, 'शुल्क दरमहा १ ते ३ तारखेपर्यंत भरावे; ३ तारखेनंतर विलंब शुल्क लागू होईल.',
    ...(link ? [`प्रवेश अर्ज (नियम व अटींसह) पाहण्यासाठी / डाउनलोड करण्यासाठी: ${link}`] : []), 'धन्यवाद!',
  ] : [
    `*${inst.name}* – Admission details`, `Name: ${s.name}`, `Student ID: ${s.id}`, ...(e.target ? [`Target: ${e.target}`] : []), `Seat No.: ${seat}`, `Shift: ${SLOT_NAME[e.slot]}`, `Monthly fee: ${inr(monthlyFee(e.deskId))}`,
    ...(e.regFee || e.deposit ? [`Registration fee: ${inr(e.regFee ?? 0)} · Deposit: ${inr(e.deposit ?? 0)} (returned only after 3 months)`] : []),
    `Valid till: ${fmtDate(e.validTill)}`, 'Fees are due between the 1st and 3rd of every month; a late fee applies after the 3rd.',
    ...(link ? [`View / download your admission form (with rules & conditions): ${link}`] : []), 'Thank you!',
  ];
  return L.join('\n');
}

export function AdmissionForm({ enrollmentId, lang = 'mr' }: { enrollmentId: string; filledBy?: string; lang?: FormLang }) {
  const { db, branch } = useApp();
  const e = db.enrollments.find(x => x.id === enrollmentId);
  const s = db.students.find(x => x.id === e?.studentId);
  if (!e || !s) return <div className="text-sm text-mute">Enrollment not found.</div>;
  return <AdmissionSheet e={e} s={s} inst={db.settings.institution} branchNo={branch.key === '' ? '02' : branch.name} lang={lang} />;
}

/** The printed form itself. Takes plain data so the staff screen and the public link page show the same sheet. */
export function AdmissionSheet({ e, s, inst, branchNo: bNo, lang = 'mr' }: { e: Enrollment; s: Student; inst: Settings['institution']; branchNo: string; lang?: FormLang }) {
  const t = T[lang]; const rules = RULES[lang];
  const num = (n?: number) => (n ? String(n / 100) : '');
  const reg = e.regFee ?? 0; const dep = e.deposit ?? 0;
  const branchNo = bNo === '02' && lang === 'mr' ? '०२' : bNo;
  const dd = fmtDate(e.startDate);
  return (
    <div className="overflow-x-auto bg-white rounded-lg border border-line">
      <div id="print-area" className="adm-form" style={{ background: '#fff', color: '#000', padding: '9mm 10mm 6mm', fontFamily: '"Noto Sans Devanagari", Inter, sans-serif', boxSizing: 'border-box' }}>
        {/* header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <Logo size={80} />
          <div style={{ flex: 1, textAlign: 'center' }}>
            <div className="font-mr" style={{ fontSize: 30, fontWeight: 800, lineHeight: 1.15, color: '#000' }}>{inst.nameMr} <span style={{ fontSize: 15 }}>{lang === 'mr' ? 'शाखा क्र.' : 'Branch'} {branchNo}</span></div>
            {lang === 'en' && <div style={{ fontSize: 12.5, fontWeight: 700, letterSpacing: 1.5 }}>{inst.name.toUpperCase()}</div>}
            <div className="font-mr" style={{ fontSize: 10.5, marginTop: 2 }}>{lang === 'mr' ? '६० फुटी रोड, लाईफ केअर हॉस्पिटल, सोयगांव, मालेगांव जि. नाशिक' : '60 Feet Road, Life Care Hospital, Soygaon, Malegaon, Dist. Nashik'}</div>
            <div className="font-mr" style={{ fontSize: 10.5 }}>{t.director} :- {lang === 'mr' ? 'राहुल पवार सर, (M.Sc.-Physics, B.Ed.) मो. 9373856204 · लकी राजपूत, मो. 8177890283' : 'Rahul Pawar Sir (M.Sc.-Physics, B.Ed.) Mob. 9373856204 · Lucky Rajput, Mob. 8177890283'}</div>
            <div className="font-mr" style={{ fontSize: 10.5 }}>{lang === 'mr' ? 'मो.' : 'Mob.'} +91 9185156204 · Mail- navnirmanabhyasika01@gmail.com</div>
          </div>
        </div>
        <div style={{ borderTop: '2px dashed #000', margin: '8px 0 8px' }} />

        <div style={{ display: 'flex', gap: 14 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="font-mr" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginBottom: 8 }}>
              <span>{t.form} · {t.admNo} <b>{e.id}</b></span><span>{t.date} : <b>{dd}</b></span>
            </div>
            <Line k={t.name} v={s.name} big />
            <Line k={t.address} v={s.address} />
            <Line k={t.edu} v={s.education} />
            <div style={{ display: 'flex', gap: 14 }}><Line k={t.cat} v={enrCategory(e)} /><Line k={t.mobile} v={s.mobile} w="75%" /></div>
            <Line k={t.target} v={e.target} />
          </div>
          <div style={{ width: '31mm', height: '38mm', border: '1.5px solid #000', display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', fontSize: 9.5, flexShrink: 0 }} className="font-mr">{t.photo}</div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 18px', alignItems: 'center', margin: '2px 0 8px' }}>
          <Box k={t.seat} v={e.deskId ? e.deskId : t.noDesk} w={e.deskId ? 62 : 84} />
          <Box k={t.reg} v={reg ? '₹ ' + num(reg) : ''} w={72} />
          <Box k={t.dep} v={dep ? '₹ ' + num(dep) : ''} w={72} />
        </div>
        <div className="font-mr" style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 22px', fontSize: 11, marginBottom: 6 }}>
          <span>{t.shift} : <b>{SLOT_NAME[e.slot]}</b></span><span>{t.fee} : <b>{inr(monthlyFee(e.deskId))}</b></span><span>{t.till} : <b>{fmtDate(e.validTill)}</b></span>
          <span>{lang === 'mr' ? 'सदस्य क्र.' : 'Student ID'} : <b>{s.id}</b></span>
        </div>

        <div className="font-mr" style={{ display: 'inline-block', background: '#e6e6e6', border: '1px solid #000', fontSize: 11.5, fontWeight: 700, padding: '2px 8px', margin: '4px 0 6px', WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}>{t.rules}</div>
        <ol className="font-mr" style={{ fontSize: 10.2, margin: 0, paddingLeft: 18, lineHeight: 1.5, listStyle: 'decimal' }}>
          {rules.map((r, i) => <li key={i} style={{ marginBottom: 1.5 }}>{r}</li>)}
        </ol>

        <div className="font-mr" style={{ display: 'inline-block', border: '1.5px solid #000', borderRadius: 6, fontSize: 11.5, fontWeight: 700, padding: '2px 12px', margin: '10px 0 5px' }}>{t.decl}</div>
        <p className="font-mr" style={{ fontSize: 10.2, margin: 0, lineHeight: 1.55, textAlign: 'justify' }}>{t.declText(s.name)}</p>

        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 30, marginTop: 38 }}>
          <div className="font-mr" style={{ flex: 1, textAlign: 'center', borderTop: '1px solid #000', paddingTop: 3, fontSize: 11, fontWeight: 600 }}>{t.studentSig}</div>
          <div className="font-mr" style={{ flex: 1, textAlign: 'center', borderTop: '1px solid #000', paddingTop: 3, fontSize: 11, fontWeight: 600 }}>{t.dirSig}</div>
        </div>
        <div style={{ textAlign: 'center', fontSize: 8, marginTop: 8, color: '#000' }}>{inst.name} · {new Date().toLocaleDateString('en-IN')}</div>
      </div>
    </div>
  );
}

export default function AdmissionDocsModalBody({ enrollmentId, paymentId }: { enrollmentId: string; paymentId?: string }) {
  const { db, act, toast, branch } = useApp();
  const e = db.enrollments.find(x => x.id === enrollmentId);
  const stu = db.students.find(x => x.id === e?.studentId);
  const [tab, setTab] = useState<'form' | 'receipt'>('form');
  const [lang, setLang] = useState<FormLang>('mr');
  const [wa, setWa] = useState<string | null>(null);
  const by = e?.createdBy ?? db.staff[0].id;
  const logPrint = () => act((d, u) => ({ db: { ...d, logs: [{ id: 'LOG' + Date.now(), staffId: u, action: 'Admission Form Printed', studentId: e?.studentId, desc: `Admission form ${enrollmentId} printed in ${lang === 'mr' ? 'Marathi' : 'English'} (admission by ${staffName(d, by)})`, at: new Date().toISOString() }, ...d.logs] }, result: undefined }));
  return (
    <div>
      <div className="no-print">
        {paymentId && <Tabs value={tab} onChange={setTab} tabs={[{ id: 'form', label: 'Admission Form' }, { id: 'receipt', label: 'Payment Receipt' }]} />}
        {tab === 'form' && (
          <div className="flex flex-wrap items-end gap-3 my-4">
            <Field label="Form language / फॉर्म भाषा" className="min-w-56">
              <Select value={lang} onChange={ev => setLang(ev.target.value as FormLang)}><option value="mr">मराठी (Marathi)</option><option value="en">English</option></Select>
            </Field>
            <Button icon={<Printer size={16} />} onClick={() => { window.print(); logPrint(); }}>Print admission form (A4)</Button>
            <Button variant="success" icon={<MessageCircle size={16} />} disabled={!stu} onClick={async () => { let link = ''; try { link = admissionUrl(await createAdmissionLink(enrollmentId, branch)); } catch (er) { toast('err', (er as Error).message + ' Sending without the form link.'); } const msg = admissionText(db, enrollmentId, lang, link); setWa(msg); openWhatsApp(stu!.mobile, msg); toast('info', `Opening WhatsApp chat with ${stu!.name}… press Send there.`); }}>WhatsApp details</Button>
          </div>)}
        {tab === 'form' && wa && stu && <WaFallback mobile={stu.mobile} text={wa} onCopied={() => toast('ok', 'Message copied.')} />}
      </div>
      {tab === 'form' ? <AdmissionForm enrollmentId={enrollmentId} lang={lang} /> : paymentId && <ReceiptView paymentId={paymentId} />}
    </div>
  );
}
