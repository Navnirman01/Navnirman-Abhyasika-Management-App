/** Shareable admission-form links. Live mode uses Supabase (anyone with the secret link sees that one form). Demo mode works inside this browser only. */
import type { Branch, Enrollment, Settings, Student } from '../types';
import { cloudEnabled } from './supabase/client';
import * as api from './supabase/api';
import { DEMO_DB_KEY } from './photoLinks';

export interface AdmissionData { student: Student; enrollment: Enrollment; inst: Settings['institution']; branchNo: string }
const LINKS = 'na-admission-links';
const readLinks = (): Record<string, string> => { try { return JSON.parse(localStorage.getItem(LINKS) || '{}'); } catch { return {}; } };

export const admissionUrl = (token: string): string => `${window.location.origin}/a/${token}`;

export async function createAdmissionLink(enrollmentId: string, branch: Branch): Promise<string> {
  if (cloudEnabled) return api.createAdmissionLink(enrollmentId, branch);
  const links = readLinks(); const have = Object.entries(links).find(([, id]) => id === enrollmentId);
  if (have) return have[0];
  const token = (crypto.randomUUID() + crypto.randomUUID()).replace(/-/g, '');
  links[token] = enrollmentId; localStorage.setItem(LINKS, JSON.stringify(links));
  return token;
}

const bare = (v: unknown): string => { const s = String(v ?? ''); const i = s.indexOf(':'); return i >= 0 ? s.slice(i + 1) : s; };
const n = (v: unknown): number => Number(v ?? 0);

export async function loadAdmission(token: string): Promise<AdmissionData | null> {
  if (!cloudEnabled) {
    const id = readLinks()[token]; if (!id) return null;
    const db = JSON.parse(localStorage.getItem(DEMO_DB_KEY) || 'null'); const e: Enrollment | undefined = db?.enrollments?.find((x: Enrollment) => x.id === id);
    const s: Student | undefined = db?.students?.find((x: Student) => x.id === e?.studentId);
    if (!e || !s) return null;
    return { student: s, enrollment: e, inst: db.settings.institution, branchNo: '02' };
  }
  const d = await api.getAdmissionRaw(token); if (!d) return null;
  const s = d.student as Record<string, unknown>; const e = d.enrollment as Record<string, unknown>; const b = d.branch as Record<string, unknown>;
  const student = { id: bare(s.id), name: String(s.name ?? ''), mobile: String(s.mobile ?? ''), address: String(s.address ?? ''), education: String(s.education ?? '') } as Student;
  const enrollment = { id: bare(e.id), deskId: bare(e.desk_id), category: e.category, slot: e.slot, startDate: String(e.start_date ?? ''), validTill: String(e.valid_till ?? ''), regFee: n(e.reg_fee), deposit: n(e.deposit), target: e.target ? String(e.target) : undefined } as unknown as Enrollment;
  return { student, enrollment, inst: d.institution as Settings['institution'], branchNo: b && b.key === '' ? '02' : String(b?.name ?? '') };
}
