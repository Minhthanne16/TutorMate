-- Dữ liệu demo cho Supabase LOCAL (chạy tự động khi `npx supabase db reset`). Không chạy trên production.
-- Đăng nhập demo: demo@solop.vn / demo1234

create or replace function pg_temp.seed_teacher(p_email text, p_name text, p_classes int, p_per_class int)
returns uuid language plpgsql as $$
declare
  uid uuid := gen_random_uuid();
  cid uuid;
  sid uuid;
  subjects text[] := array['Toán', 'Tiếng Anh', 'Ngữ văn', 'Vật lý', 'Hóa học'];
  ho text[] := array['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Vũ', 'Đặng', 'Bùi', 'Đỗ', 'Ngô'];
  dem text[] := array['Minh', 'Gia', 'Bảo', 'Ngọc', 'Thanh', 'Khánh', 'Quỳnh', 'Đức', 'Hải', 'Phương'];
  ten text[] := array['An', 'Anh', 'Châu', 'Dũng', 'Hà', 'Huy', 'Khoa', 'Linh', 'Nam', 'Như', 'Phúc', 'Tâm', 'Thư', 'Vy', 'Long'];
  c int; s int;
begin
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change)
  values ('00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', p_email,
    extensions.crypt('demo1234', extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}', jsonb_build_object('full_name', p_name), now(), now(), '', '', '', '');
  insert into auth.identities (id, user_id, provider_id, identity_data, provider, created_at, updated_at)
  values (gen_random_uuid(), uid, uid::text, jsonb_build_object('sub', uid::text, 'email', p_email), 'email', now(), now());

  update public.profiles set plan = 'pro', onboarded = true, phone = '0912345678',
    bank_bin = '970422', bank_short_name = 'MBBank', account_no = '0912345678', account_name = upper(p_name)
  where id = uid;

  for c in 1..p_classes loop
    insert into public.classes (teacher_id, name, subject, schedule, fee_type, fee_amount, charge_absent)
    values (uid, subjects[1 + (c - 1) % 5] || ' ' || (5 + c) || 'A', subjects[1 + (c - 1) % 5],
      jsonb_build_array(
        jsonb_build_object('weekday', 1 + (c % 3), 'start', '18:00', 'end', '19:30'),
        jsonb_build_object('weekday', 4 + (c % 3), 'start', '18:00', 'end', '19:30')),
      case when c % 2 = 0 then 'per_month' else 'per_session' end,
      case when c % 2 = 0 then 800000 else 150000 end, true)
    returning id into cid;

    for s in 1..p_per_class loop
      insert into public.students (teacher_id, code, full_name, parent_name, parent_phone)
      values (uid, '', ho[1 + (s * 7 + c) % 10] || ' ' || dem[1 + (s * 3 + c) % 10] || ' ' || ten[1 + (s + c * 5) % 15],
        'Phụ huynh ' || ten[1 + (s + c * 5) % 15], '09' || lpad(((s * 7919 + c * 104729) % 100000000)::text, 8, '0'))
      returning id into sid;
      insert into public.class_students (class_id, student_id, teacher_id, joined_at, custom_fee)
      values (cid, sid, uid, date '2026-09-01', case when s % 10 = 0 then 120000 end);
    end loop;

    -- Buổi học theo lịch từ 01/10 đến hôm qua, đã điểm danh
    insert into public.sessions (teacher_id, class_id, date, start_time, attendance_taken)
    select uid, cid, d::date, '18:00', true
      from generate_series(date '2026-10-01', current_date - 1, interval '1 day') d
     where extract(dow from d)::int in (1 + (c % 3), 4 + (c % 3));
  end loop;

  insert into public.attendance (session_id, student_id, teacher_id, status)
  select se.id, cs.student_id, uid,
         case when r < 0.85 then 'present' when r < 0.93 then 'excused' else 'absent' end
    from public.sessions se
    join public.class_students cs on cs.class_id = se.class_id
    cross join lateral (select random() + 0 * extract(epoch from se.date) as r) x
   where se.teacher_id = uid;

  -- Học phí tháng 10, 11 theo đúng quy tắc lib/fee.ts; tháng 10 đã thu hết, tháng 11 thu ~60%
  insert into public.invoices (teacher_id, student_id, class_id, period, sessions_count, amount, transfer_content, status, paid_at)
  select uid, cs.student_id, cs.class_id, p.period, b.billable,
         case when cl.fee_type = 'per_month' then coalesce(cs.custom_fee, cl.fee_amount)
              else b.billable * coalesce(cs.custom_fee, cl.fee_amount) end,
         'HP ' || st.code || ' T' || p.m,
         case when p.m = 10 or random() < 0.6 then 'paid' else 'unpaid' end,
         case when p.m = 10 then timestamptz '2026-11-05' end
    from public.class_students cs
    join public.classes cl on cl.id = cs.class_id
    join public.students st on st.id = cs.student_id
    cross join (values ('2026-10', 10), ('2026-11', 11)) p(period, m)
    cross join lateral (
      select count(*) filter (where a.status = 'present' or (a.status = 'absent' and cl.charge_absent)) as billable
        from public.attendance a join public.sessions se on se.id = a.session_id
       where a.student_id = cs.student_id and se.class_id = cs.class_id and to_char(se.date, 'YYYY-MM') = p.period
    ) b
   where cs.teacher_id = uid;
  update public.invoices set paid_at = now() where teacher_id = uid and status = 'paid' and paid_at is null;
  return uid;
end;
$$;

select pg_temp.seed_teacher('demo@solop.vn', 'Cô Nguyễn Thu Hà', 3, 15);
