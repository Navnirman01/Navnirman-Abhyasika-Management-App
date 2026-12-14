# Supabase backend – setup (one time, ~5 minutes)

The app has **two modes**:

| Mode | Data lives in | Login |
|------|---------------|-------|
| **Live (cloud)** – default when `.env.local` has the Supabase keys | Your Supabase Postgres database | Real email + password (Supabase Auth) |
| **Demo** – "Just trying it out?" link on the login page | This browser only (sample data) | Pick a staff profile |

## 1. Create the database
1. Supabase Dashboard → your project → **SQL Editor → New query**.
2. Paste the whole of [`schema.sql`](./schema.sql) → **Run**. (Safe to run again later.)
   It creates all tables, security rules (RLS), business-rule triggers, realtime, and seeds the settings + 160 desks.

## 2. Create the staff logins
1. **Authentication → Users → Add user → Create new user**: email + password, tick **Auto Confirm User**.
2. The **first** user automatically becomes the **Super Admin**.
3. Add Rahul, Nayan, Lucky the same way. Later users start as *Pending approval*; the Super Admin opens
   **Staff Management → Review & approve**, sets name / role (Super Admin · Manager · Staff) and Access = Active.
4. **Authentication → Sign In / Providers → turn OFF "Allow new users to sign up"** (staff are added only by you).
   Even if it were on, new accounts stay inactive until approved.

## 3. Keys
`.env.local` (already created) holds only the **publishable** key – this is meant to be public, the data is protected by RLS.

```
NEXT_PUBLIC_SUPABASE_URL=https://<project>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```
**Never** put the `service_role` / secret key in this project or in Vercel's public env vars.
On Vercel: Project → Settings → Environment Variables → add the same two names → redeploy.

## What the database enforces (even if someone bypasses the app)
* Only **active staff** can read or write anything; anonymous visitors get nothing.
* `created_by`, `collected_by`, `added_by`, log `staff_id` must equal the logged-in user – attribution can't be forged.
* A desk can't be double-booked for overlapping slots, or assigned while under maintenance.
* A payment can never exceed the pending fees; receipt numbers are unique.
* Payments and activity logs are **append-only** (only the Super Admin can correct a payment; logs can't be edited/deleted).
* Only Manager/Super Admin can change settings, add/remove desks, delete expenses; only Super Admin manages staff
  (and the last Super Admin can't be removed).

## Roles
| | Staff | Manager | Super Admin |
|-|:-:|:-:|:-:|
| Students, enrollments, payments, reservations, expenses (add/edit) | ✔ | ✔ | ✔ |
| Settings, add/remove desks, delete expenses | | ✔ | ✔ |
| Manage staff, correct/delete records | | | ✔ |

## Backups & good practice
* Supabase **Free** has no automatic backups – use **Pro** for a real library, or export regularly (Reports → CSV).
* Turn on MFA for your own Supabase dashboard account.
* Student photos are stored as small compressed images inside the `students` table (fine for ~500 students).
  Aadhaar numbers are stored as entered – restrict dashboard access accordingly.

## Shakha (branches)

* Run the latest `schema.sql` (safe on an existing database – data is kept; everything existing becomes **Shakha 2**).
* Sidebar → **Shakha** list switches branch; **Add Shakha** (Super Admin only) creates a new branch with its own desks and settings.
* Each Shakha has separate students, enrollments, payments, receipts, expenses, activity logs, desks and settings. Staff accounts are shared.
* Records of non-original branches are stored with the id prefix `<branch key>:`; the app hides it.
* `desk-layout-107.sql` (optional) re-creates Shakha 2's desks as 50 / 34 / 23 (seats 1–107).
