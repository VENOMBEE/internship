import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import type { Session } from 'next-auth';

export const runtime = 'nodejs';

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ questionId: string }> }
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

    const { questionId } = await params;

    // Get the paragraph question to verify it's a [PARA] question
    const paragraphQuestion = await prisma.question.findUnique({
      where: { id: questionId },
      select: { id: true, questionText: true, sectionId: true }
    });

    if (!paragraphQuestion) {
      return NextResponse.json({ error: 'Question not found' }, { status: 404 });
    }

    // Verify it's a paragraph question
    if (!paragraphQuestion.questionText.startsWith('[PARA] ')) {
      return NextResponse.json({ error: 'This is not a comprehension paragraph' }, { status: 400 });
    }

    // Get all questions in the section to find the comprehension section
    const allQuestions = await prisma.question.findMany({
      where: { sectionId: paragraphQuestion.sectionId },
      orderBy: { questionNumber: 'asc' },
      select: { id: true, questionNumber: true, questionText: true }
    });

    const paraIndex = allQuestions.findIndex(q => q.id === questionId);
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

    console.log('Deleting comprehension:', {
      paragraphId: questionId,
      associatedQuestions: comprehensionQuestions.length,
      questionIds: comprehensionQuestions.map(q => q.id)
    });

    // Delete all associated questions first
    if (comprehensionQuestions.length > 0) {
      await prisma.question.deleteMany({
        where: {
          id: { in: comprehensionQuestions.map(q => q.id) }
        }
      });
    }

    // Delete the paragraph itself
    await prisma.question.delete({
      where: { id: questionId }
    });

    return NextResponse.json({ 
      success: true, 
      message: `Deleted comprehension paragraph and ${comprehensionQuestions.length} associated questions`,
      deletedCount: comprehensionQuestions.length + 1 // +1 for the paragraph itself
    });

  } catch (error) {
    console.error('Error deleting comprehension:', error);
    return NextResponse.json({ 
      error: 'Failed to delete comprehension',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
