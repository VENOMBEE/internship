import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const categoryId = searchParams.get('categoryId');
    const testType = searchParams.get('testType'); // 'mock', 'pyq', or 'live'

    if (!categoryId || !testType) {
      return NextResponse.json({ error: 'categoryId and testType are required' }, { status: 400 });
    }

    // Find the category
    const category = await prisma.examCategory.findUnique({
      where: { id: categoryId }
    });

    if (!category) {
      return NextResponse.json({ error: 'Category not found' }, { status: 404 });
    }

    let tests: any[] = [];

    if (testType === 'mock') {
      // Fetch free mock tests for this category
      const mockTests = await prisma.mockTest.findMany({
        where: {
          categoryId: category.id,
          isActive: true,
          isFree: true,
          testType: 'mock'
        },
        select: {
          id: true,
          title: true,
          slug: true,
          description: true,
          duration: true,
          totalMarks: true,
          publicCode: true,
          testMode: true,
          examName: {
            select: {
              name: true,
              slug: true
            }
          },
          _count: {
            select: {
              questions: true
            }
          }
        },
        orderBy: {
          title: 'asc'
        }
      });

      tests = mockTests.map(test => ({
        id: test.id,
        title: test.title,
        slug: test.slug,
        description: test.description,
        duration: test.duration,
        totalMarks: test.totalMarks,
        testMode: test.testMode,
        publicCode: test.publicCode,
        examName: test.examName?.name,
        questionsCount: test._count.questions,
        url: `/test/${test.publicCode}`,
        type: 'mock'
      }));
    } else if (testType === 'pyq') {
      // Fetch free PYQ exams for this category
      const pyqExams = await prisma.exam.findMany({
        where: {
          examType: 'pyq',
          isActive: true,
          isFree: true,
          examYear: {
            categoryId: category.id
          }
        },
        select: {
          id: true,
          title: true,
          slug: true,
          description: true,
          duration: true,
          totalMarks: true,
          publicCode: true,
          examName: {
            select: {
              name: true,
              slug: true
            }
          },
          examYear: {
            select: {
              year: true
            }
          }
        },
        orderBy: [
          { examYear: { year: 'desc' } },
          { title: 'asc' }
        ]
      });

      tests = pyqExams.map(exam => ({
        id: exam.id,
        title: exam.title,
        slug: exam.slug,
        description: exam.description,
        duration: exam.duration,
        totalMarks: exam.totalMarks,
        publicCode: exam.publicCode,
        examName: exam.examName?.name,
        year: exam.examYear?.year,
        url: `/pyq/${category.slug}/${exam.examName?.slug}/${exam.examYear?.year}/${exam.slug}`,
        type: 'pyq'
      }));
    } else if (testType === 'live') {
      // Fetch free live tests for this category
      const liveExams = await prisma.exam.findMany({
        where: {
          examType: 'live',
          isActive: true,
          isFree: true,
          examYear: {
            categoryId: category.id
          }
        },
        select: {
          id: true,
          title: true,
          slug: true,
          description: true,
          duration: true,
          totalMarks: true,
          publicCode: true,
          scheduledAt: true,
          examEndTime: true,
          testMode: true,
          examName: {
            select: {
              name: true,
              slug: true
            }
          },
          examYear: {
            select: {
              year: true
            }
          }
        },
        orderBy: {
          createdAt: 'desc'
        }
      });

      tests = liveExams.map(exam => ({
        id: exam.id,
        title: exam.title,
        slug: exam.slug,
        description: exam.description,
        duration: exam.duration,
        totalMarks: exam.totalMarks,
        publicCode: exam.publicCode,
        scheduledAt: exam.scheduledAt,
        examEndTime: exam.examEndTime,
        testMode: exam.testMode,
        examName: exam.examName?.name,
        year: exam.examYear?.year,
        url: `/live-tests/${category.slug}/${exam.slug}`,
        type: 'live'
      }));
    }

    return NextResponse.json({ tests });
  } catch (error) {
    console.error('Error fetching tests:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}




