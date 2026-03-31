-- CreateIndex
-- This index is used for deduplication of error alerts
-- It allows efficient lookup of similar errors (same errorCode + errorPath) within a time window
CREATE INDEX "alerts_errorCode_errorPath_createdAt_idx" ON "alerts"("errorCode", "errorPath", "createdAt");

