-- Run once in Supabase → SQL Editor.
-- When the Super Admin changes a password, that person is signed out on every device.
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
