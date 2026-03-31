-- AlterTable
ALTER TABLE "free_material_items" ADD COLUMN IF NOT EXISTS "is_active" BOOLEAN NOT NULL DEFAULT true;

