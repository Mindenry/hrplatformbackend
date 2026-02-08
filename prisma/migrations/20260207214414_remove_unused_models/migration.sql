/*
  Warnings:

  - You are about to drop the column `breakEnd` on the `Shift` table. All the data in the column will be lost.
  - You are about to drop the column `breakStart` on the `Shift` table. All the data in the column will be lost.
  - You are about to drop the column `isDefault` on the `Shift` table. All the data in the column will be lost.
  - You are about to drop the column `nameTh` on the `Shift` table. All the data in the column will be lost.
  - You are about to drop the column `workDays` on the `Shift` table. All the data in the column will be lost.
  - You are about to drop the column `isSwapped` on the `ShiftAssignment` table. All the data in the column will be lost.
  - You are about to drop the column `approvedAt` on the `ShiftSwapRequest` table. All the data in the column will be lost.
  - You are about to drop the column `managerId` on the `ShiftSwapRequest` table. All the data in the column will be lost.
  - You are about to drop the column `respondedAt` on the `ShiftSwapRequest` table. All the data in the column will be lost.
  - You are about to drop the `Appointment` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `AppointmentParticipant` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `Badge` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `Quest` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `QuestProgress` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `QuestStep` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `Ticket` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `TicketComment` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `UserBadge` table. If the table is not empty, all the data it contains will be lost.
  - Added the required column `shiftId` to the `ShiftSwapRequest` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "ExpenseStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'PAID');

-- CreateEnum
CREATE TYPE "DocumentType" AS ENUM ('SALARY_CERTIFICATE', 'EMPLOYMENT_CERTIFICATE');

-- CreateEnum
CREATE TYPE "RequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'COMPLETED');

-- DropForeignKey
ALTER TABLE "Appointment" DROP CONSTRAINT "Appointment_createdBy_fkey";

-- DropForeignKey
ALTER TABLE "AppointmentParticipant" DROP CONSTRAINT "AppointmentParticipant_appointmentId_fkey";

-- DropForeignKey
ALTER TABLE "AppointmentParticipant" DROP CONSTRAINT "AppointmentParticipant_userId_fkey";

-- DropForeignKey
ALTER TABLE "QuestProgress" DROP CONSTRAINT "QuestProgress_questId_fkey";

-- DropForeignKey
ALTER TABLE "QuestProgress" DROP CONSTRAINT "QuestProgress_userId_fkey";

-- DropForeignKey
ALTER TABLE "QuestStep" DROP CONSTRAINT "QuestStep_questId_fkey";

-- DropForeignKey
ALTER TABLE "ShiftSwapRequest" DROP CONSTRAINT "ShiftSwapRequest_targetId_fkey";

-- DropForeignKey
ALTER TABLE "Ticket" DROP CONSTRAINT "Ticket_userId_fkey";

-- DropForeignKey
ALTER TABLE "TicketComment" DROP CONSTRAINT "TicketComment_ticketId_fkey";

-- DropForeignKey
ALTER TABLE "TimeGroup" DROP CONSTRAINT "TimeGroup_shiftId_fkey";

-- DropForeignKey
ALTER TABLE "UserBadge" DROP CONSTRAINT "UserBadge_badgeId_fkey";

-- DropForeignKey
ALTER TABLE "UserBadge" DROP CONSTRAINT "UserBadge_userId_fkey";

-- DropIndex
DROP INDEX "ShiftSwapRequest_requesterId_idx";

-- DropIndex
DROP INDEX "ShiftSwapRequest_targetId_idx";

-- AlterTable
ALTER TABLE "PayrollRecord" ADD COLUMN     "providentFund" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "socialSecurity" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "tax" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "taxBreakdown" JSONB,
ADD COLUMN     "taxableIncome" DOUBLE PRECISION NOT NULL DEFAULT 0,
ALTER COLUMN "status" SET DEFAULT 'Draft';

-- AlterTable
ALTER TABLE "Shift" DROP COLUMN "breakEnd",
DROP COLUMN "breakStart",
DROP COLUMN "isDefault",
DROP COLUMN "nameTh",
DROP COLUMN "workDays";

-- AlterTable
ALTER TABLE "ShiftAssignment" DROP COLUMN "isSwapped",
ADD COLUMN     "status" TEXT NOT NULL DEFAULT 'ASSIGNED';

-- AlterTable
ALTER TABLE "ShiftSwapRequest" DROP COLUMN "approvedAt",
DROP COLUMN "managerId",
DROP COLUMN "respondedAt",
ADD COLUMN     "shiftId" INTEGER NOT NULL,
ADD COLUMN     "targetShiftId" INTEGER,
ALTER COLUMN "targetId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "TimeGroup" ALTER COLUMN "shiftId" DROP NOT NULL;

-- DropTable
DROP TABLE "Appointment";

-- DropTable
DROP TABLE "AppointmentParticipant";

-- DropTable
DROP TABLE "Badge";

-- DropTable
DROP TABLE "Quest";

-- DropTable
DROP TABLE "QuestProgress";

-- DropTable
DROP TABLE "QuestStep";

-- DropTable
DROP TABLE "Ticket";

-- DropTable
DROP TABLE "TicketComment";

-- DropTable
DROP TABLE "UserBadge";

-- CreateTable
CREATE TABLE "Expense" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "category" TEXT NOT NULL,
    "description" TEXT,
    "receiptUrl" TEXT,
    "status" "ExpenseStatus" NOT NULL DEFAULT 'PENDING',
    "rejectionReason" TEXT,
    "approverId" INTEGER,
    "paymentMethod" TEXT,
    "paymentNote" TEXT,
    "paidAt" TIMESTAMP(3),
    "paidBy" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Expense_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DocumentRequest" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "type" "DocumentType" NOT NULL,
    "language" TEXT NOT NULL DEFAULT 'TH',
    "reason" TEXT,
    "status" "RequestStatus" NOT NULL DEFAULT 'PENDING',
    "generatedPdfUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DocumentRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Expense_userId_idx" ON "Expense"("userId");

-- CreateIndex
CREATE INDEX "DocumentRequest_userId_idx" ON "DocumentRequest"("userId");

-- AddForeignKey
ALTER TABLE "ShiftSwapRequest" ADD CONSTRAINT "ShiftSwapRequest_targetId_fkey" FOREIGN KEY ("targetId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Expense" ADD CONSTRAINT "Expense_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentRequest" ADD CONSTRAINT "DocumentRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TimeGroup" ADD CONSTRAINT "TimeGroup_shiftId_fkey" FOREIGN KEY ("shiftId") REFERENCES "Shift"("id") ON DELETE SET NULL ON UPDATE CASCADE;
