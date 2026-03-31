import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const rawTitle = searchParams.get('title') || ''
    const title = rawTitle.trim()
    if (!title) return NextResponse.json({ exists: false })

    // Case-insensitive comparison: fetch and compare in application layer
    const allExams = await prisma.exam.findMany({
      where: { title: { contains: title } },
      select: { id: true, title: true }
    })

    const allMockTests = await prisma.mockTest.findMany({
      where: { title: { contains: title } },
      select: { id: true, title: true }
    })

    // Check for exact case-insensitive match
    const existsInExams = allExams.some(exam => exam.title.toLowerCase() === title.toLowerCase())
    const existsInMocks = allMockTests.some(test => test.title.toLowerCase() === title.toLowerCase())

    const exists = Boolean(existsInExams || existsInMocks)
    return NextResponse.json({ exists })
  } catch (e) {
    console.error('Error checking title:', e)
    return NextResponse.json({ exists: false })
  }
}


