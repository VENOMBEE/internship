import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import type { Session } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session: Session | null = await getServerSession(authOptions);

    if (!session || !session.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Check if user has admin/owner/intern role
    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      select: { role: true }
    });

    if (!user || (user.role !== 'admin' && user.role !== 'owner' && user.role !== 'intern')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json();

    console.log('Updating exam with data:', body);

    // Get the current exam to check its type and yearId
    // Try Exam table first
    let currentExam = await prisma.exam.findUnique({
      where: { id },
      include: {
        examYear: {
          include: {
            category: true
          }
        }
      }
    });

    // If not found in Exam table, try MockTest table
    let isMockTestRecord = false;
    if (!currentExam) {
      const mockTest = await prisma.mockTest.findUnique({
        where: { id }
      });

      if (!mockTest) {
        return NextResponse.json({ error: 'Exam not found' }, { status: 404 });
      }

      isMockTestRecord = true;

      // Update MockTest
      const updatedMockTest = await prisma.mockTest.update({
        where: { id },
        data: {
          title: body.title,
          duration: body.duration,
          totalMarks: body.totalMarks,
          isFree: body.isFree,
          isActive: body.isActive,
          categoryId: body.categoryId || mockTest.categoryId,
          examNameId: body.examNameId !== undefined ? body.examNameId || null : mockTest.examNameId
        }
      });

      // SYNC: Also update any Exam record with the same publicCode
      if (mockTest.publicCode) {
        await prisma.exam.updateMany({
          where: { publicCode: mockTest.publicCode },
          data: {
            title: body.title,
            duration: body.duration,
            totalMarks: body.totalMarks,
            isFree: body.isFree,
            isActive: body.isActive
          }
        });
        console.log(`Synced Exam records with publicCode ${mockTest.publicCode} to title: ${body.title}`);
      }

      return NextResponse.json({ exam: updatedMockTest });
    }

    // If it's an Exam record, proceed with original logic
    const updateData: Record<string, unknown> = {
      title: body.title,
      examUrl: body.examUrl,
      duration: body.duration,
      totalMarks: body.totalMarks,
      isFree: body.isFree,
      isActive: body.isActive,
    };

    // Handle category changes
    if (body.categoryId && body.categoryId !== currentExam.examYear?.categoryId) {
      if (currentExam.examType === 'pyq' && currentExam.examYear) {
        // For PYQ exams, find or create examYear with the same year but new category
        const examYear = await prisma.examYear.upsert({
          where: {
            categoryId_year: {
              categoryId: body.categoryId,
              year: currentExam.examYear.year
            }
          },
          update: {},
          create: {
            year: currentExam.examYear.year,
            categoryId: body.categoryId,
            isActive: true
          }
        });
        updateData.yearId = examYear.id;
      } else {
        // For live and mock tests, use current year
        const currentYear = new Date().getFullYear();
        const examYear = await prisma.examYear.upsert({
          where: {
            categoryId_year: {
              categoryId: body.categoryId,
              year: currentYear
            }
          },
          update: {},
          create: {
            year: currentYear,
            categoryId: body.categoryId,
            isActive: true
          }
        });
        updateData.yearId = examYear.id;
      }
    }

    // Preserve exam type and other important fields
    if (body.examType) {
      updateData.examType = body.examType;
    }
    if (body.yearId) {
      updateData.yearId = body.yearId;
    }

    // Handle examNameId
    if (body.examNameId !== undefined) {
      updateData.examNameId = body.examNameId || null;
    }

    // Handle scheduling for live tests
    if (body.scheduledAt) {
      updateData.scheduledAt = new Date(body.scheduledAt);
    }
    if (body.examEndTime) {
      updateData.examEndTime = new Date(body.examEndTime);
    }

    console.log('Final update data:', updateData);

    const exam = await prisma.exam.update({
      where: { id },
      data: updateData,
      include: {
        examYear: {
          include: {
            category: true
          }
        },
        examName: true
      }
    });

    // SYNC: Also update any MockTest record with the same publicCode
    if (exam.publicCode) {
      await prisma.mockTest.updateMany({
        where: { publicCode: exam.publicCode },
        data: {
          title: body.title,
          duration: body.duration,
          totalMarks: body.totalMarks,
          isFree: body.isFree,
          isActive: body.isActive
        }
      });
      console.log(`Synced MockTest records with publicCode ${exam.publicCode} to title: ${body.title}`);
    }

    return NextResponse.json({ exam });
  } catch (error) {
    console.error('Error updating exam:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session: Session | null = await getServerSession(authOptions);

    if (!session || !session.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Only admin and owner can delete (interns cannot delete)
    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      select: { role: true }
    });

    if (!user || (user.role !== 'admin' && user.role !== 'owner')) {
      return NextResponse.json({ error: 'Unauthorized - Only admins and owners can delete exams' }, { status: 403 });
    }

    const { id } = await params;

    // Check if exam exists
    const exam = await prisma.exam.findUnique({
      where: { id }
    });

    if (!exam) {
      return NextResponse.json({ error: 'Exam not found' }, { status: 404 });
    }

    // Get all questions with their images before deleting (for image cleanup)
    const questions = await prisma.question.findMany({
      where: { examId: id },
      select: {
        questionImage: true,
        optionAImage: true,
        optionBImage: true,
        optionCImage: true,
        optionDImage: true,
        solutionImage: true,
      }
    });

    // Delete the exam (this will cascade delete questions and sections due to schema)
    await prisma.exam.delete({
      where: { id }
    });

    // Clean up associated images from database
    const { deleteQuestionImages } = await import('@/lib/image-cleanup');
    for (const question of questions) {
      await deleteQuestionImages(question);
    }

    return NextResponse.json({ message: 'Exam deleted successfully' });
  } catch (error) {
    console.error('Error deleting exam:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}