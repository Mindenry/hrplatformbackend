-- CreateTable
CREATE TABLE "Company" (
    "id" SERIAL NOT NULL,
    "companyName" TEXT NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'THB',
    "businessType" TEXT,
    "businessSize" TEXT,
    "taxPayerName" TEXT,
    "businessCode" TEXT,
    "taxIdNumber" TEXT,
    "fax" TEXT,
    "taxPayerContact" TEXT,
    "branch" TEXT,
    "employerAccountSocialSecurity" TEXT,
    "branchOrderSocialSecurity" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Company_pkey" PRIMARY KEY ("id")
);
