export type Category = 'general' | 'mpsc' | 'girls';
export type Role = 'Super Admin' | 'Manager' | 'Staff';
export type DeskStatus = 'available' | 'occupied' | 'reserved' | 'maintenance';
export type Slot = 'morning' | 'evening' | 'full';
export type PayMethod = 'Cash' | 'UPI' | 'Bank Transfer' | 'Card' | 'Other';
export type ExpenseCategory = 'Rent' | 'Electricity' | 'Internet' | 'Maintenance' | 'Furniture' | 'Cleaning' | 'Other';

export interface Staff { id: string; name: string; role: Role; phone: string; /** Cloud mode only: false = waiting for Super Admin approval. */ active?: boolean; }
export interface Desk { id: string; category: Category; number: number; section: string; maintenance: boolean; }
export interface Student {
  id: string; name: string; father: string; mother: string; mobile: string; altMobile: string;
  email: string; address: string; dob: string; photo: string; gender: 'M' | 'F'; education: string; aadhaar: string;
  active: boolean; createdBy: string; createdAt: string;
  /** true = added in bulk from the Excel import (not attributed to the person who ran the import) */
  imported?: boolean;
  /** Admission cancelled (active = false): the date it was cancelled ("" if not recorded), and the refund note (e.g. "200" or "Forfeited") */
  cancelledOn?: string; refund?: string;
  /** Free-text remark, e.g. "Night student · seat W3" */
  remark?: string;
  /** Deleted by the Super Admin: hidden everywhere, but its payments / receipts are kept. */
  deleted?: boolean;
}
export interface Renewal { id: string; date: string; planId: string; from: string; to: string; fees: number; by: string; }
export interface Enrollment {
  id: string; studentId: string; deskId: string; category: Category; slot: Slot; planId: string;
  totalFees: number; startDate: string; validTill: string; active: boolean; endedAt?: string; releaseReason?: string; releasedBy?: string; renewals?: Renewal[];
  notes: string; createdBy: string; createdAt: string; deskAssignedBy: string;
  /** true = migrated from the old paper/Excel records, not created by a staff member in this app */
  imported?: boolean;
  /** Registration fee and deposit taken at admission, in paise. They are part of totalFees for new admissions; for imported records they were paid before the app was used. */
  regFee?: number; deposit?: number;
  /** Student's aim / target exam (उद्दिष्ट), printed on the admission form. */
  target?: string;
  /** Deleted by the Super Admin: hidden from lists; its payments / receipts are kept. */
  deleted?: boolean;
}
export interface Payment {
  id: string; receiptNo: string; studentId: string; enrollmentId: string; amount: number; date: string;
  method: PayMethod; ref: string; feeMonth: string; notes: string; collectedBy: string; createdAt: string; period?: string; kind?: 'admission' | 'renewal' | 'instalment';
}
export interface Reservation {
  id: string; deskId: string; name: string; mobile: string; until: string; note: string;
  status: 'active' | 'cancelled' | 'converted'; createdBy: string; createdAt: string;
}
export interface Expense {
  id: string; category: ExpenseCategory; amount: number; date: string; description: string;
  method: PayMethod; addedBy: string;
}
export interface LogEntry { id: string; staffId: string; action: string; studentId?: string; desc: string; at: string; }
export interface FeePlan { id: string; name: string; months: number; price: number; }
export interface Settings {
  institution: { name: string; nameMr: string; tagline: string; address: string; phone: string; email: string };
  desks: { general: number; mpsc: number; girls: number; sections: number };
  plans: FeePlan[];
  receiptPrefix: string;
  /** Fee table edited in Settings → Fees (see utils/fees.ts). Missing = the default tariff. */
  fees?: import('../utils/fees').FeeConfig;
  dark: boolean;
}
export interface DB {
  version: number;
  settings: Settings; staff: Staff[]; desks: Desk[]; students: Student[]; enrollments: Enrollment[];
  payments: Payment[]; reservations: Reservation[]; expenses: Expense[]; logs: LogEntry[];
}

/** A Shakha (branch). Every branch has its own desks, students, payments, expenses, logs and settings. */
export interface Branch {
  id: string;
  name: string;
  /** '' for the original branch; ids of other branches are stored as "<key>:<id>" in the database */
  key: string;
  /** 'plan107' = the drawn hall floor plan (seats 1–107); 'grid' = plain desk grid */
  layout: 'plan107' | 'grid';
}
