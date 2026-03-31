import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth/next'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import type { Session } from 'next-auth'

export async function GET(request: NextRequest) {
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

    // Get all bookmarks for the user with question details
    const bookmarks = await prisma.bookmark.findMany({
      where: { userId: user.id },
      include: {
        question: {
          include: {
            mockTest: {
              select: {
                id: true,
                title: true,
                testType: true,
                testMode: true,
                duration: true,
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
                },
                publicCode: true
              }
            },
            exam: {
              select: {
                id: true,
                title: true,
                examType: true,
                testMode: true,
                duration: true,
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
                },
                publicCode: true
              }
            }
          }
        }
      }
    })

    // Group bookmarks by test
    const testMap = new Map<string, {
      testId: string
      testTitle: string
      testType: 'mock' | 'exam'
      category: string
      categorySlug?: string
      examName?: string
      examNameSlug?: string
      year?: number
      examPaperType?: string // 'pyq', 'mock', 'live'
      testMode?: string // 'full', 'sectional'
      duration?: number
      bookmarkedCount: number
      publicCode?: number
    }>()

    for (const bookmark of bookmarks) {
      const question = bookmark.question
      const mockTest = question.mockTest
      const exam = question.exam

      if (mockTest) {
        const key = `mock-${mockTest.id}`
        const existing = testMap.get(key)
        if (existing) {
          existing.bookmarkedCount++
        } else {
          testMap.set(key, {
            testId: mockTest.id,
            testTitle: mockTest.title,
            testType: 'mock',
            category: mockTest.category.name,
            categorySlug: mockTest.category.slug,
            examName: mockTest.examName?.name,
            examNameSlug: mockTest.examName?.slug,
            examPaperType: mockTest.testType || 'mock',
            testMode: mockTest.testMode || 'full',
            duration: mockTest.duration || undefined,
            bookmarkedCount: 1,
            publicCode: mockTest.publicCode || undefined
          })
        }
      } else if (exam) {
        const key = `exam-${exam.id}`
        const existing = testMap.get(key)
        if (existing) {
          existing.bookmarkedCount++
        } else {
          testMap.set(key, {
            testId: exam.id,
            testTitle: exam.title,
            testType: 'exam',
            category: exam.examYear?.category?.name || exam.examName?.category?.name || 'Unknown',
            categorySlug: exam.examYear?.category?.slug || exam.examName?.category?.slug,
            examName: exam.examName?.name,
            examNameSlug: exam.examName?.slug,
            year: exam.examYear?.year,
            examPaperType: exam.examType || 'pyq',
            testMode: exam.testMode || 'full',
            duration: exam.duration || undefined,
            bookmarkedCount: 1,
            publicCode: exam.publicCode || undefined
          })
        }
      }
    }

    const tests = Array.from(testMap.values())

    // Group tests by category
    const testsByCategory = new Map<string, typeof tests>()
    for (const test of tests) {
      const category = test.category || 'Other'
      if (!testsByCategory.has(category)) {
        testsByCategory.set(category, [])
      }
      testsByCategory.get(category)!.push(test)
    }

    // Convert to array of objects with category and tests
    const categorizedTests = Array.from(testsByCategory.entries()).map(([category, categoryTests]) => ({
      category,
      tests: categoryTests.sort((a, b) => a.testTitle.localeCompare(b.testTitle))
    })).sort((a, b) => a.category.localeCompare(b.category))

    return NextResponse.json({
      tests,
      categorizedTests,
      totalBookmarks: bookmarks.length
    })
  } catch (error) {
    console.error('[BOOKMARKS][LIBRARY][GET] Error:', error)
    return NextResponse.json({ error: 'Failed to fetch bookmarked tests' }, { status: 500 })
  }
}

