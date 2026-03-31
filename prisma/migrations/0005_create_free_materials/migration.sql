CREATE TYPE "MaterialSection" AS ENUM ('DOCUMENT', 'VIDEO', 'TEST');
CREATE TYPE "MaterialType" AS ENUM ('FOLDER', 'FILE', 'LINK', 'EXAM_LINK');

CREATE TABLE "free_material_items" (
  "id" SERIAL PRIMARY KEY,
  "parent_id" INTEGER REFERENCES "free_material_items"("id") ON DELETE CASCADE,
  "section" "MaterialSection" NOT NULL,
  "type" "MaterialType" NOT NULL,
  "title" VARCHAR(255) NOT NULL,
  "description" TEXT,
  "url" TEXT,
  "exam_id" TEXT REFERENCES "exams"("id") ON DELETE SET NULL,
  "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Index for faster lookups by parent_id and section
CREATE INDEX "idx_free_materials_parent_section" ON "free_material_items"("parent_id", "section");

