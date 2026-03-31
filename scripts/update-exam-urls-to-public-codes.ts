import { prisma } from '../src/lib/prisma'

function extractSuffix(url: string): string | null {
  const m = url.match(/\/test\/(.+)$/)
  return m ? m[1] : null
}

async function main() {
  console.log('[update-exam-urls] Starting...')
  const exams = await prisma.exam.findMany({
    where: { examUrl: { startsWith: '/test/' } },
    select: { id: true, examUrl: true }
  })
  let updated = 0
  for (const e of exams) {
    const suffix = extractSuffix(e.examUrl || '')
    if (!suffix) continue

    // If already a 5-digit numeric code, skip
    if (/^\d{5}$/.test(suffix)) continue

    // Assume suffix is internal id; resolve to publicCode
    const mt = await prisma.mockTest.findUnique({ where: { id: suffix }, select: { publicCode: true } as any })
    if (!mt?.publicCode) {
      console.warn(`[update-exam-urls] Missing publicCode for mockTest id=${suffix}; skipping exam ${e.id}`)
      continue
    }
    await prisma.exam.update({ where: { id: e.id }, data: { examUrl: `/test/${mt.publicCode}` } })
    updated++
    if (updated % 25 === 0) console.log(`[update-exam-urls] Updated ${updated} exam URLs...`)
  }
  console.log(`[update-exam-urls] Done. Updated ${updated} exam URLs.`)
}

main().then(async () => { await prisma.$disconnect(); process.exit(0) }).catch(async (e) => { console.error(e); await prisma.$disconnect(); process.exit(1) })


