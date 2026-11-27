-- จำนวนวันขาดงานที่ใช้หักเงินในงวด (แยกจากวันลาที่ไม่ได้รับค่าจ้าง)
ALTER TABLE "PayrollRecord" ADD COLUMN "absentDays" DOUBLE PRECISION NOT NULL DEFAULT 0;
