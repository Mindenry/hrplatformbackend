/*
  Warnings:

  - You are about to drop the column `providentFund` on the `PayrollRecord` table. All the data in the column will be lost.
  - You are about to drop the column `socialSecurity` on the `PayrollRecord` table. All the data in the column will be lost.
  - You are about to drop the column `tax` on the `PayrollRecord` table. All the data in the column will be lost.
  - You are about to drop the column `taxBreakdown` on the `PayrollRecord` table. All the data in the column will be lost.
  - You are about to drop the column `taxableIncome` on the `PayrollRecord` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "PayrollRecord" DROP COLUMN "providentFund",
DROP COLUMN "socialSecurity",
DROP COLUMN "tax",
DROP COLUMN "taxBreakdown",
DROP COLUMN "taxableIncome",
ALTER COLUMN "status" SET DEFAULT 'Paid';

-- CreateTable
CREATE TABLE "ExpenseLineItem" (
    "id" SERIAL NOT NULL,
    "expenseId" INTEGER NOT NULL,
    "itemName" TEXT NOT NULL,
    "quantity" DOUBLE PRECISION NOT NULL DEFAULT 1,
    "unitPrice" DOUBLE PRECISION NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "category" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ExpenseLineItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ExpenseLineItem_expenseId_idx" ON "ExpenseLineItem"("expenseId");

-- AddForeignKey
ALTER TABLE "ExpenseLineItem" ADD CONSTRAINT "ExpenseLineItem_expenseId_fkey" FOREIGN KEY ("expenseId") REFERENCES "Expense"("id") ON DELETE CASCADE ON UPDATE CASCADE;
