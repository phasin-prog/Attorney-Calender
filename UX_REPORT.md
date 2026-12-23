# UX Overhaul Report — ระบบนัดหมายทนาย

วันที่: 23 ธันวาคม 2569  
สถานะ: แก้ไขในเครื่องแล้ว — **ยังไม่ commit / ยังไม่ push** (รอตรวจและสั่ง)

## 1. แหล่งอ้างอิงที่ใช้
- **UI/UX Design Library** (`C:\Users\Admin\Documents\ui-ux-design-library`) หมวด Mobile Design, User Experience, User Interface, Interaction Design, Usability Testing
- **Impeccable skill** — ตรวจ design/craft, contrast, states, detector (`detect --json src` = 0 findings)
- บริบทผลิตภัณฑ์: Thai lawyer appointment & case manager, mobile-first (iPhone), Operate mode, ผู้ใช้มี 2 กลุ่ม: ผู้เยี่ยมชม (อ่านอย่างเดียว) และเจ้าหน้าที่/ทนาย (แก้ไข)

## 2. สรุปการวินิจฉัย UX
| ด้าน | ปัญหาที่พบ | แนวทาง |
|---|---|---|
| ลำดับงานหลัก | เพิ่มนัดต้องพิมพ์ชื่อลูกความ/ศาล/เลขคดีเอง ทั้งที่ฐานข้อมูลคดีมีอยู่ | บังคับเลือกคดีก่อน → เติมข้อมูลอัตโนมัติ → พิมพ์เองได้ถ้าไม่มีคดี |
| ลดการพิมพ์ | ฟอร์มนัดยาว แสดงฟิลด์ซ้ำกับข้อมูลคดี | ย่อฟิลด์ที่เติมจากคดี + ปุ่ม "แก้ไขเอง" |
| ค้นหา | ค้นได้เฉพาะนัดหมาย ไม่ค้นคดี | ค้นรวมนัด + คดี (เฉพาะผู้ล็อกอิน) กดผลคดีเปิดรายละเอียดได้ |
| หน้าคดี | ตัวกรอง/ปุ่มกระจัดกระจาย, ปุ่มลบเด่นเท่าปุ่มหลัก | เพิ่ม filter ทนาย + ตัวเลขสถานะ, จัดลำดับปุ่ม, empty state ล้างตัวกรอง |
| Accessibility | ปุ่ม/ชิปหลายจุดเล็กกว่า 44px, ไม่รองรับ reduced motion | ปรับขั้นต่ำ 44px, เพิ่ม `prefers-reduced-motion` |
| PWA | หลัง deploy ใหม่อาจจอขาวจาก chunk เก่าใน cache | ErrorBoundary + auto reload + ปุ่มล้าง cache, no-cache sw/index |
| ฟอร์มคดี | ประเภทคดีเป็นชิปจำกัด / combobox auto-fill | Drop down กลุ่ม ก/ข/ค/ง ตามประกาศศาล + พิมพ์เองอิสระ |
| ขั้นตอนคดี | ไม่มีลำดับการดำเนินคดี | เพิ่ม timeline แพ่ง 8 ขั้น / อาญา 9 ขั้น เลื่อนขั้นได้ |

## 3. แผนดำเนินการ (Step by Step) และสถานะ
| Step | รายละเอียด | สถานะ |
|---|---|---|
| 0 | ติดตั้ง UI/UX Design Library + ตรวจ security/risk (RLS, signup, CSP) | เสร็จ (commit ก่อนหน้า) |
| 1 | เพิ่มนัด: เลือกคดีจากฐานข้อมูลก่อน → ไม่มีคดีจึงพิมพ์เอง | เสร็จ (push แล้ว) |
| 2 | ฟอร์มนัดหลังเลือกคดี: ย่อฟิลด์อัตโนมัติ + แก้ไขเอง/ย่อกลับ | เสร็จ (push แล้ว) |
| 3 | หน้าคดี: counts, filter ทนาย, นัดถัดไป, ปุ่มหลักชัดเจน, empty state | เสร็จ (push แล้ว) |
| 4 | Accuracy ของข้อมูลคดี: ประเภทคดี drop down ตามประกาศศาล + ขั้นตอนดำเนินคดีแพ่ง/อาญา | เสร็จ (push แล้ว) |
| 5 | **รอบนี้ (local only):** ค้นหารวมคดี + นำทางไปคดี, touch target 44px, reduced motion, empty state | แก้ในเครื่องแล้ว รอ push |
| 6 | **รอบ backlog (local only):** Dashboard drill-down, จัดกลุ่มปุ่มในรายละเอียดนัด, undo การลบ, offline queue panel, admin จัดการ role | แก้ในเครื่องแล้ว รอ push |

## 4. สิ่งที่แก้ในรอบนี้ (ยังไม่ push)
### 4.1 Global Search รวมคดี
- `src/App.tsx`
  - ค้นหาคดีจาก `cases` (เลขคดี, ชื่อคู่ความ, ศาล, ทนาย, เบอร์โทร, ปี) เฉพาะเมื่อ `signedIn` (guest เห็นเฉพาะนัด)
  - แสดง breakdown `พบ N รายการ · คดี X · นัดหมาย Y`
  - การ์ดผลคดีมีเลขคดี/ชื่อลูกความ/ศาล + ปุ่ม "เปิดคดี"
  - กดการ์ดคดี → เปลี่ยนไปแท็บคดี + เปิดรายละเอียดคดีนั้นทันที (`openCaseId` signal)
  - Empty state เปลี่ยนเป็น "ไม่พบผลการค้นหา" + ปุ่มล้างคำค้น
- `src/components/CasesView.tsx`
  - รับ `openCaseId` / `onOpenCaseHandled` เพื่อเปิด CaseDetailSheet อัตโนมัติ

### 4.2 Touch target ≥ 44px และ Accessibility
- `src/index.css`: `.chip-btn` 40 → 44px; เพิ่ม `@media (prefers-reduced-motion: reduce)`
- `CalendarStrip` / `MonthView`: ปุ่มลูกศร 40 → 44px
- `UpcomingBanner`: ปุ่มลัดโทรศาล/แผนที่ 40 → 44px
- `App` OwnerFilter 40 → 44px
- `CasesView`: ชิปสถานะ + ตัวกรองทนาย 38 → 44px

### 4.3 รอบ Backlog (ยังไม่ push)
- **Dashboard drill-down** (`DashboardView.tsx`, `App.tsx`, `CasesView.tsx`)
  - การ์ด/แถบสถานะคดี 3 ปุ่ม (ดำเนินอยู่ / รอพิจารณา / เสร็จสิ้น) → แตะแล้วไปหน้าคดีพร้อมกรองสถานะนั้น
  - รายชื่อ "ภาระงานทนาย" เป็นปุ่ม → แตะแล้วไปหน้าวันนี้พร้อมกรองทนายคนนั้น
  - ปุ่ม "ดูทั้งหมด" / การ์ด "คดีในระบบ" → ไปหน้าคดีแบบล้างตัวกรอง
  - `filterPreset` ถูกใช้ครั้งเดียวแล้วเคลียร์ใน App → สลับแท็บกลับมาหน้าคดีจะไม่ติดตัวกรองเก่า
  - ปุ่ม "ดูทั้งหมด" / "ดูตารางวันนี้" ขยายเป็น ≥ 44px
- **จัดกลุ่มปุ่มในรายละเอียดนัด** (`DetailModal.tsx`)
  - กลุ่ม "ปฏิทินและการเดินทาง": Google, ไฟล์ปฏิทิน (.ics), แผนที่ (3 คอลัมน์)
  - กลุ่ม "ส่งต่อให้ลูกความ / ทีม": แชร์นัดหมาย, คัดลอกลิงก์แชร์ (แสดง "คัดลอกแล้ว" เมื่อสำเร็จ + fallback `prompt` ถ้า clipboard ใช้ไม่ได้)
  - กลุ่ม "จัดการนัดหมาย": แก้ไข, ทำเครื่องหมายเสร็จ, ลบรายการนี้ (ปุ่มลบเป็นสไตล์รอง สีแดง ไม่เด่นเท่าปุ่มหลัก)
  - โหมดดูอย่างเดียวคงกล่องแจ้งเตือน + ปุ่มเข้าสู่ระบบเหมือนเดิม
- **Undo หลังลบ** (`useAppointments.ts`, `useCases.ts`, `App.tsx`, `DeleteConfirm.tsx`)
  - เพิ่ม `restoreCase` ใน `useCases` และใช้ `restoreItem` ที่มีอยู่ของ `useAppointments`
  - หลังลบนัด/คดี จะมี toast พร้อมปุ่ม **"เลิกทำ"** (แสดง 7 วินาที, ปุ่ม ≥ 44px) → กู้คืนรายการ + enqueue upsert ขึ้นฐานข้อมูล
  - ข้อความยืนยันลบเปลี่ยนจาก "ลบถาวร/กู้คืนไม่ได้" เป็นแจ้งว่ากด "เลิกทำ" เพื่อกู้คืนได้
  - ปุ่มยืนยันยังเป็นการกดค้าง 1.2 วิ (กันมือลั่น) เหมือนเดิม
- **Offline queue panel** (`src/components/SyncQueueSheet.tsx`, `App.tsx`, store ทั้งสอง)
  - เพิ่ม `getAppointmentQueue()` / `getCaseQueue()` อ่านรายการค้างจาก outbox (ประเภท upsert/delete, ชื่อรายการ, เวลา)
  - กด "รอซิงก์ N · ดูคิว" บน header หรือ "ดูคิวที่ค้าง (N)" ในแถบ error → เปิดแผงแสดงคิวแยกนัดหมาย/คดี + error ล่าสุด + ปุ่ม "ลองซิงก์อีกครั้ง"
  - แสดงเฉพาะผู้ที่ล็อกอินแล้ว (guest ไม่เห็นชื่อรายการในคิว)
  - outbox op เก็บ `at` และ `label` ของรายการที่ลบไว้แสดงในคิว (ยังเก็บใน localStorage ในเครื่องเท่านั้น)
- **Admin จัดการผู้ใช้/สิทธิ์ในแอป** (`src/components/AdminUsersSheet.tsx`, `Drawer.tsx`, `App.tsx`)
  - เมนู "ผู้ดูแลระบบ → จัดการผู้ใช้และสิทธิ์" แสดงเฉพาะ `isAdmin` (lazy-load chunk แยก)
  - โหลด `user_profiles` ทั้งหมด เรียงคนรออนุมัติขึ้นก่อน + สรุปจำนวนทั้งหมด/ใช้งาน/รออนุมัติ
  - เปลี่ยน role (viewer / staff / admin) และ เปิดใช้งาน / ระงับผู้ใช้ พร้อม optimistic update + rollback + แสดง error จาก Supabase
  - ตรวจ `.select('user_id')` หลัง update: ถ้า RLS ไม่ได้อนุญาตจะได้ 0 แถว → rollback + แจ้ง "ไม่มีสิทธิ์แก้ไขผู้ใช้นี้"
  - ล็อกไม่ให้แก้ role/สถานะของ **บัญชีตนเอง** และ **อีเมลผู้ดูแลหลัก** (กันล็อกตัวเองออกจากระบบ)
  - ใช้ RLS เดิม `Profiles admin write` (`public.is_admin()`) เป็นด่านตรวจฝั่งเซิร์ฟเวอร์ — ไม่ต้องรัน SQL เพิ่ม
  - หมายเหตุในจอ: การสร้างบัญชีใหม่ทำผ่าน Supabase Dashboard → Authentication → Users

### 4.4 ปรับฟิลด์และลำดับการแสดงผลนัดหมาย (local only)
- **ลำดับฟิลด์ในฟอร์มเพิ่ม/แก้ไขนัด** (`AppointmentSheet.tsx`): ศาล (+ห้อง/บัลลังก์) → วันที่ → เวลา → หมายเลขคดี → ชื่อโจทก์ - จำเลย → นัดอะไร → Note → (เชื่อมข้อมูลคดี/เปลี่ยนคดี) → งานของทนาย
  - ตัดโหมดซ่อนฟิลด์จากคดีเดิม — เมื่อเลือกคดีจะเติมศาล/เลขคดี/โจทก์/จำเลยให้และแก้ไขได้ทันที
  - เพิ่มช่อง **"นัดอะไร"** พร้อมชิปตัวเลือกที่พบบ่อย + ขั้นตอนปัจจุบันของคดี
  - เพิ่มตัวแก้รายชื่อแบบหลายคน (`PartyListEditor`): โจทก์ / จำเลย และส่วนพับ **ผู้ร้อง / ผู้คัดค้าน** (เพิ่มทีละคนหรือคั่นด้วย comma, ลบได้, Enter เพิ่มโดยไม่ submit ฟอร์ม)
  - ต้องมีชื่อคู่ความอย่างน้อย 1 คน, `client_name` เดิมยังคงถูก derive ให้อัตโนมัติตามฝ่ายของเราเพื่อความเข้ากันได้กับรายการ/ค้นหาเดิม
- **การแสดงผลเรียงตามลำดับเดียวกัน**:
  - `Timeline.tsx` การ์ดนัด: ศาล → วันที่ → เวลา → หมายเลขคดี → คู่ความ (PartyLines) → นัดอะไร → Note → ทนาย/สถานะ
  - `DetailModal.tsx`: header เป็น "นัดอะไร" + badge ฝ่าย/ทนาย/สถานะ, รายละเอียดเรียง ศาล → วันที่ → เวลา → หมายเลขคดี → ชื่อโจทก์ - จำเลย (มีผู้ร้อง/ผู้คัดค้านด้วย) → นัดอะไร → Note
  - `SharedView.tsx`, `share.ts` (ข้อความแชร์/ICS/Google Calendar), `Timeline.tsx` รองรับคู่ความหลายคนและข้อมูลเก่า (legacy `client_name` แสดงเป็น "ลูกความ")
- **ฐานข้อมูล** (`supabase/schema.sql`): เพิ่มคอลัมน์ `hearing_type`, `plaintiffs text[]`, `defendants text[]`, `petitioners text[]`, `objectors text[]` (มี `alter table ... add column if not exists`) + อัปเดต `search_appointments` ให้ค้นชื่อคู่ความทุกฝ่าย/นัดอะไร
  - ถ้ายังไม่รัน `schema.sql` ซ้ำ แอปจะยังซิงก์ได้ด้วยการ fallback ส่งเฉพาะคอลัมน์เดิม (แต่ข้อมูลใหม่จะไม่ถูกบันทึกลงคลาวด์จนกว่าจะรัน SQL) — รันบน Supabase แล้ว

### 4.5 นำเข้าข้อมูลคลังคดี/นัดหมายจากรายการตรวจสอบ (ม.ค.–มี.ค. 2570)
- นำเข้าข้อมูลจริงเข้า Supabase project `jifbyqlwrcyowedqgxfl` แล้ว:
  - `legal_cases` 15 คดี (มีชื่อโจทก์/จำเลย, เลขคดีแดงในหมายเหตุ, สถานะคลังคดี/ข้อคลาดเคลื่อน) — สถานะ `active` สำหรับคดีที่พบในคลัง, `pending` สำหรับคดีที่ไม่พบ/ไม่มีวันนัด
  - `appointments` 16 นัด (จาก 17 รายการ — `มE29/2564` ไม่มีวันนัด จึงเก็บเฉพาะคดี) พร้อมวันที่ เวลา (เริ่ม +1 ชม.), ศาล, เลขคดี, นัดอะไรใน Note และชื่อคู่ความ
  - ใช้ `id` แบบ deterministic (md5) → นำเข้าซ้ำได้ไม่เกิดข้อมูลซ้ำ
- เพิ่มคอลัมน์ใหม่ (`hearing_type`, `plaintiffs`, `defendants`, `petitioners`, `objectors`, `procedure_type`, `stage`) และอัปเดตข้อมูลผ่าน SQL บน Supabase เรียบร้อยแล้ว — ไฟล์ seed มีชื่อคู่ความจริงจึงเก็บไว้นอก git (สำเนาที่ `%TEMP%\\opencode\\import_appointments_2570.sql`) ไม่ commit เข้า repository
- ไฟล์สำรองข้อมูลก่อนนำเข้าเก็บไว้ที่ temp (`backup_legal_cases.json`, `backup_appointments.json`) ไม่ได้เข้าคลัง git

### 4.6 ปรับความสวยงาม/ลำดับสายตา ตาม UX Textbook (local only)
อ่านแนวทางจาก `ui-ux-design-library`: *The Basics of UX Design*, *The Building Blocks of Visual Hierarchy* (Size / Color / Layout / Spacing / Style), *White Space in Web UI Design*, *Meaningful Mobile Typography*
- **แก้บั๊กเวลาจาก Postgres**: `time` ส่งกลับมาเป็น `HH:mm:ss` ทำให้แสดง "09.00:00 น." → normalize เป็น `HH:mm` ที่ store (`normalize` + snapshot เดิม), `searchRemote`, และ `thaiTimeLabel` / `thaiTimeRange` / `thaiTimeWords` / `useUpcoming` / `share.ts` กันทุกจุด (Timeline, Detail, SharedView, UpcomingBanner, Dashboard, CasesView, DeleteConfirm, ics filename, ปฏิทิน)
- **การ์ดนัดใน Timeline** ออกแบบใหม่ตาม visual hierarchy:
  - จุดโฟกัสเดียว: บล็อก "นัดอะไร" พื้นอุ่น `#F8F6F1` + ไอคอนสีน้ำเงิน
  - ลดแคปซูล/เส้นคั่น: รวมวันที่/เวลา/เลขคดีเป็นบรรทัด meta เดียว (เลขคดีเน้นสีน้ำเงิน), เอา badge ฝ่ายไปไว้แถบล่าง
  - คู่ความใช้แนว label–value คอลัมน์เดียว (โจทก์/จำเลย/ผู้ร้อง/ผู้คัดค้าน) แทนแคปซูลซ้อนกัน อ่านชื่อยาวง่ายขึ้น
  - typography ลดจำนวนระดับ: ศาล 15.5 / นัดอะไร 14 / คู่ความ 13–14 / meta 12.5 / footer 11.5
- **หน้ารายละเอียดนัด** จัดกลุ่มข้อมูลด้วย proximity + whitespace:
  - Header: eyebrow "รายละเอียดนัดหมาย" + ชื่อ "นัดอะไร" 20px + meta ผู้รับผิดชอบ/ฝ่าย/สถานะ
  - การ์ดศาล (bg อุ่น), การ์ดวันที่+เวลาแบบ 2 คอลัมน์, แถวเลขคดี, การ์ดคู่ความ, บล็อก "นัดอะไร" สีฟ้าอ่อน, บล็อก Note
  - ลดไอคอนวงกลมซ้ำ 8 แถว → ใช้ label ไอคอนเล็ก + การ์ดจัดกลุ่ม
- **การ์ดคดีในคลังคดี** ลดแคปซูล 5 อันด้านล่าง → แถว label–value โจทก์/จำเลย + บรรทัดศาล/ชั้นศาล + footer เมตาน้ำหนักเบา
- `PartyLines` เปลี่ยนจากแคปซูลเป็นคอลัมน์ label สี (โจทก์ฟ้า / จำเลยส้ม / ผู้ร้องม่วง / ผู้คัดค้านน้ำตาล) + ชื่อตัวอักษร ink

### 4.7 ปรับภาพรวม (Dashboard) + ปฏิทินรายเดือน ให้ใกล้แนว Apple / Google Calendar (local only)
- **ปฏิทินรายเดือน** (`MonthView.tsx`):
  - ตารางเดือนเต็มสัปดาห์ แสดงวันของเดือนก่อน/ถัดไปแบบจาง ๆ (แตะเพื่อกระโดดเดือนได้) แบบ Apple/Google Calendar
  - วันที่เลือก = วงกลมทึบสีน้ำเงิน / วันนี้ = ตัวเลขสีน้ำเงินหนา
  - ใช้ **จุดสีสูงสุด 3 จุดใต้ตัวเลข** แทนป้ายตัวเลขจำนวนนัด (ลดความรก), วันที่เลือกยังเห็นจุดสีน้ำเงิน
  - หัวเดือนตัวหนาขนาด 18px + ปุ่มลูกศร 44px, เส้นคั่น weekday, **ปัดซ้าย/ขวาบนตารางเพื่อเปลี่ยนเดือน** (touch swipe)
- **ภาพรวม** (`DashboardView.tsx`, `App.tsx`):
  - Hero: eyebrow + วันที่ตัวหนา + สรุป "วันนี้ x นัด · นัดล่วงหน้า y นัด" + ปุ่มหลัก 2 ปุ่ม
  - สถิติ 4 ช่องรวมเป็นการ์ดเดียวแบ่ง 2×2 ด้วยเส้น hairline (แบบ widget iOS) ลดน้ำหนักการ์ดซ้ำซ้อน
  - เปลี่ยนการ์ด "ใน 7 วันข้างหน้า" → **"นัดล่วงหน้า"** (นับนัดที่ยังไม่ถึงทั้งหมด) และแตะแล้ว **กระโดดไปเดือนของนัดถัดไป** พร้อมเลือกวันนั้นทันที
  - สถานะคดี: ยุบเป็น progress bar แบบ flex (แก้บั๊กเดิมที่แถบสีเขียวแสดงแม้ยอดเสร็จสิ้นเป็น 0) + ปุ่มสถานะแนวนอนกระชับ 3 ปุ่ม
  - นัดหมายถัดไป: การ์ด agenda แบบ Apple Calendar (date badge วัน+เดือน / เวลา / นัดอะไร / ศาล · ทนาย)
  - ภาระงานทนาย: จัดระยะใหม่ เพิ่ม chevron ท้ายแถว ลบข้อความช่วยเหลือซ้ำซ้อนและ footer ที่ไม่จำเป็น
- `UpcomingBanner`: ถ้านัดไกลเกิน 1 วัน แสดง "อีก N วัน" แทน "อีก 525 ชม."

## 5. สิ่งที่ตรวจแล้วในรอบนี้
- `npm run build` ผ่าน (125 modules, ไม่มี TS error)
- `impeccable detect --json src` = `[]` (0 findings)
- ตรวจด้วยเบราว์เซอร์ (local preview + mock ข้อมูล/เซสชัน):
  - หน้า guest, หน้าคดี, รายละเอียดคดี (timeline), ฟอร์มเพิ่มคดี (category picker), ฟอร์มเพิ่มนัด (เลือกคดี → ฟอร์มย่อ)
  - Dashboard: แตะสถานะ "รอพิจารณา" → หน้าคดีกรองเฉพาะคดีรอพิจารณา; แตะชื่อทนาย → หน้าวันนี้กรองทนายนั้น; สลับแท็บกลับหน้าคดีแล้วตัวกรองถูกล้างเป็น "ทั้งหมด" ตามที่ออกแบบ
  - รายละเอียดนัด: ปุ่ม 8 ปุ่มแบ่ง 3 กลุ่มครบ, กดลบ (กดค้าง) → toast "เลิกทำ" → กดแล้วนัดกลับมาใน localStorage/รายการ
  - ลบคดี → toast "เลิกทำ" → กดแล้วคดีกลับมา
  - คิวรอซิงก์: แสดง 2 รายการ (นัดหมายถูกลบ + คดีรอ upsert) แยกกลุ่ม + error ล่าสุด + ปุ่มลองซิงก์
  - จอ admin (mock profile admin): เปิดจากเมนูได้, เปลี่ยน role + เปิดใช้งานผู้ขอใหม่สำเร็จ (summary อัปเดต 4/4/0), แถวบัญชีตัวเองถูกล็อกพร้อมคำอธิบาย
  - ฟอร์มเพิ่มนัด: ลำดับฟิลด์เริ่มที่ศาล → วันที่ → เวลา → หมายเลขคดี → โจทก์/จำเลย → ผู้ร้อง/ผู้คัดค้าน → นัดอะไร → Note; เพิ่มโจทก์ 3 คน (คั่น comma), ผู้ร้อง 2 คน, ผู้คัดค้าน 1 คน, เลือกนัดสืบพยาน, บันทึกแล้วข้อมูลใน localStorage มี arrays ครบและ `client_name` ถูก derive
  - การ์ด Timeline และรายละเอียดนัดแสดงตามลำดับใหม่ครบ (รวมผู้ร้อง/ผู้คัดค้าน), ข้อมูลเก่าที่ยังมีแค่ `client_name` ยังแสดงได้
  - ต้องรัน `supabase/schema.sql` ซ้ำบน Supabase เพื่อสร้างคอลัมน์ใหม่ (`hearing_type`, `plaintiffs`, `defendants`, `petitioners`, `objectors`) และอัปเดตฟังก์ชันค้นหา

## 6. ความเสี่ยง / หนี้ทางเทคนิคที่ควรทำต่อ
- Guest read-only เข้าถึงข้อมูลนัดทั้งหมดผ่าน anon key (เป็นข้อกำหนดธุรกิจ — ควรพิจารณา PIN/ปิด guest หากข้อมูลอ่อนไหว)
- แคชในเครื่อง (localStorage/IndexedDB) ไม่เข้ารหัส — ควรมี device passcode
- การป้องกัน "ไม่ให้แก้บัญชีตัวเอง/ผู้ดูแลหลัก" เป็นการล็อกที่ UI — RLS ยังอนุญาตให้ admin แก้ `user_profiles` แถวตัวเองได้ หากต้องการบังคับที่ฐานข้อมูลให้เพิ่ม trigger (ยังไม่ได้แก้ SQL รอบนี้)
- การสร้าง/ลบบัญชี auth ผู้ใช้ต้องทำผ่าน Supabase Dashboard (client ไม่มี service role key — ตั้งใจไม่ใส่)
- Undo ทำงานผ่าน outbox ปกติ: ถ้าลบแล้วปิดแอปก่อนกด "เลิกทำ" จะไม่สามารถกู้จาก UI ได้ (แต่ข้อมูลยังอยู่ในเครื่องจนกว่าจะซิงก์)
- ต้องรัน `supabase/auth_roles.sql` + `supabase/cases_schema.sql` เวอร์ชันล่าสุด และรอ Vercel deploy เมื่อสั่ง push

## 7. ไฟล์ที่แก้ในรอบนี้ (uncommitted)
- `src/App.tsx`
- `src/types.ts`
- `src/lib/appointments.ts` (ใหม่)
- `src/lib/share.ts`
- `src/lib/search.ts`
- `src/lib/cases.ts`
- `src/store/useAppointments.ts`
- `src/components/AppointmentSheet.tsx`
- `src/components/PartyListEditor.tsx` (ใหม่)
- `src/components/PartyLines.tsx` (ใหม่)
- `src/components/Timeline.tsx`
- `src/components/DetailModal.tsx`
- `src/components/SharedView.tsx`
- `src/components/AdminUsersSheet.tsx` (ใหม่)
- `src/components/SyncQueueSheet.tsx` (ใหม่)
- `src/components/CasesView.tsx`
- `src/components/DashboardView.tsx`
- `src/components/DeleteConfirm.tsx`
- `src/components/DetailModal.tsx`
- `src/components/Drawer.tsx`
- `src/components/CalendarStrip.tsx`
- `src/components/MonthView.tsx`
- `src/components/UpcomingBanner.tsx`
- `src/index.css`
- `src/store/useAppointments.ts`
- `src/store/useCases.ts`
- `supabase/schema.sql`
- `UX_REPORT.md` (ไฟล์รายงานนี้)
