import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { Session } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export const runtime = 'nodejs';

// Helper function to determine test type and get test ID
async function resolveTestId(rawId: string): Promise<{ testId: string; isMockTest: boolean; isExam: boolean } | null> {
  let testId = rawId;
  let isMockTest = false;
  let isExam = false;

  // Try to find as MockTest first (by publicCode or id)
  if (/^\d{5}$/.test(rawId)) {
    const mt = await prisma.mockTest.findFirst({ where: { publicCode: Number(rawId) } as any, select: { id: true } });
    if (mt) {
      testId = mt.id;
      isMockTest = true;
      return { testId, isMockTest, isExam };
    } else {
      // Try as Exam by publicCode (any type)
      const exam = await prisma.exam.findFirst({ where: { publicCode: Number(rawId) }, select: { id: true } });
      if (exam) {
        testId = exam.id;
        isExam = true;
        return { testId, isMockTest, isExam };
      }
      return null;
    }
  } else {
    // Try to find as MockTest by id
    const mt = await prisma.mockTest.findUnique({ where: { id: rawId }, select: { id: true } });
    if (mt) {
      isMockTest = true;
      return { testId, isMockTest, isExam };
    } else {
      // Try as Exam by id (allow any type)
      const exam = await prisma.exam.findUnique({ where: { id: rawId }, select: { id: true } });
      if (exam) {
        isExam = true;
        return { testId, isMockTest, isExam };
      }
      return null;
    }
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; sectionId: string }> }
) {
  try {
    const session: Session | null = await getServerSession(authOptions);
    
    if (!session || !session.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email }
    });

    if (!user || (user.role !== 'admin' && user.role !== 'owner' && user.role !== 'intern')) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
    }

    const { id: rawId, sectionId } = await params;
    const testInfo = await resolveTestId(rawId);
    if (!testInfo) {
      return NextResponse.json({ error: 'Test not found' }, { status: 404 });
    }

    const { testId, isMockTest } = testInfo;
    const whereClause = isMockTest 
      ? { id: sectionId, mockTestId: testId }
      : { id: sectionId, examId: testId };

    const section = await prisma.testSection.findFirst({
      where: whereClause,
      include: {
        _count: {
          select: { questions: true }
        },
        questions: {
          orderBy: { questionNumber: 'asc' }
        }
      }
    });

    if (!section) {
      return NextResponse.json({ error: 'Section not found' }, { status: 404 });
    }

    return NextResponse.json({ 
      success: true, 
      section: section
    });
  } catch (error) {
    console.error('[SECTION-GET][GET] Error:', error);
    return NextResponse.json({ error: 'Failed to fetch section' }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; sectionId: string }> }
) {
  try {
    const session: Session | null = await getServerSession(authOptions);
    
    if (!session || !session.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email }
    });

    if (!user || (user.role !== 'admin' && user.role !== 'owner' && user.role !== 'intern')) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
    }

    const { id: rawId, sectionId } = await params;
    const testInfo = await resolveTestId(rawId);
    if (!testInfo) {
      return NextResponse.json({ error: 'Test not found' }, { status: 404 });
    }

    const { testId, isMockTest } = testInfo;
    const { name, description, totalMarks, duration } = await request.json();

    if (!name) {
      return NextResponse.json({ error: 'Section name is required' }, { status: 400 });
    }

    // Check if section exists and belongs to the test
    const whereClause = isMockTest 
      ? { id: sectionId, mockTestId: testId }
      : { id: sectionId, examId: testId };
    const existingSection = await prisma.testSection.findFirst({
      where: whereClause
    });

    if (!existingSection) {
      return NextResponse.json({ error: 'Section not found' }, { status: 404 });
    }

    // Update the section
    const updatedSection = await prisma.testSection.update({
      where: { id: sectionId },
      data: {
        name,
        description: description || '',
        totalMarks: totalMarks || 0,
        duration: duration || 0
      },
      include: {
        _count: {
          select: { questions: true }
        }
      }
    });

    return NextResponse.json({ 
      success: true, 
      section: updatedSection,
      message: 'Section updated successfully' 
    });
  } catch (error) {
    console.error('[SECTION-UPDATE][PATCH] Error:', error);
    return NextResponse.json({ error: 'Failed to update section' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; sectionId: string }> }
) {
  try {
    const session: Session | null = await getServerSession(authOptions);
    
    if (!session || !session.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email }
    });

    if (!user || (user.role !== 'admin' && user.role !== 'owner')) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
    }

    const { id: rawId, sectionId } = await params;
    const testInfo = await resolveTestId(rawId);
    if (!testInfo) {
      return NextResponse.json({ error: 'Test not found' }, { status: 404 });
    }

    const { testId, isMockTest } = testInfo;

    // Check if section exists and belongs to the test
    const whereClause = isMockTest 
      ? { id: sectionId, mockTestId: testId }
      : { id: sectionId, examId: testId };
    const existingSection = await prisma.testSection.findFirst({
      where: whereClause
    });

    if (!existingSection) {
      return NextResponse.json({ error: 'Section not found' }, { status: 404 });
    }

    // Get all questions with their images before deleting (for image cleanup)
    const questions = await prisma.question.findMany({
      where: { sectionId: sectionId },
      select: {
        questionImage: true,
        optionAImage: true,
        optionBImage: true,
        optionCImage: true,
        optionDImage: true,
        solutionImage: true,
      }
    });

    // Delete all questions in the section first
    await prisma.question.deleteMany({
      where: { sectionId: sectionId }
    });

    // Clean up associated images from database
    const { deleteQuestionImages } = await import('@/lib/image-cleanup');
    for (const question of questions) {
      await deleteQuestionImages(question);
    }

    // Delete the section
    const deleted = await prisma.testSection.delete({
      where: { id: sectionId }
    });

    // Renumber remaining sections to keep contiguous order per test
    const remainingWhere = isMockTest ? { mockTestId: testId } : { examId: testId };
    const remaining = await prisma.testSection.findMany({
      where: remainingWhere,
      orderBy: { order: 'asc' },
      select: { id: true }
    });

    if (remaining.length > 0) {
      await prisma.$transaction(
        remaining.map((s, idx) =>
          prisma.testSection.update({ where: { id: s.id }, data: { order: idx + 1 } })
        )
      );
    }

    return NextResponse.json({ 
      success: true, 
      message: 'Section and all its questions deleted successfully',
      deletedSectionId: deleted.id 
    });
  } catch (error) {
    console.error('[SECTION-DELETE][DELETE] Error:', error);
    return NextResponse.json({ error: 'Failed to delete section' }, { status: 500 });
  }
}
