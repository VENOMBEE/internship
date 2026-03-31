ALTER TABLE "free_material_items" ADD COLUMN "file_data" BYTEA;
ALTER TABLE "free_material_items" ADD COLUMN "mime_type" VARCHAR(255);
ALTER TABLE "free_material_items" ADD COLUMN "original_name" VARCHAR(255);

