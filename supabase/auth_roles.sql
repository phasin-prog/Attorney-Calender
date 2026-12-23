-- ============================================================================
-- ระบบล็อกอิน Supabase Auth + สิทธิ์การใช้งาน
-- Guest (ไม่ล็อกอิน) อ่านอย่างเดียว / staff แก้ไข / admin ดูแลทั้งเว็บ
-- รันหลัง schema.sql และ cases_schema.sql — รันซ้ำได้
-- ============================================================================

-- ลบตาราง debug ที่เคยใช้หาปัญหา (ถ้ามี)
drop table if exists public.auth_debug cascade;

-- 1) โปรไฟล์ผู้ใช้ผูกกับ auth.users (Supabase Auth)
create table if not exists public.user_profiles (
  user_id text primary key,
  full_name text not null default '',
  email text not null default '',
  role text not null default 'staff' check (role in ('admin', 'staff', 'viewer')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- อัปเกรดจากตารางเวอร์ชันก่อน (uuid + FK auth.users) ให้เป็น text
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'user_profiles' and column_name = 'user_id'
      and data_type = 'uuid'
  ) then
    execute 'alter table public.user_profiles drop constraint if exists user_profiles_user_id_fkey';
    execute 'alter table public.user_profiles alter column user_id type text using user_id::text';
  end if;
  execute 'alter table public.user_profiles add column if not exists email text not null default ''''';
  execute 'alter table public.user_profiles add column if not exists updated_at timestamptz not null default now()';
end
$$;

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
    where user_id = (auth.jwt() ->> 'sub')
      and is_active = true
      and role in ('admin', 'staff')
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
    where user_id = (auth.jwt() ->> 'sub')
      and is_active = true
      and role = 'admin'
  );
$$;

revoke execute on function public.is_office_member() from public;
revoke execute on function public.is_admin() from public;
grant execute on function public.is_office_member() to anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated;

-- อ่านโปรไฟล์: admin/staff ดูได้ทั้งหมด; viewer/ผู้ใช้ทั่วไปดูได้เฉพาะแถวตัวเอง
drop policy if exists "Profiles read (signed in)" on public.user_profiles;
create policy "Profiles read (signed in)" on public.user_profiles
  for select to authenticated
  using (public.is_office_member() or user_id = (auth.jwt() ->> 'sub'));

drop policy if exists "Profiles admin write" on public.user_profiles;
create policy "Profiles admin write" on public.user_profiles
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ปิดช่องโหว่: ไม่ให้ผู้สมัครใหม่สร้างโปรไฟล์ role staff เอง (กันยกระดับสิทธิ์)
drop policy if exists "Profiles self insert" on public.user_profiles;

revoke all on table public.user_profiles from anon;
grant select, insert, update, delete on table public.user_profiles to authenticated;

-- สร้างโปรไฟล์อัตโนมัติเมื่อมีผู้ใช้ใหม่ใน Supabase Auth
-- ผู้สมัครใหม่ทั่วไปได้ role viewer + is_active = false (ต้องให้ admin อนุมัติ/เปลี่ยน role ก่อน)
-- เฉพาะอีเมลผู้ดูแลหลักเท่านั้นที่ได้ admin + active ทันที
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  is_owner boolean := lower(coalesce(new.email, '')) = lower('phasinxpasumart@gmail.com');
begin
  insert into public.user_profiles (user_id, full_name, email, role, is_active)
  values (
    new.id::text,
    coalesce(nullif(new.raw_user_meta_data->>'full_name', ''), split_part(coalesce(new.email, ''), '@', 1)),
    coalesce(new.email, ''),
    case when is_owner then 'admin' else 'viewer' end,
    is_owner
  )
  on conflict (user_id) do nothing;
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- backfill ผู้ใช้ Supabase Auth ที่มีอยู่แล้ว (คนแรก admin, ที่เหลือ staff — เฉพาะตอนยังไม่มีโปรไฟล์)
insert into public.user_profiles (user_id, full_name, email, role, is_active)
select
  u.id::text,
  coalesce(nullif(u.raw_user_meta_data->>'full_name', ''), split_part(coalesce(u.email, ''), '@', 1)),
  coalesce(u.email, ''),
  case when row_number() over (order by u.created_at) = 1 then 'admin' else 'staff' end,
  true
from auth.users u
on conflict (user_id) do nothing;

-- เจ้าของระบบ (อีเมลผู้ดูแลหลัก) เป็น admin เสมอ
update public.user_profiles
set role = 'admin', is_active = true, updated_at = now()
where lower(email) = lower('phasinxpasumart@gmail.com');

-- ลบแถวโปรไฟล์ทดสอบ/ของ Clerk เดิมที่ไม่ใช่ UUID ของ Supabase Auth (ไม่มีผลกับสิทธิ์)
delete from public.user_profiles
where user_id not in (select id::text from auth.users)
  and user_id not like '00000000-%';

-- 2) ตาราง appointments: guest อ่านได้อย่างเดียว, authenticated (admin/staff active) เขียนได้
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

revoke insert, update, delete on table public.appointments from anon;
grant select on table public.appointments to anon, authenticated;
grant insert, update, delete on table public.appointments to authenticated;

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

    execute 'revoke insert, update, delete on table public.legal_cases from anon';
    execute 'grant select on table public.legal_cases to anon, authenticated';
    execute 'grant insert, update, delete on table public.legal_cases to authenticated';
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

-- ตั้งค่าสิทธิ์เพิ่มเติม:
--   update public.user_profiles set role = 'viewer' where lower(email) = lower('someone@example.com');
--   update public.user_profiles set is_active = false where lower(email) = lower('someone@example.com');
