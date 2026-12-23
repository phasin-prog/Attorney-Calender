-- ตารางเดียวจบ: ไม่ต้อง login (ใช้ anon key ในวงสำนักงาน)
create table if not exists appointments (
  id uuid primary key default gen_random_uuid(),
  client_name text not null,
  date date not null,
  start_time time not null,
  end_time time not null,
  side text not null default '', -- '' | plaintiff (โจทก์) | defendant (จำเลย)
  owner text not null default 'ไม่ระบุ',
  court text not null default '',
  room text,
  case_no text,
  hearing_type text not null default '', -- นัดอะไร เช่น นัดสืบพยาน / นัดฟังคำพิพากษา
  plaintiffs text[] not null default '{}', -- ชื่อโจทก์ (หลายคนได้)
  defendants text[] not null default '{}', -- ชื่อจำเลย (หลายคนได้)
  petitioners text[] not null default '{}', -- ชื่อผู้ร้อง (หลายคนได้)
  objectors text[] not null default '{}', -- ชื่อผู้คัดค้าน (หลายคนได้)
  note text,
  status text not null default 'confirmed',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz -- soft delete: มีค่า = ถูกลบแล้ว
);

-- อัปเดตตารางเดิมที่สร้างไว้ก่อนหน้านี้ (รันซ้ำได้)
alter table appointments add column if not exists updated_at timestamptz not null default now();
alter table appointments add column if not exists deleted_at timestamptz;
alter table appointments add column if not exists hearing_type text not null default '';
alter table appointments add column if not exists plaintiffs text[] not null default '{}';
alter table appointments add column if not exists defendants text[] not null default '{}';
alter table appointments add column if not exists petitioners text[] not null default '{}';
alter table appointments add column if not exists objectors text[] not null default '{}';

-- ตั้ง updated_at อัตโนมัติฝั่งเซิร์ฟเวอร์ทุกครั้งที่แก้/ลบ (กันนาฬิกาเครื่องเพี้ยน)
create or replace function touch_appt_updated_at() returns trigger as $$
begin
  new.updated_at = now();
  return new;
end
$$ language plpgsql;

drop trigger if exists trg_appt_touch on appointments;
create trigger trg_appt_touch before update on appointments
  for each row execute function touch_appt_updated_at();

create index if not exists idx_appt_date on appointments (date, start_time);
create index if not exists idx_appt_updated on appointments (updated_at);
-- ตัวกรองแถวที่ยังไม่ถูกลบตอนดึงครั้งแรก
create index if not exists idx_appt_active_date on appointments (date, start_time) where deleted_at is null;

-- เปิด Realtime ให้เครื่องอื่นเห็นการเปลี่ยนแปลงทันที (รันซ้ำได้)
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'appointments'
     ) then
    alter publication supabase_realtime add table appointments;
  end if;
end
$$;

-- ค้นหาฝั่งเซิร์ฟเวอร์ (ใช้หานัดเก่ากว่าช่วง 180 วัน/นอกแคชในเครื่อง)
-- รวมชื่อคู่ความทุกฝ่าย + นัดอะไร เข้าไปในการค้นหาด้วย
create extension if not exists pg_trgm;
drop index if exists idx_appt_search_trgm;
-- หมายเหตุ: index ใช้เฉพาะคอลัมน์ข้อความ (array_to_string ไม่ใช่ immutable จึงใส่ใน index ไม่ได้)
create index if not exists idx_appt_search_trgm on appointments using gin (
  (
    coalesce(client_name, '') || ' ' || coalesce(court, '') || ' ' ||
    coalesce(owner, '') || ' ' || coalesce(case_no, '') || ' ' || coalesce(note, '') || ' ' ||
    coalesce(hearing_type, '')
  ) gin_trgm_ops
);

create or replace function search_appointments(q text, lim int default 50)
returns setof appointments
language sql
stable
as $$
  select *
  from appointments
  where deleted_at is null
    and coalesce(q, '') <> ''
    and (
      coalesce(client_name, '') || ' ' || coalesce(court, '') || ' ' ||
      coalesce(owner, '') || ' ' || coalesce(case_no, '') || ' ' || coalesce(note, '') || ' ' ||
      coalesce(hearing_type, '') || ' ' ||
      coalesce(array_to_string(plaintiffs, ' '), '') || ' ' ||
      coalesce(array_to_string(defendants, ' '), '') || ' ' ||
      coalesce(array_to_string(petitioners, ' '), '') || ' ' ||
      coalesce(array_to_string(objectors, ' '), '')
    ) ilike '%' || q || '%'
  order by date desc, start_time desc
  limit least(greatest(coalesce(lim, 50), 1), 100);
$$;

-- เปิด RLS ไว้ — สิทธิ์อ่าน (guest) / เขียน (admin-staff) กำหนดใน supabase/auth_roles.sql
alter table appointments enable row level security;

-- หมายเหตุ: แถวที่ soft delete แล้วจะค้างในตาราง ถ้าอยากเคลียร์ของเก่าเกิน 90 วัน
-- ให้รันเป็นระยะ (หรือตั้ง pg_cron):
-- delete from appointments where deleted_at is not null and deleted_at < now() - interval '90 days';
