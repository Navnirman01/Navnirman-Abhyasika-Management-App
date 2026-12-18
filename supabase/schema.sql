-- =====================================================================
--  नवनिर्माण अभ्यासिका · Navnirman Abhyasika  —  Supabase backend
--  Run this WHOLE file once in:  Supabase Dashboard → SQL Editor → New query → Run
--  Safe to re-run (idempotent): tables/policies/functions are re-created, data is kept.
--
--  What you get
--    • Tables  : staff_profiles, branches (Shakha), settings, desks, students, enrollments, renewals,
--                payments, reservations, expenses, activity_logs
--    • Security: Row Level Security on every table. Only ACTIVE staff can read/write.
--                Roles: Super Admin / Manager / Staff.  "created_by / collected_by"
--                can never be forged (must equal the logged-in user).
--    • Rules   : desk slot double-booking blocked, desk-in-maintenance blocked,
--                payment can never exceed pending fees, receipt numbers unique,
--                payments & activity logs are append-only (audit trail).
--    • Seed    : default settings + 107 desks (General G001-G050, MPSC M051-M084, Girls F085-F107).
--    • Realtime: changes made by one staff member appear live on other devices.
--  Money is stored in integer paise (₹1 = 100) exactly like the app.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. STAFF PROFILES  (one row per Supabase Auth user)
-- ---------------------------------------------------------------------
create table if not exists public.staff_profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  name        text        not null default '',
  role        text        not null default 'Staff' check (role in ('Super Admin','Manager','Staff')),
  phone       text        not null default '',
  active      boolean     not null default false,
  created_at  timestamptz not null default now()
);

-- Helper functions used by every policy (SECURITY DEFINER so they bypass RLS safely)
create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.staff_profiles where id = auth.uid() and active)
$$;

create or replace function public.staff_role() returns text
language sql stable security definer set search_path = '' as $$
  select role from public.staff_profiles where id = auth.uid() and active
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.staff_role() = 'Super Admin', false)
$$;

create or replace function public.is_manager_up() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.staff_role() in ('Super Admin','Manager'), false)
$$;

revoke all on function public.is_staff(), public.staff_role(), public.is_admin(), public.is_manager_up() from public, anon;
grant execute on function public.is_staff(), public.staff_role(), public.is_admin(), public.is_manager_up() to authenticated;

-- When a user is created in Authentication → Users, create their staff profile.
--   • The VERY FIRST user becomes the active Super Admin.
--   • Everyone after that is created INACTIVE ("pending approval") until the
--     Super Admin approves them from the app (Staff Management → Edit → Active).
--   This means even if public sign-up were left on, strangers get no access.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare first_user boolean;
begin
  select not exists (select 1 from public.staff_profiles) into first_user;
  insert into public.staff_profiles (id, name, role, phone, active)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data->>'name',''), split_part(coalesce(new.email,''), '@', 1)),
    case when first_user then 'Super Admin' else 'Staff' end,
    coalesce(new.raw_user_meta_data->>'phone',''),
    first_user
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Back-fill for users that were created BEFORE this script ran (oldest = Super Admin)
insert into public.staff_profiles (id, name, role, active)
select u.id,
       coalesce(nullif(u.raw_user_meta_data->>'name',''), split_part(coalesce(u.email,''), '@', 1)),
       case when rn = 1 and not exists (select 1 from public.staff_profiles) then 'Super Admin' else 'Staff' end,
       (rn = 1 and not exists (select 1 from public.staff_profiles))
from (select id, raw_user_meta_data, email, row_number() over (order by created_at) rn from auth.users) u
where not exists (select 1 from public.staff_profiles p where p.id = u.id);

-- ---------------------------------------------------------------------
-- 2. SETTINGS (single row) and DESKS
-- ---------------------------------------------------------------------
-- SHAKHA (branches). Every business table below carries a branch_id, so each Shakha
-- has its own completely separate students, payments, expenses, logs, desks and settings.
-- The original branch ("Shakha 2") has key '' ; other branches get a key like 'b1a2b3c4'
-- and their record ids are stored as '<key>:<id>' (the app hides this prefix).
create table if not exists public.branches (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (length(trim(name)) >= 2),
  key        text not null default '' unique,
  layout     text not null default 'grid' check (layout in ('plan107','grid')),
  created_at timestamptz not null default now()
);
insert into public.branches (name, key, layout)
select 'Shakha 2', '', 'plan107' where not exists (select 1 from public.branches where key = '');

create table if not exists public.settings (
  branch_id      uuid primary key references public.branches(id) on delete cascade,
  institution    jsonb not null,
  desks          jsonb not null,           -- {general, mpsc, girls, sections}
  plans          jsonb not null,           -- [{id,name,months,price(paise)}]
  receipt_prefix text  not null default 'RCP'
);
alter table public.settings add column if not exists fees jsonb;   -- editable fee table (database/fee-settings.sql)

-- Upgrade an older single-branch database (settings used to be one row with id = 1)
do $$
begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'settings' and column_name = 'id') then
    alter table public.settings add column if not exists branch_id uuid references public.branches(id) on delete cascade;
    update public.settings set branch_id = (select id from public.branches where key = '') where branch_id is null;
    alter table public.settings drop constraint if exists settings_pkey;
    alter table public.settings drop column id;
    alter table public.settings alter column branch_id set not null;
    alter table public.settings add primary key (branch_id);
  end if;
end $$;

create table if not exists public.desks (
  id          text primary key,            -- G001, M012, F050 …
  category    text not null check (category in ('general','mpsc','girls')),
  number      int  not null check (number > 0),
  section     text not null default 'A',
  maintenance boolean not null default false,
  unique (category, number)
);

-- ---------------------------------------------------------------------
-- 3. STUDENTS, ENROLLMENTS, RENEWALS
-- ---------------------------------------------------------------------
create table if not exists public.students (
  id          text primary key,            -- STU2026001 …
  name        text not null check (length(trim(name)) >= 2),
  father      text not null default '',
  mother      text not null default '',
  mobile      text not null default '',
  alt_mobile  text not null default '',
  email       text not null default '',
  address     text not null default '',
  dob         date,
  photo       text not null default '',    -- small compressed data-URL
  gender      text not null default 'M' check (gender in ('M','F')),
  education   text not null default '',
  aadhaar     text not null default '' check (aadhaar = '' or aadhaar ~ '^[0-9]{12}$'),
  active      boolean not null default true,
  created_by  uuid not null references public.staff_profiles(id),
  created_at  timestamptz not null default now()
);
-- rows added by the Excel import are marked, so they are not credited to the person who ran the import
alter table public.students add column if not exists imported boolean not null default false;
-- cancelled admissions (active = false): when it was cancelled, the refund note, and a free remark
alter table public.students add column if not exists cancelled_on date;
alter table public.students add column if not exists refund text not null default '';
alter table public.students add column if not exists remark text not null default '';
create index if not exists students_mobile_idx on public.students (mobile);
create index if not exists students_name_idx   on public.students (lower(name));

create table if not exists public.enrollments (
  id               text primary key,
  student_id       text not null references public.students(id) on delete restrict,
  desk_id          text not null references public.desks(id)    on delete restrict,
  category         text not null check (category in ('general','mpsc','girls')),
  slot             text not null check (slot in ('morning','evening','full')),
  plan_id          text not null default '',
  total_fees       bigint not null default 0 check (total_fees >= 0),
  start_date       date not null,
  valid_till       date not null,
  active           boolean not null default true,
  ended_at         text,
  release_reason   text,
  released_by      uuid references public.staff_profiles(id),
  notes            text not null default '',
  created_by       uuid not null references public.staff_profiles(id),
  created_at       timestamptz not null default now(),
  desk_assigned_by uuid not null references public.staff_profiles(id),
  check (valid_till >= start_date)
);
-- rows migrated from the old records are marked, so they are not credited to any staff member
alter table public.enrollments add column if not exists imported boolean not null default false;
-- Registration fee + deposit taken at admission (paise); a student admitted without a desk has desk_id = null
alter table public.enrollments add column if not exists reg_fee bigint not null default 0;
alter table public.enrollments add column if not exists deposit bigint not null default 0;
alter table public.enrollments alter column desk_id drop not null;
-- Student's aim / target exam (printed on the admission form); see database/admission-links.sql for the shareable form links
alter table public.enrollments add column if not exists target text not null default '';
create index if not exists enrollments_student_idx on public.enrollments (student_id);
create index if not exists enrollments_desk_idx    on public.enrollments (desk_id) where active;

create table if not exists public.renewals (
  id            text primary key,
  enrollment_id text not null references public.enrollments(id) on delete cascade,
  renewed_on    date not null,
  plan_id       text not null default '',
  from_date     date not null,
  to_date       date not null,
  fees          bigint not null default 0 check (fees >= 0),
  by_staff      uuid not null references public.staff_profiles(id)
);
create index if not exists renewals_enrollment_idx on public.renewals (enrollment_id);

-- ---------------------------------------------------------------------
-- 4. PAYMENTS, RESERVATIONS, EXPENSES, ACTIVITY LOG
-- ---------------------------------------------------------------------
create table if not exists public.payments (
  id            text primary key,
  receipt_no    text not null unique,
  student_id    text not null references public.students(id)    on delete restrict,
  enrollment_id text not null references public.enrollments(id) on delete restrict,
  amount        bigint not null check (amount > 0),
  pay_date      date not null,
  method        text not null check (method in ('Cash','UPI','Bank Transfer','Card','Other')),
  reference     text not null default '',
  fee_month     text not null default '',
  notes         text not null default '',
  collected_by  uuid not null references public.staff_profiles(id),
  created_at    timestamptz not null default now(),
  period_label  text,
  kind          text check (kind is null or kind in ('admission','renewal','instalment'))
);
create index if not exists payments_student_idx    on public.payments (student_id);
create index if not exists payments_enrollment_idx on public.payments (enrollment_id);
create index if not exists payments_date_idx       on public.payments (pay_date);

create table if not exists public.reservations (
  id          text primary key,
  desk_id     text references public.desks(id) on delete restrict,
  name        text not null,
  mobile      text not null default '',
  until_date  date not null,
  note        text not null default '',
  status      text not null default 'active' check (status in ('active','cancelled','converted')),
  created_by  uuid not null references public.staff_profiles(id),
  created_at  timestamptz not null default now()
);

-- Enquiries: desk is optional on reservations (for databases created earlier)
alter table public.reservations alter column desk_id drop not null;

create table if not exists public.expenses (
  id          text primary key,
  category    text not null check (category in ('Rent','Electricity','Internet','Maintenance','Furniture','Cleaning','Other')),
  amount      bigint not null check (amount > 0),
  exp_date    date not null,
  description text not null default '',
  method      text not null check (method in ('Cash','UPI','Bank Transfer','Card','Other')),
  added_by    uuid not null references public.staff_profiles(id)
);
create index if not exists expenses_date_idx on public.expenses (exp_date);

create table if not exists public.activity_logs (
  id          text primary key,
  staff_id    uuid not null references public.staff_profiles(id),
  action      text not null,
  student_id  text,
  description text not null default '',
  logged_at   timestamptz not null default now()
);
create index if not exists logs_at_idx on public.activity_logs (logged_at desc);

-- 4b. Attach every business table to a Shakha (existing rows go to the original branch)
do $$
declare t text; b uuid;
begin
  select id into b from public.branches where key = '';
  foreach t in array array['desks','students','enrollments','renewals','payments','reservations','expenses','activity_logs'] loop
    execute format('alter table public.%I add column if not exists branch_id uuid references public.branches(id) on delete restrict', t);
    execute format('update public.%I set branch_id = $1 where branch_id is null', t) using b;
    execute format('alter table public.%I alter column branch_id set not null', t);
    execute format('create index if not exists %I on public.%I (branch_id)', t || '_branch_idx', t);
  end loop;
end $$;
alter table public.desks drop constraint if exists desks_category_number_key;
create unique index if not exists desks_branch_cat_num_idx on public.desks (branch_id, category, number);

-- Super Admin adds a new Shakha: creates the branch, its settings and its desks in one go.
create or replace function public.create_branch(p_name text, p_general int, p_mpsc int, p_girls int)
returns uuid language plpgsql security definer set search_path = '' as $$
declare bid uuid; k text; v_inst jsonb; v_plans jsonb; v_prefix text; nm text := trim(coalesce(p_name, ''));
begin
  if not public.is_admin() then raise exception 'Only the Super Admin can add a Shakha.'; end if;
  if length(nm) < 2 then raise exception 'Enter the Shakha name.'; end if;
  if exists (select 1 from public.branches where lower(name) = lower(nm)) then raise exception 'A Shakha named "%" already exists.', nm; end if;
  if least(p_general, p_mpsc, p_girls) < 0 or greatest(p_general, p_mpsc, p_girls) > 500 or p_general + p_mpsc + p_girls < 1 then
    raise exception 'Desk counts must be between 0 and 500 (at least one desk).';
  end if;
  k := 'b' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);
  insert into public.branches (name, key, layout) values (nm, k, 'grid') returning id into bid;
  select s.institution, s.plans, s.receipt_prefix into v_inst, v_plans, v_prefix
    from public.settings s join public.branches b on b.id = s.branch_id where b.key = '';
  insert into public.settings (branch_id, institution, desks, plans, receipt_prefix) values (
    bid,
    coalesce(v_inst, '{"name":"Navnirman Abhyasika","nameMr":"नवनिर्माण अभ्यासिका","tagline":"Study • Learn • Grow","address":"","phone":"","email":""}'::jsonb),
    jsonb_build_object('general', p_general, 'mpsc', p_mpsc, 'girls', p_girls, 'sections', 1),
    coalesce(v_plans, '[{"id":"p1","name":"1 Month","months":1,"price":80000},{"id":"p3","name":"3 Months","months":3,"price":220000},{"id":"p6","name":"6 Months","months":6,"price":420000},{"id":"p12","name":"12 Months","months":12,"price":800000}]'::jsonb),
    coalesce(v_prefix, 'RCP'));
  insert into public.desks (id, category, number, section, maintenance, branch_id)
  select k || ':' || v.prefix || lpad((v.base + n)::text, 3, '0'), v.cat, n, 'A', false, bid
  from (values ('general','G',p_general,0), ('mpsc','M',p_mpsc,50), ('girls','F',p_girls,84)) as v(cat, prefix, cnt, base),
       generate_series(1, v.cnt) as n;
  return bid;
end $$;
revoke all on function public.create_branch(text, int, int, int) from public, anon;
grant execute on function public.create_branch(text, int, int, int) to authenticated;

-- Super Admin creates a staff login (email + password) directly from the app (Staff Management → Add Staff).
-- Works by writing the user into Supabase Auth exactly like the dashboard does. The new person can sign in at once.
create or replace function public.admin_create_staff(p_email text, p_password text, p_name text, p_role text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare uid uuid := gen_random_uuid(); em text := lower(trim(coalesce(p_email, ''))); nm text := trim(coalesce(p_name, ''));
begin
  if not public.is_admin() then raise exception 'Only the Super Admin can add staff.'; end if;
  if em !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Enter a valid email address.'; end if;
  if length(coalesce(p_password, '')) < 6 then raise exception 'Password must be at least 6 characters.'; end if;
  if length(nm) < 2 then raise exception 'Enter the staff member''s name.'; end if;
  if p_role not in ('Super Admin','Manager','Staff') then raise exception 'Invalid role.'; end if;
  if exists (select 1 from auth.users where lower(email) = em) then raise exception 'This email already has an account.'; end if;
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                          raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                          confirmation_token, email_change, email_change_token_new, recovery_token)
  values ('00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', em,
          extensions.crypt(p_password, extensions.gen_salt('bf')), now(),
          '{"provider":"email","providers":["email"]}'::jsonb, jsonb_build_object('name', nm), now(), now(), '', '', '', '');
  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), uid, uid::text, jsonb_build_object('sub', uid::text, 'email', em, 'email_verified', true), 'email', now(), now(), now());
  -- the on_auth_user_created trigger made a pending profile; activate it with the chosen name + role
  update public.staff_profiles set name = nm, role = p_role, active = true where id = uid;
  return uid;
end $$;
revoke all on function public.admin_create_staff(text, text, text, text) from public, anon;
grant execute on function public.admin_create_staff(text, text, text, text) to authenticated;

-- Super Admin sets a new password for a staff member (e.g. when they forget it).
create or replace function public.admin_set_staff_password(p_id uuid, p_password text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_sid uuid := nullif(auth.jwt() ->> 'session_id', '')::uuid;
begin
  if not public.is_admin() then raise exception 'Only the Super Admin can change passwords.'; end if;
  if length(coalesce(p_password, '')) < 6 then raise exception 'Password must be at least 6 characters.'; end if;
  update auth.users set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf')), updated_at = now() where id = p_id;
  if not found then raise exception 'User not found.'; end if;
  -- sign that person out everywhere (every device/browser); the admin's own current session is kept
  delete from auth.sessions where user_id = p_id and (p_id is distinct from auth.uid() or id is distinct from v_sid);
end $$;
revoke all on function public.admin_set_staff_password(uuid, text) from public, anon;
grant execute on function public.admin_set_staff_password(uuid, text) to authenticated;

-- ---------------------------------------------------------------------
-- 5. BUSINESS-RULE TRIGGERS (enforced in the database, not just the app)
-- ---------------------------------------------------------------------

-- 5a. Some columns can never be changed after creation (no forging authorship)
create or replace function public.protect_immutable() returns trigger
language plpgsql as $$
declare c text;
begin
  foreach c in array tg_argv loop
    if to_jsonb(new)->>c is distinct from to_jsonb(old)->>c then
      raise exception 'Column "%" cannot be changed.', c;
    end if;
  end loop;
  return new;
end $$;

drop trigger if exists trg_students_immutable on public.students;
create trigger trg_students_immutable before update on public.students
  for each row execute function public.protect_immutable('id','created_by','created_at');
drop trigger if exists trg_enrollments_immutable on public.enrollments;
create trigger trg_enrollments_immutable before update on public.enrollments
  for each row execute function public.protect_immutable('id','student_id','created_by','created_at');
drop trigger if exists trg_payments_immutable on public.payments;
create trigger trg_payments_immutable before update on public.payments
  for each row execute function public.protect_immutable('id','receipt_no','student_id','enrollment_id','collected_by','created_at');
drop trigger if exists trg_reservations_immutable on public.reservations;
create trigger trg_reservations_immutable before update on public.reservations
  for each row execute function public.protect_immutable('id','created_by','created_at');

-- 5b. Desk can't be double-booked / assigned while under maintenance
create or replace function public.check_enrollment() returns trigger
language plpgsql as $$
begin
  if new.active then
    if exists (select 1 from public.enrollments e
               where e.desk_id = new.desk_id and e.active and e.id <> new.id
                 and (e.slot = 'full' or new.slot = 'full' or e.slot = new.slot)) then
      raise exception 'Desk % is already assigned for this time slot.', new.desk_id;
    end if;
    if (tg_op = 'INSERT' or old.desk_id is distinct from new.desk_id or not old.active)
       and exists (select 1 from public.desks d where d.id = new.desk_id and d.maintenance) then
      raise exception 'Desk % is under maintenance.', new.desk_id;
    end if;
  end if;
  return new;
end $$;

drop trigger if exists trg_check_enrollment on public.enrollments;
create trigger trg_check_enrollment before insert or update on public.enrollments
  for each row execute function public.check_enrollment();

-- 5c. A payment can never exceed the pending fees of its enrollment
create or replace function public.check_payment() returns trigger
language plpgsql as $$
declare total bigint; paid bigint; stud text;
begin
  select total_fees, student_id into total, stud
    from public.enrollments where id = new.enrollment_id for update;
  if total is null then raise exception 'Enrollment not found.'; end if;
  if stud <> new.student_id then raise exception 'Payment student does not match the enrollment.'; end if;
  select coalesce(sum(amount), 0) into paid from public.payments where enrollment_id = new.enrollment_id;
  if paid + new.amount > total then
    raise exception 'Payment of Rs. % exceeds the pending amount of Rs. %.',
      round(new.amount / 100.0, 2), round((total - paid) / 100.0, 2);
  end if;
  return new;
end $$;

drop trigger if exists trg_check_payment on public.payments;
create trigger trg_check_payment before insert on public.payments
  for each row execute function public.check_payment();

-- 5d. Only the Super Admin may change a staff member's role / active flag,
--     and the last active Super Admin can never be removed.
create or replace function public.check_staff_update() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'Only the Super Admin can edit staff profiles.';
  end if;
  if old.role = 'Super Admin' and old.active and (new.role <> 'Super Admin' or not new.active)
     and (select count(*) from public.staff_profiles where role = 'Super Admin' and active) <= 1 then
    raise exception 'At least one active Super Admin is required.';
  end if;
  return new;
end $$;

drop trigger if exists trg_check_staff_update on public.staff_profiles;
create trigger trg_check_staff_update before update on public.staff_profiles
  for each row execute function public.check_staff_update();

-- ---------------------------------------------------------------------
-- 6. ROW LEVEL SECURITY
-- ---------------------------------------------------------------------
alter table public.staff_profiles enable row level security;
alter table public.branches       enable row level security;
alter table public.settings       enable row level security;
alter table public.desks          enable row level security;
alter table public.students       enable row level security;
alter table public.enrollments    enable row level security;
alter table public.renewals       enable row level security;
alter table public.payments       enable row level security;
alter table public.reservations   enable row level security;
alter table public.expenses       enable row level security;
alter table public.activity_logs  enable row level security;

-- Nothing is reachable without logging in
revoke all on all tables in schema public from anon;
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;

-- staff_profiles: staff see active colleagues + themselves; Super Admin sees (and edits) everyone
drop policy if exists staff_select on public.staff_profiles;
create policy staff_select on public.staff_profiles for select to authenticated
  using (id = auth.uid() or (public.is_staff() and active) or public.is_admin());
drop policy if exists staff_update on public.staff_profiles;
create policy staff_update on public.staff_profiles for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- branches (Shakha): staff read; only the Super Admin renames. New ones are created via create_branch().
drop policy if exists branches_select on public.branches;
create policy branches_select on public.branches for select to authenticated using (public.is_staff());
drop policy if exists branches_update on public.branches;
create policy branches_update on public.branches for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- settings: everyone (active staff) reads; Manager+ edits
drop policy if exists settings_select on public.settings;
create policy settings_select on public.settings for select to authenticated using (public.is_staff());
drop policy if exists settings_update on public.settings;
create policy settings_update on public.settings for update to authenticated
  using (public.is_manager_up()) with check (public.is_manager_up());

-- desks: all staff read + toggle maintenance; Manager+ add/remove desks
drop policy if exists desks_select on public.desks;
create policy desks_select on public.desks for select to authenticated using (public.is_staff());
drop policy if exists desks_update on public.desks;
create policy desks_update on public.desks for update to authenticated
  using (public.is_staff()) with check (public.is_staff());
drop policy if exists desks_insert on public.desks;
create policy desks_insert on public.desks for insert to authenticated with check (public.is_manager_up());
drop policy if exists desks_delete on public.desks;
create policy desks_delete on public.desks for delete to authenticated using (public.is_manager_up());

-- students
drop policy if exists students_select on public.students;
create policy students_select on public.students for select to authenticated using (public.is_staff());
drop policy if exists students_insert on public.students;
create policy students_insert on public.students for insert to authenticated
  with check (public.is_staff() and created_by = auth.uid());
drop policy if exists students_update on public.students;
create policy students_update on public.students for update to authenticated
  using (public.is_staff()) with check (public.is_staff());
drop policy if exists students_delete on public.students;
create policy students_delete on public.students for delete to authenticated using (public.is_admin());

-- enrollments
drop policy if exists enrollments_select on public.enrollments;
create policy enrollments_select on public.enrollments for select to authenticated using (public.is_staff());
drop policy if exists enrollments_insert on public.enrollments;
create policy enrollments_insert on public.enrollments for insert to authenticated
  with check (public.is_staff() and created_by = auth.uid());
drop policy if exists enrollments_update on public.enrollments;
create policy enrollments_update on public.enrollments for update to authenticated
  using (public.is_staff()) with check (public.is_staff());
drop policy if exists enrollments_delete on public.enrollments;
create policy enrollments_delete on public.enrollments for delete to authenticated using (public.is_admin());

-- renewals (append-only for staff)
drop policy if exists renewals_select on public.renewals;
create policy renewals_select on public.renewals for select to authenticated using (public.is_staff());
drop policy if exists renewals_insert on public.renewals;
create policy renewals_insert on public.renewals for insert to authenticated
  with check (public.is_staff() and by_staff = auth.uid());
drop policy if exists renewals_update on public.renewals;
create policy renewals_update on public.renewals for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- payments: append-only audit trail (only Super Admin can correct a row)
drop policy if exists payments_select on public.payments;
create policy payments_select on public.payments for select to authenticated using (public.is_staff());
drop policy if exists payments_insert on public.payments;
create policy payments_insert on public.payments for insert to authenticated
  with check (public.is_staff() and collected_by = auth.uid());
drop policy if exists payments_update on public.payments;
create policy payments_update on public.payments for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- reservations
drop policy if exists reservations_select on public.reservations;
create policy reservations_select on public.reservations for select to authenticated using (public.is_staff());
drop policy if exists reservations_insert on public.reservations;
create policy reservations_insert on public.reservations for insert to authenticated
  with check (public.is_staff() and created_by = auth.uid());
drop policy if exists reservations_update on public.reservations;
create policy reservations_update on public.reservations for update to authenticated
  using (public.is_staff()) with check (public.is_staff());

-- expenses: staff add/edit, Manager+ delete
drop policy if exists expenses_select on public.expenses;
create policy expenses_select on public.expenses for select to authenticated using (public.is_staff());
drop policy if exists expenses_insert on public.expenses;
create policy expenses_insert on public.expenses for insert to authenticated
  with check (public.is_staff() and added_by = auth.uid());
drop policy if exists expenses_update on public.expenses;
create policy expenses_update on public.expenses for update to authenticated
  using (public.is_staff()) with check (public.is_staff());
drop policy if exists expenses_delete on public.expenses;
create policy expenses_delete on public.expenses for delete to authenticated using (public.is_manager_up());

-- activity log: insert-only, readable by staff
drop policy if exists logs_select on public.activity_logs;
create policy logs_select on public.activity_logs for select to authenticated using (public.is_staff());
drop policy if exists logs_insert on public.activity_logs;
create policy logs_insert on public.activity_logs for insert to authenticated
  with check (public.is_staff() and staff_id = auth.uid());

-- ---------------------------------------------------------------------
-- 7. REALTIME (live updates between staff devices)
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['staff_profiles','branches','settings','desks','students','enrollments','renewals','payments','reservations','expenses','activity_logs'] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null;
             when undefined_object then null;
    end;
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- 8. SEED DATA  (settings + 107 desks). Existing rows are left untouched.
-- ---------------------------------------------------------------------
insert into public.settings (branch_id, institution, desks, plans, receipt_prefix)
select b.id,
  '{"name":"Navnirman Abhyasika","nameMr":"नवनिर्माण अभ्यासिका","tagline":"Study • Learn • Grow","address":"2nd Floor, Shivaji Chowk, Karve Road, Pune – 411004, Maharashtra","phone":"+91 98765 43210","email":"info@navnirman-abhyasika.demo"}'::jsonb,
  '{"general":50,"mpsc":34,"girls":23,"sections":1}'::jsonb,
  '[{"id":"p1","name":"1 Month","months":1,"price":80000},{"id":"p3","name":"3 Months","months":3,"price":220000},{"id":"p6","name":"6 Months","months":6,"price":420000},{"id":"p12","name":"12 Months","months":12,"price":800000}]'::jsonb,
  'RCP'
from public.branches b where b.key = ''
on conflict (branch_id) do nothing;

-- Shakha 2 desks (only if this branch has none yet): General G001-G050, MPSC M051-M084, Girls F085-F107
insert into public.desks (id, category, number, section, maintenance, branch_id)
select v.prefix || lpad((v.base + n)::text, 3, '0'), v.cat, n, 'A', false, b.id
from public.branches b,
     (values ('general','G',50,0), ('mpsc','M',34,50), ('girls','F',23,84)) as v(cat, prefix, cnt, base),
     generate_series(1, v.cnt) as n
where b.key = '' and not exists (select 1 from public.desks d where d.branch_id = b.id)
on conflict (id) do nothing;

-- ---------------------------------------------------------------------
-- 9. STUDENT PHOTO UPLOAD BY QR CODE (short-lived single-use link, small files in Storage)
-- ---------------------------------------------------------------------
create table if not exists public.photo_links (
  token       text primary key,
  student_id  text not null references public.students(id) on delete cascade,
  created_by  uuid not null references public.staff_profiles(id),
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null,
  used_at     timestamptz
);
alter table public.photo_links enable row level security;     -- no policies = nobody can read or write it directly
revoke all on public.photo_links from anon, authenticated;

-- true while the link is valid (not used, not expired)
create or replace function public.photo_token_ok(p_token text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.photo_links where token = p_token and used_at is null and expires_at > now())
$$;

-- staff: make a new link for one student (older unused links of that student stop working)
create or replace function public.create_photo_link(p_student_id text) returns text
language plpgsql security definer set search_path = '' as $$
declare t text;
begin
  if not public.is_staff() then raise exception 'You do not have permission for this action.' using errcode = '42501'; end if;
  if not exists (select 1 from public.students where id = p_student_id) then raise exception 'Student not found.'; end if;
  delete from public.photo_links where created_at < now() - interval '2 days';
  update public.photo_links set expires_at = now() where student_id = p_student_id and used_at is null and expires_at > now();
  t := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into public.photo_links (token, student_id, created_by, expires_at) values (t, p_student_id, auth.uid(), now() + interval '30 minutes');
  return t;
end $$;

-- phone: what to show on the upload page (only the student's name, never anything else)
create or replace function public.photo_link_info(p_token text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare l record; nm text;
begin
  select * into l from public.photo_links where token = p_token;
  if not found then return jsonb_build_object('ok', false, 'reason', 'invalid'); end if;
  if l.used_at is not null then return jsonb_build_object('ok', false, 'reason', 'used'); end if;
  if l.expires_at <= now() then return jsonb_build_object('ok', false, 'reason', 'expired'); end if;
  select name into nm from public.students where id = l.student_id;
  return jsonb_build_object('ok', true, 'name', nm, 'seconds_left', greatest(0, extract(epoch from (l.expires_at - now()))::int));
end $$;

-- phone: after the file has been uploaded to  <token>/<file>.jpg  attach it to the student and close the link
create or replace function public.submit_student_photo(p_token text, p_path text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare l record; st record;
begin
  select * into l from public.photo_links where token = p_token for update;
  if not found or l.used_at is not null or l.expires_at <= now() then raise exception 'This link has expired or was already used.'; end if;
  if p_path is null or left(p_path, length(p_token) + 1) <> p_token || '/' then raise exception 'Invalid photo.'; end if;
  if not exists (select 1 from storage.objects where bucket_id = 'student-photos' and name = p_path) then raise exception 'The photo was not received. Please try again.'; end if;
  select * into st from public.students where id = l.student_id;
  update public.students set photo = 'sp:' || p_path where id = l.student_id;
  update public.photo_links set used_at = now() where token = p_token;
  insert into public.activity_logs (id, staff_id, action, student_id, description, branch_id)
  values ('LOGQR' || replace(gen_random_uuid()::text, '-', ''), l.created_by, 'Photo Uploaded', l.student_id, 'Photo uploaded through the QR code for ' || st.name, st.branch_id);
  return true;
end $$;

revoke all on function public.photo_token_ok(text), public.create_photo_link(text), public.photo_link_info(text), public.submit_student_photo(text, text) from public, anon, authenticated;
grant execute on function public.photo_token_ok(text), public.photo_link_info(text), public.submit_student_photo(text, text) to anon, authenticated;
grant execute on function public.create_photo_link(text) to authenticated;

-- ---- Storage bucket for the small photo files ----
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('student-photos', 'student-photos', true, 51200, array['image/jpeg'])
on conflict (id) do update set public = true, file_size_limit = 51200, allowed_mime_types = array['image/jpeg'];

drop policy if exists photos_staff_insert on storage.objects;
create policy photos_staff_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'student-photos' and public.is_staff());

drop policy if exists photos_link_insert on storage.objects;
create policy photos_link_insert on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'student-photos' and public.photo_token_ok((storage.foldername(name))[1]));

-- =====================================================================
--  DONE.  Next:  Authentication → Users → "Add user" (email + password, tick
--  "Auto Confirm User"). The first user becomes Super Admin automatically.
--  Also turn OFF  Authentication → Sign In / Providers → "Allow new users to sign up".
-- =====================================================================

-- ---------------------------------------------------------------------
-- 10. SOFT DELETE (students / enrollments) — payments and receipts are always kept
-- ---------------------------------------------------------------------
alter table public.students    add column if not exists deleted boolean not null default false;
alter table public.enrollments add column if not exists deleted boolean not null default false;

-- only the Super Admin may delete (enforced in the database too, not just in the app)
create or replace function public.guard_soft_delete() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.deleted is true and old.deleted is not true and not public.is_admin() then
    raise exception 'Only the Super Admin can delete records.';
  end if;
  return new;
end $$;
drop trigger if exists trg_guard_soft_delete on public.students;
create trigger trg_guard_soft_delete before update on public.students for each row execute function public.guard_soft_delete();
drop trigger if exists trg_guard_soft_delete on public.enrollments;
create trigger trg_guard_soft_delete before update on public.enrollments for each row execute function public.guard_soft_delete();
