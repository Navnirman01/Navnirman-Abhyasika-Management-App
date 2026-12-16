/** QR photo links. Live mode uses Supabase; demo mode keeps the link in this browser's storage (so it works between two tabs of the same browser only). */
import type { Branch } from '../types';
import { cloudEnabled } from './supabase/client';
import * as api from './supabase/api';
import { blobToDataUrl } from '../utils/image';

export type { PhotoLinkInfo } from './supabase/api';
export const DEMO_DB_KEY = 'na-demo-db-v1';
const LINKS = 'na-photo-links';
const TTL = 30 * 60;

interface DemoLink { studentId: string; expires: number; used?: boolean; }
const readLinks = (): Record<string, DemoLink> => { try { return JSON.parse(localStorage.getItem(LINKS) || '{}'); } catch { return {}; } };
const writeLinks = (l: Record<string, DemoLink>) => localStorage.setItem(LINKS, JSON.stringify(l));

export async function createLink(studentId: string, branch: Branch): Promise<{ token: string; secondsLeft: number }> {
  if (cloudEnabled) return api.createPhotoLink(studentId, branch);
  const links = readLinks(); const now = Date.now();
  for (const [t, l] of Object.entries(links)) { if (l.studentId === studentId && !l.used) l.expires = now; if (now - l.expires > 86400000) delete links[t]; }
  const token = (crypto.randomUUID() + crypto.randomUUID()).replace(/-/g, '');
  links[token] = { studentId, expires: now + TTL * 1000 }; writeLinks(links);
  return { token, secondsLeft: TTL };
}

export async function linkInfo(token: string): Promise<api.PhotoLinkInfo> {
  if (cloudEnabled) return api.photoLinkInfo(token);
  const l = readLinks()[token];
  if (!l) return { ok: false, reason: 'invalid' };
  if (l.used) return { ok: false, reason: 'used' };
  if (l.expires <= Date.now()) return { ok: false, reason: 'expired' };
  let name = 'Student';
  try { name = (JSON.parse(localStorage.getItem(DEMO_DB_KEY) || '{}').students ?? []).find((s: { id: string }) => s.id === l.studentId)?.name ?? name; } catch { /* keep default */ }
  return { ok: true, name, secondsLeft: Math.round((l.expires - Date.now()) / 1000) };
}

export async function submitPhoto(token: string, blob: Blob): Promise<void> {
  if (cloudEnabled) return api.submitPhotoByLink(token, blob);
  const info = await linkInfo(token);
  if (!info.ok) throw new Error('This link has expired or was already used. Ask the library for a new QR code.');
  const links = readLinks(); const l = links[token];
  const photo = await blobToDataUrl(blob);
  const db = JSON.parse(localStorage.getItem(DEMO_DB_KEY) || 'null');
  if (!db) throw new Error('Demo data not found in this browser.');
  db.students = db.students.map((s: { id: string }) => (s.id === l.studentId ? { ...s, photo } : s));
  localStorage.setItem(DEMO_DB_KEY, JSON.stringify(db));
  l.used = true; writeLinks(links);
}
