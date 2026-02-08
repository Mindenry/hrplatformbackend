# วิธีรัน Seed Database สำหรับ Org Chart

## คำสั่งสำหรับรัน Seed

```bash
# วิธีที่ 1: ใช้ npx prisma db seed
npx prisma db seed

# วิธีที่ 2: ใช้ ts-node (ถ้ามี)
npx ts-node prisma/seed.ts

# วิธีที่ 3: ใช้ npm script (ถ้ามีใน package.json)
npm run seed
```

## โครงสร้าง Organization ที่จะถูกสร้าง

### CEO (1 คน)
- **ธนากร ประชารัฐ** (Tanakorn Pracharat) - EMP-CEO
  - Email: ceo@takohr.com
  - Role: CEO
  - Manager: ไม่มี (root level)

### Directors/Managers (4 คน) - รายงานต่อ CEO
1. **มาลี รักไทย** (Malee Rakthai) - Engineering Manager
2. **วิชัย เก่งมาก** (Wichai Kengmak) - Sales Manager  
3. **วิกรม วงศ์เพชร** (Vikrom Wongpetch) - Marketing Manager
4. **สมศักดิ์ ใจดี** (Somsak Jaidee) - HR Manager

### Employees (12 คน)

#### Engineering Department (4 คน) - รายงานต่อ Malee
- ประสิทธิ์ จบดี (Prasit Jobdee) - Senior Developer
- รัตนา มณีรัตน์ (Ratana Maneerat) - Junior Developer
- ธงชัย มีโชค (Thongchai Meechok) - DevOps Engineer
- ณวัฒน์ แก้วตา (Nawat Kaewta) - QA Engineer

#### Sales Department (2 คน) - รายงานต่อ Wichai
- สมชาย ขยัน (Somchai Khayan) - Sales Executive
- ชบา ดอกไม้ (Chaba Dokmai) - Sales Support

#### Marketing Department (2 คน) - รายงานต่อ Vikrom
- นิภา ศรีสุข (Nipa Srisuk) - Marketing Officer
- อาทิตย์ ตะวัน (Arthit Tawan) - Graphic Designer

#### HR Department (1 คน) - รายงานต่อ Somsak
- พิม สวยงาม (Pim Suayngam) - Recruiter

#### Accounting Department (2 คน) - รายงานต่อ CEO
- กัญญา จริงใจ (Kanya Jingjai) - Accountant
- ศิริพร วงษา (Siriporn Wongsa) - Finance Officer

#### Admin (1 คน) - รายงานต่อ CEO
- แอดมิน ผู้ดูแลระบบ (Admin User) - HR Admin

## รวมทั้งหมด: 17 คน

## หมายเหตุ

- Password สำหรับทุกคน: `password123`
- หลังจากรัน seed แล้ว ให้รีเฟรชหน้า Org Chart เพื่อดูผลลัพธ์
- ถ้ายังไม่เห็นพนักงาน ให้ตรวจสอบว่า:
  1. Seed script รันสำเร็จหรือไม่
  2. มี error ใน console หรือไม่
  3. Database connection ถูกต้องหรือไม่

