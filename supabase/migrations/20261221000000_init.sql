-- =====================================================================
-- Sổ Lớp – schema khởi tạo
-- 7 bảng nghiệp vụ, RLS cho mọi bảng, RPC công khai cho trang phụ huynh,
-- trigger giới hạn gói Free. Tiền lưu bằng integer (đơn vị đồng).
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- profiles: 1–1 với auth.users
-- ---------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  phone text,
  bank_bin text,
  bank_short_name text,
  account_no text,
  account_name text,
  plan text not null default 'free' check (plan in ('free', 'pro')),
  onboarded boolean not null default false,
  created_at timestamptz not null default now()
);

-- Tự tạo profile khi có user mới
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- classes
-- ---------------------------------------------------------------------
create table public.classes (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  subject text,
  -- [{ "weekday": 2, "start": "18:00", "end": "19:30" }], weekday theo JS: 0 = CN
  schedule jsonb not null default '[]'::jsonb,
  fee_type text not null default 'per_session' check (fee_type in ('per_session', 'per_month')),
  fee_amount integer not null default 0 check (fee_amount >= 0),
  charge_absent boolean not null default true,
  archived_at timestamptz,
  created_at timestamptz not null default now()
);
create index classes_teacher_idx on public.classes (teacher_id) where archived_at is null;

-- ---------------------------------------------------------------------
-- students
-- ---------------------------------------------------------------------
create table public.students (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  code text not null,
  full_name text not null check (length(trim(full_name)) > 0),
  parent_name text,
  parent_phone text,
  note text,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  unique (teacher_id, code)
);
create index students_teacher_idx on public.students (teacher_id);

-- Mã học sinh tự sinh: HS001, HS002... (theo giáo viên)
create or replace function public.students_set_code()
returns trigger
language plpgsql
as $$
declare
  next_no integer;
begin
  if new.code is null or length(trim(new.code)) = 0 then
    select coalesce(max(nullif(regexp_replace(code, '\D', '', 'g'), '')::integer), 0) + 1
      into next_no
      from public.students
     where teacher_id = new.teacher_id;
    new.code := 'HS' || lpad(next_no::text, 3, '0');
  end if;
  return new;
end;
$$;

create trigger students_set_code
  before insert on public.students
  for each row execute function public.students_set_code();

-- Giới hạn gói Free: tối đa 20 học sinh đang hoạt động
create or replace function public.enforce_free_plan_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_plan text;
  active_count integer;
begin
  select plan into current_plan from public.profiles where id = new.teacher_id;
  if current_plan = 'free' then
    select count(*) into active_count
      from public.students
     where teacher_id = new.teacher_id and archived_at is null;
    if active_count >= 20 then
      raise exception 'FREE_PLAN_LIMIT: Gói miễn phí tối đa 20 học sinh. Nâng cấp lên gói Pro để thêm học sinh.'
        using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;

create trigger students_free_plan_limit
  before insert on public.students
  for each row execute function public.enforce_free_plan_limit();

-- ---------------------------------------------------------------------
-- class_students: nhiều–nhiều
-- ---------------------------------------------------------------------
create table public.class_students (
  class_id uuid not null references public.classes (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  teacher_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  joined_at date not null default current_date,
  left_at date,
  custom_fee integer check (custom_fee is null or custom_fee >= 0),
  primary key (class_id, student_id)
);
create index class_students_student_idx on public.class_students (student_id);

-- ---------------------------------------------------------------------
-- sessions: một buổi học của một lớp
-- ---------------------------------------------------------------------
create table public.sessions (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  class_id uuid not null references public.classes (id) on delete cascade,
  date date not null,
  start_time time not null,
  status text not null default 'held' check (status in ('held', 'cancelled')),
  attendance_taken boolean not null default false,
  created_at timestamptz not null default now(),
  unique (class_id, date, start_time)
);
create index sessions_teacher_date_idx on public.sessions (teacher_id, date);

-- ---------------------------------------------------------------------
-- attendance
-- ---------------------------------------------------------------------
create table public.attendance (
  session_id uuid not null references public.sessions (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  teacher_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  status text not null check (status in ('present', 'excused', 'absent')),
  updated_at timestamptz not null default now(),
  primary key (session_id, student_id)
);

-- ---------------------------------------------------------------------
-- invoices: học phí theo tháng của một học sinh trong một lớp
-- ---------------------------------------------------------------------
create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  class_id uuid not null references public.classes (id) on delete cascade,
  period text not null check (period ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  sessions_count integer not null default 0,
  amount integer not null default 0 check (amount >= 0),
  adjustment integer not null default 0,
  note text,
  transfer_content text not null,
  status text not null default 'unpaid' check (status in ('unpaid', 'paid')),
  paid_at timestamptz,
  public_token text not null unique
    default translate(encode(gen_random_bytes(16), 'base64'), '+/=', '-_'),
  created_at timestamptz not null default now(),
  unique (student_id, class_id, period)
);
create index invoices_teacher_period_idx on public.invoices (teacher_id, period);

-- =====================================================================
-- Row Level Security: mỗi giáo viên chỉ thấy dữ liệu của mình
-- =====================================================================
alter table public.profiles enable row level security;
alter table public.classes enable row level security;
alter table public.students enable row level security;
alter table public.class_students enable row level security;
alter table public.sessions enable row level security;
alter table public.attendance enable row level security;
alter table public.invoices enable row level security;

create policy "profiles: chủ sở hữu đọc" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "profiles: chủ sở hữu sửa" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Không cho client tự nâng cấp gói: chỉ service role (dashboard / script admin) được đổi plan
create or replace function public.protect_profile_plan()
returns trigger
language plpgsql
as $$
begin
  if new.plan is distinct from old.plan and coalesce(auth.role(), '') in ('authenticated', 'anon') then
    raise exception 'Không được tự đổi gói dịch vụ';
  end if;
  return new;
end;
$$;

create trigger profiles_protect_plan
  before update on public.profiles
  for each row execute function public.protect_profile_plan();

do $$
declare
  t text;
begin
  foreach t in array array['classes', 'students', 'class_students', 'sessions', 'attendance', 'invoices'] loop
    execute format('create policy "%1$s: chủ sở hữu đọc" on public.%1$I for select to authenticated using (teacher_id = (select auth.uid()))', t);
    execute format('create policy "%1$s: chủ sở hữu thêm" on public.%1$I for insert to authenticated with check (teacher_id = (select auth.uid()))', t);
    execute format('create policy "%1$s: chủ sở hữu sửa" on public.%1$I for update to authenticated using (teacher_id = (select auth.uid())) with check (teacher_id = (select auth.uid()))', t);
    execute format('create policy "%1$s: chủ sở hữu xóa" on public.%1$I for delete to authenticated using (teacher_id = (select auth.uid()))', t);
  end loop;
end;
$$;

-- Bảng liên kết phải trỏ tới lớp/học sinh của chính giáo viên đó
create or replace function public.assert_same_teacher()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_table_name = 'class_students' then
    if not exists (select 1 from public.classes where id = new.class_id and teacher_id = new.teacher_id)
       or not exists (select 1 from public.students where id = new.student_id and teacher_id = new.teacher_id) then
      raise exception 'Lớp hoặc học sinh không thuộc giáo viên này';
    end if;
  elsif tg_table_name = 'sessions' then
    if not exists (select 1 from public.classes where id = new.class_id and teacher_id = new.teacher_id) then
      raise exception 'Lớp không thuộc giáo viên này';
    end if;
  elsif tg_table_name = 'attendance' then
    if not exists (select 1 from public.sessions where id = new.session_id and teacher_id = new.teacher_id)
       or not exists (select 1 from public.students where id = new.student_id and teacher_id = new.teacher_id) then
      raise exception 'Buổi học hoặc học sinh không thuộc giáo viên này';
    end if;
  elsif tg_table_name = 'invoices' then
    if not exists (select 1 from public.classes where id = new.class_id and teacher_id = new.teacher_id)
       or not exists (select 1 from public.students where id = new.student_id and teacher_id = new.teacher_id) then
      raise exception 'Lớp hoặc học sinh không thuộc giáo viên này';
    end if;
  end if;
  return new;
end;
$$;

create trigger class_students_same_teacher before insert or update on public.class_students
  for each row execute function public.assert_same_teacher();
create trigger sessions_same_teacher before insert or update on public.sessions
  for each row execute function public.assert_same_teacher();
create trigger attendance_same_teacher before insert or update on public.attendance
  for each row execute function public.assert_same_teacher();
create trigger invoices_same_teacher before insert or update on public.invoices
  for each row execute function public.assert_same_teacher();

-- =====================================================================
-- RPC công khai cho trang phụ huynh: chỉ trả các trường cần hiển thị,
-- KHÔNG trả SĐT phụ huynh. Phụ huynh không đọc bảng trực tiếp.
-- =====================================================================
create or replace function public.get_public_invoice(token text)
returns json
language sql
stable
security definer
set search_path = ''
as $$
  select json_build_object(
    'student_name', s.full_name,
    'class_name', c.name,
    'period', i.period,
    'sessions_count', i.sessions_count,
    'amount', i.amount,
    'adjustment', i.adjustment,
    'note', i.note,
    'transfer_content', i.transfer_content,
    'status', i.status,
    'paid_at', i.paid_at,
    'teacher_name', p.display_name,
    'bank_short_name', p.bank_short_name,
    'account_no', p.account_no,
    'account_name', p.account_name,
    'sessions', coalesce((
      select json_agg(json_build_object('date', se.date, 'status', a.status) order by se.date, se.start_time)
        from public.sessions se
        join public.attendance a on a.session_id = se.id and a.student_id = i.student_id
       where se.class_id = i.class_id
         and se.status = 'held'
         and to_char(se.date, 'YYYY-MM') = i.period
    ), '[]'::json)
  )
  from public.invoices i
  join public.students s on s.id = i.student_id
  join public.classes c on c.id = i.class_id
  join public.profiles p on p.id = i.teacher_id
  where i.public_token = token
  limit 1;
$$;

revoke all on function public.get_public_invoice(text) from public;
grant execute on function public.get_public_invoice(text) to anon, authenticated;
