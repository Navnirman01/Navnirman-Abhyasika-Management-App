-- =====================================================================
--  नवनिर्माण अभ्यासिका  —  Shareable ID-card links
--
--  Run this WHOLE file once in:  Supabase Dashboard → SQL Editor → New query → Run
--  Safe to re-run. It changes no student, fee or payment data.
--
--  What it adds
--    • idcard_links        : one secret link per student. Locked – nobody can read it directly.
--    • create_idcard_link(student_id) : staff only. Returns the secret code (same code if asked again).
--    • get_idcard(token)              : used by the student's phone with the secret link;
--                                       returns ONLY that student's ID-card details.
-- =====================================================================

create table if not exists public.idcard_links (
  token       text primary key,
  student_id  text not null unique references public.students(id) on delete cascade,
  created_by  uuid not null references public.staff_profiles(id),
  created_at  timestamptz not null default now()
);
alter table public.idcard_links enable row level security;   -- no policies = nobody can read or write it directly
revoke all on public.idcard_links from anon, authenticated;

create or replace function public.create_idcard_link(p_student_id text) returns text
language plpgsql security definer set search_path = '' as $$
declare t text;
begin
  if not public.is_staff() then raise exception 'You do not have permission for this action.' using errcode = '42501'; end if;
  if not exists (select 1 from public.students where id = p_student_id) then raise exception 'Student not found.'; end if;
  select token into t from public.idcard_links where student_id = p_student_id;
  if t is null then
    t := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
    insert into public.idcard_links (token, student_id, created_by) values (t, p_student_id, auth.uid());
  end if;
  return t;
end $$;

create or replace function public.get_idcard(p_token text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare l record; st record; e record; inst jsonb; adm date;
begin
  select * into l from public.idcard_links where token = p_token;
  if not found then return jsonb_build_object('ok', false); end if;
  select * into st from public.students where id = l.student_id;
  select * into e  from public.enrollments where student_id = st.id and active order by start_date desc limit 1;
  select min(start_date) into adm from public.enrollments where student_id = st.id;
  select institution into inst from public.settings where branch_id = st.branch_id;
  return jsonb_build_object(
    'ok', true, 'institution', inst,
    'student', jsonb_build_object('id', st.id, 'name', st.name, 'mobile', st.mobile, 'photo', coalesce(st.photo, '')),
    'admission', adm,
    'enrollment', case when e.id is null then null else
      jsonb_build_object('desk_id', coalesce(e.desk_id, ''), 'category', e.category, 'slot', e.slot, 'start_date', e.start_date) end);
end $$;

revoke all on function public.create_idcard_link(text), public.get_idcard(text) from public, anon, authenticated;
grant execute on function public.create_idcard_link(text) to authenticated;
grant execute on function public.get_idcard(text) to anon, authenticated;
