UPDATE "PaymentAllocation" AS kept
SET "amount" = duplicates."totalAmount"
FROM (
    SELECT MIN("id") AS "keptId", SUM("amount") AS "totalAmount"
    FROM "PaymentAllocation"
    GROUP BY "paymentId", "installmentId"
    HAVING COUNT(*) > 1
) AS duplicates
WHERE kept."id" = duplicates."keptId";

DELETE FROM "PaymentAllocation" AS extra
USING "PaymentAllocation" AS kept
WHERE extra."paymentId" = kept."paymentId"
  AND extra."installmentId" = kept."installmentId"
  AND extra."id" > kept."id";

DROP INDEX "PaymentAllocation_paymentId_idx";

CREATE UNIQUE INDEX "PaymentAllocation_paymentId_installmentId_key" ON "PaymentAllocation"("paymentId", "installmentId");
