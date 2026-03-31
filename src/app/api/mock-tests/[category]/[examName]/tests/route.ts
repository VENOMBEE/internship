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

    // Get mock tests for this category and exam name
    const mockTests = await prisma.mockTest.findMany({
      where: {
        isActive: true,
        categoryId: categoryData.id,
        examNameId: examNameData.id,
        testType: 'mock'
      },
      select: {
        id: true,
        publicCode: true,
        title: true,
        slug: true,
        description: true,
        isFree: true,
        duration: true,
        totalMarks: true,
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

    // Transform the data to match expected interface
    const tests = mockTests.map(test => ({
      id: test.id,
      title: test.title,
      slug: test.slug,
      description: test.description || '',
      examUrl: `/test/${test.publicCode}`,
      isFree: test.isFree,
      duration: test.duration,
      totalMarks: test.totalMarks,
      testMode: test.testMode,
      examName: test.examName?.name,
      questionsCount: test._count.questions
    }));

    return NextResponse.json({ 
      tests,
      category: {
        name: categoryData.name,
        description: categoryData.description,
        showDialog: categoryData.showDialog ?? true
      },
      examName: {
        name: examNameData.name,
        slug: examNameData.slug
      }
    });
  } catch (error) {
    console.error('Error fetching mock tests:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}














