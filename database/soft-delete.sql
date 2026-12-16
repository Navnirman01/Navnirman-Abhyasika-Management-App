-- Run once in Supabase → SQL Editor. Safe to run again.
-- "Delete" for students and enrollments hides them everywhere in the app but KEEPS every payment / receipt.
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
