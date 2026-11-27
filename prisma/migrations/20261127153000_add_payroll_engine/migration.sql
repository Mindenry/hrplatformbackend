-- Payroll engine: columns for a real monthly run + settings table
-- ข้อมูลเดิมใน PayrollRecord (จาก seed) เป็นแบบไม่มี month/year จึง backfill จาก period ก่อน

ALTER TABLE "PayrollRecord"
  ADD COLUMN "approvedAt" TIMESTAMP(3),
  ADD COLUMN "approvedById" INTEGER,
  ADD COLUMN "breakdown" JSONB,
  ADD COLUMN "grossSalary" DOUBLE PRECISION NOT NULL DEFAULT 0,
  ADD COLUMN "lateDeduction" DOUBLE PRECISION NOT NULL DEFAULT 0,
  ADD COLUMN "lateMinutes" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "month" INTEGER,
  ADD COLUMN "overtimeHours" DOUBLE PRECISION NOT NULL DEFAULT 0,
  ADD COLUMN "personalIncomeTax" DOUBLE PRECISION NOT NULL DEFAULT 0,
  ADD COLUMN "socialSecurity" DOUBLE PRECISION NOT NULL DEFAULT 0,
  ADD COLUMN "unpaidLeaveDays" DOUBLE PRECISION NOT NULL DEFAULT 0,
  ADD COLUMN "unpaidLeaveDeduction" DOUBLE PRECISION NOT NULL DEFAULT 0,
  ADD COLUMN "year" INTEGER;

-- backfill: period อาจเป็น "2026-11" หรือรูปแบบอื่น ใช้ calculatedAt เป็น fallback
UPDATE "PayrollRecord"
SET
  "year" = COALESCE(
    NULLIF(regexp_replace("period", '^.*?(\d{4}).*$', '\1'), '')::int,
    EXTRACT(YEAR FROM "calculatedAt")::int
  ),
  "month" = COALESCE(
    NULLIF(regexp_replace("period", '^\d{4}\D+(\d{1,2}).*$', '\1'), '')::int,
    EXTRACT(MONTH FROM "calculatedAt")::int
  );

ALTER TABLE "PayrollRecord"
  ALTER COLUMN "month" SET NOT NULL,
  ALTER COLUMN "year" SET NOT NULL,
  ALTER COLUMN "status" SET DEFAULT 'DRAFT';

-- กันแถวซ้ำต่อคนต่อเดือน ก่อนสร้าง unique index
DELETE FROM "PayrollRecord" a
USING "PayrollRecord" b
WHERE a.id < b.id
  AND a."userId" = b."userId"
  AND a."year" = b."year"
  AND a."month" = b."month";

CREATE TABLE "PayrollSettings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "socialSecurityRate" DOUBLE PRECISION NOT NULL DEFAULT 0.05,
    "socialSecurityMaxBase" DOUBLE PRECISION NOT NULL DEFAULT 15000,
    "socialSecurityMinBase" DOUBLE PRECISION NOT NULL DEFAULT 1650,
    "otRateWeekday" DOUBLE PRECISION NOT NULL DEFAULT 1.5,
    "otRateHoliday" DOUBLE PRECISION NOT NULL DEFAULT 3,
    "workingDaysPerMonth" INTEGER NOT NULL DEFAULT 22,
    "workingHoursPerDay" DOUBLE PRECISION NOT NULL DEFAULT 8,
    "lateGraceMinutes" INTEGER NOT NULL DEFAULT 0,
    "lateDeductionPerMinute" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "personalAllowance" DOUBLE PRECISION NOT NULL DEFAULT 60000,
    "expenseAllowanceRate" DOUBLE PRECISION NOT NULL DEFAULT 0.5,
    "expenseAllowanceMax" DOUBLE PRECISION NOT NULL DEFAULT 100000,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PayrollSettings_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "PayrollRecord_year_month_idx" ON "PayrollRecord"("year", "month");
CREATE UNIQUE INDEX "PayrollRecord_userId_year_month_key" ON "PayrollRecord"("userId", "year", "month");
