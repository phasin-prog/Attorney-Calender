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
  note text,
  status text not null default 'confirmed',
  created_at timestamptz not null default now()
);

create index if not exists idx_appt_date on appointments (date, start_time);

-- เปิดให้ anon อ่าน/เขียนได้ (เหมาะกับวง LAN สำนักงาน + secret URL เท่านั้น)
alter table appointments enable row level security;
drop policy if exists "office all" on appointments;
create policy "office all" on appointments for all using (true) with check (true);
