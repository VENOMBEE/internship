import { prisma } from '../src/lib/prisma'

async function main() {
  console.log('[assign-public-codes] Starting...')
  const tests = await prisma.mockTest.findMany({
    where: { publicCode: null },
    select: { id: true }
  })

  console.log(`[assign-public-codes] Found ${tests.length} tests without code`)
  let assigned = 0
  for (const t of tests) {
    let candidate = 10000 + (Date.now() % 90000) + assigned
    if (candidate > 99999) candidate = 10000 + (candidate % 100000)
    // Try up to 500 attempts to avoid collisions
    for (let i = 0; i < 500; i++) {
      const code = 10000 + ((candidate + i) % 90000)
      try {
        await prisma.mockTest.update({ where: { id: t.id }, data: { publicCode: code } as any })
        assigned++
        if (assigned % 25 === 0) {
          console.log(`[assign-public-codes] Assigned ${assigned}/${tests.length} so far...`)
        }
        break
      } catch {
        // unique collision, try next
      }
    }
  }

  console.log(`Assigned codes to ${assigned} tests`)
}

main()
  .then(async () => { await prisma.$disconnect(); process.exit(0) })
  .catch(async (e) => { console.error(e); await prisma.$disconnect(); process.exit(1) })


