-- AlterTable
-- Add Hindi translation fields to exams table
ALTER TABLE "exams" ADD COLUMN "titleHindi" TEXT;
ALTER TABLE "exams" ADD COLUMN "descriptionHindi" TEXT;

-- AlterTable
-- Add Hindi translation fields to mock_tests table
ALTER TABLE "mock_tests" ADD COLUMN "titleHindi" TEXT;
ALTER TABLE "mock_tests" ADD COLUMN "descriptionHindi" TEXT;
ALTER TABLE "mock_tests" ADD COLUMN "instructionsHindi" TEXT;

-- AlterTable
-- Add Hindi translation fields to test_sections table
ALTER TABLE "test_sections" ADD COLUMN "nameHindi" TEXT;
ALTER TABLE "test_sections" ADD COLUMN "descriptionHindi" TEXT;

-- AlterTable
-- Add Hindi translation fields to questions table
ALTER TABLE "questions" ADD COLUMN "questionTextHindi" TEXT;
ALTER TABLE "questions" ADD COLUMN "optionAHindi" TEXT;
ALTER TABLE "questions" ADD COLUMN "optionBHindi" TEXT;
ALTER TABLE "questions" ADD COLUMN "optionCHindi" TEXT;
ALTER TABLE "questions" ADD COLUMN "optionDHindi" TEXT;
ALTER TABLE "questions" ADD COLUMN "explanationHindi" TEXT;

