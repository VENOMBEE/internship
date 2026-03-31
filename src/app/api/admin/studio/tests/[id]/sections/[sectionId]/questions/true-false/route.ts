import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { Session } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export const runtime = 'nodejs';

export async function POST(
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

    const { id: testId, sectionId } = await params;
    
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

    const examDefaults = {
      defaultMarksPerQuestion: mockTest?.defaultMarksPerQuestion || 1,
      defaultHasNegativeMarks: mockTest?.defaultHasNegativeMarks || false,
      defaultNegativeMarks: mockTest?.defaultNegativeMarks,
      defaultHasNegativeMarksIfUnattempted: mockTest?.defaultHasNegativeMarksIfUnattempted || false,
      defaultNegativeMarksIfUnattempted: mockTest?.defaultNegativeMarksIfUnattempted
    };
    
    const { 
      numberOfQuestions, 
      marksPerQuestion, 
      hasNegativeMarks,
      negativeMarks,
      hasNegativeMarksIfUnattempted,
      negativeMarksUnattempted,
      insertBeforeFirstComprehension, 
      insertAtEndOfComprehension, 
      insertBeforeNextComprehension 
    } = await request.json();

    const numQuestions = parseInt(numberOfQuestions) || 1;
    const marksPerQ = marksPerQuestion !== undefined ? parseFloat(marksPerQuestion) : examDefaults.defaultMarksPerQuestion;
    const finalHasNegativeMarks = hasNegativeMarks !== undefined ? hasNegativeMarks : examDefaults.defaultHasNegativeMarks;
    const finalNegativeMarks = hasNegativeMarks !== undefined 
      ? (hasNegativeMarks ? parseFloat(negativeMarks) : null)
      : (examDefaults.defaultHasNegativeMarks ? examDefaults.defaultNegativeMarks : null);
    const finalHasNegativeMarksIfUnattempted = hasNegativeMarksIfUnattempted !== undefined 
      ? hasNegativeMarksIfUnattempted 
      : examDefaults.defaultHasNegativeMarksIfUnattempted;
    const finalNegativeMarksIfUnattempted = hasNegativeMarksIfUnattempted !== undefined
      ? (hasNegativeMarksIfUnattempted ? parseFloat(negativeMarksUnattempted) : null)
      : (examDefaults.defaultHasNegativeMarksIfUnattempted ? examDefaults.defaultNegativeMarksIfUnattempted : null);

    // Decide insertion point
    let insertAt = null as number | null;
    
    if (insertBeforeFirstComprehension) {
      // Left panel: insert before first comprehension
      const existing = await prisma.question.findMany({
        where: { sectionId },
        orderBy: { questionNumber: 'asc' },
        select: { id: true, questionNumber: true, questionText: true }
      });
      const firstPara = existing.find(q => typeof q.questionText === 'string' && q.questionText.startsWith('[PARA] '));
      if (firstPara) insertAt = firstPara.questionNumber;
    } else if (insertAtEndOfComprehension) {
      // Comprehension bar: add to end across entire test
      const last = await prisma.question.findFirst({ where: { mockTestId: testId }, orderBy: { questionNumber: 'desc' }, select: { questionNumber: true } });
      insertAt = (last?.questionNumber || 0) + 1;
    } else if (insertBeforeNextComprehension) {
      // Comprehension bar: add before next comprehension
      insertAt = insertBeforeNextComprehension;
    }

    // If no specific insertion point, append to end
    if (insertAt === null) {
      const last = await prisma.question.findFirst({ where: { mockTestId: testId }, orderBy: { questionNumber: 'desc' }, select: { questionNumber: true } });
      insertAt = (last?.questionNumber || 0) + 1;
    } else {
      const toShift = await prisma.question.findMany({ where: { mockTestId: testId, questionNumber: { gte: insertAt } }, select: { id: true, questionNumber: true } });
      await prisma.$transaction([
        // Phase 1: Move to negative numbers
        ...toShift.map(q => prisma.question.update({ where: { id: q.id }, data: { questionNumber: -(q.questionNumber + numQuestions) } })),
        // Phase 2: Move to final positive numbers
        ...toShift.map(q => prisma.question.update({ where: { id: q.id }, data: { questionNumber: q.questionNumber + numQuestions } }))
      ]);
    }

    // Create True/False questions
    const questions = [];
    for (let i = 0; i < numQuestions; i++) {
      questions.push({
        mockTestId: testId,
        sectionId: sectionId,
        questionNumber: (insertAt as number) + i,
        questionText: `True/False Question ${(insertAt as number) + i}`,
        optionA: 'True',
        optionB: 'False',
        optionC: '',
        optionD: '',
        correctOption: 'A', // Default to True
        marks: marksPerQ,
        negativeMarks: finalNegativeMarks,
        hasNegativeMarks: finalHasNegativeMarks,
        negativeMarksIfUnattempted: finalNegativeMarksIfUnattempted,
        hasNegativeMarksIfUnattempted: finalHasNegativeMarksIfUnattempted,
        subject: null,
        difficulty: 'medium',
        explanation: null
      });
    }

    // Create questions in bulk
    const createdQuestions = await prisma.question.createMany({
      data: questions
    });

    // Update section's total marks
    const section = await prisma.testSection.findUnique({
      where: { id: sectionId }
    });

    if (section) {
      const totalMarks = (section.totalMarks || 0) + (numQuestions * marksPerQ);
      await prisma.testSection.update({
        where: { id: sectionId },
        data: {
          totalMarks: totalMarks
        }
      });
    }

    return NextResponse.json({ 
      success: true, 
      message: `${numQuestions} True/False question(s) created successfully`,
      count: createdQuestions.count
    });
  } catch (error) {
    console.error('Error creating True/False questions:', error);
    return NextResponse.json({ error: 'Failed to create questions' }, { status: 500 });
  }
}

