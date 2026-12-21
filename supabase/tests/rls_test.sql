-- Test RLS, trigger và RPC. Chạy sau 00_supabase_stub.sql và migration, trên một database Postgres trống.
-- psql -d <db> -f supabase/tests/00_supabase_stub.sql -f supabase/migrations/20261221000000_init.sql -f supabase/tests/rls_test.sql
\set ON_ERROR_STOP 1
insert into auth.users(id,email,raw_user_meta_data) values
 ('00000000-0000-0000-0000-00000000000a','a@x.vn','{"full_name":"Cô Lan"}'),
 ('00000000-0000-0000-0000-00000000000b','b@x.vn','{}');
select id, display_name, plan from public.profiles order by id;

-- Teacher A
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a',false), set_config('request.jwt.claim.role','authenticated',false);
insert into classes(name, schedule, fee_type, fee_amount) values ('Toán 9','[{"weekday":1,"start":"18:00","end":"19:30"}]','per_session',100000);
insert into students(full_name, code) values ('Nguyễn Văn An',''),('Trần Bình','');
select code, full_name from students order by code;
insert into class_students(class_id, student_id) select c.id, s.id from classes c, students s;
insert into sessions(class_id, date, start_time) select id, '2026-12-21', '18:00' from classes;
insert into attendance(session_id, student_id, status) select se.id, s.id, case when s.code='HS001' then 'present' else 'excused' end from sessions se, students s;
insert into invoices(student_id, class_id, period, sessions_count, amount, transfer_content)
  select s.id, c.id, '2026-12', 1, 100000, 'HP '||s.code||' T12' from students s, classes c where s.code='HS001';
update profiles set bank_short_name='Vietcombank', account_no='0123456789', account_name='NGUYEN THI LAN', display_name='Cô Lan' where id=auth.uid();
select 'A sees invoices', count(*) from invoices;

-- plan protection
do $$ begin
  begin update profiles set plan='pro' where id=auth.uid(); raise exception 'FAIL: plan changed';
  exception when others then if sqlerrm like 'FAIL%' then raise; end if; raise notice 'OK plan protected: %', sqlerrm; end;
end $$;

-- Teacher B
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000b',false);
select 'B sees classes', count(*) from classes;
select 'B sees students', count(*) from students;
select 'B sees invoices', count(*) from invoices;
select 'B sees profiles', count(*) from profiles;
do $$ declare n int; begin
  update students set full_name='hacked'; get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL: B updated A students'; end if; raise notice 'OK B cannot update A rows';
end $$;
-- B tries to insert with A's teacher_id
do $$ begin
  begin insert into classes(teacher_id,name) values ('00000000-0000-0000-0000-00000000000a','x'); raise exception 'FAIL: inserted as A';
  exception when others then if sqlerrm like 'FAIL%' then raise; end if; raise notice 'OK B cannot insert as A: %', sqlerrm; end;
end $$;
-- B tries to link A's student into B's own class
insert into classes(name) values ('Lớp B');
do $$ begin
  begin
    insert into class_students(class_id, student_id) select (select id from classes limit 1), '00000000-0000-0000-0000-000000000000';
    raise exception 'FAIL';
  exception when others then if sqlerrm like 'FAIL%' then raise; end if; raise notice 'OK cross-teacher link rejected: %', sqlerrm; end;
end $$;

-- Free plan limit for B
insert into students(full_name, code) select 'HS '||g, '' from generate_series(1,20) g;
do $$ begin
  begin insert into students(full_name, code) values ('HS 21',''); raise exception 'FAIL: 21st student';
  exception when others then if sqlerrm like 'FAIL%' then raise; end if; raise notice 'OK free limit: %', sqlerrm; end;
end $$;

-- Anon: public invoice
reset role;
set role anon;
select set_config('request.jwt.claim.sub','',false), set_config('request.jwt.claim.role','anon',false);
select 'anon sees invoices table', count(*) from invoices;
reset role;
select public_token from invoices \gset
set role anon;
select jsonb_pretty(get_public_invoice(:'public_token')::jsonb);
select 'bad token', get_public_invoice('nope') is null;
