import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import type { Session } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';
import { testUpdateSchema, testDeleteSchema } from '@/lib/validations';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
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

    const { searchParams } = new URL(request.url);
    const mode = searchParams.get('mode');
    const type = searchParams.get('type');

    const where: any = {};
    if (mode) where.testMode = mode;
    if (type) where.testType = type;

    const tests = await prisma.mockTest.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        _count: { select: { questions: true } },
        category: { select: { name: true } },
        examName: { select: { name: true } },
        folder: { select: { id: true, name: true } }
      }
    });

    // Backfill missing publicCode values to enforce numeric URLs in admin
    const testsNeedingCode = tests.filter((t: any) => (t as any).publicCode == null);
    if (testsNeedingCode.length > 0) {
      const allocatePublicCode = async () => {
        let candidate = 10000 + (Date.now() % 90000);
        for (let i = 0; i < 300; i++) {
          if (candidate > 99999) candidate = 10000;
          // Rely on DB unique constraint on publicCode
          const existing = await prisma.mockTest.findFirst({ where: { publicCode: candidate } as any, select: { id: true } });
          if (!existing) return candidate;
          candidate++;
        }
        // Fallback: random in range
        return 10000 + Math.floor(Math.random() * 90000);
      };

      for (const t of testsNeedingCode) {
        const code = await allocatePublicCode();
        await prisma.mockTest.update({ where: { id: t.id }, data: { publicCode: code } });
        (t as any).publicCode = code;
      }
    }

    const formattedTests = tests.map((test: any) => ({
      id: test.id,
      publicCode: (test as any).publicCode ?? null,
      title: test.title,
      categoryId: test.categoryId,
      category: test.category?.name || 'Uncategorized',
      examNameId: test.examNameId,
      examName: test.examName?.name,
      duration: test.duration,
      totalMarks: test.totalMarks,
      questionsCount: test._count.questions,
      isFree: test.isFree,
      isActive: test.isActive,
      folderId: test.folderId,
      folderName: test.folder?.name,
      testMode: test.testMode,
      testType: test.testType,
      createdAt: test.createdAt.toISOString()
    }));

    return NextResponse.json({ success: true, tests: formattedTests });
  } catch (error) {
    console.error('[STUDIO-TESTS][GET] Error:', error);
    return NextResponse.json({ error: `Failed to fetch tests: ${(error as any).message}` }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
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

    const parsed = testUpdateSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid request body', details: parsed.error.flatten() }, { status: 400 });
    }
    const { testId, folderId, title, duration, totalMarks, isFree, isActive } = parsed.data as any;

    if (!testId) {
      return NextResponse.json({ error: 'Test ID is required' }, { status: 400 });
    }

    // Resolve test type: check if it's a MockTest or Exam (live/PYQ)
    let isMockTest = false;
    let isExam = false;
    let actualTestId = testId;

    // Check if testId is numeric (publicCode) or alphanumeric (id)
    if (/^\d{5}$/.test(testId)) {
      // Try as MockTest publicCode first
      const mockTest = await prisma.mockTest.findFirst({
        where: { publicCode: Number(testId) } as any,
        select: { id: true }
      });
      if (mockTest) {
        isMockTest = true;
        actualTestId = mockTest.id;
      } else {
        // Try as Exam publicCode
        const exam = await prisma.exam.findFirst({
          where: { publicCode: Number(testId) },
          select: { id: true, examType: true }
        });
        if (exam) {
          isExam = true;
          actualTestId = exam.id;
        }
      }
    } else {
      // Try as MockTest id
      const mockTest = await prisma.mockTest.findUnique({
        where: { id: testId },
        select: { id: true }
      });
      if (mockTest) {
        isMockTest = true;
      } else {
        // Try as Exam id
        const exam = await prisma.exam.findUnique({
          where: { id: testId },
          select: { id: true, examType: true }
        });
        if (exam) {
          isExam = true;
        }
      }
    }

    if (!isMockTest && !isExam) {
      return NextResponse.json({ error: 'Test not found' }, { status: 404 });
    }

    // Update based on test type
    if (isMockTest) {
      // Update MockTest
      const updatedTest = await prisma.mockTest.update({
        where: { id: actualTestId },
        data: {
          ...(folderId !== undefined && { folderId: folderId || null }),
          ...(title && { title }),
          ...(duration && { duration: parseInt(duration) }),
          ...(totalMarks && { totalMarks: parseInt(totalMarks) }),
          ...(isFree !== undefined && { isFree }),
          ...(isActive !== undefined && { isActive })
        },
        include: {
          category: { select: { name: true } },
          examName: { select: { name: true } },
          folder: { select: { id: true, name: true } },
          _count: { select: { questions: true } }
        }
      });

      // Also update the corresponding Exam record if it exists
      try {
        const correspondingExam = await prisma.exam.findFirst({
          where: {
            OR: [
              { examUrl: `/test/${(updatedTest as any).publicCode || ''}` },
              { examUrl: `/test/${actualTestId}` }
            ]
          }
        });

        if (correspondingExam) {
          await prisma.exam.update({
            where: { id: correspondingExam.id },
            data: {
              ...(title && { title }),
              ...(duration && { duration: parseInt(duration) }),
              ...(totalMarks && { totalMarks: parseInt(totalMarks) }),
              ...(isFree !== undefined && { isFree }),
              ...(isActive !== undefined && { isActive })
            }
          });
        }
      } catch (error) {
        // Ignore if exam doesn't exist
      }

      return NextResponse.json({
        success: true,
        test: {
          id: updatedTest.id,
          title: updatedTest.title,
          category: updatedTest.category?.name || 'Uncategorized',
          examName: updatedTest.examName?.name,
          duration: updatedTest.duration,
          totalMarks: updatedTest.totalMarks,
          questionsCount: updatedTest._count.questions,
          isFree: updatedTest.isFree,
          isActive: updatedTest.isActive,
          folderId: updatedTest.folderId,
          folderName: updatedTest.folder?.name,
          createdAt: updatedTest.createdAt.toISOString()
        }
      });
    } else {
      // Update Exam (live test or PYQ)
      const updatedExam = await prisma.exam.update({
        where: { id: actualTestId },
        data: {
          ...(title && { title }),
          ...(duration && { duration: parseInt(duration) }),
          ...(totalMarks && { totalMarks: parseInt(totalMarks) }),
          ...(isFree !== undefined && { isFree }),
          ...(isActive !== undefined && { isActive })
        },
        include: {
          examYear: {
            include: {
              category: { select: { name: true } }
            }
          },
          examName: { select: { name: true } },
          _count: { select: { questions: true } }
        }
      });

      return NextResponse.json({
        success: true,
        test: {
          id: updatedExam.id,
          title: updatedExam.title,
          category: updatedExam.examYear?.category?.name || 'Uncategorized',
          examName: updatedExam.examName?.name,
          duration: updatedExam.duration,
          totalMarks: updatedExam.totalMarks,
          questionsCount: updatedExam._count.questions,
          isFree: updatedExam.isFree,
          isActive: updatedExam.isActive,
          folderId: null,
          folderName: null,
          createdAt: updatedExam.createdAt.toISOString()
        }
      });
    }
  } catch (error) {
    console.error('[STUDIO-TESTS][PATCH] Error:', error);
    return NextResponse.json({ error: 'Failed to update test' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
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

    const delParsed = testDeleteSchema.safeParse(await request.json());
    if (!delParsed.success) {
      return NextResponse.json({ error: 'Invalid request body', details: delParsed.error.flatten() }, { status: 400 });
    }
    const { testId } = delParsed.data;

    if (!testId) {
      return NextResponse.json({ error: 'Test ID is required' }, { status: 400 });
    }

    // Look up the mock test first to get its publicCode (needed to clean legacy Exam rows)
    const mt = await prisma.mockTest.findUnique({
      where: { id: testId },
      select: { id: true, publicCode: true }
    });

    // Get all questions with their images before deleting (for image cleanup)
    const questions = await prisma.question.findMany({
      where: { mockTestId: testId },
      select: {
        questionImage: true,
        optionAImage: true,
        optionBImage: true,
        optionCImage: true,
        optionDImage: true,
        solutionImage: true,
      }
    });

    // Delete the test (this will cascade delete questions and attempts due to schema)
    await prisma.mockTest.delete({
      where: { id: testId }
    });

    // Clean up associated images from database
    const { deleteQuestionImages } = await import('@/lib/image-cleanup');
    for (const question of questions) {
      await deleteQuestionImages(question);
    }

    // Also delete any legacy Exam rows that reference this mock via examUrl
    // They may store examUrl with either the alphanumeric id or the numeric publicCode
    try {
      const urlsToDelete: string[] = [];
      urlsToDelete.push(`/test/${testId}`);
      if (mt?.publicCode) {
        urlsToDelete.push(`/test/${mt.publicCode}`);
      }

      await prisma.exam.deleteMany({
        where: {
          examUrl: { in: urlsToDelete }
        }
      });
    } catch (error) {
      // Ignore if exam doesn't exist
      console.log('[STUDIO-TESTS][DELETE] No corresponding legacy exam rows for test:', testId);
    }

    console.log('[STUDIO-TESTS][DELETE] Deleted test:', testId);

    return NextResponse.json({ success: true, message: 'Test deleted successfully' });
  } catch (error) {
    console.error('[STUDIO-TESTS][DELETE] Error:', error);
    return NextResponse.json({ error: 'Failed to delete test' }, { status: 500 });
  }
}
