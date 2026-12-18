-- ============================================================================
-- ล็อกฐานข้อมูลให้เฉพาะคนที่ล็อกอินแล้ว (ทำเมื่อพร้อมเปิดใช้ระบบล็อกอินเท่านั้น)
-- ขั้นตอน:
--   1) Authentication → Users → Add user (อีเมล + รหัสผ่านของสำนักงาน)
--   2) รันไฟล์นี้ใน SQL Editor
--   3) ตั้ง GitHub Secret / .env: VITE_REQUIRE_AUTH=true แล้ว deploy ใหม่
-- ถ้ารันไฟล์นี้ก่อนเปิด VITE_REQUIRE_AUTH แอปเดิมจะอ่านข้อมูลไม่ได้ (RLS บล็อก anon)
-- ============================================================================

drop policy if exists "office all" on appointments;
drop policy if exists "office auth" on appointments;

create policy "office auth" on appointments
  for all to authenticated
  using (true)
  with check (true);

revoke all on table appointments from anon;
grant select, insert, update, delete on table appointments to authenticated;

revoke execute on function search_appointments(text, int) from anon;
grant execute on function search_appointments(text, int) to authenticated;
