-- =====================================================================
--  नवनिर्माण अभ्यासिका  —  Admission form: "Target" + shareable admission-form links
--
--  Run this WHOLE file once in:  Supabase Dashboard → SQL Editor → New query → Run
--  Safe to re-run. It changes no student, fee or payment data.
--
--  What it adds
--    • enrollments.target : the student's aim / target exam (उद्दिष्ट), printed on the admission form.
--    • admission_links    : one secret link per admission form. Locked – nobody can read it directly.
--    • create_admission_link(enrollment_id) : staff only. Returns the secret code (same code if asked again).
--    • get_admission(token)                 : used by the student's phone with the secret link;
--                                             returns ONLY that one admission form's details.
--
--  Run database/receipt-links.sql first if you have not (it is already run in your project).
-- =====================================================================

alter table public.enrollments add column if not exists target text not null default '';

create table if not exists public.admission_links (
  token          text primary key,
  enrollment_id  text not null unique references public.enrollments(id) on delete cascade,
  created_by     uuid not null references public.staff_profiles(id),
  created_at     timestamptz not null default now()
);
alter table public.admission_links enable row level security;   -- no policies = nobody can read or write it directly
revoke all on public.admission_links from anon, authenticated;

create or replace function public.create_admission_link(p_enrollment_id text) returns text
language plpgsql security definer set search_path = '' as $$
declare t text;
begin
  if not public.is_staff() then raise exception 'You do not have permission for this action.' using errcode = '42501'; end if;
  if not exists (select 1 from public.enrollments where id = p_enrollment_id) then raise exception 'Admission not found.'; end if;
  select token into t from public.admission_links where enrollment_id = p_enrollment_id;
  if t is null then
    t := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
    insert into public.admission_links (token, enrollment_id, created_by) values (t, p_enrollment_id, auth.uid());
  end if;
  return t;
end $$;

create or replace function public.get_admission(p_token text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare l record; e record; st record; br record; inst jsonb;
begin
  select * into l from public.admission_links where token = p_token;
  if not found then return jsonb_build_object('ok', false); end if;
  select * into e  from public.enrollments where id = l.enrollment_id;
  select * into st from public.students    where id = e.student_id;
  select * into br from public.branches    where id = st.branch_id;
  select institution into inst from public.settings where branch_id = st.branch_id;
  return jsonb_build_object(
    'ok', true, 'institution', inst, 'branch', jsonb_build_object('key', br.key, 'name', br.name),
    'student', jsonb_build_object('id', st.id, 'name', st.name, 'mobile', st.mobile, 'address', st.address, 'education', st.education),
    'enrollment', jsonb_build_object('id', e.id, 'desk_id', coalesce(e.desk_id, ''), 'category', e.category, 'slot', e.slot,
                                     'start_date', e.start_date, 'valid_till', e.valid_till,
                                     'reg_fee', e.reg_fee, 'deposit', e.deposit, 'target', e.target));
end $$;

revoke all on function public.create_admission_link(text), public.get_admission(text) from public, anon, authenticated;
grant execute on function public.create_admission_link(text) to authenticated;
grant execute on function public.get_admission(text) to anon, authenticated;
