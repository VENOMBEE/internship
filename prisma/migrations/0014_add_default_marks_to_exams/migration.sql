-- AlterTable
-- Add default marks fields to exams table
ALTER TABLE "exams" ADD COLUMN "defaultMarksPerQuestion" INTEGER DEFAULT 1;
ALTER TABLE "exams" ADD COLUMN "defaultNegativeMarks" DOUBLE PRECISION;
ALTER TABLE "exams" ADD COLUMN "defaultHasNegativeMarks" BOOLEAN DEFAULT false;
ALTER TABLE "exams" ADD COLUMN "defaultNegativeMarksIfUnattempted" DOUBLE PRECISION;
ALTER TABLE "exams" ADD COLUMN "defaultHasNegativeMarksIfUnattempted" BOOLEAN DEFAULT false;

-- AlterTable
-- Add default marks fields to mock_tests table
ALTER TABLE "mock_tests" ADD COLUMN "defaultMarksPerQuestion" INTEGER DEFAULT 1;
ALTER TABLE "mock_tests" ADD COLUMN "defaultNegativeMarks" DOUBLE PRECISION;
ALTER TABLE "mock_tests" ADD COLUMN "defaultHasNegativeMarks" BOOLEAN DEFAULT false;
ALTER TABLE "mock_tests" ADD COLUMN "defaultNegativeMarksIfUnattempted" DOUBLE PRECISION;
ALTER TABLE "mock_tests" ADD COLUMN "defaultHasNegativeMarksIfUnattempted" BOOLEAN DEFAULT false;

