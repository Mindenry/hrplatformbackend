-- AlterTable
ALTER TABLE "Company" ADD COLUMN     "faceVerificationEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "timezone" TEXT NOT NULL DEFAULT 'Asia/Bangkok',
ADD COLUMN     "workEndTime" TEXT NOT NULL DEFAULT '18:00',
ADD COLUMN     "workStartTime" TEXT NOT NULL DEFAULT '09:00';
