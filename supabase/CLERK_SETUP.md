# ตั้งค่า Clerk Login คู่กับ Supabase (สำหรับแอป Vite)

> **Production บน `*.vercel.app` (เช่น `calender-pi-ten.vercel.app`)**
> - Clerk ใช้ app-origin proxy `https://calender-pi-ten.vercel.app/__clerk` (ไม่ต้องตั้ง DNS สำหรับ `vercel.app`)
> - แอปตั้ง `proxyUrl` เป็น `/__clerk` อัตโนมัติเมื่อ host ลงท้าย `.vercel.app` และใช้ `pk_live_...`
> - ต้องตั้ง Vercel Production env: `VITE_CLERK_PUBLISHABLE_KEY=pk_live_...` และ `CLERK_SECRET_KEY=sk_live_...` (secret เป็น server-side เท่านั้น)
> - Vercel Function `api/clerk-proxy.ts` + rewrite ใน `vercel.json` ทำหน้าที่ proxy `/__clerk/*` → `https://frontend-api.clerk.dev/*` (รวมถึง JWKS `/__clerk/.well-known/jwks.json`)
> - บน `vercel.app` อีเมลยืนยัน/รีเซ็ตรหัสผ่านจะใช้โครงสร้างอีเมลร่วม `accounts.dev`; ถ้าต้องการอีเมลแบรนด์เอง/Link auth/invitations ควรใช้ custom domain
> - SDK: `@clerk/react` เวอร์ชันล่าสุด (รองรับ Core 3 / Vercel auto-proxy)

แอปนี้รองรับล็อกอิน 2 ทาง:
1. **Supabase Auth** (อีเมล/รหัสผ่านในหน้าต่างของแอป)
2. **Clerk Login** (แสดงปุ่มเมื่อตั้งค่า `VITE_CLERK_PUBLISHABLE_KEY`)

ทั้งสองทางใช้สิทธิ์เดียวกันจาก `public.user_profiles` (admin / staff / viewer)
และผู้เยี่ยมชมที่ยังไม่ล็อกอินดูนัดหมายได้อย่างเดียวผ่าน RLS

## ขั้นตอนตั้งค่า Clerk + Supabase

### 1) สร้าง Clerk application
- คัดลอก **Publishable Key** (`pk_test_...` หรือ `pk_live_...`)

### 2) สร้าง JWT Template ใน Clerk
Clerk Dashboard → **JWT Templates** → New → Blank ตั้งชื่อว่า **`supabase`**
ใส่ claims:

```json
{
  "role": "authenticated",
  "email": "{{user.primary_email_address}}"
}
```

> `sub` Clerk ใส่เป็น user id (`user_xxx`) ให้อัตโนมัติ

### 3) เพิ่ม Clerk เป็น Third-party auth ใน Supabase
Supabase Dashboard → **Authentication → Third-party auth providers** (หรือ Sign In / Providers ตามเวอร์ชัน Dashboard)
→ เพิ่ม **Clerk** และใส่ Frontend API URL ของ Clerk เช่น `https://your-app.clerk.accounts.dev`

### 4) ตั้งค่า Environment Variables
ใน Vercel (Production) หรือ `.env`:

```env
VITE_CLERK_PUBLISHABLE_KEY=pk_live_xxx
# ไม่ใส่ก็ได้ ค่าเริ่มต้นคือ supabase
VITE_CLERK_JWT_TEMPLATE=supabase
```

> ถ้าไม่ได้ตั้ง `VITE_CLERK_PUBLISHABLE_KEY` แอปจะซ่อนแท็บ Clerk และใช้ Supabase Auth อย่างเดียวโดยไม่พัง

### 5) สิทธิ์ผู้ดูแลระบบ
- อีเมล `phasinxpasumart@gmail.com` เป็น **admin อัตโนมัติ** ทั้งทาง Supabase Auth และ Clerk (ใน RLS และฝั่ง UI)
- ผู้ใช้ Clerk คนอื่นจะเป็น `staff` (แก้ไขได้) หรือกำหนด `publicMetadata.role` ใน Clerk เป็น `admin` / `staff` / `viewer` ได้
- ถ้าต้องการเปลี่ยนสิทธิ์เฉพาะคนในฐานข้อมูล:
  ```sql
  update public.user_profiles
  set role = 'viewer'
  where lower(email) = lower('someone@example.com');
  ```

## หมายเหตุด้านความปลอดภัย
- รหัสผ่าน Supabase Auth ถูก hash (bcrypt) ฝั่งเซิร์ฟเวอร์ Supabase ไม่เก็บ plaintext
- Clerk ตรวจสอบรหัสผ่าน/บัญชีให้ทั้งหมด แล้วออก JWT ที่ Supabase ตรวจสอบลายเซ็นก่อนอนุญาตเขียนข้อมูล
- RLS ใน `supabase/auth_roles.sql` บังคับว่าผู้เยี่ยมชม (anon) อ่านได้อย่างเดียว ส่วนการเขียนต้องเป็นสมาชิก active ที่มี role admin/staff
- ข้อมูลวิ่งผ่าน HTTPS/TLS ทั้งหมด
