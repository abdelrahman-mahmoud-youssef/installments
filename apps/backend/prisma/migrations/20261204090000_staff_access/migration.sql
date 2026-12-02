CREATE TYPE "AccessLevel" AS ENUM ('HIDDEN', 'VIEW', 'ACT');

ALTER TABLE "User" ADD COLUMN "lastAppVersion" TEXT;

CREATE TABLE "StaffAccess" (
    "userId" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "customers" "AccessLevel" NOT NULL,
    "contracts" "AccessLevel" NOT NULL,
    "paymentClaims" "AccessLevel" NOT NULL,
    "jameyas" "AccessLevel" NOT NULL,
    "wallets" "AccessLevel" NOT NULL,
    "reports" "AccessLevel" NOT NULL,
    "dashboard" "AccessLevel" NOT NULL,
    "adsAndOffers" "AccessLevel" NOT NULL,
    "activityLog" "AccessLevel" NOT NULL,
    "handOverJameyaPayout" BOOLEAN NOT NULL DEFAULT false,
    "cancelContract" BOOLEAN NOT NULL DEFAULT false,
    "adjustWalletBalance" BOOLEAN NOT NULL DEFAULT false,
    "deleteCustomer" BOOLEAN NOT NULL DEFAULT false,
    "preset" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StaffAccess_pkey" PRIMARY KEY ("userId"),
    CONSTRAINT "StaffAccess_view_only_modules_check" CHECK (
        "reports" <> 'ACT' AND "dashboard" <> 'ACT' AND "activityLog" <> 'ACT'
    )
);

CREATE INDEX "StaffAccess_tenantId_idx" ON "StaffAccess"("tenantId");

ALTER TABLE "StaffAccess" ADD CONSTRAINT "StaffAccess_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "StaffAccess" ADD CONSTRAINT "StaffAccess_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

INSERT INTO "StaffAccess" (
    "userId", "tenantId", "customers", "contracts", "paymentClaims", "jameyas", "wallets", "reports", "dashboard",
    "adsAndOffers", "activityLog", "handOverJameyaPayout", "cancelContract", "adjustWalletBalance", "deleteCustomer",
    "preset", "updatedAt"
)
SELECT
    "id", "tenantId", 'ACT', 'ACT', 'ACT', 'ACT',
    CASE WHEN "walletAccess" = 'NONE' THEN 'HIDDEN'::"AccessLevel" ELSE 'ACT'::"AccessLevel" END,
    'VIEW', 'VIEW', 'VIEW', 'HIDDEN', false, false, false, true,
    CASE WHEN "walletAccess" = 'NONE' THEN NULL ELSE 'full' END, now()
FROM "User"
WHERE "role" = 'STAFF';
