/** Shareable ID-card links. Live mode uses Supabase (anyone with the secret link sees that one card). Demo mode works inside this browser only. */
import type { Branch, Enrollment, Settings, Student } from '../types';
import { cloudEnabled } from './supabase/client';
import * as api from './supabase/api';
import { photoFrom } from './supabase/mappers';
import { DEMO_DB_KEY } from './photoLinks';

export interface IdCardData { student: Student; enrollment?: Enrollment; inst: Settings['institution']; admission: string }
const LINKS = 'na-idcard-links';
const readLinks = (): Record<string, string> => { try { return JSON.parse(localStorage.getItem(LINKS) || '{}'); } catch { return {}; } };

export const idCardUrl = (token: string): string => `${window.location.origin}/c/${token}`;

export async function createIdCardLink(studentId: string, branch: Branch): Promise<string> {
  if (cloudEnabled) return api.createIdCardLink(studentId, branch);
  const links = readLinks(); const have = Object.entries(links).find(([, id]) => id === studentId);
  if (have) return have[0];
  const token = (crypto.randomUUID() + crypto.randomUUID()).replace(/-/g, '');
  links[token] = studentId; localStorage.setItem(LINKS, JSON.stringify(links));
  return token;
}

const bare = (v: unknown): string => { const s = String(v ?? ''); const i = s.indexOf(':'); return i >= 0 ? s.slice(i + 1) : s; };

export async function loadIdCard(token: string): Promise<IdCardData | null> {
  if (!cloudEnabled) {
    const id = readLinks()[token]; if (!id) return null;
    const db = JSON.parse(localStorage.getItem(DEMO_DB_KEY) || 'null'); const s: Student | undefined = db?.students?.find((x: Student) => x.id === id);
    if (!s) return null;
    const mine: Enrollment[] = (db.enrollments ?? []).filter((x: Enrollment) => x.studentId === id);
    const adm = mine.map(x => x.startDate).sort()[0] ?? s.createdAt.slice(0, 10);
    return { student: s, enrollment: mine.find(x => x.active), inst: db.settings.institution, admission: adm };
  }
  const d = await api.getIdCardRaw(token); if (!d) return null;
  const s = d.student as Record<string, unknown>; const e = d.enrollment as Record<string, unknown> | null;
  const student = { id: bare(s.id), name: String(s.name ?? ''), mobile: String(s.mobile ?? ''), photo: photoFrom(String(s.photo ?? '')) } as Student;
  const enrollment = e ? ({ deskId: bare(e.desk_id), category: e.category, slot: e.slot, startDate: String(e.start_date ?? '') } as unknown as Enrollment) : undefined;
  return { student, enrollment, inst: d.institution as Settings['institution'], admission: String(d.admission ?? '') };
}
