import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ category: string; examName: string }> }
) {
  try {
    const { category, examName } = await params;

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

    // Find exam years from old Exam table
    const examYears = await prisma.examYear.findMany({
      where: {
        categoryId: categoryData.id,
        exams: {
          some: {
            examType: 'pyq',
            examNameId: examNameData.id
          }
        }
      },
      include: {
        category: true,
        _count: {
          select: {
            exams: {
              where: {
                examType: 'pyq',
                examNameId: examNameData.id
              }
            }
          }
        }
      },
      orderBy: {
        year: 'desc'
      }
    });

    // Also count MockTests with testType='pyq' for this category/examName
    // Group by year extracted from title
    const mockTests = await prisma.mockTest.findMany({
      where: {
        testType: 'pyq',
        categoryId: categoryData.id,
        examNameId: examNameData.id,
        isActive: true
      },
      select: {
        id: true,
        title: true
      }
    });

    // Extract year from MockTest titles and count them
    const mockTestYearCounts = new Map<number, number>();
    const yearRegex = /\b(20\d{2}|19\d{2})\b/;
    mockTests.forEach(mt => {
      const match = mt.title.match(yearRegex);
      if (match) {
        const year = parseInt(match[1]);
        mockTestYearCounts.set(year, (mockTestYearCounts.get(year) || 0) + 1);
      }
    });

    // Merge counts: add MockTest counts to existing examYears
    const existingYears = new Set(examYears.map(ey => ey.year));
    const mergedYears = examYears.map(ey => ({
      ...ey,
      _count: {
        exams: ey._count.exams + (mockTestYearCounts.get(ey.year) || 0)
      }
    }));

    // Add years that only exist in MockTests (not in ExamYear table)
    for (const [year, count] of mockTestYearCounts) {
      if (!existingYears.has(year)) {
        mergedYears.push({
          id: `mock-year-${year}`,
          year,
          categoryId: categoryData.id,
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
          category: categoryData,
          _count: { exams: count }
        } as any);
      }
    }

    // Sort by year descending
    mergedYears.sort((a, b) => b.year - a.year);

    return NextResponse.json({
      examYears: mergedYears,
      examName: examNameData
    });
  } catch (error) {
    console.error('Error fetching exam years:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
