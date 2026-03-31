import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import type { Session } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

function isPositiveInt(v: any): v is number {
  return typeof v === 'number' && v >= 0 && Number.isInteger(v);
}

export async function POST(request: NextRequest) {
  try {
    const session: Session | null = await getServerSession(authOptions);
    if (!session || !session.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const raw = await request.json();
    let body: any = raw;
    
    if (!body || typeof body !== 'object' || !('action' in body)) {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }

    // Find user
    const user = await prisma.user.findUnique({
      where: { email: session.user.email }
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    if (body.action === 'start') {
      // Start a new live test attempt
      if (!body.examId) {
        return NextResponse.json({ error: 'examId is required' }, { status: 400 });
      }

      // Support both numeric publicCode and alphanumeric id
      const examIdParam = String(body.examId);
      let exam = null;
      if (/^\d{5}$/.test(examIdParam)) {
        // If it's a 5-digit number, treat it as publicCode
        const code = Number(examIdParam);
        exam = await prisma.exam.findFirst({
          where: { 
            publicCode: code,
            examType: 'live'
          }
        });
      } else {
        // Otherwise, treat it as id
        exam = await prisma.exam.findUnique({
          where: { id: examIdParam }
        });
      }

      if (!exam) {
        return NextResponse.json({ error: 'Live test not found' }, { status: 404 });
      }

      if (exam.examType !== 'live') {
        return NextResponse.json({ error: 'This is not a live test' }, { status: 400 });
      }

      // Check if test has started
      const now = new Date();
      if (exam.scheduledAt && now < new Date(exam.scheduledAt)) {
        return NextResponse.json({ 
          error: 'Live test has not started yet',
          scheduledAt: exam.scheduledAt
        }, { status: 400 });
      }

      // Check if test has ended
      if (exam.examEndTime && now > new Date(exam.examEndTime)) {
        return NextResponse.json({ 
          error: 'Live test has ended',
          examEndTime: exam.examEndTime
        }, { status: 400 });
      }

      // Check if user already has an attempt
      const existingAttempt = await prisma.liveTestAttempt.findUnique({
        where: {
          examId_userId: {
            examId: exam.id,
            userId: user.id
          }
        }
      });

      if (existingAttempt) {
        // Return existing attempt
        return NextResponse.json({ 
          message: 'Attempt already exists',
          attemptId: existingAttempt.id,
          startTime: existingAttempt.startTime,
          isCompleted: existingAttempt.isCompleted
        });
      }

      // Create new attempt
      const attempt = await prisma.liveTestAttempt.create({
        data: {
          examId: exam.id,
          userId: user.id,
          startTime: new Date(),
          totalQuestions: exam.totalMarks || 0, // Use totalMarks as placeholder for total questions
          isCompleted: false
        }
      });

      return NextResponse.json({ 
        message: 'Live test started successfully',
        attemptId: attempt.id,
        startTime: attempt.startTime
      });

    } else if (body.action === 'submit') {
      // Submit live test results
      if (!body.attemptId || typeof body.attemptId !== 'string') {
        return NextResponse.json({ error: 'attemptId is required' }, { status: 400 });
      }

      // Get attempt
      const attempt = await prisma.liveTestAttempt.findUnique({
        where: { id: body.attemptId },
        include: {
          exam: true,
          user: true
        }
      });

      if (!attempt) {
        return NextResponse.json({ error: 'Live test attempt not found' }, { status: 404 });
      }

      if (attempt.userId !== user.id) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
      }

      if (attempt.isCompleted) {
        return NextResponse.json({ error: 'Test already completed' }, { status: 400 });
      }

      // Extract results from body
      const totalMarks = body.totalMarks !== undefined ? Number(body.totalMarks) : 0;
      const correctAnswers = body.correctAnswers !== undefined ? Number(body.correctAnswers) : 0;
      const wrongAnswers = body.wrongAnswers !== undefined ? Number(body.wrongAnswers) : 0;
      const attemptedQuestions = body.attemptedQuestions !== undefined ? Number(body.attemptedQuestions) : 0;
      const totalQuestions = body.totalQuestions !== undefined ? Number(body.totalQuestions) : attempt.totalQuestions;
      const timeTaken = body.timeTaken !== undefined ? Number(body.timeTaken) : null;

      const skippedQuestions = totalQuestions - attemptedQuestions;
      const percentage = totalQuestions > 0 ? (totalMarks / (attempt.exam.totalMarks || totalQuestions)) * 100 : 0;

      // Update attempt
      await prisma.liveTestAttempt.update({
        where: { id: attempt.id },
        data: {
          endTime: new Date(),
          submittedAt: new Date(),
          totalQuestions,
          attemptedQuestions,
          correctAnswers,
          wrongAnswers,
          skippedQuestions,
          totalMarks,
          percentage,
          timeTaken,
          isCompleted: true
        }
      });

      return NextResponse.json({
        message: 'Live test submitted successfully',
        attemptId: attempt.id,
        results: {
          totalQuestions,
          attemptedQuestions,
          correctAnswers,
          wrongAnswers,
          skippedQuestions,
          totalMarks,
          percentage: Math.round(percentage * 100) / 100,
          timeTaken
        }
      });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });

  } catch (error) {
    console.error('Error handling live test attempt:', error);
    return NextResponse.json({ error: 'Failed to process request' }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  try {
    const session: Session | null = await getServerSession(authOptions);
    if (!session || !session.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const examId = searchParams.get('examId');
    const attemptId = searchParams.get('attemptId');

    // Find user
    const user = await prisma.user.findUnique({
      where: { email: session.user.email }
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    if (attemptId) {
      // Get specific attempt
      const attempt = await prisma.liveTestAttempt.findUnique({
        where: { id: attemptId },
        include: {
          exam: {
            include: {
              examYear: {
                include: {
                  category: true
                }
              },
              examName: true
            }
          },
          user: {
            select: {
              name: true,
              email: true
            }
          }
        }
      });

      if (!attempt) {
        return NextResponse.json({ attempt: null });
      }

      if (attempt.userId !== user.id) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
      }

      return NextResponse.json({ attempt });
    } else if (examId) {
      // Get user's attempt for this live test
      const attempt = await prisma.liveTestAttempt.findUnique({
        where: {
          examId_userId: {
            examId,
            userId: user.id
          }
        },
        include: {
          exam: {
            include: {
              examYear: {
                include: {
                  category: true
                }
              },
              examName: true
            }
          }
        }
      });

      return NextResponse.json({ attempt });
    }

    return NextResponse.json({ error: 'examId or attemptId is required' }, { status: 400 });

  } catch (error) {
    console.error('Error fetching live test attempt:', error);
    return NextResponse.json({ error: 'Failed to fetch attempt' }, { status: 500 });
  }
}

