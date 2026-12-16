-- ============================================================
--  Enquiries: save details of a person who will take admission later,
--  with or without holding a desk.   Safe to run more than once.
--  Changes only the structure of the "reservations" table
--  (desk becomes optional). No student/fee/payment data is touched.
-- ============================================================
alter table public.reservations alter column desk_id drop not null;
