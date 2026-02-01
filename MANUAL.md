# HR Platform Backend Manual

คู่มือการใช้งานและการจัดการ Backend (Node.js + Prisma + PostgreSQL)

## 1. การติดตั้งและเริ่มต้น (Setup)

ต้องมั่นใจว่าลง Node.js และ PostgreSQL เรียบร้อยแล้ว

```bash
# ติดตั้ง dependencies
npm install

# สร้างไฟล์ .env (ถ้ายังไม่มี) และตั้งค่า DATABASE_URL
# ตัวอย่าง:
# DATABASE_URL="postgresql://postgres:password@localhost:5432/hr_platform?schema=public"
```

## 2. การจัดการ Database (Prisma)

### อัพเดท Database Schema (`prisma db push`)
คำสั่งนี้จะทำการแก้ไข structure ของ database ให้ตรงกับไฟล์ `prisma/schema.prisma` โดยไม่ต้องสร้าง migration file (เหมาะสำหรับช่วง dev)

```bash
npx prisma db push
```
หรือผ่าน npm script:
```bash
npm run prisma:push
```

### สร้าง Client ใหม่ (`prisma generate`)
ทุกครั้งที่มีการเปลี่ยน `schema.prisma` หลังจาก push แล้ว ต้อง run คำสั่งนี้เพื่อให้ code ในโปรเจครู้จัก type ใหม่ๆ

```bash
npx prisma generate
```
หรือ:
```bash
npm run prisma:generate
```

### การลงข้อมูลตัวอย่าง (`seed`)
หากต้องการล้างข้อมูลเก่าและลงข้อมูลใหม่ตามไฟล์ `prisma/seed.ts`:

```bash
npm run seed
```

## 3. การรัน Server

### โหมด Development (มี Hot Reload)
```bash
npm run dev
```
Default Port: `5001` (แก้ไขได้ใน `src/server.ts` หรือ `.env`)

### โหมด Production
```bash
npm run build
npm start
```

## 4. ปัญหาที่พบบ่อย (Troubleshooting)

### Error: `File locked` หรือ `EPERM`
มักเกิดจากรันคำสั่ง `prisma generate` หรือ `db push` ในขณะที่ server กำลังรันอยู่
**วิธีแก้:** กด `Ctrl + C` เพื่อปิด server ก่อน แล้วรันคำสั่งใหม่

### Error: `TS2769` หรือ Type Error ต่างๆ
มักเกิดจาก Prisma Client ไม่ตรงกับ Schema ปัจจุบัน
**วิธีแก้:** รัน `npx prisma generate`

### Login Error 500
อาจเกิดจาก Database structure ไม่ตรงกับ Code (เช่น มีฟิลด์ใหม่แต่ใน DB ไม่มี)
**วิธีแก้:** รัน `npx prisma db push`
