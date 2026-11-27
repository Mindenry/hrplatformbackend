-- CreateEnum
CREATE TYPE "ApprovalEntityType" AS ENUM ('LEAVE', 'OT', 'EXPENSE');

-- AlterTable
ALTER TABLE "PayrollRecord" ADD COLUMN     "providentFund" DOUBLE PRECISION NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "PayrollSettings" ADD COLUMN     "providentFundRate" DOUBLE PRECISION NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "taxDeductionsYearly" DOUBLE PRECISION NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "ApprovalChain" (
    "id" SERIAL NOT NULL,
    "entityType" "ApprovalEntityType" NOT NULL,
    "name" TEXT NOT NULL,
    "minAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ApprovalChain_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ApprovalChainStep" (
    "id" SERIAL NOT NULL,
    "chainId" INTEGER NOT NULL,
    "order" INTEGER NOT NULL,
    "approverType" TEXT NOT NULL,
    "role" TEXT,
    "userId" INTEGER,

    CONSTRAINT "ApprovalChainStep_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ApprovalInstance" (
    "id" SERIAL NOT NULL,
    "entityType" "ApprovalEntityType" NOT NULL,
    "entityId" INTEGER NOT NULL,
    "requesterId" INTEGER NOT NULL,
    "chainId" INTEGER,
    "currentStep" INTEGER NOT NULL DEFAULT 1,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ApprovalInstance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ApprovalAction" (
    "id" SERIAL NOT NULL,
    "instanceId" INTEGER NOT NULL,
    "step" INTEGER NOT NULL,
    "actorId" INTEGER NOT NULL,
    "decision" TEXT NOT NULL,
    "comment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ApprovalAction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ApprovalDelegate" (
    "id" SERIAL NOT NULL,
    "delegatorId" INTEGER NOT NULL,
    "delegateId" INTEGER NOT NULL,
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3) NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ApprovalDelegate_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ApprovalChain_entityType_isActive_idx" ON "ApprovalChain"("entityType", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "ApprovalChainStep_chainId_order_key" ON "ApprovalChainStep"("chainId", "order");

-- CreateIndex
CREATE INDEX "ApprovalInstance_status_entityType_idx" ON "ApprovalInstance"("status", "entityType");

-- CreateIndex
CREATE UNIQUE INDEX "ApprovalInstance_entityType_entityId_key" ON "ApprovalInstance"("entityType", "entityId");

-- CreateIndex
CREATE INDEX "ApprovalAction_instanceId_idx" ON "ApprovalAction"("instanceId");

-- CreateIndex
CREATE INDEX "ApprovalDelegate_delegatorId_isActive_idx" ON "ApprovalDelegate"("delegatorId", "isActive");

-- CreateIndex
CREATE INDEX "ApprovalDelegate_delegateId_isActive_idx" ON "ApprovalDelegate"("delegateId", "isActive");

-- AddForeignKey
ALTER TABLE "ApprovalChainStep" ADD CONSTRAINT "ApprovalChainStep_chainId_fkey" FOREIGN KEY ("chainId") REFERENCES "ApprovalChain"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ApprovalInstance" ADD CONSTRAINT "ApprovalInstance_chainId_fkey" FOREIGN KEY ("chainId") REFERENCES "ApprovalChain"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ApprovalAction" ADD CONSTRAINT "ApprovalAction_instanceId_fkey" FOREIGN KEY ("instanceId") REFERENCES "ApprovalInstance"("id") ON DELETE CASCADE ON UPDATE CASCADE;
