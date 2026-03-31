-- AlterTable: Make mockTestId nullable and add examId
ALTER TABLE "test_sections" 
  ALTER COLUMN "mockTestId" DROP NOT NULL,
  ADD COLUMN "examId" TEXT;

-- AlterTable: Make mockTestId nullable and add examId
ALTER TABLE "questions" 
  ALTER COLUMN "mockTestId" DROP NOT NULL,
  ADD COLUMN "examId" TEXT;

-- AddForeignKey for test_sections -> exams
ALTER TABLE "test_sections" ADD CONSTRAINT "test_sections_examId_fkey" FOREIGN KEY ("examId") REFERENCES "exams"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey for questions -> exams
ALTER TABLE "questions" ADD CONSTRAINT "questions_examId_fkey" FOREIGN KEY ("examId") REFERENCES "exams"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Create unique index for test_sections with examId (partial index for non-null examId)
CREATE UNIQUE INDEX "test_sections_examId_order_key" ON "test_sections"("examId", "order") WHERE "examId" IS NOT NULL;

-- Create unique index for questions with examId (partial index for non-null examId)
CREATE UNIQUE INDEX "questions_examId_questionNumber_key" ON "questions"("examId", "questionNumber") WHERE "examId" IS NOT NULL;

