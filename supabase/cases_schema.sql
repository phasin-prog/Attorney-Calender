-- ระบบฐานข้อมูลคดี (ใช้ร่วมกับแอป Vite) — รันซ้ำได้
create extension if not exists pg_trgm;

create table if not exists legal_cases (
  id uuid primary key default gen_random_uuid(),
  case_number text not null,
  case_year integer not null,
  category text not null default 'พ.',
  court text not null default '',
  court_level text not null default 'first_instance'
    check (court_level in ('first_instance', 'appeal', 'supreme')),
  our_role text not null default 'plaintiff_lawyer'
    check (our_role in ('plaintiff_lawyer', 'defendant_lawyer', 'other')),
  plaintiff_name text not null default '',
  defendant_name text not null default '',
  responsible text not null default '',
  status text not null default 'active'
    check (status in ('active', 'pending', 'closed')),
  procedure_type text not null default 'civil'
    check (procedure_type in ('civil', 'criminal')),
  stage text not null default '',
  notes text not null default '',
  case_notes jsonb not null default '[]'::jsonb,
  client_phone text not null default '',
  client_contact_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- อัปเดตตารางเดิมที่สร้างไว้ก่อนหน้า: เพิ่มประเภทกระบวนการและขั้นตอนปัจจุบัน
alter table legal_cases add column if not exists procedure_type text not null default 'civil';
alter table legal_cases add column if not exists stage text not null default '';

create index if not exists idx_cases_status on legal_cases (status) where deleted_at is null;
create index if not exists idx_cases_court on legal_cases (court) where deleted_at is null;
create index if not exists idx_cases_search_trgm on legal_cases using gin (
  (
    coalesce(case_number, '') || ' ' || coalesce(plaintiff_name, '') || ' ' ||
    coalesce(defendant_name, '') || ' ' || coalesce(court, '') || ' ' ||
    coalesce(responsible, '') || ' ' || coalesce(client_contact_name, '')
  ) gin_trgm_ops
);

-- เปิด RLS ไว้ — สิทธิ์อ่าน (guest) / เขียน (admin-staff) กำหนดใน supabase/auth_roles.sql
alter table legal_cases enable row level security;

-- เปิด Realtime (ถ้าต้องการให้เครื่องอื่นเห็นการแก้คดีทันที)
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'legal_cases'
     ) then
    alter publication supabase_realtime add table legal_cases;
  end if;
end
$$;
