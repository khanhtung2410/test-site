-- AttemptAnswer.clientId: random id per browser profile, used only to decide
-- whether a lower clientSeq is a late write from the same device.
--
-- This migration also repairs databases that ran the unmerged
-- 20261209150000_add_client_id_to_attempt_answer migration, which created a
-- nullable VARCHAR column plus a wrong unique index on (attemptId, clientId).
-- That column never held data (the feature was never merged), so replacing it
-- is safe; on clean databases the DROP is a no-op.
ALTER TABLE "AttemptAnswer" DROP COLUMN IF EXISTS "clientId";
ALTER TABLE "AttemptAnswer" ADD COLUMN "clientId" TEXT NOT NULL DEFAULT '';
DROP INDEX IF EXISTS "AttemptAnswer_attemptId_clientId_key";
