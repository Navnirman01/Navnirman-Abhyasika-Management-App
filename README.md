# नवनिर्माण अभ्यासिका – Navnirman Abhyasika

Frontend-only management application (desktop browser + installable PWA) for a study library with **160 desks**
(General 60 · MPSC 50 · Girls 50). No backend — all data is demo data persisted in `localStorage`.

## Run locally

```bash
npm install
npm run dev        # http://localhost:5176
npm run build      # type-check + production build (also generates the service worker)
npm run preview    # serve the production build at http://localhost:4173 (needed to test the PWA)
```

## Demo login
Open the app and pick one of the three demo staff accounts (no password): **Rahul Pawar** (Super Admin),
**Nayan Pardeshi** (Manager), **Lucky Pardeshi** (Staff). Switch user any time from the profile menu in the header.
A "Demo Mode" badge is always visible.

## Install as an app
* **Windows / macOS (Chrome or Edge):** open the production build, click **Install App** in the header (or the install icon in the address bar).
* **Android (Chrome):** menu → *Install app* / *Add to Home screen* (or the in-app **Install App** button).
* **iPhone / iPad (Safari):** Share → **Add to Home Screen** (the in-app Install button shows these steps).

The PWA only registers its service worker in the production build (`npm run build && npm run preview`).

## Structure
```
src/
  components/      shared UI primitives (ui.tsx), Logo
  layouts/         AppLayout (sidebar, header, drawer, offline banner)
  contexts/        AppContext – single store, localStorage persistence, staff session
  services/demo/   seed.ts (all demo data), repository.ts (business rules), selectors.ts (derived data)
  features/        dashboard, desk-management, students, enrollments, bookings, payments, receipts,
                   id-cards, expenses, reports, staff, activity, settings
  utils/           money/date helpers, desk numbering, PDF/CSV, ID-card canvas renderer
  routes/          route table (lazy-loaded pages)
```

## Key rules implemented
* Desk status is **derived**: maintenance → occupied (active enrollment) → reserved (active booking) → available.
  Counts are always computed, never stored. Morning (6 AM–2 PM) and Evening (2 PM–10 PM) students can share one desk; Full Day blocks both.
* Money is stored as integer **paise**.
* Staff attribution is stored separately on students, enrollments (`createdBy`, `deskAssignedBy`), payments (`collectedBy`),
  expenses (`addedBy`) and in the activity log.
* IDs are generated sequentially and never reused: `STU2026001`, `ENR20260001`, `PAY20260001`, receipts `RCP20260001`.

## Known limitations
* No real authentication, backend or sync – data lives only in this browser (clear site data = reset).
* WhatsApp buttons open `wa.me` with a prefilled message; nothing is sent automatically and PDFs must be attached manually.
* PDFs use the standard Helvetica font, so the rupee sign is printed as "Rs." and Marathi text is embedded as an image.
* The service worker is active in production builds only.

## Deploy (Vercel / Netlify / Cloudflare Pages) and install as an app
1. Push the folder to GitHub, then import it in Vercel. Framework: **Vite**, build `npm run build`, output `dist`. `vercel.json` is already included (SPA rewrite + service-worker headers).
   Note: Vercel Hobby is for non-commercial use; for a paying client use Vercel Pro, or Netlify / Cloudflare Pages (free for commercial use).
2. Open the https:// link. Chrome/Edge show an **Install** icon in the address bar (and an "Install as an app" card on the login page and dashboard). Android Chrome: menu → *Install app*. iPhone Safari: Share → *Add to Home Screen*.
3. Installed app opens in its own window, works offline for the shell, and updates automatically on the next visit.

## Real backend (Supabase)
See [supabase/README.md](supabase/README.md). The app now has **only the real staff login** (no demo login).

### Go-live checklist
1. **Supabase → SQL Editor:** run the whole `supabase/schema.sql` (safe to re-run any time).
2. **Supabase → Authentication → Sign In / Providers → Email:** turn **OFF "Allow new users to sign up"** (staff are created only by the Super Admin from the app).
   Turn "Confirm email" off or leave on – accounts made from the app are already confirmed.
3. **Vercel → Add New Project → import the folder/repo.** Framework *Vite*, build `npm run build`, output `dist`.
   Environment Variables (Production): `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (see `.env.example`). Never add the service_role / secret key.
4. **Supabase → Authentication → URL Configuration:** set *Site URL* to the Vercel address.
5. Open the site → sign in as the Super Admin → **Staff Management → Add Staff** for every person (email + the password you set for them).
6. **Students → Import Excel** to bring in the old students (template is inside the dialog), then enrol them with desks.

### Behaviour
* Every sign-in, sign-out and automatic sign-out is written to **Activity Logs** with the staff name.
* **Automatic sign-out after 15 minutes of no use – computers only.** Phones/tablets (touch devices) stay signed in.
* Students added through Excel are marked *Imported*. They are **not credited to the person who ran the import**; a staff member
  is credited only for the enrolments they make while signed in (the enrolment form shows "Enrolling as <name>").

<!-- Deployed on Vercel from the main branch. -->
