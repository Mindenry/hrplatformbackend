---
description: Reset database and seed with fresh data
---

# Reset Database & Seed

วิธีการรีเซ็ตฐานข้อมูลและเพิ่มข้อมูลตัวอย่างใหม่

## ขั้นตอน

// turbo-all

1. Navigate to backend directory:
```bash
cd c:\Users\Jackey\Documents\GitHub\hrplatformbackend
```

2. Reset the database (drops all tables and recreates):
```bash
npx prisma migrate reset --force
```

3. หรือถ้าต้องการแค่ seed ใหม่ (ไม่ drop schema):
```bash
npx prisma db seed
```

## บัญชีผู้ใช้งานที่สร้างจาก Seed

| Email | Password | Role |
|-------|----------|------|
| ceo@takohr.com | password123 | CEO |
| admin@takohr.com | password123 | HR_ADMIN |
| somsak@takohr.com | password123 | HR_ADMIN |
| malee@takohr.com | password123 | MANAGER |
| wichai@takohr.com | password123 | MANAGER (Sales) |
| vikrom@takohr.com | password123 | MANAGER (Marketing) |

พนักงานทั่วไป: prasit@, ratana@, somchai@, nipa@, thongchai@, pim@, arthit@, siriporn@, nawat@, chaba@takohr.com

## หมายเหตุ
- การ reset จะลบข้อมูลทั้งหมดและสร้างใหม่
- ตรวจสอบให้แน่ใจว่า backend ไม่ได้รันอยู่ก่อน reset
