/*
  Warnings:

  - A unique constraint covering the columns `[examId,questionNumber]` on the table `questions` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[examId,order]` on the table `test_sections` will be added. If there are existing duplicate values, this will fail.
  - Made the column `created_at` on table `free_material_items` required. This step will fail if there are existing NULL values in that column.
  - Made the column `updated_at` on table `free_material_items` required. This step will fail if there are existing NULL values in that column.

*/
-- DropForeignKey
ALTER TABLE "public"."free_material_items" DROP CONSTRAINT "free_material_items_exam_id_fkey";

-- DropForeignKey
ALTER TABLE "public"."free_material_items" DROP CONSTRAINT "free_material_items_parent_id_fkey";

-- DropIndex
DROP INDEX "public"."images_createdAt_idx";

-- AlterTable
ALTER TABLE "current_affair_items" ALTER COLUMN "date" SET DATA TYPE TIMESTAMP(3),
ALTER COLUMN "created_at" SET DATA TYPE TIMESTAMP(3),
ALTER COLUMN "updated_at" DROP DEFAULT,
ALTER COLUMN "updated_at" SET DATA TYPE TIMESTAMP(3);

-- AlterTable
ALTER TABLE "free_material_items" ALTER COLUMN "created_at" SET NOT NULL,
ALTER COLUMN "created_at" SET DATA TYPE TIMESTAMP(3),
ALTER COLUMN "updated_at" SET NOT NULL,
ALTER COLUMN "updated_at" DROP DEFAULT,
ALTER COLUMN "updated_at" SET DATA TYPE TIMESTAMP(3);

-- AddForeignKey
ALTER TABLE "free_material_items" ADD CONSTRAINT "free_material_items_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "free_material_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "free_material_items" ADD CONSTRAINT "free_material_items_exam_id_fkey" FOREIGN KEY ("exam_id") REFERENCES "exams"("id") ON DELETE SET NULL ON UPDATE CASCADE;
