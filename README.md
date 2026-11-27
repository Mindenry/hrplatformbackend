# HR Platform API

API กลางที่เว็บ `people-harmony` และแอป `hrmobile` เรียกใช้ ทั้งสองฝั่งไม่ได้คุยกับฐานข้อมูลเอง ทุกอย่างผ่าน service นี้

เขียนด้วย Express, TypeScript, Prisma และ PostgreSQL โครงสร้างเป็น controller, service และ route แยกกันชัดเจน ส่วนกฎที่ต้องตรวจสอบได้ เช่น เงินเดือนและสายอนุมัติ อยู่ใน `src/services`

## สิ่งที่ต้องมี

- Node.js 20 ขึ้นไป
- PostgreSQL 16 ขึ้นไป
- npm

ถ้าอยากใช้ Docker แทน ให้ใช้ `docker-compose.yml` ที่ repo แม่ ซึ่ง build backend ตัวนี้พร้อมฐานข้อมูลอยู่แล้ว

## ติดตั้งในเครื่อง

```bash
npm install
cp .env.example .env
```

แก้ค่าอย่างน้อยสามตัวใน `.env`

```
DATABASE_URL="postgresql://postgres:รหัส@localhost:5432/hr_platform?schema=public"
JWT_SECRET="สุ่มด้วย openssl rand -base64 32"
CORS_ORIGIN=http://localhost:5173
```

สร้างตารางและเริ่มเซิร์ฟเวอร์

```bash
npx prisma migrate deploy
npm run dev
```

เปิด `http://localhost:5001/health` จะได้ `{"status":"ok"}` และ `http://localhost:5001/health/detailed` จะตรวจการเชื่อมต่อฐานข้อมูลให้ด้วย

ยังไม่ต้อง seed ถ้าจะใช้งานจริง เปิดเว็บแล้วทำหน้าติดตั้งระบบ ซึ่งจะสร้างผู้ดูแลคนแรกและข้อมูลพื้นฐานให้

## ตัวแปร environment

| ชื่อ | ค่าเริ่มต้น | ใช้ทำอะไร |
|---|---|---|
| `NODE_ENV` | `development` | โหมดการทำงาน |
| `PORT` | `5001` | พอร์ตของ API |
| `DATABASE_URL` | ไม่มี | ที่อยู่ฐานข้อมูล PostgreSQL |
| `TEST_DATABASE_URL` | `postgresql://test:test@localhost:5432/hr_platform_test` | ฐานข้อมูลสำหรับเทสต์ |
| `JWT_SECRET` | ไม่มี | ลงนาม access token ต้องตั้งใน production |
| `ACCESS_TOKEN_TTL` | `15m` | อายุ access token |
| `REFRESH_TOKEN_TTL_DAYS` | `30` | อายุ refresh token |
| `CORS_ORIGIN` | `http://localhost:5173,http://localhost:8081` | โดเมนที่อนุญาต คั่นด้วย comma หรือ `*` |
| `COMPANY_NAME` | `People Harmony` | ชื่อบริษัทเริ่มต้น |
| `MOBILE_APP_URL` | `http://localhost:8081` | URL ที่ใช้ในลิงก์สำหรับมือถือ |
| `LOG_LEVEL` | `info` | ระดับ log ของ winston |
| `ENABLE_MONITORING` | `false` | เปิด log สุขภาพระบบเป็นระยะ |
| `REQUEST_TIMEOUT` | `30000` | เวลารอคำขอ (มิลลิวินาที) |
| `RATE_LIMIT_WINDOW_MS` | `900000` | ช่วงเวลาของ rate limit ทั่วไป |
| `RATE_LIMIT_MAX_REQUESTS` | `1000` | จำนวนคำขอสูงสุดต่อช่วง |
| `AUTH_RATE_LIMIT_MAX` | `100` (`5` ในโหมดเทสต์) | จำนวนครั้งที่เรียก login หรือ refresh ได้ |

`JWT_SECRET` ที่ปล่อยเป็นค่าเริ่มต้นจะทำให้ token ปลอมได้ ตั้งก่อนเปิดใช้งานจริงทุกครั้ง

## คำสั่งที่ใช้บ่อย

| คำสั่ง | ทำอะไร |
|---|---|
| `npm run dev` | รันด้วย nodemon และ ts-node |
| `npm run build` | compile เป็น `dist/` |
| `npm start` | รันไฟล์ที่ build แล้ว |
| `npm test` | รัน Jest ทั้งหมด |
| `npm run test:watch` | รันเทสต์แบบเฝ้าไฟล์ |
| `npm run test:coverage` | ออก report ความครอบคลุม |
| `npm run seed` | ใส่ข้อมูลเดโม 17 พนักงาน |
| `npm run prisma:generate` | สร้าง Prisma client |
| `npm run prisma:push` | ดัน schema โดยไม่สร้าง migration |
| `npm run db:reset` | ล้างฐานข้อมูล |
| `npm run db:reset:force` | ล้าง migrate ใหม่และ seed |
| `npm run office:bangkok` | ตั้งพิกัดสำนักงานกลับเป็นกรุงเทพ |
| `npm run office:emulator` | ตั้งพิกัดให้ตรงกับ emulator สำหรับเดโม |
| `npm run backup:db` | สำรองฐานข้อมูล (ต้องมี bash) |

`db:reset` และ `db:reset:force` ลบข้อมูลทั้งหมด อย่ารันบนฐานข้อมูลจริง

## โครงสร้างโค้ด

```
src/
├── routes/          รวม endpoint และผูก middleware
├── controllers/     รับคำขอ ตรวจ input แล้วเรียก service
├── services/        กฎธุรกิจ เช่น payroll และ approval
├── middlewares/     auth, rate limit, upload, error handler
├── lib/             token และ audit log
├── utils/           prisma, pdf, logger, validation
└── __tests__/       Jest
```

จุดเริ่มอ่านที่เร็วที่สุดคือ `src/routes/index.ts` ซึ่งรวมทุกกลุ่ม endpoint ไว้ แล้วค่อยตามไปที่ controller และ service ของเรื่องนั้น

## กลุ่ม endpoint

ทุกเส้นทางยกเว้น `/health`, `/api/setup/public`, `/api/setup/first-admin`, `/api/auth/login`, `/api/auth/refresh`, `/api/auth/forgot-password`, `/api/auth/reset-password` และขั้นตอนรับคำเชิญ ต้องแนบ `Authorization: Bearer <token>`

| Base path | เรื่อง |
|---|---|
| `/api/auth` | login, refresh, logout, ลืมรหัสผ่าน, คำเชิญ, ข้อมูลตัวเอง |
| `/api/users` | จัดการผู้ใช้และสิทธิ์ |
| `/api/departments`, `/api/positions` | แผนกและตำแหน่ง |
| `/api/attendance` | ลงเวลาเข้า ออก ประวัติ และรายงาน |
| `/api/leaves` | คำขอลาและโควตา |
| `/api/ot` | คำขอ OT |
| `/api/approvals` | inbox รวม, สายอนุมัติ, การมอบอำนาจ |
| `/api/payroll` | คำนวณเงินเดือน สลิป ไฟล์ยื่นแบบ |
| `/api/setup` | สถานะการติดตั้งและสร้างผู้ดูแลคนแรก |
| `/api/holidays` | วันหยุดบริษัท |
| `/api/shifts` | กะ กลุ่มเวลา และตารางงาน |
| `/api/expenses` | ค่าใช้จ่ายและใบเสร็จ |
| `/api/assets` | ทรัพย์สินที่มอบให้พนักงาน |
| `/api/contracts` | สัญญาจ้างและการลงนาม |
| `/api/documents` | เอกสารรับรองและแบบฟอร์ม |
| `/api/kpi`, `/api/ai` | ตัวชี้วัดและบทวิเคราะห์ผลงาน |
| `/api/import`, `/api/ocr` | นำเข้าข้อมูลและอ่านเอกสาร |
| `/api/news`, `/api/notifications` | ข่าวและแจ้งเตือน |
| `/api/company` | ข้อมูลบริษัทและที่ตั้ง |
| `/api/upload` | รับไฟล์และรูป |

## การเข้าสู่ระบบ

`POST /api/auth/login` ตอบ `token` อายุ 15 นาที พร้อม `refreshToken` อายุ 30 วัน

- `POST /api/auth/refresh` ออก token ชุดใหม่และหมุน refresh token ทุกครั้ง
- ถ้า refresh token เก่าถูกนำมาใช้อีก ระบบจะเพิกถอนทั้งสายและบังคับ login ใหม่
- `POST /api/auth/logout` เพิกถอน session นั้น
- ทุกคำขอที่เขียนข้อมูลสำเร็จจะถูกบันทึกใน `AuditLog` พร้อมผู้ทำ, การกระทำ, entity, IP และ user agent

เว็บและมือถือต่ออายุ token เองแบบ single-flight ผู้ใช้จึงไม่ต้องล็อกอินใหม่ทุก 15 นาที

## สิทธิ์

มีสี่ระดับ `HR_ADMIN`, `CEO`, `MANAGER` และ `EMPLOYEE`

เว็บอนุญาตสามระดับแรก มือถือใช้ได้ทุกระดับ การแยกนี้อยู่ที่ `auth.controller.ts` ไม่ได้อยู่ที่ฝั่ง client อย่างเดียว

## เงินเดือน

สูตรและค่าคงที่อยู่ใน `src/services/payroll.service.ts`

| เรื่อง | กติกา |
|---|---|
| ค่าจ้างรายวัน | เงินเดือน ÷ 30 |
| ค่าจ้างรายชั่วโมง | เงินเดือน ÷ 240 |
| OT วันทำงาน | 1.5 เท่า |
| OT วันหยุดพักผ่อน | 2 เท่า |
| OT วันหยุดนักขัตฤกษ์ | 3 เท่า |
| ประกันสังคม | 5% ฐาน 1,650 ถึง 15,000 |
| ภาษี | ประมาณการรายปี ÷ 12 พร้อมยอดสะสมต้นปี |
| ค่าชดเชย | มาตรา 118 ตามอายุงาน |

เส้นทางที่ใช้บ่อย

```
POST /api/payroll/generate         คำนวณทั้งบริษัทเป็นงวดสถานะ DRAFT
GET  /api/payroll?month=&year=     ดูรายการและยอดรวม
PATCH /api/payroll/:id/approve     อนุมัติ
PATCH /api/payroll/:id/pay         บันทึกว่าจ่ายแล้ว
GET  /api/payroll/:id/payslip.pdf  สลิป PDF
POST /api/payroll/:id/share-link   ลิงก์ดาวน์โหลดอายุ 10 นาที
GET  /api/payroll/export/pnd1      ภ.ง.ด.1
GET  /api/payroll/export/sso       สปส.1-10
GET  /api/payroll/export/50tawi    หนังสือรับรองการหักภาษี
GET  /api/payroll/export/bank      ไฟล์โอนเงิน CSV
```

สลิป PDF ใช้ฟอนต์ไทยใน `src/assets/fonts` ถ้าอัปเดตระบบไฟล์ build ต้องแน่ใจว่าโฟลเดอร์นี้ถูกคัดลอกไปที่ `dist/assets` ด้วย ไม่อย่างนั้นภาษาไทยจะกลายเป็นสี่เหลี่ยม

## สายอนุมัติ

`src/services/approval.service.ts` ใช้ร่วมกันทั้งลา OT และค่าใช้จ่าย

- ตั้งชุดอนุมัติได้หลายขั้น เช่น หัวหน้างาน → HR → CEO
- ถ้าไม่ได้ตั้งชุดไว้ ระบบถอยไปใช้การอนุมัติชั้นเดียวแบบเดิม ข้อมูลเก่าจึงยังทำงานได้
- ผู้อนุมัติเห็นเฉพาะคำขอที่ถึงขั้นของตัวเอง พร้อม `currentStep` และ `totalSteps`
- มอบอำนาจตามช่วงวันที่ได้ และระบบบันทึกว่าผู้อนุมัติจริงคือใคร
- คำขอที่จบแล้วอนุมัติซ้ำจะได้ 409

## เทสต์

```bash
npm test
```

เทสต์ใช้ฐานข้อมูลแยก สร้างครั้งเดียว

```bash
createdb hr_platform_test
# ตั้ง TEST_DATABASE_URL ใน .env ชี้ไปที่ฐานข้อมูลนี้
```

ชุดทดสอบมี 27 เทสต์ ใน 5 ไฟล์ ครอบคลุมกฎเงินเดือน session และสายอนุมัติ ต้องมีฐานข้อมูลทดสอบที่ migrate แล้วจึงจะรันผ่าน

ระหว่างเทสต์ ตัวจำกัดการเรียก login จะเหลือ 5 ครั้งต่อช่วง เพื่อให้ทดสอบ rate limit ได้ บางครั้ง Jest จะเตือนว่า worker ปิดไม่สนิท แต่ผลเทสต์ยังผ่านตามปกติ

## ขึ้น production

```bash
npm run build
NODE_ENV=production npm start
```

สิ่งที่ต้องตั้งก่อนเปิดใช้

- `JWT_SECRET` ค่าสุ่มจริง
- `CORS_ORIGIN` เป็นโดเมนจริงของเว็บ
- reverse proxy ที่ทำ HTTPS และส่งต่อ `/api` และ `/uploads`
- สำรองฐานข้อมูลและโฟลเดอร์ `uploads/` เป็นประจำ

สคริปต์สำรองอยู่ใน `scripts/` แต่เป็น bash ถ้าเครื่องเป็น Windows ให้รันผ่าน WSL หรือ Git Bash

## แก้ปัญหา

| อาการ | สาเหตุและวิธีแก้ |
|---|---|
| `P1001 can't reach database` | ฐานข้อมูลยังไม่ขึ้น หรือ `DATABASE_URL` ผิด |
| `JWT_SECRET is required` ใน Docker | ยังไม่ได้ตั้งใน `.env` ที่ repo แม่ |
| login ได้ 429 | ชน rate limit รอ 15 นาที หรือเพิ่ม `AUTH_RATE_LIMIT_MAX` ชั่วคราว |
| PDF ภาษาไทยเป็นสี่เหลี่ยม | ฟอนต์ไม่ถูกคัดลอกไป `dist/assets/fonts` |
| เว็บเรียก API ไม่ได้ | `CORS_ORIGIN` ไม่ตรงกับโดเมนที่เปิดเว็บ |
| อัปโหลดรูปไม่ได้ | โฟลเดอร์ `uploads/` ไม่มีสิทธิ์เขียน หรือ `client_max_body_size` ของ nginx เล็กเกินไป |
