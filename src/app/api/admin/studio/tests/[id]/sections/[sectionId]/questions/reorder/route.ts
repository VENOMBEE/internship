import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { Session } from 'next-auth';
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

    const { sectionId } = await params;
    const { questionIds, isComprehensionReorder, paragraphId } = await request.json();

    if (!Array.isArray(questionIds) || questionIds.length === 0) {
      return NextResponse.json({ error: 'Invalid question IDs array' }, { status: 400 });
    }

    // Get first question to determine test type
    const firstQuestion = await prisma.question.findFirst({
      where: { id: questionIds[0] },
      select: { mockTestId: true, examId: true, questionNumber: true }
    });

    if (!firstQuestion) {
      return NextResponse.json({ error: 'Question not found' }, { status: 404 });
    }

    const isMockTest = !!firstQuestion.mockTestId;
    const testId = isMockTest ? firstQuestion.mockTestId! : firstQuestion.examId!;

    // First, fix any questions with negative or very large temporary numbers in this test (cleanup from previous failed reorders)
    const allQuestionsInTest = await prisma.question.findMany({
      where: isMockTest ? { mockTestId: testId } : { examId: testId },
      orderBy: { questionNumber: 'asc' },
      select: { id: true, questionNumber: true }
    });

    const hasInvalidNumbers = allQuestionsInTest.some(q => q.questionNumber < 0 || q.questionNumber >= 10000);
    
    if (hasInvalidNumbers) {
      // Renumber all questions that have invalid numbers, but preserve the order of valid ones
      const validQuestions = allQuestionsInTest.filter(q => q.questionNumber > 0 && q.questionNumber < 10000);
      const invalidQuestions = allQuestionsInTest.filter(q => q.questionNumber < 0 || q.questionNumber >= 10000);
      
      // Find the max valid question number
      const maxValidNumber = validQuestions.length > 0 
        ? Math.max(...validQuestions.map(q => q.questionNumber))
        : 0;
      
      // Fix invalid questions by assigning them numbers after the valid ones
      let nextNumber = maxValidNumber + 1;
      for (const q of invalidQuestions) {
        await prisma.question.update({
          where: { id: q.id },
          data: { questionNumber: nextNumber }
        });
        nextNumber++;
      }
    }

    // Use transaction to ensure atomicity
    await prisma.$transaction(async (tx) => {
      if (isComprehensionReorder && paragraphId) {
        // Comprehension reordering: update numbers within the comprehension section
        const paragraphQuestion = await tx.question.findUnique({
          where: { id: paragraphId },
          select: { questionNumber: true }
        });

        if (!paragraphQuestion) {
          throw new Error('Paragraph not found');
        }

        const baseQuestionNumber = paragraphQuestion.questionNumber + 1;

        // Find max question number in the test to use as offset for temporary numbers
        const maxQuestion = await tx.question.findFirst({
          where: isMockTest ? { mockTestId: testId } : { examId: testId },
          orderBy: { questionNumber: 'desc' },
          select: { questionNumber: true }
        });
        const tempOffset = (maxQuestion?.questionNumber || 0) + 10000;

        // Step 1: Set all to large temporary numbers
        for (let i = 0; i < questionIds.length; i++) {
          await tx.question.update({
            where: { id: questionIds[i] },
            data: { questionNumber: tempOffset + i }
          });
        }

        // Step 2: Update to final positive numbers
        for (let i = 0; i < questionIds.length; i++) {
          await tx.question.update({
            where: { id: questionIds[i] },
            data: { questionNumber: baseQuestionNumber + i }
          });
        }
      } else {
        // Regular reordering: update numbers starting from 1
        // Find max question number in the test to use as offset for temporary numbers
        const maxQuestion = await tx.question.findFirst({
          where: isMockTest ? { mockTestId: testId } : { examId: testId },
          orderBy: { questionNumber: 'desc' },
          select: { questionNumber: true }
        });
        const tempOffset = (maxQuestion?.questionNumber || 0) + 10000;

        // Step 1: Set all to large temporary numbers
        for (let i = 0; i < questionIds.length; i++) {
          await tx.question.update({
            where: { id: questionIds[i] },
            data: { questionNumber: tempOffset + i }
          });
        }

        // Step 2: Update to final positive numbers
        for (let i = 0; i < questionIds.length; i++) {
          await tx.question.update({
            where: { id: questionIds[i] },
            data: { questionNumber: i + 1 }
          });
        }
      }
    });

    return NextResponse.json({ 
      success: true, 
      message: 'Questions reordered successfully'
    });
  } catch (error) {
    console.error('Error reordering questions:', error);
    return NextResponse.json({ error: 'Failed to reorder questions' }, { status: 500 });
  }
}

