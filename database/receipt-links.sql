-- =====================================================================
--  नवनिर्माण अभ्यासिका  —  Shareable receipt links (for WhatsApp messages)
--
--  Run this WHOLE file once in:  Supabase Dashboard → SQL Editor → New query → Run
--  Safe to re-run. It changes no student, fee or payment data.
--
--  What it adds
--    • receipt_links    : one secret link per receipt. Locked – nobody can read it directly.
--    • create_receipt_link(payment_id) : staff only. Returns the secret code (same code if asked again).
--    • get_receipt(token)              : used by the student's phone with the secret link;
--                                        returns ONLY that one receipt's details.
-- =====================================================================

create table if not exists public.receipt_links (
  token       text primary key,
  payment_id  text not null unique references public.payments(id) on delete cascade,
  created_by  uuid not null references public.staff_profiles(id),
  created_at  timestamptz not null default now()
);
alter table public.receipt_links enable row level security;   -- no policies = nobody can read or write it directly
revoke all on public.receipt_links from anon, authenticated;

create or replace function public.create_receipt_link(p_payment_id text) returns text
language plpgsql security definer set search_path = '' as $$
declare t text;
begin
  if not public.is_staff() then raise exception 'You do not have permission for this action.' using errcode = '42501'; end if;
  if not exists (select 1 from public.payments where id = p_payment_id) then raise exception 'Receipt not found.'; end if;
  select token into t from public.receipt_links where payment_id = p_payment_id;
  if t is null then
    t := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
    insert into public.receipt_links (token, payment_id, created_by) values (t, p_payment_id, auth.uid());
  end if;
  return t;
end $$;

create or replace function public.get_receipt(p_token text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare l record; p record; e record; st record; inst jsonb; collector text; prior bigint;
begin
  select * into l from public.receipt_links where token = p_token;
  if not found then return jsonb_build_object('ok', false); end if;
  select * into p  from public.payments    where id = l.payment_id;
  select * into e  from public.enrollments where id = p.enrollment_id;
  select * into st from public.students    where id = p.student_id;
  select institution into inst from public.settings where branch_id = st.branch_id;
  select name into collector from public.staff_profiles where id = p.collected_by;
  select coalesce(sum(x.amount), 0) into prior from public.payments x
   where x.enrollment_id = p.enrollment_id and (x.created_at < p.created_at or (x.created_at = p.created_at and x.id < p.id));
  return jsonb_build_object(
    'ok', true, 'institution', inst, 'collector', coalesce(collector, ''),
    'payment', jsonb_build_object('receipt_no', p.receipt_no, 'date', p.pay_date, 'period', p.period_label, 'fee_month', p.fee_month,
                                  'method', p.method, 'ref', p.reference, 'amount', p.amount, 'kind', p.kind, 'created_at', p.created_at),
    'student', jsonb_build_object('id', st.id, 'name', st.name, 'mobile', st.mobile),
    'enrollment', jsonb_build_object('desk_id', coalesce(e.desk_id, ''), 'category', e.category, 'slot', e.slot, 'valid_till', e.valid_till,
                                     'reg_fee', e.reg_fee, 'deposit', e.deposit, 'imported', e.imported),
    'total', coalesce(e.total_fees, 0), 'previous', prior,
    'balance', greatest(0, coalesce(e.total_fees, 0) - prior - p.amount));
end $$;

revoke all on function public.create_receipt_link(text), public.get_receipt(text) from public, anon, authenticated;
grant execute on function public.create_receipt_link(text) to authenticated;
grant execute on function public.get_receipt(text) to anon, authenticated;
