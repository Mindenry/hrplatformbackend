# Database Reset Guide

## วิธี Reset Database และ Seed ข้อมูลใหม่

### วิธีที่ 1: ใช้ Script (แนะนำ)

#### Windows (PowerShell)
```powershell
npm run db:reset
```

หรือ
```powershell
.\scripts\reset-db.ps1
```

#### Linux/Mac
```bash
npm run db:reset
```

หรือ
```bash
chmod +x scripts/reset-db.sh
./scripts/reset-db.sh
```

### วิธีที่ 2: ใช้ Command โดยตรง

```bash
# 1. Reset database (ลบข้อมูลทั้งหมด)
npx prisma migrate reset --force

# 2. Run migrations
npx prisma migrate dev

# 3. Generate Prisma Client
npx prisma generate

# 4. Seed data
npm run seed
```

### วิธีที่ 3: Force Reset (เร็วที่สุด)

```bash
npm run db:reset:force
```

## สิ่งที่ Script จะทำ

1. ✅ ลบข้อมูลทั้งหมดใน database
2. ✅ รัน migrations ทั้งหมด
3. ✅ Generate Prisma Client
4. ✅ Seed ข้อมูลตัวอย่าง (users, departments, expenses with line items, etc.)

## ข้อมูลที่ Seed

- 👥 Users (CEO, HR, Managers, Employees)
- 🏢 Departments & Positions
- 📋 Leave Types & Quotas
- 💰 Sample Expenses with Line Items
- 📊 Attendance Records
- 📝 Leave Requests
- ⏰ OT Requests
- และอื่นๆ

## หมายเหตุ

⚠️ **คำเตือน**: การ reset database จะลบข้อมูลทั้งหมด! ใช้เฉพาะใน development environment

## Troubleshooting

### Error: DATABASE_URL not set
ตรวจสอบว่าไฟล์ `.env` มี `DATABASE_URL` ตั้งค่าไว้

### Error: Migration failed
ลองลบ folder `prisma/migrations` และรันใหม่:
```bash
rm -rf prisma/migrations
npm run db:reset
```

### Error: Seed failed
ตรวจสอบว่า database connection ทำงานได้:
```bash
npx prisma db pull
```

