import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth/next';
import type { Session } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { testAttemptRateLimiter, getClientIp, getRateLimitHeaders } from '@/lib/rate-limiter';

// Simple validators (avoid external deps)
function isString(v: any): v is string { return typeof v === 'string' && v.length > 0 }
function isPositiveInt(v: any): v is number { return Number.isInteger(v) && v >= 0 }
function isOption(v: any): v is 'A' | 'B' | 'C' | 'D' { return v === 'A' || v === 'B' || v === 'C' || v === 'D' }

export async function POST(request: NextRequest) {
  try {
    // Rate limiting to prevent abuse
    const ip = getClientIp(request);
    const rateLimitResult = testAttemptRateLimiter.check(ip);
    if (rateLimitResult.limited) {
      return NextResponse.json(
        { error: 'Too many requests. Please try again later.' },
        { status: 429, headers: getRateLimitHeaders(rateLimitResult) }
      );
    }

    const session: Session | null = await getServerSession(authOptions);
    if (!session || !session.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const raw = await request.json();
    let body: any = raw;
    if (!body || typeof body !== 'object' || !('action' in body)) {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }
    if (body.action === 'start') {
      if (!isString(body.mockTestId)) {
        return NextResponse.json({ error: 'mockTestId is required' }, { status: 400 });
      }
    } else if (body.action === 'submit') {
      if (!isString(body.attemptId)) {
        return NextResponse.json({ error: 'attemptId is required' }, { status: 400 });
      }
      if (!Array.isArray(body.responses)) {
        return NextResponse.json({ error: 'responses must be an array' }, { status: 400 });
      }
      for (const r of body.responses) {
        // Normalize empty string to null for unattempted answers (backward compatibility)
        if (r && typeof r === 'object' && r.selectedOption === '') {
          r.selectedOption = null;
        }
        if (!isString(r?.questionId)) {
          return NextResponse.json({ error: 'response.questionId is required' }, { status: 400 });
        }
        // Allow null/undefined for unattempted questions; validate only when present
        if (r.selectedOption !== undefined && r.selectedOption !== null && !isOption(r.selectedOption)) {
          return NextResponse.json({ error: 'selectedOption must be A|B|C|D or null' }, { status: 400 });
        }
        if (r.timeTaken !== undefined && !isPositiveInt(r.timeTaken)) {
          return NextResponse.json({ error: 'timeTaken must be a non-negative integer' }, { status: 400 });
        }
      }
      if (body.timeLeft !== undefined && !isPositiveInt(body.timeLeft)) {
        return NextResponse.json({ error: 'timeLeft must be a non-negative integer' }, { status: 400 });
      }
    } else {
      return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
    }

    // Find user
    const user = await prisma.user.findUnique({
      where: { email: session.user.email }
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    if (body.action === 'start') {
      // Start a new test attempt
      const mockTest = await prisma.mockTest.findUnique({
        where: { id: body.mockTestId },
        include: {
          _count: { select: { questions: true } }
        }
      });

      if (!mockTest) {
        return NextResponse.json({ error: 'Mock test not found' }, { status: 404 });
      }

      // Block starting attempts for tests without questions
      if (mockTest._count.questions === 0) {
        // Mark test inactive to avoid showing to users inadvertently
        await prisma.mockTest.update({ where: { id: body.mockTestId }, data: { isActive: false } })
        return NextResponse.json({ error: 'This test has no questions and was deactivated.' }, { status: 400 })
      }

      // Allow multiple concurrent attempts - removed restriction

      // Get the next attempt number
      const lastAttempt = await prisma.testAttempt.findFirst({
        where: {
          mockTestId: body.mockTestId,
          userId: user.id
        },
        orderBy: {
          attemptNumber: 'desc'
        }
      });

      const attemptNumber = (lastAttempt?.attemptNumber || 0) + 1;

      // Create new attempt
      const attempt = await prisma.testAttempt.create({
        data: {
          mockTestId: body.mockTestId,
          userId: user.id,
          attemptNumber,
          startTime: new Date(),
          totalQuestions: mockTest._count.questions,
          isCompleted: false
        }
      });

      return NextResponse.json({
        message: 'Test started successfully',
        attemptId: attempt.id,
        startTime: attempt.startTime
      });

    } else if (body.action === 'submit') {
      // Submit test responses

      // Get attempt
      const attempt = await prisma.testAttempt.findUnique({
        where: { id: body.attemptId },
        include: {
          mockTest: {
            include: {
              questions: {
                select: {
                  id: true,
                  questionNumber: true,
                  correctOption: true,
                  marks: true,
                  negativeMarks: true,
                  hasNegativeMarks: true,
                  negativeMarksIfUnattempted: true,
                  hasNegativeMarksIfUnattempted: true
                }
              }
            }
          }
        }
      });

      if (!attempt) {
        return NextResponse.json({ error: 'Test attempt not found' }, { status: 404 });
      }

      if (attempt.userId !== user.id) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
      }

      if (attempt.isCompleted) {
        return NextResponse.json({ error: 'Test already completed' }, { status: 400 });
      }

      // Calculate results
      let correctAnswers = 0;
      let wrongAnswers = 0;
      let totalMarks = 0;
      const negativeMarking = attempt.mockTest.negativeMarking || 0;

      // Create question responses and calculate score
      for (const response of body.responses) {
        const question = attempt.mockTest.questions.find((q) => q.id === response.questionId);
        if (!question) continue;

        const isCorrect = response.selectedOption === question.correctOption;

        if (response.selectedOption) {
          if (isCorrect) {
            correctAnswers++;
            totalMarks += question.marks;
          } else {
            wrongAnswers++;
            // Use question-level negative marking if available, otherwise test-level
            const questionNegativeMarks = question.hasNegativeMarks && question.negativeMarks
              ? question.negativeMarks
              : negativeMarking;
            totalMarks -= questionNegativeMarks;
          }
        } else {
          // Handle unattempted questions with negative marking
          if (question.hasNegativeMarksIfUnattempted && question.negativeMarksIfUnattempted) {
            totalMarks -= question.negativeMarksIfUnattempted;
          }
        }

        // Create or update question response
        await prisma.questionResponse.upsert({
          where: {
            attemptId_questionId: {
              attemptId: attempt.id,
              questionId: question.id
            }
          },
          update: {
            selectedOption: response.selectedOption || null,
            isCorrect,
            timeTaken: response.timeTaken || null
          },
          create: {
            attemptId: attempt.id,
            questionId: question.id,
            selectedOption: response.selectedOption || null,
            isCorrect,
            timeTaken: response.timeTaken || null
          }
        });
      }

      const skippedQuestions = attempt.totalQuestions - correctAnswers - wrongAnswers;
      const percentage = attempt.totalQuestions > 0 ? (correctAnswers / attempt.totalQuestions) * 100 : 0;

      // Calculate time taken based on exam timer: Duration - Time Left
      const testDurationSeconds = (attempt.mockTest.duration || 90) * 60; // convert minutes to seconds
      let timeTaken = 0;


      if (body.timeLeft !== undefined && body.timeLeft >= 0) {
        // Use the timer value from the client: Duration - Time Left
        // timeLeft is in seconds, testDurationSeconds is also in seconds
        timeTaken = Math.max(0, testDurationSeconds - body.timeLeft);
      } else {
        // Fallback to session time if timer value not provided
        const now = new Date();
        const startTime = new Date(attempt.startTime);
        const sessionSeconds = Math.max(0, Math.round((now.getTime() - startTime.getTime()) / 1000));
        timeTaken = Math.min(sessionSeconds, testDurationSeconds);
      }

      // Update attempt
      await prisma.testAttempt.update({
        where: { id: attempt.id },
        data: {
          endTime: new Date(),
          attemptedQuestions: correctAnswers + wrongAnswers,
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
        message: 'Test submitted successfully',
        attemptId: attempt.id,
        results: {
          totalQuestions: attempt.totalQuestions,
          attemptedQuestions: correctAnswers + wrongAnswers,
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
    console.error('Error handling test attempt:', error);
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
    const mockTestId = searchParams.get('mockTestId');
    const mockTestCode = searchParams.get('mockTestCode'); // optional 5-digit public code
    const attemptId = searchParams.get('attemptId');
    const attemptNumber = searchParams.get('attemptNumber'); // specific attempt number
    const full = searchParams.get('full');
    const allAttempts = searchParams.get('allAttempts');

    if (!mockTestId && !mockTestCode && !attemptId) {
      return NextResponse.json({ error: 'Mock test ID/code or attempt ID is required' }, { status: 400 });
    }

    // Find user
    const user = await prisma.user.findUnique({
      where: { email: session.user.email }
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // Handle fetching all attempts for a test - CHECK THIS FIRST
    if (allAttempts === 'true') {
      let resolvedMockTestId = mockTestId as string | null;

      // If mockTestCode is provided, resolve it to mockTestId
      if (!resolvedMockTestId && mockTestCode && /^\d{5}$/.test(mockTestCode)) {
        const mt = await prisma.mockTest.findFirst({
          where: { publicCode: Number(mockTestCode) } as any,
          select: { id: true }
        });
        resolvedMockTestId = mt?.id || null;
      }

      if (!resolvedMockTestId) {
        return NextResponse.json({ attempts: [] });
      }

      const attempts = await prisma.testAttempt.findMany({
        where: {
          mockTestId: resolvedMockTestId,
          userId: user.id,
          isCompleted: true // Only return completed attempts
        },
        select: {
          id: true,
          attemptNumber: true,
          startTime: true,
          endTime: true,
          totalMarks: true,
          percentage: true,
          timeTaken: true,
          isCompleted: true
        },
        orderBy: {
          attemptNumber: 'desc'
        }
      });

      return NextResponse.json({ attempts });
    }

    // Handle fetching specific attempt by mockTestCode and attemptNumber
    if (mockTestCode && attemptNumber && /^\d{5}$/.test(mockTestCode)) {
      // Resolve mockTestCode to mockTestId
      const mt = await prisma.mockTest.findFirst({
        where: { publicCode: Number(mockTestCode) } as any,
        select: { id: true }
      });

      if (!mt) {
        return NextResponse.json({ error: 'Test not found' }, { status: 404 });
      }

      // Find the specific COMPLETED attempt
      const specificAttempt = await prisma.testAttempt.findFirst({
        where: {
          mockTestId: mt.id,
          userId: user.id,
          attemptNumber: parseInt(attemptNumber),
          isCompleted: true // Only find completed attempts
        },
        select: {
          id: true
        }
      });

      if (!specificAttempt) {
        return NextResponse.json({ error: 'Attempt not found' }, { status: 404 });
      }

      return NextResponse.json({ attempt: { id: specificAttempt.id } });
    }

    if (attemptId) {
      // Get attempt results with answers
      const attempt = await prisma.testAttempt.findUnique({
        where: { id: attemptId },
        include: {
          mockTest: {
            select: {
              id: true,
              title: true,
              duration: true,
              totalMarks: true,
              negativeMarking: true,
              passingMarks: true,
              isActive: true,
              isFree: true,
              testType: true,
              publicCode: true,
              category: true,
              examName: true,
              sections: {
                orderBy: { order: 'asc' }
              }
            }
          },
          responses: {
            include: {
              question: {
                select: {
                  id: true,
                  questionNumber: true,
                  questionText: true,
                  questionImage: true,
                  optionA: true,
                  optionAImage: true,
                  optionB: true,
                  optionBImage: true,
                  optionC: true,
                  optionCImage: true,
                  optionD: true,
                  optionDImage: true,
                  correctOption: true,
                  explanation: true,
                  solutionImage: true,
                  subject: true,
                  difficulty: true,
                  topic: true,
                  marks: true,
                  negativeMarks: true,
                  hasNegativeMarks: true,
                  negativeMarksIfUnattempted: true,
                  hasNegativeMarksIfUnattempted: true,
                  sectionId: true
                }
              }
            }
          }
        }
      });

      if (!attempt) {
        return NextResponse.json({ error: 'Attempt not found' }, { status: 404 });
      }

      if (attempt.userId !== user.id) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
      }

      return NextResponse.json({ attempt });
    } else {
      // Resolve test id if only numeric code provided
      let resolvedMockTestId = mockTestId as string | null;
      if (!resolvedMockTestId && mockTestCode) {
        // Try numeric publicCode first
        if (/^\d{5}$/.test(mockTestCode)) {
          const mt = await prisma.mockTest.findFirst({ where: { publicCode: Number(mockTestCode) } as any, select: { id: true } });
          resolvedMockTestId = mt?.id || null;
        }
        // If not found and looks like a CUID, try using it as ID directly
        if (!resolvedMockTestId && /^[a-z0-9]{25,}$/i.test(mockTestCode)) {
          const mt = await prisma.mockTest.findUnique({ where: { id: mockTestCode }, select: { id: true } });
          resolvedMockTestId = mt?.id || null;
        }
      }

      if (!resolvedMockTestId) {
        return NextResponse.json({ attempt: null });
      }

      // Get user's latest COMPLETED attempt for this test
      const latestAttempt = await prisma.testAttempt.findFirst({
        where: {
          mockTestId: resolvedMockTestId,
          userId: user.id,
          isCompleted: true // Only find completed attempts
        },
        orderBy: {
          attemptNumber: 'desc'
        }
      });

      if (!latestAttempt) {
        return NextResponse.json({ attempt: null });
      }

      // If full details requested, fetch with includes similar to attemptId branch
      if (full === '1' || full === 'true') {
        const fullAttempt = await prisma.testAttempt.findUnique({
          where: { id: latestAttempt.id },
          include: {
            mockTest: {
              select: {
                id: true,
                title: true,
                duration: true,
                totalMarks: true,
                negativeMarking: true,
                passingMarks: true,
                isActive: true,
                isFree: true,
                testType: true,
                publicCode: true,
                category: true,
                examName: true
              }
            },
            responses: {
              include: {
                question: {
                  select: {
                    id: true,
                    questionNumber: true,
                    questionText: true,
                    questionImage: true,
                    optionA: true,
                    optionAImage: true,
                    optionB: true,
                    optionBImage: true,
                    optionC: true,
                    optionCImage: true,
                    optionD: true,
                    optionDImage: true,
                    correctOption: true,
                    explanation: true,
                    subject: true,
                    difficulty: true,
                    marks: true,
                    negativeMarks: true,
                    hasNegativeMarks: true,
                    negativeMarksIfUnattempted: true,
                    hasNegativeMarksIfUnattempted: true
                  }
                }
              }
            }
          }
        });
        return NextResponse.json({ attempt: fullAttempt });
      }

      return NextResponse.json({ attempt: latestAttempt });
    }


  } catch (error) {
    console.error('Error fetching test attempt:', error);
    return NextResponse.json({ error: 'Failed to fetch attempt' }, { status: 500 });
  }
}
