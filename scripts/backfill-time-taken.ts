import 'dotenv/config'
import { prisma } from '../src/lib/prisma'

/*
  Backfill script: Fix legacy TestAttempt.timeTaken values that were stored in minutes
  and may be 0 due to rounding. Without changing schema, we will:
  - Compute seconds from (endTime - startTime) when endTime exists
  - Else, sum QuestionResponse.timeTaken (already in seconds) for that attempt
  - Fallback: if both missing, keep existing value

  We will then store the computed seconds back into TestAttempt.timeTaken (Int field),
  which we now treat as seconds across the app.
*/

async function main() {
  const limit = parseInt(process.env.BACKFILL_LIMIT || '500', 10)

  // Find attempts likely needing backfill: completed and timeTaken <= 1 minute
  const attempts = await prisma.testAttempt.findMany({
    where: {
      isCompleted: true,
      OR: [
        { timeTaken: { equals: 0 } },
        { timeTaken: { lte: 2 } },
      ],
    },
    orderBy: { createdAt: 'asc' },
    take: limit,
    select: {
      id: true,
      startTime: true,
      endTime: true,
      timeTaken: true,
    },
  })

  console.log(`Found ${attempts.length} attempts to evaluate`)

  let updated = 0
  for (const att of attempts) {
    let computedSeconds: number | null = null

    if (att.endTime && att.startTime) {
      const diffMs = att.endTime.getTime() - att.startTime.getTime()
      if (diffMs > 0) {
        computedSeconds = Math.round(diffMs / 1000)
      }
    }

    if (computedSeconds == null) {
      const total = await prisma.questionResponse.aggregate({
        where: { attemptId: att.id },
        _sum: { timeTaken: true },
      })
      const sumSeconds = total._sum.timeTaken ?? 0
      computedSeconds = sumSeconds > 0 ? sumSeconds : null
    }

    if (computedSeconds != null) {
      await prisma.testAttempt.update({
        where: { id: att.id },
        data: { timeTaken: computedSeconds },
      })
      updated++
    }
  }

  console.log(`Backfill complete. Updated ${updated} attempts.`)
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
