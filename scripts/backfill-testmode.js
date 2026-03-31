// Backfill testMode to 'full' for existing rows only (where testMode is NULL or invalid)
// Applies to:
// - New table: mock_tests
// - Old table: exams (restricted to examType in ['mock','live','pyq'])
//
// Usage:
//   node scripts/backfill-testmode.js

const { PrismaClient } = require('@prisma/client')

const prisma = new PrismaClient()
const forceAll = process.argv.includes('--all') || process.argv.includes('--force')

async function backfillMockTests() {
  // Use SQL to avoid Prisma Client schema drift
  const updateSql = forceAll
    ? `UPDATE mock_tests SET testMode = 'full'`
    : `UPDATE mock_tests SET testMode = 'full' WHERE testMode IS NULL OR testMode NOT IN ('full','sectional')`;
  const affected = await prisma.$executeRawUnsafe(updateSql)
  return { affected }
}

async function backfillOldExams() {
  const updateSql = forceAll
    ? `UPDATE exams SET testMode = 'full' WHERE examType IN ('mock','live','pyq')`
    : `UPDATE exams SET testMode = 'full' WHERE (testMode IS NULL OR testMode NOT IN ('full','sectional')) AND examType IN ('mock','live','pyq')`;
  const affected = await prisma.$executeRawUnsafe(updateSql)
  return { affected }
}

async function main() {
  console.log('[Backfill] Starting testMode backfill to "full"...')
  console.log(`[Backfill] Mode: ${forceAll ? 'FORCE ALL rows' : 'Only missing/invalid rows'}`)
  const mockRes = await backfillMockTests()
  console.log(`[Backfill] mock_tests: updated ${mockRes.affected} rows`)
  const examRes = await backfillOldExams()
  console.log(`[Backfill] exams: updated ${examRes.affected} rows`)
}

(async () => {
  try {
    await main()
  } catch (e) {
    console.error('[Backfill] Failed:', e)
    process.exitCode = 1
  } finally {
    await prisma.$disconnect()
  }
})()


