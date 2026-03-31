import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth/next'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import type { Session } from 'next-auth'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ testId: string }> }
) {
  try {
    const session: Session | null = await getServerSession(authOptions)
    if (!session || !session.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email }
    })

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    const { testId: testIdParam } = await params
    const { searchParams } = new URL(request.url)
    const testType = searchParams.get('type') || 'mock'

    // Check if testId is numeric (publicCode) or alphanumeric (cuid)
    let testId = testIdParam
    const isPublicCode = /^\d+$/.test(testIdParam)

    if (isPublicCode) {
      const publicCode = parseInt(testIdParam, 10)
      // Look up the actual test ID by publicCode
      if (testType === 'mock') {
        const mockTest = await prisma.mockTest.findFirst({
          where: { publicCode },
          select: { id: true }
        })
        if (mockTest) {
          testId = mockTest.id
        } else {
          return NextResponse.json({ error: 'Test not found' }, { status: 404 })
        }
      } else {
        const exam = await prisma.exam.findFirst({
          where: { publicCode },
          select: { id: true }
        })
        if (exam) {
          testId = exam.id
        } else {
          return NextResponse.json({ error: 'Test not found' }, { status: 404 })
        }
      }
    }

    // Get all questions for this test to calculate section-relative display numbers
    const allQuestions = await prisma.question.findMany({
      where: testType === 'mock'
        ? { mockTestId: testId }
        : { examId: testId },
      select: {
        id: true,
        questionNumber: true,
        sectionId: true
      },
      orderBy: {
        questionNumber: 'asc'
      }
    })

    // Group questions by section and calculate section-relative numbers
    const questionDisplayNumberMap = new Map<string, number>()
    const sectionQuestionCounts = new Map<string | null, number>()

    // First pass: count questions per section
    allQuestions.forEach((q) => {
      const sectionId = q.sectionId || null
      sectionQuestionCounts.set(sectionId, (sectionQuestionCounts.get(sectionId) || 0) + 1)
    })

    // Second pass: calculate section-relative numbers
    const sectionCounters = new Map<string | null, number>()
    allQuestions.forEach((q) => {
      const sectionId = q.sectionId || null
      const currentCount = sectionCounters.get(sectionId) || 0
      const displayNumber = currentCount + 1
      sectionCounters.set(sectionId, displayNumber)
      questionDisplayNumberMap.set(q.id, displayNumber)
    })

    // Get all bookmarked questions for this test
    const bookmarks = await prisma.bookmark.findMany({
      where: {
        userId: user.id,
        question: testType === 'mock'
          ? { mockTestId: testId }
          : { examId: testId }
      },
      include: {
        question: {
          include: {
            section: {
              select: {
                name: true
              }
            }
          }
        }
      },
      orderBy: {
        question: {
          questionNumber: 'asc'
        }
      }
    })

    // Get test info
    let testInfo = null
    if (testType === 'mock') {
      const mockTest = await prisma.mockTest.findUnique({
        where: { id: testId },
        select: {
          id: true,
          title: true,
          testType: true,
          testMode: true,
          duration: true,
          publicCode: true,
          category: {
            select: {
              name: true,
              slug: true
            }
          },
          examName: {
            select: {
              name: true,
              slug: true
            }
          }
        }
      })
      if (mockTest) {
        testInfo = {
          id: mockTest.id,
          title: mockTest.title,
          category: mockTest.category.name,
          categorySlug: mockTest.category.slug,
          examName: mockTest.examName?.name,
          examNameSlug: mockTest.examName?.slug,
          examType: mockTest.testType || 'mock', // 'mock', 'pyq', 'live'
          testMode: mockTest.testMode || 'full', // 'full' or 'sectional'
          duration: mockTest.duration,
          publicCode: mockTest.publicCode,
          testType: 'mock' as const
        }
      }
    } else {
      const exam = await prisma.exam.findUnique({
        where: { id: testId },
        select: {
          id: true,
          title: true,
          examType: true,
          testMode: true,
          duration: true,
          publicCode: true,
          examYear: {
            select: {
              year: true,
              category: {
                select: {
                  name: true,
                  slug: true
                }
              }
            }
          },
          examName: {
            select: {
              name: true,
              slug: true,
              category: {
                select: {
                  name: true,
                  slug: true
                }
              }
            }
          }
        }
      })
      if (exam) {
        testInfo = {
          id: exam.id,
          title: exam.title,
          category: exam.examYear?.category?.name || exam.examName?.category?.name || 'Unknown',
          categorySlug: exam.examYear?.category?.slug || exam.examName?.category?.slug || '',
          examName: exam.examName?.name,
          examNameSlug: exam.examName?.slug,
          year: exam.examYear?.year,
          examType: exam.examType || 'pyq', // 'pyq', 'mock', 'live'
          testMode: exam.testMode || 'full', // 'full' or 'sectional'
          duration: exam.duration,
          publicCode: exam.publicCode,
          testType: 'exam' as const
        }
      }
    }

    const questions = bookmarks.map(bookmark => ({
      id: bookmark.question.id,
      questionNumber: bookmark.question.questionNumber,
      displayNumber: questionDisplayNumberMap.get(bookmark.question.id) || bookmark.question.questionNumber,
      questionText: bookmark.question.questionText,
      questionImage: bookmark.question.questionImage,
      optionA: bookmark.question.optionA,
      optionAImage: bookmark.question.optionAImage,
      optionB: bookmark.question.optionB,
      optionBImage: bookmark.question.optionBImage,
      optionC: bookmark.question.optionC,
      optionCImage: bookmark.question.optionCImage,
      optionD: bookmark.question.optionD,
      optionDImage: bookmark.question.optionDImage,
      correctOption: bookmark.question.correctOption,
      explanation: bookmark.question.explanation,
      marks: bookmark.question.marks,
      sectionId: bookmark.question.sectionId,
      section: bookmark.question.section
    }))

    // Group questions by section
    const questionsBySection = new Map<string | null, typeof questions>()
    for (const question of questions) {
      const sectionName = question.section?.name || 'No Section'
      const sectionKey = question.sectionId || null

      if (!questionsBySection.has(sectionKey)) {
        questionsBySection.set(sectionKey, [])
      }
      questionsBySection.get(sectionKey)!.push(question)
    }

    // Convert to array of section groups
    const sectionGroups = Array.from(questionsBySection.entries()).map(([sectionId, sectionQuestions]) => {
      const firstQuestion = sectionQuestions[0]
      return {
        sectionId,
        sectionName: firstQuestion.section?.name || 'No Section',
        questions: sectionQuestions.sort((a, b) => (a.displayNumber || a.questionNumber) - (b.displayNumber || b.questionNumber))
      }
    }).sort((a, b) => {
      // Sort sections by the first question's display number
      const aFirst = a.questions[0]?.displayNumber || a.questions[0]?.questionNumber || 0
      const bFirst = b.questions[0]?.displayNumber || b.questions[0]?.questionNumber || 0
      return aFirst - bFirst
    })

    return NextResponse.json({
      questions,
      sectionGroups,
      testInfo
    })
  } catch (error) {
    console.error('[BOOKMARKS][TEST][GET] Error:', error)
    return NextResponse.json({ error: 'Failed to fetch bookmarked questions' }, { status: 500 })
  }
}

