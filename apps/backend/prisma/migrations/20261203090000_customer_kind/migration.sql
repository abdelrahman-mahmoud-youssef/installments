CREATE TYPE "CustomerKind" AS ENUM ('CONTRACT', 'JAMEYA');

ALTER TABLE "Customer" ADD COLUMN "kind" "CustomerKind" NOT NULL DEFAULT 'CONTRACT';

UPDATE "Customer" AS customer
SET "kind" = 'JAMEYA'
WHERE EXISTS (SELECT 1 FROM "JameyaShare" share WHERE share."customerId" = customer."id")
  AND NOT EXISTS (SELECT 1 FROM "Contract" contract WHERE contract."customerId" = customer."id");

CREATE TEMPORARY TABLE "CustomerJameyaCopy" AS
SELECT customer."id" AS "originalId", gen_random_uuid()::text AS "copyId"
FROM "Customer" customer
WHERE EXISTS (SELECT 1 FROM "JameyaShare" share WHERE share."customerId" = customer."id")
  AND EXISTS (SELECT 1 FROM "Contract" contract WHERE contract."customerId" = customer."id");

INSERT INTO "Customer" (
  "id", "tenantId", "publicId", "name", "phone", "address", "notes", "photoUrl", "idImageFrontUrl", "idImageBackUrl",
  "telegramChatId", "telegramNotificationsEnabled", "telegramBroadcastsEnabled", "notificationLanguage", "status", "kind",
  "createdAt", "updatedAt"
)
SELECT
  copy."copyId", customer."tenantId", gen_random_uuid()::text, customer."name", customer."phone", customer."address",
  customer."notes", customer."photoUrl", customer."idImageFrontUrl", customer."idImageBackUrl",
  NULL, customer."telegramNotificationsEnabled", customer."telegramBroadcastsEnabled", customer."notificationLanguage",
  customer."status", 'JAMEYA', customer."createdAt", now()
FROM "CustomerJameyaCopy" copy
JOIN "Customer" customer ON customer."id" = copy."originalId";

UPDATE "JameyaShare" AS share SET "customerId" = copy."copyId"
FROM "CustomerJameyaCopy" copy WHERE share."customerId" = copy."originalId";

UPDATE "JameyaDue" AS due SET "customerId" = copy."copyId"
FROM "CustomerJameyaCopy" copy WHERE due."customerId" = copy."originalId";

UPDATE "JameyaPayment" AS payment SET "customerId" = copy."copyId"
FROM "CustomerJameyaCopy" copy WHERE payment."customerId" = copy."originalId";

UPDATE "JameyaPayout" AS payout SET "customerId" = copy."copyId"
FROM "CustomerJameyaCopy" copy WHERE payout."customerId" = copy."originalId";

DROP TABLE "CustomerJameyaCopy";

CREATE INDEX "Customer_tenantId_kind_status_idx" ON "Customer"("tenantId", "kind", "status");
