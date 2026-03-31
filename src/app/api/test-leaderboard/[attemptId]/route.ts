import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import type { Session } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export const runtime = 'nodejs';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ attemptId: string }> }
) {
  try {
    const session: Session | null = await getServerSession(authOptions);
    
    if (!session || !session.user || !session.user.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Type guard: at this point we know session.user exists and has email
    const userEmail = session.user.email

    const { attemptId } = await params;

    // Accept either attempt id or 5-digit numeric code representing a test
    let attempt = null as any;
    if (/^\d{5}$/.test(attemptId)) {
      const test = await prisma.mockTest.findFirst({ where: { publicCode: Number(attemptId) } as any });
      if (test) {
        // For leaderboard we only need the test context; build a stub attempt with mockTestId
        attempt = { mockTestId: test.id, user: { email: userEmail } } as any;
      }
    }

    if (!attempt) {
      // Get the attempt to find the test
      attempt = await prisma.testAttempt.findUnique({
        where: { id: attemptId },
        include: {
          mockTest: true,
          user: true
        }
      });
    }

    if (!attempt) {
      return NextResponse.json({ error: 'Attempt not found' }, { status: 404 });
    }

    // Get all completed attempts for this test, ordered by score and time
    const allAttempts = await prisma.testAttempt.findMany({
      where: {
        mockTestId: attempt.mockTestId,
        isCompleted: true
      },
      include: {
        user: {
          select: {
            name: true,
            email: true
          }
        }
      },
      orderBy: [
        { totalMarks: 'desc' },
        { timeTaken: 'asc' }
      ]
    });

    // Filter to show only the first attempt for each user
    const userFirstAttempts = new Map();
    allAttempts.forEach(att => {
      const userEmail = att.user.email;
      if (!userFirstAttempts.has(userEmail) || att.attemptNumber < userFirstAttempts.get(userEmail).attemptNumber) {
        userFirstAttempts.set(userEmail, att);
      }
    });

    // Convert map to array and sort by score and time
    const firstAttempts = Array.from(userFirstAttempts.values()).sort((a, b) => {
      if (b.totalMarks !== a.totalMarks) {
        return b.totalMarks - a.totalMarks;
      }
      // Time is now stored in seconds, so direct comparison
      const aTimeSeconds = a.timeTaken || 0;
      const bTimeSeconds = b.timeTaken || 0;
      return aTimeSeconds - bTimeSeconds;
    });

    // Create leaderboard with rankings
    const leaderboard = firstAttempts.map((att, index) => ({
      rank: index + 1,
      userName: att.user.email === userEmail ? 'You' : (att.user.name || 'Anonymous'),
      totalMarks: att.totalMarks,
      percentage: att.percentage,
      timeTaken: att.timeTaken || 0,
      attemptNumber: att.attemptNumber,
      isCurrentUser: att.user.email === userEmail
    }));

    return NextResponse.json({ 
      success: true, 
      leaderboard,
      totalParticipants: firstAttempts.length
    });
  } catch (error) {
    console.error('[LEADERBOARD][GET] Error:', error);
    return NextResponse.json({ error: 'Failed to fetch leaderboard' }, { status: 500 });
  }
}
