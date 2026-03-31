-- Add source_id column and self-reference to free_material_items
ALTER TABLE "free_material_items"
ADD COLUMN "source_id" INTEGER;

ALTER TABLE "free_material_items"
ADD CONSTRAINT "free_material_items_source_id_fkey"
FOREIGN KEY ("source_id") REFERENCES "free_material_items"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

-- Create table for current affairs items
CREATE TABLE "current_affair_items" (
  "id" SERIAL PRIMARY KEY,
  "parent_id" INTEGER,
  "source_id" INTEGER,
  "type" "MaterialType" NOT NULL,
  "title" VARCHAR(255) NOT NULL,
  "description" TEXT,
  "url" TEXT,
  "date" TIMESTAMP,
  "file_data" BYTEA,
  "mime_type" VARCHAR(255),
  "original_name" VARCHAR(255),
  "created_at" TIMESTAMP NOT NULL DEFAULT NOW(),
  "updated_at" TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Self-referencing relations for hierarchy and source links
ALTER TABLE "current_affair_items"
ADD CONSTRAINT "current_affair_items_parent_id_fkey"
FOREIGN KEY ("parent_id") REFERENCES "current_affair_items"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "current_affair_items"
ADD CONSTRAINT "current_affair_items_source_id_fkey"
FOREIGN KEY ("source_id") REFERENCES "current_affair_items"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

-- Index to speed up queries by parent
CREATE INDEX "idx_current_affairs_parent"
ON "current_affair_items"("parent_id");


