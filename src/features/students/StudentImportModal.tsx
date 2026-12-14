import { useMemo, useRef, useState } from 'react';
import { Download, FileSpreadsheet, Upload } from 'lucide-react';
import { Button, Modal } from '../../components/ui';
import { useApp } from '../../contexts/AppContext';
import * as repo from '../../services/demo/repository';
import { downloadTemplate, parseStudentFile, type ParsedRow } from '../../utils/studentExcel';

export default function StudentImportModal({ onClose }: { onClose: () => void }) {
  const { db, act, toast } = useApp();
  const file = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<ParsedRow[] | null>(null);
  const [fname, setFname] = useState(''); const [busy, setBusy] = useState(false);

  // classify rows: ok / error / duplicate (already in the app or repeated inside the file)
  const checked = useMemo(() => {
    if (!rows) return null;
    const seen = new Set(db.students.filter(s => s.active).map(s => s.mobile + '|' + s.name.toLowerCase()));
    return rows.map(r => {
      if (r.error) return { ...r, kind: 'error' as const };
      const k = r.data.mobile + '|' + r.data.name.trim().toLowerCase();
      if (seen.has(k)) return { ...r, kind: 'dup' as const, error: 'Already exists / repeated in file' };
      seen.add(k); return { ...r, kind: 'ok' as const };
    });
  }, [rows, db.students]);
  const ok = checked?.filter(r => r.kind === 'ok') ?? [];
  const bad = checked?.filter(r => r.kind !== 'ok') ?? [];

  const pick = async (f?: File) => {
    if (!f) return; setBusy(true); setRows(null); setFname(f.name);
    try { setRows(await parseStudentFile(f)); } catch (e) { toast('err', (e as Error).message); setFname(''); }
    setBusy(false); if (file.current) file.current.value = '';
  };
  const run = () => {
    const r = act((d, by) => repo.importStudents(d, by, ok.map(x => x.data)), undefined);
    if (r) { toast('ok', `${r.added} students imported.`); onClose(); }
  };

  return (
    <Modal title="Import Students from Excel" onClose={onClose} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button disabled={!ok.length || busy} onClick={run}>Import {ok.length || ''} students</Button></>}>
      <div className="space-y-4">
        <div className="rounded-xl border border-line p-3 text-sm flex items-start gap-3">
          <FileSpreadsheet size={20} className="text-ok shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0">
            <div className="font-semibold">Step 1 · Download the template</div>
            <div className="text-mute text-xs mt-0.5">Give it to the client to fill (name + mobile are compulsory). Imported students come without a desk – assign desks afterwards.</div>
            <Button size="sm" variant="secondary" className="mt-2" icon={<Download size={14} />} onClick={() => downloadTemplate().catch(e => toast('err', (e as Error).message))}>Download Excel template</Button>
          </div>
        </div>
        <div className="rounded-xl border border-line p-3 text-sm flex items-start gap-3">
          <Upload size={20} className="text-brand shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0">
            <div className="font-semibold">Step 2 · Upload the filled file</div>
            <input ref={file} type="file" accept=".xlsx" className="hidden" onChange={e => pick(e.target.files?.[0])} />
            <Button size="sm" className="mt-2" icon={<Upload size={14} />} disabled={busy} onClick={() => file.current?.click()}>{busy ? 'Reading…' : fname ? 'Choose another file' : 'Choose .xlsx file'}</Button>
            {fname && <span className="ml-2 text-xs text-mute break-all">{fname}</span>}
          </div>
        </div>
        {checked && (
          <div className="space-y-2">
            <div className="flex flex-wrap gap-2 text-sm">
              <span className="px-2.5 py-1 rounded-lg bg-ok/10 text-ok font-semibold">{ok.length} ready to import</span>
              {bad.length > 0 && <span className="px-2.5 py-1 rounded-lg bg-bad/10 text-bad font-semibold">{bad.length} will be skipped</span>}
            </div>
            {bad.length > 0 && (
              <div className="rounded-xl border border-line max-h-56 overflow-auto text-xs">
                <table className="w-full"><thead><tr><th className="th">Row</th><th className="th">Name</th><th className="th">Problem</th></tr></thead>
                  <tbody>{bad.map(r => <tr key={r.row} className="tr"><td className="td">{r.row}</td><td className="td">{r.data.name || '—'}</td><td className="td text-bad">{r.error}</td></tr>)}</tbody></table>
              </div>
            )}
            {bad.length > 0 && <div className="text-xs text-mute">Fix these rows in Excel and upload again, or import the valid ones now (already-imported students are skipped automatically).</div>}
          </div>
        )}
      </div>
    </Modal>
  );
}
