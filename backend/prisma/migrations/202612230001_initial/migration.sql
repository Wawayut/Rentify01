CREATE TYPE "UnitType" AS ENUM ('BOARDING_ROOM','APARTMENT','STUDIO','CONDOMINIUM','HOUSE','DORMITORY');
CREATE TYPE "UnitStatus" AS ENUM ('VACANT','OCCUPIED','MAINTENANCE');
CREATE TYPE "TenantStatus" AS ENUM ('ACTIVE','INACTIVE','ARCHIVED');
CREATE TYPE "LeaseStatus" AS ENUM ('ACTIVE','PENDING','EXPIRED','TERMINATED');
CREATE TYPE "PaymentMethod" AS ENUM ('CASH','GCASH','BANK_TRANSFER','MAYA','OTHER');
CREATE TABLE "Property" (
  "id" UUID NOT NULL, "name" TEXT NOT NULL, "address" TEXT NOT NULL,
  "city" TEXT NOT NULL, "province" TEXT NOT NULL, "description" TEXT,
  "archived" BOOLEAN NOT NULL DEFAULT false, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "Property_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Unit" (
  "id" UUID NOT NULL, "propertyId" UUID NOT NULL, "number" TEXT NOT NULL,
  "type" "UnitType" NOT NULL, "monthlyRent" DECIMAL(12,2) NOT NULL, "description" TEXT,
  "amenities" TEXT[] DEFAULT ARRAY[]::TEXT[], "maintenance" BOOLEAN NOT NULL DEFAULT false,
  "archived" BOOLEAN NOT NULL DEFAULT false, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "Unit_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Tenant" (
  "id" UUID NOT NULL, "fullName" TEXT NOT NULL, "contactNumber" TEXT NOT NULL, "email" TEXT,
  "homeAddress" TEXT, "emergencyName" TEXT, "emergencyNumber" TEXT,
  "status" "TenantStatus" NOT NULL DEFAULT 'ACTIVE', "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "Tenant_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Lease" (
  "id" UUID NOT NULL, "tenantId" UUID NOT NULL, "unitId" UUID NOT NULL,
  "monthlyRent" DECIMAL(12,2) NOT NULL, "securityDeposit" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "advancePayment" DECIMAL(12,2) NOT NULL DEFAULT 0, "startDate" TIMESTAMP(3) NOT NULL,
  "endDate" TIMESTAMP(3) NOT NULL, "status" "LeaseStatus" NOT NULL DEFAULT 'PENDING',
  "notes" TEXT, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "Lease_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Invoice" (
  "id" UUID NOT NULL, "leaseId" UUID NOT NULL, "billingMonth" TIMESTAMP(3) NOT NULL,
  "amountDue" DECIMAL(12,2) NOT NULL, "dueDate" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Invoice_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Payment" (
  "id" UUID NOT NULL, "invoiceId" UUID NOT NULL, "amount" DECIMAL(12,2) NOT NULL,
  "paymentDate" TIMESTAMP(3) NOT NULL, "method" "PaymentMethod" NOT NULL, "reference" TEXT,
  "remarks" TEXT, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Payment_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Notification" (
  "id" UUID NOT NULL, "key" TEXT NOT NULL, "title" TEXT NOT NULL, "message" TEXT NOT NULL,
  "read" BOOLEAN NOT NULL DEFAULT false, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Unit_propertyId_number_key" ON "Unit"("propertyId","number");
CREATE INDEX "Unit_propertyId_idx" ON "Unit"("propertyId");
CREATE INDEX "Tenant_fullName_idx" ON "Tenant"("fullName");
CREATE INDEX "Lease_unitId_status_idx" ON "Lease"("unitId","status");
CREATE INDEX "Lease_tenantId_idx" ON "Lease"("tenantId");
CREATE UNIQUE INDEX "Invoice_leaseId_billingMonth_key" ON "Invoice"("leaseId","billingMonth");
CREATE INDEX "Invoice_dueDate_idx" ON "Invoice"("dueDate");
CREATE INDEX "Payment_invoiceId_idx" ON "Payment"("invoiceId");
CREATE INDEX "Payment_paymentDate_idx" ON "Payment"("paymentDate");
CREATE UNIQUE INDEX "Notification_key_key" ON "Notification"("key");
ALTER TABLE "Unit" ADD CONSTRAINT "Unit_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Lease" ADD CONSTRAINT "Lease_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Lease" ADD CONSTRAINT "Lease_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Invoice" ADD CONSTRAINT "Invoice_leaseId_fkey" FOREIGN KEY ("leaseId") REFERENCES "Lease"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "Invoice"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
