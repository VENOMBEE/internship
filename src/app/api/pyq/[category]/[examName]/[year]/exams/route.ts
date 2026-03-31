import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ category: string; examName: string; year: string }> }
) {
  try {
    const { category, examName, year } = await params;
    const yearInt = parseInt(year);

    if (isNaN(yearInt)) {
      return NextResponse.json({ error: 'Invalid year parameter' }, { status: 400 });
    }

    // Find the category
    const categoryData = await prisma.examCategory.findFirst({
      where: { slug: category }
    });

    if (!categoryData) {
      return NextResponse.json({ error: 'Category not found' }, { status: 404 });
    }

    // Find the exam name
    const examNameData = await prisma.examName.findFirst({
      where: {
        slug: examName,
        categoryId: categoryData.id
      }
    });

    if (!examNameData) {
      return NextResponse.json({ error: 'Exam name not found' }, { status: 404 });
    }

    // Find exams from OLD Exam table
    const oldExams = await prisma.exam.findMany({
      where: {
        examType: 'pyq',
        examNameId: examNameData.id,
        examYear: {
          year: yearInt,
          categoryId: categoryData.id
        }
      },
      include: {
        examYear: {
          include: {
            category: {
              select: {
                id: true,
                name: true,
                slug: true,
                description: true,
                showDialog: true,
                isActive: true
              }
            }
          }
        },
        examName: true
      },
      orderBy: {
        title: 'asc'
      }
    });

    // Also find MockTests with testType='pyq' for this category/examName
    // Match year by checking if title contains the year
    const mockTests = await prisma.mockTest.findMany({
      where: {
        testType: 'pyq',
        categoryId: categoryData.id,
        examNameId: examNameData.id,
        isActive: true,
        // Match year in title (e.g., "CGL 26 Sep 2023 Shift 1")
        title: {
          contains: year.toString()
        }
      },
      include: {
        category: true,
        examName: true
      },
      orderBy: {
        title: 'asc'
      }
    });

    // Map MockTests to Exam-like shape
    const mappedMockTests = mockTests.map(mt => ({
      id: mt.id,
      title: mt.title,
      titleHindi: mt.titleHindi,
      slug: mt.slug,
      description: mt.description,
      examUrl: `/test/${mt.publicCode ?? mt.id}`,
      publicCode: mt.publicCode,
      examType: 'pyq',
      isActive: mt.isActive,
      isFree: mt.isFree,
      duration: mt.duration,
      totalMarks: mt.totalMarks,
      testMode: mt.testMode,
      examYear: {
        year: yearInt,
        category: mt.category ? {
          id: mt.category.id,
          name: mt.category.name,
          slug: mt.category.slug,
          description: mt.category.description,
          showDialog: mt.category.showDialog,
          isActive: mt.category.isActive
        } : null
      },
      examName: mt.examName
    }));

    // Merge and deduplicate (prefer MockTest if both exist with same publicCode)
    const mockTestPublicCodes = new Set(mockTests.map(mt => mt.publicCode).filter(Boolean));
    const filteredOldExams = oldExams.filter(e => !e.publicCode || !mockTestPublicCodes.has(e.publicCode));

    const exams = [...mappedMockTests, ...filteredOldExams].sort((a, b) =>
      a.title.localeCompare(b.title)
    );

    return NextResponse.json({ exams });
  } catch (error) {
    console.error('Error fetching exam name exams:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
