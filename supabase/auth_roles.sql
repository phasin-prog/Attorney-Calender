-- ============================================================================
-- ระบบล็อกอิน + สิทธิ์การใช้งาน (Guest อ่านอย่างเดียว / staff แก้ไข / admin จัดการ)
-- รันหลัง schema.sql และ cases_schema.sql — รันซ้ำได้
-- รหัสผ่านถูกเก็บแบบ hash (bcrypt) โดย Supabase Auth ไม่เก็บ plaintext
-- ============================================================================

-- 1) โปรไฟล์ผู้ใช้ + role ผูกกับ auth.users
create table if not exists public.user_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  role text not null default 'staff' check (role in ('admin', 'staff', 'viewer')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.user_profiles enable row level security;

create or replace function public.is_office_member()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.user_profiles
    where user_id = auth.uid() and is_active = true and role in ('admin', 'staff')
  );
$$;

create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.user_profiles
    where user_id = auth.uid() and is_active = true and role = 'admin'
  );
$$;

grant execute on function public.is_office_member() to anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated;

drop policy if exists "Profiles read (signed in)" on public.user_profiles;
create policy "Profiles read (signed in)" on public.user_profiles
  for select to authenticated using (true);

drop policy if exists "Profiles admin write" on public.user_profiles;
create policy "Profiles admin write" on public.user_profiles
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- สร้างโปรไฟล์อัตโนมัติเมื่อมีผู้สมัคร/ถูกสร้างใน auth.users (คนแรกเป็น admin)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  cnt integer;
begin
  select count(*) into cnt from public.user_profiles;
  insert into public.user_profiles (user_id, full_name, role, is_active)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data->>'full_name', ''), split_part(coalesce(new.email, ''), '@', 1)),
    case when cnt = 0 then 'admin' else 'staff' end,
    true
  )
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- backfill ผู้ใช้ที่มีอยู่แล้ว (คนแรกสุดเป็น admin ที่เหลือ staff)
insert into public.user_profiles (user_id, full_name, role, is_active)
select
  u.id,
  coalesce(nullif(u.raw_user_meta_data->>'full_name', ''), split_part(coalesce(u.email, ''), '@', 1)),
  case when row_number() over (order by u.created_at) = 1 then 'admin' else 'staff' end,
  true
from auth.users u
on conflict (user_id) do nothing;

-- เจ้าของระบบ (อีเมลผู้ดูแลหลัก) เป็น admin เสมอ
update public.user_profiles p
set role = 'admin', is_active = true, updated_at = now()
from auth.users u
where u.id = p.user_id and lower(u.email) = lower('phasinxpasumart@gmail.com');

-- 2) ตาราง appointments: guest อ่านได้อย่างเดียว, สมาชิกที่ active เขียนได้
alter table public.appointments enable row level security;

drop policy if exists "office all" on public.appointments;
drop policy if exists "office auth" on public.appointments;
drop policy if exists "appointments read" on public.appointments;
drop policy if exists "appointments insert" on public.appointments;
drop policy if exists "appointments update" on public.appointments;
drop policy if exists "appointments delete" on public.appointments;

create policy "appointments read" on public.appointments
  for select to anon, authenticated
  using (deleted_at is null or public.is_office_member());

create policy "appointments insert" on public.appointments
  for insert to authenticated
  with check (public.is_office_member());

create policy "appointments update" on public.appointments
  for update to authenticated
  using (public.is_office_member())
  with check (public.is_office_member());

create policy "appointments delete" on public.appointments
  for delete to authenticated
  using (public.is_office_member());

grant select on table public.appointments to anon, authenticated;
grant insert, update, delete on table public.appointments to authenticated;
revoke insert, update, delete on table public.appointments from anon;

-- 3) ตาราง legal_cases (ถ้าสร้างไว้แล้วจาก cases_schema.sql)
do $$
begin
  if to_regclass('public.legal_cases') is not null then
    execute 'alter table public.legal_cases enable row level security';
    execute 'drop policy if exists "cases all" on public.legal_cases';
    execute 'drop policy if exists "cases auth" on public.legal_cases';
    execute 'drop policy if exists "legal_cases read" on public.legal_cases';
    execute 'drop policy if exists "legal_cases insert" on public.legal_cases';
    execute 'drop policy if exists "legal_cases update" on public.legal_cases';
    execute 'drop policy if exists "legal_cases delete" on public.legal_cases';

    execute $p$create policy "legal_cases read" on public.legal_cases
      for select to anon, authenticated
      using (deleted_at is null or public.is_office_member())$p$;
    execute $p$create policy "legal_cases insert" on public.legal_cases
      for insert to authenticated
      with check (public.is_office_member())$p$;
    execute $p$create policy "legal_cases update" on public.legal_cases
      for update to authenticated
      using (public.is_office_member())
      with check (public.is_office_member())$p$;
    execute $p$create policy "legal_cases delete" on public.legal_cases
      for delete to authenticated
      using (public.is_office_member())$p$;

    execute 'grant select on table public.legal_cases to anon, authenticated';
    execute 'grant insert, update, delete on table public.legal_cases to authenticated';
    execute 'revoke insert, update, delete on table public.legal_cases from anon';
  end if;
end
$$;

-- 4) ฟังก์ชันค้นหานัด (guest เรียกได้ แต่เห็นเฉพาะแถวที่ RLS อนุญาต)
do $$
begin
  if to_regprocedure('public.search_appointments(text, integer)') is not null then
    execute 'grant execute on function public.search_appointments(text, integer) to anon, authenticated';
  end if;
end
$$;

-- หมายเหตุการตั้งค่าผู้ใช้:
--   - สร้างผู้ใช้ที่ Supabase Dashboard → Authentication → Users → Add user
--   - คนแรกจะเป็น admin อัตโนมัติ; คนถัดไปเป็น staff
--   - เปลี่ยนสิทธิ์ได้ที่ SQL: update public.user_profiles set role = 'viewer' where user_id = '...';
--   - ระงับการใช้งาน: update public.user_profiles set is_active = false where user_id = '...';
