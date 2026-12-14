import type { StudentInput } from '../services/demo/repository';
import { validateStudent } from '../services/demo/repository';

/** Excel template + parser for bulk student import. exceljs is loaded lazily (only when used). */
const COLS = [
  { key: 'name', head: 'Student Full Name *', w: 28 },
  { key: 'mobile', head: 'Mobile Number *', w: 16 },
  { key: 'father', head: "Father's Name", w: 24 },
  { key: 'mother', head: "Mother's Name", w: 24 },
  { key: 'altMobile', head: 'Alternate Mobile', w: 16 },
  { key: 'gender', head: 'Gender (Male/Female)', w: 16 },
  { key: 'dob', head: 'Date of Birth (DD/MM/YYYY)', w: 22 },
  { key: 'education', head: 'Education', w: 18 },
  { key: 'aadhaar', head: 'Aadhaar Number', w: 18 },
  { key: 'email', head: 'Email', w: 26 },
  { key: 'address', head: 'Address', w: 40 },
  { key: 'admDate', head: 'Admission Date (DD/MM/YYYY)', w: 24 },
] as const;
type Key = typeof COLS[number]['key'];
const MAX_ROWS = 1000;

export async function downloadTemplate() {
  const ExcelJS = (await import('exceljs')).default;
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Students', { views: [{ state: 'frozen', ySplit: 1 }] });
  ws.columns = COLS.map(c => ({ header: c.head, key: c.key, width: c.w, style: { numFmt: '@' } }));
  const head = ws.getRow(1); head.height = 32;
  head.eachCell(c => {
    c.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: c.value && String(c.value).includes('*') ? 'FFD94C4C' : 'FF14284B' } };
    c.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    c.border = { bottom: { style: 'thin', color: { argb: 'FFFFFFFF' } }, right: { style: 'thin', color: { argb: 'FFFFFFFF' } } };
  });
  const genderCol = COLS.findIndex(c => c.key === 'gender') + 1;
  for (let r = 2; r <= MAX_ROWS + 1; r++) {
    for (let c = 1; c <= COLS.length; c++) ws.getCell(r, c).numFmt = '@';
    ws.getCell(r, genderCol).dataValidation = { type: 'list', allowBlank: true, formulae: ['"Male,Female"'], showErrorMessage: true, errorTitle: 'Gender', error: 'Choose Male or Female' };
  }
  const info = wb.addWorksheet('Instructions');
  info.columns = [{ width: 30 }, { width: 90 }];
  const lines: [string, string][] = [
    ['नवनिर्माण अभ्यासिका – Student Import', ''],
    ['', ''],
    ['How to fill / कसे भरावे', ''],
    ['1', "Fill the 'Students' sheet – one student per row, starting from row 2. Do not change or delete the header row. / 'Students' शीटमध्ये प्रत्येक विद्यार्थ्याची एक ओळ भरा. पहिली ओळ (heading) बदलू नका."],
    ['2', "Red headings (Student Full Name, Mobile Number) are COMPULSORY. Others are optional. / लाल heading असलेल्या दोन्ही माहिती अनिवार्य आहेत."],
    ['3', 'Mobile Number: 10 digits, starts with 6, 7, 8 or 9 (no +91, no spaces). / मोबाईल १० अंकी, ६/७/८/९ ने सुरू होणारा.'],
    ['4', 'Gender: choose Male or Female from the dropdown. Blank = Male. / Gender dropdown मधून निवडा.'],
    ['5', 'Dates: write as DD/MM/YYYY, e.g. 25/06/2025. Admission Date = the day the student joined (can be from 2025 or 2026). / तारीख 25/06/2025 अशी लिहा.'],
    ['6', 'Aadhaar: 12 digits, optional. / आधार १२ अंकी (ऐच्छिक).'],
    ['7', 'The same student (same name + mobile) is imported only once; duplicates are skipped. / एकच विद्यार्थी दोनदा आला तर एकदाच घेतला जाईल.'],
    ['8', `Up to ${MAX_ROWS} students per file. Do not add photos – photos can be added later. / एका फाइलमध्ये जास्तीत जास्त ${MAX_ROWS} विद्यार्थी.`],
    ['', ''],
    ['Example / उदाहरण', ''],
    ...COLS.map((c, i): [string, string] => [c.head, ['Rahul Sharad Patil', '9876543210', 'Sharad Patil', 'Sunita Patil', '9123456780', 'Male', '15/08/2002', 'B.A.', '123456789012', 'rahul@gmail.com', 'Shivaji Nagar, Pune', '25/06/2025'][i]]),
  ];
  lines.forEach(l => info.addRow(l));
  info.getRow(1).font = { bold: true, size: 14, color: { argb: 'FF14284B' } };
  info.getRow(3).font = { bold: true }; info.getRow(13).font = { bold: true };
  info.eachRow(r => { r.alignment = { wrapText: true, vertical: 'top' }; });
  const buf = await wb.xlsx.writeBuffer();
  const url = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  const a = document.createElement('a'); a.href = url; a.download = 'Navnirman-Abhyasika-Student-Import-Template.xlsx'; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export interface ParsedRow { row: number; data: StudentInput & { createdAt?: string }; error?: string }

const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');
const HEAD_MAP: Record<string, Key> = {
  studentfullname: 'name', name: 'name', studentname: 'name', fullname: 'name',
  mobilenumber: 'mobile', mobile: 'mobile', mobileno: 'mobile',
  fathersname: 'father', fathername: 'father', mothersname: 'mother', mothername: 'mother',
  alternatemobile: 'altMobile', altmobile: 'altMobile', gendermalefemale: 'gender', gender: 'gender',
  dateofbirthddmmyyyy: 'dob', dateofbirth: 'dob', dob: 'dob', education: 'education', aadhaarnumber: 'aadhaar', aadhaar: 'aadhaar',
  email: 'email', address: 'address', admissiondateddmmyyyy: 'admDate', admissiondate: 'admDate',
};

function cellText(v: unknown): string {
  if (v == null) return '';
  if (v instanceof Date) return v.toISOString();
  if (typeof v === 'object') {
    const o = v as { text?: unknown; richText?: { text: string }[]; result?: unknown; hyperlink?: string };
    if (o.richText) return o.richText.map(t => t.text).join('').trim();
    if (o.text != null) return String(o.text).trim();
    if (o.result != null) return cellText(o.result);
    return '';
  }
  return String(v).trim();
}
/** Accepts DD/MM/YYYY, DD-MM-YYYY, YYYY-MM-DD, or a real Excel date → "YYYY-MM-DD" (or null if invalid). */
function toIsoDate(v: unknown): string | null {
  if (v instanceof Date) { if (isNaN(+v)) return null; return v.toISOString().slice(0, 10); }
  const t = cellText(v); if (!t) return '';
  let y: number, m: number, d: number; let x: RegExpMatchArray | null;
  if ((x = t.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{2,4})$/))) { d = +x[1]; m = +x[2]; y = +x[3]; if (y < 100) y += y > 50 ? 1900 : 2000; }
  else if ((x = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) { y = +x[1]; m = +x[2]; d = +x[3]; }
  else if (/^\d{5}$/.test(t)) { const dt = new Date(Math.round((+t - 25569) * 864e5)); return dt.toISOString().slice(0, 10); }
  else return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return dt.toISOString().slice(0, 10);
}

export async function parseStudentFile(file: File): Promise<ParsedRow[]> {
  const ExcelJS = (await import('exceljs')).default;
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(await file.arrayBuffer());
  const ws = wb.getWorksheet('Students') ?? wb.worksheets[0];
  if (!ws) throw new Error('The file has no sheet.');
  const colOf: Partial<Record<Key, number>> = {};
  ws.getRow(1).eachCell((c, n) => { const k = HEAD_MAP[norm(cellText(c.value))]; if (k && !colOf[k]) colOf[k] = n; });
  if (!colOf.name || !colOf.mobile) throw new Error("Could not find the 'Student Full Name' and 'Mobile Number' columns. Please use the downloaded template.");
  const out: ParsedRow[] = [];
  for (let r = 2; r <= ws.rowCount && out.length < MAX_ROWS; r++) {
    const row = ws.getRow(r);
    const raw = (k: Key) => (colOf[k] ? row.getCell(colOf[k]!).value : null);
    const txt = (k: Key) => cellText(raw(k));
    if (!COLS.some(c => txt(c.key))) continue; // blank row
    const digits = (k: Key) => txt(k).replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '').replace(/^0(?=\d{10}$)/, '');
    const g = txt('gender').toLowerCase();
    const errs: string[] = [];
    const dob = toIsoDate(raw('dob')); if (dob === null) errs.push('Date of Birth is not a valid date');
    const adm = toIsoDate(raw('admDate')); if (adm === null) errs.push('Admission Date is not a valid date');
    const data: StudentInput & { createdAt?: string } = {
      name: txt('name').replace(/\s+/g, ' '), father: txt('father'), mother: txt('mother'), mobile: digits('mobile'), altMobile: digits('altMobile'),
      email: txt('email'), address: txt('address'), dob: dob ?? '', photo: '', gender: /^(f|female|स्त्री|मुलगी)/.test(g) ? 'F' : 'M',
      education: txt('education'), aadhaar: digits('aadhaar'), createdAt: adm ? `${adm}T10:00:00.000Z` : undefined,
    };
    const v = validateStudent(data); if (v) errs.unshift(v);
    out.push({ row: r, data, error: errs.length ? errs.join('; ') : undefined });
  }
  if (!out.length) throw new Error('No student rows found. Fill the template starting from row 2.');
  return out;
}
