-- =====================================================================
--  नवनिर्माण अभ्यासिका  —  Student photo upload through a QR code
--
--  Run this WHOLE file once in:  Supabase Dashboard → SQL Editor → New query → Run
--  Safe to re-run. It changes no student, fee or payment data.
--
--  What it adds
--    • photo_links  : a short-lived (30 min), single-use link per student. Locked – nobody can read it directly.
--    • Functions    : create_photo_link (staff only), photo_link_info and submit_student_photo (used by the
--                     student's phone with the secret link; they can change only that one student's photo).
--    • Storage      : bucket "student-photos" (public read, max 50 KB per file, JPEG only) so photos
--                     are kept as small files and do not slow the app or use up the free quota.
-- =====================================================================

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
