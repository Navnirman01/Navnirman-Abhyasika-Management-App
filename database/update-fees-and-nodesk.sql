-- ============================================================================
-- Navnirman Abhyasika - registration/deposit + "Without desk" students for the already-imported data
--   * the 107 students on desks get registration 100 + deposit 200 recorded (nothing pending - the app starts on 1 Jan 2027)
--   * the 35 waiting + night students are admitted WITHOUT a desk at 500 a month (night students on the Night shift)
-- Run AFTER supabase/schema.sql and AFTER import-navnirman.sql.   Supabase > SQL Editor > paste > Run.
-- Safe to run once; if the waiting-student enrollments already exist it stops and changes nothing.
-- Contains no names or phone numbers (only student / enrollment ids).
-- ============================================================================
begin;
alter table public.enrollments add column if not exists reg_fee bigint not null default 0;
alter table public.enrollments add column if not exists deposit bigint not null default 0;
alter table public.enrollments alter column desk_id drop not null;

create temp table _w (id text, student_id text, start_date date, valid_till date, created_at timestamptz, slot text, notes text) on commit drop;
insert into _w values
('ENR20260108','STU2025108','2025-11-18','2026-12-31','2025-11-18T04:30:00.000Z','evening','Night shift student, no desk. Registration 100 + deposit 200 assumed paid earlier; 500 a month until a desk is assigned.'),
('ENR20260109','STU2026019','2026-01-15','2026-12-31','2026-01-15T04:30:00.000Z','morning','Admitted without a desk (waiting list). Registration 100 + deposit 200 assumed paid earlier; 500 a month until a desk is assigned.'),
('ENR20260110','STU2026030','2026-08-18','2026-12-31','2026-08-18T04:30:00.000Z','morning','Admitted without a desk (waiting list). Registration 100 + deposit 200 assumed paid earlier; 500 a month until a desk is assigned.'),
('ENR20260111','STU2026064','2026-12-02','2026-12-31','2026-12-02T04:30:00.000Z','morning','Admitted without a desk (waiting list). Registration 100 + deposit 200 assumed paid earlier; 500 a month until a desk is assigned.'),
('ENR20260112','STU2026065','2026-12-02','2026-12-31','2026-12-02T04:30:00.000Z','morning','Admitted without a desk (waiting list). Registration 100 + deposit 200 assumed paid earlier; 500 a month until a desk is assigned.'),
('ENR20260113','STU2026066','2026-12-02','2026-12-31','2026-12-02T04:30:00.000Z','morning','Admitted without a desk (waiting list). Registration 100 + deposit 200 assumed paid earlier; 500 a month until a desk is assigned.'),
('ENR20260114','STU2026081','2026-12-11','2026-12-31','2026-12-11T04:30:00.000Z','morning','Admitted without a desk (waiting list). Registration 100 + deposit 200 assumed paid earlier; 500 a month until a desk is assigned.'),
('ENR20260115','STU2026115','2026-04-03','2026-12-31','2026-04-03T04:30:00.000Z','evening','Night shift student, no desk. Registration 100 + deposit 200 assumed paid earlier; 500 a month until a desk is assigned.'),
('ENR20260116','STU2026130','2026-04-17','2026-12-31','2026-04-17T04:30:00.000Z','evening','Night shift student, no desk. Registration 100 + deposit 200 assumed paid earlier; 500 a month until a desk is assigned.'),
('ENR20260117','STU2026176','2026-12-01','2026-12-31','2026-12-01T04:30:00.000Z','morning','Admitted without a desk (waiting list). Registration 100 + deposit 200 assumed paid earlier; 500 a month until a desk is assigned.'),
('ENR20260118','STU2026178','2026-12-01','2026-12-31','2026-12-01T04:30:00.000Z','morning','Admitted without a desk (waiting list). Registration 100 + deposit 200 assumed paid earlier; 500 a month until a desk is assigned.'),
('ENR20260119','STU2026190','2026-12-08','2026-12-31','2026-12-08T04:30:00.000Z','morning','Admitted without a desk (waiting list). Registration 100 + deposit 200 assumed paid earlier; 500 a month until a desk is assigned.'),
('ENR20260120','STU2026209','2026-12-14','2026-12-31','2026-12-14T04:30:00.000Z','morning','Admitted without a desk (waiting list). Registration 100 + deposit 200 assumed paid earlier; 500 a month until a desk is assigned.'),
('ENR20260121','STU2026231','2026-10-07','2026-12-31','2026-10-07T04:30:00.000Z','morning','Admitted without a desk (waiting list). Registration 100 + deposit 200 assumed paid earlier; 500 a month until a desk is assigned.'),
('ENR20260122','STU2026277','2026-09-17','2026-12-31','2026-09-17T04:30:00.000Z','morning','Admitted without a desk (waiting list). Registration 100 + deposit 200 assumed paid earlier; 500 a month until a desk is assigned.'),
('ENR20260123','STU2026284','2026-10-21','2026-12-31','2026-10-21T04:30:00.000Z','morning','Admitted without a desk (waiting list). Registration 100 + deposit 200 assumed paid earlier; 500 a month until a desk is assigned.'),
('ENR20260124','STU2026285','2026-10-22','2026-12-31','2026-10-22T04:30:00.000Z','morning','Admitted without a desk (waiting list). Registration 100 + deposit 200 assumed paid earlier; 500 a month until a desk is assigned.'),
('ENR20260125','STU2026286','2026-10-29','2026-12-31','2026-10-29T04:30:00.000Z','morning','Admitted without a desk (waiting list). Registration 100 + deposit 200 assumed paid earlier; 500 a month until a desk is assigned.'),
('ENR20260126','STU2026289','2026-10-31','2026-12-31','2026-10-31T04:30:00.000Z','morning','Admitted without a desk (waiting list). Registration 100 + deposit 200 assumed paid earlier; 500 a month until a desk is assigned.'),
('ENR20260127','STU2026293','2026-11-17','2026-12-31','2026-11-17T04:30:00.000Z','morning','Admitted without a desk (waiting list). Registration 100 + deposit 200 assumed paid earlier; 500 a month until a desk is assigned.'),
('ENR20260128','STU2026294','2026-11-19','2026-12-31','2026-11-19T04:30:00.000Z','morning','Admitted without a desk (waiting list). Registration 100 + deposit 200 assumed paid earlier; 500 a month until a desk is assigned.'),
('ENR20260129','STU2026295','2026-11-23','2026-12-31','2026-11-23T04:30:00.000Z','morning','Admitted without a desk (waiting list). Registration 100 + deposit 200 assumed paid earlier; 500 a month until a desk is assigned.'),
('ENR20260130','STU2026296','2026-11-23','2026-12-31','2026-11-23T04:30:00.000Z','morning','Admitted without a desk (waiting list). Registration 100 + deposit 200 assumed paid earlier; 500 a month until a desk is assigned.'),
('ENR20260131','STU2026297','2026-11-28','2026-12-31','2026-11-28T04:30:00.000Z','morning','Admitted without a desk (waiting list). Registration 100 + deposit 200 assumed paid earlier; 500 a month until a desk is assigned.'),
('ENR20260132','STU2026299','2026-12-01','2026-12-31','2026-12-01T04:30:00.000Z','morning','Admitted without a desk (waiting list). Registration 100 + deposit 200 assumed paid earlier; 500 a month until a desk is assigned.'),
('ENR20260133','STU2026300','2026-12-01','2026-12-31','2026-12-01T04:30:00.000Z','evening','Night shift student, no desk. Registration 100 + deposit 200 assumed paid earlier; 500 a month until a desk is assigned.'),
('ENR20260134','STU2026306','2026-12-01','2026-12-31','2026-12-01T04:30:00.000Z','morning','Admitted without a desk (waiting list). Registration 100 + deposit 200 assumed paid earlier; 500 a month until a desk is assigned.'),
('ENR20260135','STU2026314','2026-12-04','2026-12-31','2026-12-04T04:30:00.000Z','morning','Admitted without a desk (waiting list). Registration 100 + deposit 200 assumed paid earlier; 500 a month until a desk is assigned.'),
('ENR20260136','STU2026315','2026-12-04','2026-12-31','2026-12-04T04:30:00.000Z','evening','Night shift student, no desk. Registration 100 + deposit 200 assumed paid earlier; 500 a month until a desk is assigned.'),
('ENR20260137','STU2026316','2026-12-04','2026-12-31','2026-12-04T04:30:00.000Z','morning','Admitted without a desk (waiting list). Registration 100 + deposit 200 assumed paid earlier; 500 a month until a desk is assigned.'),
('ENR20260138','STU2026317','2026-12-06','2026-12-31','2026-12-06T04:30:00.000Z','morning','Admitted without a desk (waiting list). Registration 100 + deposit 200 assumed paid earlier; 500 a month until a desk is assigned.'),
('ENR20260139','STU2026319','2026-12-07','2026-12-31','2026-12-07T04:30:00.000Z','morning','Admitted without a desk (waiting list). Registration 100 + deposit 200 assumed paid earlier; 500 a month until a desk is assigned.'),
('ENR20260140','STU2026320','2026-12-08','2026-12-31','2026-12-08T04:30:00.000Z','morning','Admitted without a desk (waiting list). Registration 100 + deposit 200 assumed paid earlier; 500 a month until a desk is assigned.'),
('ENR20260141','STU2026322','2026-12-09','2026-12-31','2026-12-09T04:30:00.000Z','morning','Admitted without a desk (waiting list). Registration 100 + deposit 200 assumed paid earlier; 500 a month until a desk is assigned.'),
('ENR20260142','STU2026324','2026-12-13','2026-12-31','2026-12-13T04:30:00.000Z','morning','Admitted without a desk (waiting list). Registration 100 + deposit 200 assumed paid earlier; 500 a month until a desk is assigned.');

do $$
declare b uuid; adm uuid; ns int; ne int;
begin
  select id into b from public.branches where key = '';
  select id into adm from public.staff_profiles where role = 'Super Admin' and active order by created_at limit 1;
  if b is null or adm is null then raise exception 'Original branch or Super Admin missing - run schema.sql and import-navnirman.sql first.'; end if;
  select count(*) into ns from public.students where id in (select student_id from _w);
  if ns <> (select count(*) from _w) then raise exception 'Some waiting students are not in the database - run import-navnirman.sql first.'; end if;
  select count(*) into ne from public.enrollments where id in (select id from _w);
  if ne > 0 then raise exception 'These waiting-student enrollments already exist - nothing changed.'; end if;

  update public.enrollments set total_fees = 0, reg_fee = 10000, deposit = 20000, notes = 'Migrated record - nothing pending. The app starts on 1 Jan 2027. Registration 100 + deposit 200 were paid earlier; renew from 1 Jan 2027 with Collect / Renew (fee = desk tariff).' where branch_id = b and id in ('ENR20260071','ENR20260072','ENR20260015','ENR20260058','ENR20260077','ENR20260073','ENR20260102','ENR20260051','ENR20260002','ENR20260084','ENR20260064','ENR20260001','ENR20260092','ENR20260033','ENR20260059','ENR20260081','ENR20260107','ENR20260094','ENR20260074','ENR20260083','ENR20260031','ENR20260101','ENR20260022','ENR20260049','ENR20260032','ENR20260068','ENR20260103','ENR20260082','ENR20260070','ENR20260097','ENR20260020','ENR20260090','ENR20260099','ENR20260005','ENR20260066','ENR20260030','ENR20260106','ENR20260093','ENR20260052','ENR20260044','ENR20260046','ENR20260036','ENR20260098','ENR20260062','ENR20260105','ENR20260056','ENR20260100','ENR20260026','ENR20260075','ENR20260025','ENR20260095','ENR20260057','ENR20260065','ENR20260021','ENR20260024','ENR20260078','ENR20260069','ENR20260042','ENR20260018','ENR20260088','ENR20260060','ENR20260087','ENR20260008','ENR20260037','ENR20260029','ENR20260009','ENR20260007','ENR20260091','ENR20260023','ENR20260017','ENR20260053','ENR20260040','ENR20260011','ENR20260104','ENR20260043','ENR20260003','ENR20260038','ENR20260039','ENR20260089','ENR20260050','ENR20260054','ENR20260061','ENR20260096','ENR20260076','ENR20260048','ENR20260006','ENR20260014','ENR20260045','ENR20260047','ENR20260013','ENR20260035','ENR20260055','ENR20260086','ENR20260063','ENR20260080','ENR20260027','ENR20260004','ENR20260012','ENR20260041','ENR20260079','ENR20260085','ENR20260034','ENR20260028','ENR20260016','ENR20260067','ENR20260010','ENR20260019');

  insert into public.enrollments (id, student_id, desk_id, category, slot, plan_id, total_fees, reg_fee, deposit, start_date, valid_till, active, notes, created_by, created_at, desk_assigned_by, imported, branch_id)
    select id, student_id, null, 'general', slot, 'p1', 0, 10000, 20000, start_date, valid_till, true,
           notes, adm, created_at, adm, true, b from _w;
end $$;
commit;
