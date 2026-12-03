-- AlterTable
ALTER TABLE "Attempt"
ADD COLUMN "durationSeconds" INTEGER NOT NULL DEFAULT 1800,
ADD COLUMN "extraSeconds" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "windowClosesAt" TIMESTAMP(3) NOT NULL DEFAULT '1970-01-01 00:00:00+00';

UPDATE "Attempt" a
SET "durationSeconds" = GREATEST(1, e."durationMinutes" * 60),
    "windowClosesAt" = e."closesAt",
    "expiresAt" = LEAST(a."expiresAt", e."closesAt")
FROM "Exam" e
WHERE e.id = a."examId";

ALTER TABLE "Attempt"
ALTER COLUMN "durationSeconds" DROP DEFAULT,
ALTER COLUMN "windowClosesAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "AttemptAnswer"
ADD COLUMN "clientSeq" INTEGER NOT NULL DEFAULT 0;

-- Constraints
ALTER TABLE "Exam" ADD CONSTRAINT "exam_window_chk" CHECK ("closesAt" > "opensAt");
ALTER TABLE "Exam" ADD CONSTRAINT "exam_duration_chk" CHECK ("durationMinutes" BETWEEN 1 AND 480);

ALTER TABLE "Attempt" ADD CONSTRAINT "attempt_expiry_chk" CHECK ("expiresAt" > "startedAt");
ALTER TABLE "Attempt" ADD CONSTRAINT "attempt_extra_seconds_chk" CHECK ("extraSeconds" >= 0);
ALTER TABLE "Attempt" ADD CONSTRAINT "attempt_duration_seconds_chk" CHECK ("durationSeconds" > 0);
ALTER TABLE "Attempt" ADD CONSTRAINT "attempt_window_close_chk" CHECK ("expiresAt" <= "windowClosesAt");
ALTER TABLE "Attempt" ADD CONSTRAINT "attempt_state_chk" CHECK (
  ("status" = 'IN_PROGRESS' AND "submittedAt" IS NULL) OR
  ("status" IN ('SUBMITTED','EXPIRED') AND "submittedAt" IS NOT NULL AND "submittedAt" <= "expiresAt")
);

CREATE UNIQUE INDEX "attempt_one_active"
  ON "Attempt" ("examId","studentId") WHERE "status" = 'IN_PROGRESS';
