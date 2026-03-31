import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import type { Session } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export const runtime = 'nodejs';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session: Session | null = await getServerSession(authOptions);
    
    if (!session || !session.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email }
    });

    // Check if this is a DELETE operation - only allow admin/owner
    const isDelete = request.method === 'DELETE';
    if (isDelete) {
      if (!user || (user.role !== 'admin' && user.role !== 'owner')) {
        return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
      }
    } else {
      // For POST/PUT/PATCH, allow intern
      if (!user || (user.role !== 'admin' && user.role !== 'owner' && user.role !== 'intern')) {
        return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
      }
    }

    const { id: rawId } = await params;
    let testId = rawId;
    if (/^\d{5}$/.test(rawId)) {
      const mt = await prisma.mockTest.findFirst({ where: { publicCode: Number(rawId) } as any, select: { id: true } });
      if (!mt) {
        return NextResponse.json({ error: 'Test not found' }, { status: 404 });
      }
      testId = mt.id;
    }

    const questions = await prisma.question.findMany({
      where: { mockTestId: testId },
      orderBy: { questionNumber: 'asc' }
    });

    return NextResponse.json({ success: true, questions });
  } catch (error) {
    console.error('[QUESTIONS][GET] Error:', error);
    return NextResponse.json({ error: 'Failed to fetch questions' }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session: Session | null = await getServerSession(authOptions);
    
    if (!session || !session.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email }
    });

    // Check if this is a DELETE operation - only allow admin/owner
    const isDelete = request.method === 'DELETE';
    if (isDelete) {
      if (!user || (user.role !== 'admin' && user.role !== 'owner')) {
        return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
      }
    } else {
      // For POST/PUT/PATCH, allow intern
      if (!user || (user.role !== 'admin' && user.role !== 'owner' && user.role !== 'intern')) {
        return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
      }
    }

    const { id: rawId } = await params;
    let testId = rawId;
    if (/^\d{5}$/.test(rawId)) {
      const mt = await prisma.mockTest.findFirst({ where: { publicCode: Number(rawId) } as any, select: { id: true } });
      if (!mt) {
        return NextResponse.json({ error: 'Test not found' }, { status: 404 });
      }
      testId = mt.id;
    }
    const payload = await request.json();
    const { questionId } = payload;

    if (!questionId) {
      return NextResponse.json({ error: 'Question ID is required' }, { status: 400 });
    }

    // Get current question to check if marks changed
    const currentQuestion = await prisma.question.findUnique({
      where: { id: questionId },
      select: { sectionId: true, marks: true }
    });

    // Update question
    const normalizeOption = (value: unknown) =>
      typeof value === 'string' ? value.trim() : '';

    const updateData: Record<string, any> = {};

    if ('questionText' in payload) {
      updateData.questionText =
        typeof payload.questionText === 'string' ? payload.questionText : '';
    }
    if ('optionA' in payload) {
      updateData.optionA = normalizeOption(payload.optionA);
    }
    if ('optionB' in payload) {
      updateData.optionB = normalizeOption(payload.optionB);
    }
    if ('optionC' in payload) {
      updateData.optionC = normalizeOption(payload.optionC);
    }
    if ('optionD' in payload) {
      updateData.optionD = normalizeOption(payload.optionD);
    }
    if ('questionImage' in payload) {
      updateData.questionImage = typeof payload.questionImage === 'string' ? payload.questionImage : null;
    }
    if ('optionAImage' in payload) {
      updateData.optionAImage = typeof payload.optionAImage === 'string' ? payload.optionAImage : null;
    }
    if ('optionBImage' in payload) {
      updateData.optionBImage = typeof payload.optionBImage === 'string' ? payload.optionBImage : null;
    }
    if ('optionCImage' in payload) {
      updateData.optionCImage = typeof payload.optionCImage === 'string' ? payload.optionCImage : null;
    }
    if ('optionDImage' in payload) {
      updateData.optionDImage = typeof payload.optionDImage === 'string' ? payload.optionDImage : null;
    }
    if ('correctOption' in payload && typeof payload.correctOption === 'string') {
      updateData.correctOption = payload.correctOption.toUpperCase();
    }
    if ('explanation' in payload) {
      updateData.explanation =
        typeof payload.explanation === 'string' ? payload.explanation : null;
    }
    let parsedMarks: number | undefined;
    const marksProvided = Object.prototype.hasOwnProperty.call(payload, 'marks');
    if (marksProvided) {
      parsedMarks = parseInt(String(payload.marks), 10);
      updateData.marks = Number.isNaN(parsedMarks) ? 0 : parsedMarks;
    }

    const updatedQuestion = await prisma.question.update({
      where: { id: questionId },
      data: updateData
    });

    // If marks changed, recalculate section's total marks
    if (
      marksProvided &&
      currentQuestion?.sectionId &&
      parsedMarks !== undefined &&
      !Number.isNaN(parsedMarks) &&
      parsedMarks !== currentQuestion.marks
    ) {
      const allQuestions = await prisma.question.findMany({
        where: { sectionId: currentQuestion.sectionId },
        select: { marks: true }
      });

      const newTotalMarks = allQuestions.reduce((sum, q) => sum + (q.marks || 0), 0);

      await prisma.testSection.update({
        where: { id: currentQuestion.sectionId },
        data: { totalMarks: newTotalMarks }
      });
    }

    // console.log('[QUESTIONS][PATCH] Updated question:', questionId);

    return NextResponse.json({ 
      success: true, 
      question: updatedQuestion
    });
  } catch (error) {
    console.error('[QUESTIONS][PATCH] Error:', error);
    return NextResponse.json({ error: 'Failed to update question' }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session: Session | null = await getServerSession(authOptions);
    
    if (!session || !session.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email }
    });

    // Check if this is a DELETE operation - only allow admin/owner
    const isDelete = request.method === 'DELETE';
    if (isDelete) {
      if (!user || (user.role !== 'admin' && user.role !== 'owner')) {
        return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
      }
    } else {
      // For POST/PUT/PATCH, allow intern
      if (!user || (user.role !== 'admin' && user.role !== 'owner' && user.role !== 'intern')) {
        return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
      }
    }

    const { id: rawId } = await params;
    let testId = rawId;
    if (/^\d{5}$/.test(rawId)) {
      const mt = await prisma.mockTest.findFirst({ where: { publicCode: Number(rawId) } as any, select: { id: true } });
      if (!mt) {
        return NextResponse.json({ error: 'Test not found' }, { status: 404 });
      }
      testId = mt.id;
    }
    const normalizeOption = (value: unknown) =>
      typeof value === 'string' ? value.trim() : '';

    const {
      questionText,
      optionA,
      optionB,
      optionC,
      optionD,
      correctOption,
      explanation,
      marks
    } = await request.json();

    // Fetch mockTest to get default marks
    const mockTest = await prisma.mockTest.findUnique({
      where: { id: testId },
      select: {
        defaultMarksPerQuestion: true,
        defaultHasNegativeMarks: true,
        defaultNegativeMarks: true,
        defaultHasNegativeMarksIfUnattempted: true,
        defaultNegativeMarksIfUnattempted: true
      }
    });

    const defaultMarks = mockTest?.defaultMarksPerQuestion || 1;
    const defaultHasNegativeMarks = mockTest?.defaultHasNegativeMarks || false;
    const defaultNegativeMarks = mockTest?.defaultNegativeMarks;
    const defaultHasNegativeMarksIfUnattempted = mockTest?.defaultHasNegativeMarksIfUnattempted || false;
    const defaultNegativeMarksIfUnattempted = mockTest?.defaultNegativeMarksIfUnattempted;

    // Get the next question number
    const lastQuestion = await prisma.question.findFirst({
      where: { mockTestId: testId },
      orderBy: { questionNumber: 'desc' }
    });

    const questionNumber = (lastQuestion?.questionNumber || 0) + 1;

    // Create new question
    const newQuestion = await prisma.question.create({
      data: {
        mockTestId: testId,
        questionNumber,
        questionText: typeof questionText === 'string' ? questionText : '',
        optionA: normalizeOption(optionA),
        optionB: normalizeOption(optionB),
        optionC: normalizeOption(optionC),
        optionD: normalizeOption(optionD),
        correctOption: (correctOption || 'A').toUpperCase(),
        explanation: explanation || null,
        marks: marks !== undefined ? parseInt(marks) : defaultMarks,
        hasNegativeMarks: defaultHasNegativeMarks,
        negativeMarks: defaultHasNegativeMarks ? defaultNegativeMarks : null,
        hasNegativeMarksIfUnattempted: defaultHasNegativeMarksIfUnattempted,
        negativeMarksIfUnattempted: defaultHasNegativeMarksIfUnattempted ? defaultNegativeMarksIfUnattempted : null
      }
    });

    // console.log('[QUESTIONS][POST] Created question:', newQuestion.id);

    return NextResponse.json({ 
      success: true, 
      question: newQuestion
    });
  } catch (error) {
    console.error('[QUESTIONS][POST] Error:', error);
    return NextResponse.json({ error: 'Failed to create question' }, { status: 500 });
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

    const user = await prisma.user.findUnique({
      where: { email: session.user.email }
    });

    // Check if this is a DELETE operation - only allow admin/owner
    const isDelete = request.method === 'DELETE';
    if (isDelete) {
      if (!user || (user.role !== 'admin' && user.role !== 'owner')) {
        return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
      }
    } else {
      // For POST/PUT/PATCH, allow intern
      if (!user || (user.role !== 'admin' && user.role !== 'owner' && user.role !== 'intern')) {
        return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
      }
    }

    const { questionId } = await request.json();

    if (!questionId) {
      return NextResponse.json({ error: 'Question ID is required' }, { status: 400 });
    }

    // Delete question
    await prisma.question.delete({
      where: { id: questionId }
    });

    // console.log('[QUESTIONS][DELETE] Deleted question:', questionId);

    return NextResponse.json({ success: true, message: 'Question deleted successfully' });
  } catch (error) {
    console.error('[QUESTIONS][DELETE] Error:', error);
    return NextResponse.json({ error: 'Failed to delete question' }, { status: 500 });
  }
}
