// scripts/migrate-sqlite-to-postgres.ts

import { PrismaClient } from "@prisma/client";
import Database from "better-sqlite3";
import * as path from "path";
import * as fs from "fs";

const pg = new PrismaClient();

// SQLite connection (source)
const sqlitePath = path.join(process.cwd(), "prisma", "dev.db");
if (!fs.existsSync(sqlitePath)) {
  console.error(`❌ SQLite database not found at: ${sqlitePath}`);
  process.exit(1);
}
const sqlite = new Database(sqlitePath);

// Models to migrate in order (respecting foreign key constraints)
const models = [
  "ExamCategory",
  "ExamName",
  "ExamYear",
  "TestSeries",
  "User",
  "Account",
  "Session",
  "VerificationToken",
  "Exam",
  "TestSeriesExam",
  "MockTest",
  "TestSection",
  "Question",
  "TestAttempt",
  "LiveTestAttempt",
  "QuestionResponse",
  "Subscription",
  "PremiumConfig",
  "AdminSettings",
  "PdfUpload",
  "DocxUpload",
  "Folder",
  "ContactMessage",
] as const;

// Table name mapping (Prisma model name -> SQLite table name)
const tableMap: Record<string, string> = {
  ExamCategory: "exam_categories",
  ExamName: "exam_names",
  ExamYear: "exam_years",
  TestSeries: "test_series",
  User: "User",
  Account: "Account",
  Session: "Session",
  VerificationToken: "VerificationToken",
  Exam: "exams",
  TestSeriesExam: "test_series_exams",
  MockTest: "mock_tests",
  TestSection: "test_sections",
  Question: "questions",
  TestAttempt: "test_attempts",
  LiveTestAttempt: "live_test_attempts",
  QuestionResponse: "question_responses",
  Subscription: "Subscription",
  PremiumConfig: "PremiumConfig",
  AdminSettings: "admin_settings",
  PdfUpload: "pdf_uploads",
  DocxUpload: "docx_uploads",
  Folder: "folders",
  ContactMessage: "contact_messages",
};

async function migrate() {
  console.log("Starting data migration from SQLite to PostgreSQL...\n");

  // Verify PostgreSQL connection
  try {
    await pg.$connect();
    console.log("✅ Connected to PostgreSQL\n");
  } catch (error) {
    console.error("❌ Failed to connect to PostgreSQL");
    console.error("Please ensure DATABASE_URL is set in .env file");
    process.exit(1);
  }

  // Enable foreign key deferment to avoid FK constraint issues
  // This allows inserting child rows before parent rows
  try {
    await pg.$executeRawUnsafe(`SET session_replication_role = 'replica';`);
    console.log("🔓 Foreign key constraints temporarily disabled for migration\n");
  } catch (error) {
    console.warn("⚠️  Could not disable foreign key constraints (may cause issues with FK dependencies)");
  }

  for (const model of models) {
    const tableName = tableMap[model] || model;
    
    // Type-safe access to Prisma model
    const pgModel = (pg as any)[model] as {
      createMany: (args: { data: any[]; skipDuplicates?: boolean }) => Promise<any>;
      create: (args: { data: any }) => Promise<any>;
    };

    if (!pgModel) {
      console.warn(`⚠️  Skipping ${model}: Model not found in Prisma client`);
      continue;
    }

    console.log(`📦 Migrating ${model}...`);

    try {
      // Check if table exists in SQLite
      const tableExists = sqlite
        .prepare(`SELECT name FROM sqlite_master WHERE type='table' AND name=?`)
        .get(tableName);

      if (!tableExists) {
        console.log(`  ⏭️  Table ${tableName} not found, skipping`);
        continue;
      }

      // Get all rows from SQLite
      const rows = sqlite.prepare(`SELECT * FROM "${tableName}"`).all() as any[];

      if (rows.length === 0) {
        console.log(`  ⏭️  No data to migrate`);
        continue;
      }

      console.log(`  Found ${rows.length} records`);

      // Process in batches for better performance
      const batchSize = 100;
      let migrated = 0;
      let skipped = 0;
      const totalRows = rows.length;
      const showProgress = totalRows > 100; // Show progress for tables with >100 records

      for (let i = 0; i < rows.length; i += batchSize) {
        const batch = rows.slice(i, i + batchSize);
        
        // Show progress for large tables
        if (showProgress && i % (batchSize * 10) === 0) {
          const progress = Math.round((i / totalRows) * 100);
          process.stdout.write(`\r  Progress: ${progress}% (${i}/${totalRows} records processed)`);
        }
        
        // Automatically detect date-like fields (ending with At, Date, Time, Until, or containing date)
        const isDateField = (key: string): boolean => {
          const lowerKey = key.toLowerCase();
          return (
            lowerKey.endsWith("at") ||
            lowerKey.endsWith("date") ||
            lowerKey.endsWith("time") ||
            lowerKey.endsWith("until") ||
            lowerKey.includes("date") ||
            lowerKey === "expires" ||
            lowerKey === "emailverified"
          );
        };

        // Clean records: remove undefined, convert SQLite booleans (0/1) to actual booleans, and convert DateTime integers to Date objects
        const cleanBatch = batch.map((row) => {
          const clean: any = {};
          for (const [key, value] of Object.entries(row)) {
            if (value === undefined || value === null) {
              clean[key] = value;
              continue;
            }
            
            // Convert DateTime fields from integer (milliseconds) to Date (automatic detection)
            if (isDateField(key) && typeof value === "number" && value > 0) {
              // SQLite stores dates as milliseconds since epoch
              clean[key] = new Date(value);
            }
            // Convert SQLite boolean (0/1) to actual boolean
            else if (typeof value === "number" && (value === 0 || value === 1)) {
              const boolFields = ["isActive", "isFree", "isPremium", "isCompleted", "hasNegativeMarks", "hasNegativeMarksIfUnattempted", "partialMarking", "isAutoRenew", "isPromotionActive", "isHeroBannerActive", "showDialog"];
              // Check if field should be boolean: starts with "is", "has", "show", or is in explicit list
              if (boolFields.includes(key) || key.startsWith("is") || key.startsWith("has") || key.startsWith("show")) {
                clean[key] = value === 1;
              } else {
                clean[key] = value;
              }
            } else {
              clean[key] = value;
            }
          }
          return clean;
        });

        try {
          await pgModel.createMany({
            data: cleanBatch,
            skipDuplicates: true,
          });
          migrated += batch.length;
        } catch (error: any) {
          // If batch fails, try individual inserts to identify the problematic record
          console.log(`  ⚠️  Batch insert failed, trying individual inserts to identify error...`);
          
          for (const record of cleanBatch) {
            try {
              await pgModel.create({ data: record });
              migrated++;
            } catch (err: any) {
              // Stop on first error (strict mode for data correctness)
              console.error(`\n  ❌ Fatal error inserting record in ${model}:`, err.message);
              console.error(`  Record (first 200 chars):`, JSON.stringify(record, null, 2).substring(0, 200));
              throw new Error(`Migration stopped due to error in ${model}: ${err.message}`);
            }
          }
        }
      }
      
      // Clear progress line if shown
      if (showProgress) {
        process.stdout.write("\r" + " ".repeat(50) + "\r");
      }

      console.log(`  ✅ Migrated ${migrated}/${rows.length} records\n`);
    } catch (error: any) {
      console.error(`  ❌ Error migrating ${model}:`, error.message);
    }
  }

  // Re-enable foreign key constraints
  try {
    await pg.$executeRawUnsafe(`SET session_replication_role = 'origin';`);
    console.log("🔒 Foreign key constraints re-enabled\n");
  } catch (error) {
    console.warn("⚠️  Could not re-enable foreign key constraints");
  }

  console.log("✅ Migration completed!");
}

migrate()
  .catch((e) => {
    console.error("\n❌ Fatal error:", e);
    // Re-enable foreign key constraints even on error
    pg.$executeRawUnsafe(`SET session_replication_role = 'origin';`).catch(() => {});
    process.exit(1);
  })
  .finally(async () => {
    sqlite.close();
    await pg.$disconnect();
  });
