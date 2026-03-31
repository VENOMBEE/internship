import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth/next'
import type { Session } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export async function GET(request: NextRequest) {
  try {
    const session: Session | null = await getServerSession(authOptions)
    if (!session || !session.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Find user
    const user = await prisma.user.findUnique({
      where: { email: session.user.email }
    })

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    // Get all COMPLETED test attempts for the user with mock test details
    const attempts = await prisma.testAttempt.findMany({
      where: {
        userId: user.id,
        isCompleted: true // Only return completed attempts
      },
      include: {
        mockTest: {
          select: {
            id: true,
            title: true,
            totalMarks: true,
            publicCode: true,
            category: true,
            examName: true
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    })

    // Format the data for dashboard display
    const formattedAttempts = attempts.map(attempt => ({
      id: attempt.id,
      attemptNumber: attempt.attemptNumber,
      examName: attempt.mockTest.title,
      category: attempt.mockTest.category.name,
      examType: attempt.mockTest.examName?.name || 'Unknown',
      marks: attempt.totalMarks,
      percentage: attempt.percentage,
      isCompleted: attempt.isCompleted,
      startTime: attempt.startTime,
      endTime: attempt.endTime,
      mockTestCode: attempt.mockTest.publicCode,
      mockTestId: attempt.mockTest.id,
      mockTest: {
        totalMarks: attempt.mockTest.totalMarks
      }
    }))

    return NextResponse.json({ attempts: formattedAttempts })

  } catch (error) {
    console.error('Error fetching user attempts:', error)
    return NextResponse.json({ error: 'Failed to fetch attempts' }, { status: 500 })
  }
}
