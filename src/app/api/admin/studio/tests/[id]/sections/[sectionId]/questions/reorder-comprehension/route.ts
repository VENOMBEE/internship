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
    console.log('Comprehension reorder API called');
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
    const body = await request.json();
    
    //console.log('Comprehension reorder request:', { testId, sectionId, body });
    
    const { paragraphId, questionIds } = body;

    if (!paragraphId || !questionIds || !Array.isArray(questionIds)) {
      return NextResponse.json({ error: 'Invalid request data' }, { status: 400 });
    }

    // Get the paragraph question to find its position
    const paragraphQuestion = await prisma.question.findUnique({
      where: { id: paragraphId },
      select: { questionNumber: true }
    });

    if (!paragraphQuestion) {
      return NextResponse.json({ error: 'Paragraph not found' }, { status: 404 });
    }

    // Get all questions in the section to understand the current order
    const allQuestions = await prisma.question.findMany({
      where: { sectionId },
      orderBy: { questionNumber: 'asc' },
      select: { id: true, questionNumber: true, questionText: true }
    });

    // Find the comprehension section boundaries
    const paraIndex = allQuestions.findIndex(q => q.id === paragraphId);
    if (paraIndex === -1) {
      return NextResponse.json({ error: 'Paragraph not found in section' }, { status: 404 });
    }

    const startIndex = paraIndex + 1; // Start after the [PARA] question
    let endIndex = allQuestions.length - 1; // Default to end of list

    // Find the next [PARA] question
    for (let i = startIndex; i < allQuestions.length; i++) {
      const q = allQuestions[i];
      if (q && typeof q.questionText === 'string' && q.questionText.startsWith('[PARA] ')) {
        endIndex = i - 1; // End before the next [PARA]
        break;
      }
    }

    // Get the questions that belong to this comprehension section
    const comprehensionQuestions = allQuestions.slice(startIndex, endIndex + 1)
      .filter(q => q && !(typeof q.questionText === 'string' && q.questionText.startsWith('[PARA] ')));

    // Validate that all provided question IDs belong to this comprehension section
    const comprehensionQuestionIds = comprehensionQuestions.map(q => q.id);
    const invalidIds = questionIds.filter(id => !comprehensionQuestionIds.includes(id));
    
    if (invalidIds.length > 0) {
      return NextResponse.json({ 
        error: `Invalid question IDs: ${invalidIds.join(', ')}. These questions don't belong to the specified comprehension section.` 
      }, { status: 400 });
    }

    // Get the base question number (the paragraph question number + 1)
    const baseQuestionNumber = paragraphQuestion.questionNumber + 1;

    // Update question numbers for the reordered questions
    const updatePromises = questionIds.map((questionId, index) => {
      return prisma.question.update({
        where: { id: questionId },
        data: { questionNumber: baseQuestionNumber + index }
      });
    });

    await Promise.all(updatePromises);

    return NextResponse.json({ 
      success: true, 
      message: `Reordered ${questionIds.length} questions in comprehension section`,
      reorderedCount: questionIds.length
    });

  } catch (error) {
    console.error('Error reordering comprehension questions:', error);
    return NextResponse.json({ 
      error: 'Failed to reorder comprehension questions',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
