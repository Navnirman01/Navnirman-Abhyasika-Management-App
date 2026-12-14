-- =====================================================================
--  Navnirman Abhyasika — switch the ORIGINAL branch (Shakha 2) of an EXISTING database
--  to the real hall layout:
--    General seats 1-50 (G001-G050) · MPSC 51-84 (M051-M084) · Girls 85-107 (F085-F107)
--  Run AFTER the latest schema.sql. Run once in Supabase → SQL Editor.
--  Only Shakha 2 is touched. If any of its old desks is still used by an
--  enrolment/reservation the delete step stops with an error and nothing is
--  changed — run the "full reset" SQL first.
-- =====================================================================
begin;

update public.settings
   set desks = '{"general":50,"mpsc":34,"girls":23,"sections":1}'::jsonb
 where branch_id = (select id from public.branches where key = '');

delete from public.desks where branch_id = (select id from public.branches where key = '');

insert into public.desks (id, category, number, section, maintenance, branch_id)
select v.prefix || lpad((v.base + n)::text, 3, '0'), v.cat, n, 'A', false, b.id
from public.branches b,
     (values ('general','G',50,0), ('mpsc','M',34,50), ('girls','F',23,84)) as v(cat, prefix, cnt, base),
     generate_series(1, v.cnt) as n
where b.key = '';

commit;

select category, count(*) from public.desks
 where branch_id = (select id from public.branches where key = '')
 group by category order by category;   -- 50 / 34 / 23
