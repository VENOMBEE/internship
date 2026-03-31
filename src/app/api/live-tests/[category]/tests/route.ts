import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ category: string }> }
) {
  try {
    const { category } = await params;

    // Get current user session to check if they've attempted tests
    const session = await getServerSession(authOptions);
    const userEmail = session?.user?.email;

    // Find the category by slug
    const categoryData = await prisma.examCategory.findUnique({
      where: { slug: category }
    });

    if (!categoryData) {
      return NextResponse.json({ error: 'Category not found' }, { status: 404 });
    }

    // Get live tests for this category
    const tests = await prisma.exam.findMany({
      where: {
        examType: 'live',
        isActive: true,
        examYear: {
          categoryId: categoryData.id
        }
      },
      select: {
        id: true,
        title: true,
        slug: true,
        description: true,
        examUrl: true,
        isFree: true,
        duration: true,
        totalMarks: true,
        scheduledAt: true,
        examEndTime: true,
        testMode: true,
        publicCode: true
      },
      orderBy: {
        createdAt: 'desc'
      }
    });

    // Check if user has attempted each test
    let testsWithAttemptStatus = tests;
    if (userEmail) {
      const user = await prisma.user.findUnique({
        where: { email: userEmail },
        select: { id: true }
      });

      if (user) {
        // Get all completed attempts for this user for these tests
        // Only count completed attempts, not in-progress ones
        const attempts = await prisma.liveTestAttempt.findMany({
          where: {
            userId: user.id,
            examId: { in: tests.map(t => t.id) },
            isCompleted: true
          },
          select: {
            examId: true,
            isCompleted: true
          }
        });

        // Create a map of examId -> hasAttempted (only for completed attempts)
        const attemptMap = new Map(
          attempts.map(a => [a.examId, true])
        );

        // Add hasAttempted property to each test (explicitly set to true/false)
        testsWithAttemptStatus = tests.map(test => ({
          ...test,
          hasAttempted: attemptMap.has(test.id) ? true : false
        }));
      }
    } else {
      // If no user session, set hasAttempted to false for all tests
      testsWithAttemptStatus = tests.map(test => ({
        ...test,
        hasAttempted: false
      }));
    }

    const response = NextResponse.json({ tests: testsWithAttemptStatus });
    
    // Add caching headers for better performance (cache for 2 minutes - live tests change more frequently)
    // Use private cache since it includes user-specific attempt status
    response.headers.set('Cache-Control', 'private, s-maxage=120, stale-while-revalidate=300');
    
    return response;
  } catch (error) {
    console.error('Error fetching live tests:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
} 