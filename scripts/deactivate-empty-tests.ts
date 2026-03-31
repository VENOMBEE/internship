import 'dotenv/config'
import { prisma } from '../src/lib/prisma'

async function main() {
  const emptyTests = await prisma.mockTest.findMany({
    where: { questions: { none: {} }, isActive: true },
    select: { id: true, title: true }
  })

  console.log(`Found ${emptyTests.length} active tests without questions`)

  let updated = 0
  for (const t of emptyTests) {
    await prisma.mockTest.update({ where: { id: t.id }, data: { isActive: false } })
    updated++
  }

  console.log(`Deactivated ${updated} tests`)
}

main()
  .catch((e) => { console.error(e); process.exit(1) })
  .finally(async () => { await prisma.$disconnect() })
