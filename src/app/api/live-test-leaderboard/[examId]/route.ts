import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import type { Session } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export const runtime = 'nodejs';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ examId: string }> }
) {
  try {
    const session: Session | null = await getServerSession(authOptions);
    
    if (!session || !session.user || !session.user.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Type guard: at this point we know session.user exists and has email
    const userEmail = session.user.email

    const { examId } = await params;

    // Find the live test (Exam with examType: 'live')
    // Support both numeric publicCode and alphanumeric id
    let exam = null;
    if (/^\d{5}$/.test(examId)) {
      // If it's a 5-digit number, treat it as publicCode
      const code = Number(examId);
      exam = await prisma.exam.findFirst({
        where: { 
          publicCode: code,
          examType: 'live'
        },
        include: {
          examYear: {
            include: {
              category: true
            }
          },
          examName: true
        }
      });
    } else {
      // Otherwise, treat it as id
      exam = await prisma.exam.findUnique({
        where: { id: examId },
        include: {
          examYear: {
            include: {
              category: true
            }
          },
          examName: true
        }
      });
    }

    if (!exam) {
      console.error('[LIVE_TEST_LEADERBOARD] Exam not found for examId:', examId);
      // Try to find by any means - maybe it's a different format
      const allExams = await prisma.exam.findMany({
        where: { examType: 'live' },
        select: { id: true, publicCode: true, title: true }
      });
      console.error('[LIVE_TEST_LEADERBOARD] Available live exams:', allExams.map(e => ({ id: e.id, publicCode: e.publicCode, title: e.title })));
      return NextResponse.json({ error: 'Live test not found' }, { status: 404 });
    }

    if (exam.examType !== 'live') {
      console.error('[LIVE_TEST_LEADERBOARD] Exam is not a live test. examType:', exam.examType, 'examId:', examId);
      return NextResponse.json({ error: 'This is not a live test' }, { status: 400 });
    }

    // Get all completed attempts for this live test
    const allAttempts = await prisma.liveTestAttempt.findMany({
      where: {
        examId: exam.id,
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

    // Since live tests allow only one attempt per user (enforced by unique constraint),
    // we don't need to filter for first attempts like mock tests
    // Sort by score and time
    const sortedAttempts = allAttempts.sort((a, b) => {
      if (b.totalMarks !== a.totalMarks) {
        return b.totalMarks - a.totalMarks;
      }
      const aTimeSeconds = a.timeTaken || 0;
      const bTimeSeconds = b.timeTaken || 0;
      return aTimeSeconds - bTimeSeconds;
    });

    // Create leaderboard with rankings
    const leaderboard = sortedAttempts.map((att, index) => ({
      rank: index + 1,
      userName: att.user.email === userEmail ? 'You' : (att.user.name || 'Anonymous'),
      totalMarks: att.totalMarks,
      percentage: att.percentage,
      timeTaken: att.timeTaken || 0,
      isCurrentUser: att.user.email === userEmail
    }));

    return NextResponse.json({ 
      success: true, 
      leaderboard,
      totalParticipants: sortedAttempts.length,
      exam: {
        id: exam.id,
        title: exam.title,
        examType: exam.examType,
        scheduledAt: exam.scheduledAt,
        examEndTime: exam.examEndTime
      }
    });
  } catch (error) {
    console.error('[LIVE_TEST_LEADERBOARD][GET] Error:', error);
    return NextResponse.json({ error: 'Failed to fetch leaderboard' }, { status: 500 });
  }
}

