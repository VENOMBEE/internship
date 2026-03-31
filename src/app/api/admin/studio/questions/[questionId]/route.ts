import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import type { Session } from 'next-auth';

export const runtime = 'nodejs';

export async function PUT(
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

    // Check if this is a DELETE operation - only allow admin/owner
    const isDelete = request.method === 'DELETE';
    if (isDelete) {
      if (!user || (user.role !== 'admin' && user.role !== 'owner')) {
        return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
      }
    } else {
      // For PUT, allow intern
      if (!user || (user.role !== 'admin' && user.role !== 'owner' && user.role !== 'intern')) {
        return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
      }
    }

    const { questionId } = await params;
    const body = await request.json();
    
    const { 
      questionText, 
      options, // Array of options [optionA, optionB, optionC, optionD, ...]
      correctAnswer, 
      explanation, 
      marks,
      negativeMarks,
      hasNegativeMarks,
      negativeMarksIfUnattempted,
      hasNegativeMarksIfUnattempted,
      difficulty,
      topic,
      // Image fields
      questionImage,
      optionAImage,
      optionBImage,
      optionCImage,
      optionDImage,
      solutionImage
    } = body;

    // Get current question to check if marks changed
    const currentQuestion = await prisma.question.findUnique({
      where: { id: questionId },
      select: { sectionId: true, marks: true }
    });

    // Prepare update data
    const updateData: any = {};
    
    if (questionText !== undefined) updateData.questionText = questionText;
    if (options && options.length > 0) {
      updateData.optionA = options[0] || '';
      updateData.optionB = options[1] || '';
      updateData.optionC = options[2] || '';
      updateData.optionD = options[3] || '';
    }
    if (correctAnswer !== undefined) updateData.correctOption = correctAnswer;
    if (explanation !== undefined) updateData.explanation = explanation;
    if (marks !== undefined) updateData.marks = parseInt(marks);
    if (hasNegativeMarks !== undefined) updateData.hasNegativeMarks = hasNegativeMarks;
    if (negativeMarks !== undefined) {
      updateData.negativeMarks = hasNegativeMarks ? parseFloat(negativeMarks) : null;
    }
    if (hasNegativeMarksIfUnattempted !== undefined) updateData.hasNegativeMarksIfUnattempted = hasNegativeMarksIfUnattempted;
    if (negativeMarksIfUnattempted !== undefined) {
      updateData.negativeMarksIfUnattempted = hasNegativeMarksIfUnattempted ? parseFloat(negativeMarksIfUnattempted) : null;
    }
    if (difficulty !== undefined) updateData.difficulty = difficulty || null;
    if (topic !== undefined) updateData.topic = topic || null;
    
    // Handle image fields
    if (questionImage !== undefined) updateData.questionImage = questionImage || null;
    if (optionAImage !== undefined) updateData.optionAImage = optionAImage || null;
    if (optionBImage !== undefined) updateData.optionBImage = optionBImage || null;
    if (optionCImage !== undefined) updateData.optionCImage = optionCImage || null;
    if (optionDImage !== undefined) updateData.optionDImage = optionDImage || null;
    if (solutionImage !== undefined) updateData.solutionImage = solutionImage || null;

    // Update the question
    const updatedQuestion = await prisma.question.update({
      where: { id: questionId },
      data: updateData
    });

    // If marks changed, recalculate section's total marks
    if (marks !== undefined && currentQuestion?.sectionId && parseInt(marks) !== currentQuestion.marks) {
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

    return NextResponse.json({ 
      success: true, 
      question: updatedQuestion,
      message: 'Question updated successfully'
    });
  } catch (error) {
    console.error('Error updating question:', error);
    return NextResponse.json({ error: 'Failed to update question' }, { status: 500 });
  }
}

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

    // Check if this is a DELETE operation - only allow admin/owner
    const isDelete = request.method === 'DELETE';
    if (isDelete) {
      if (!user || (user.role !== 'admin' && user.role !== 'owner')) {
        return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
      }
    } else {
      // For PUT, allow intern
      if (!user || (user.role !== 'admin' && user.role !== 'owner' && user.role !== 'intern')) {
        return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
      }
    }

    const { questionId } = await params;

    // Get the question details before deleting to know which section to update and to cleanup images
    const question = await prisma.question.findUnique({
      where: { id: questionId },
      select: { 
        sectionId: true, 
        marks: true,
        questionImage: true,
        optionAImage: true,
        optionBImage: true,
        optionCImage: true,
        optionDImage: true,
        solutionImage: true,
      }
    });

    if (!question) {
      // Question already deleted or doesn't exist - return success anyway
      return NextResponse.json({ 
        success: true, 
        message: 'Question already deleted'
      });
    }

    // Delete the question
    try {
      await prisma.question.delete({
        where: { id: questionId }
      });
    } catch (error: any) {
      // If question was already deleted by another request, that's fine
      if (error.code === 'P2025') {
        return NextResponse.json({ 
          success: true, 
          message: 'Question already deleted'
        });
      }
      throw error;
    }

    // Clean up associated images from database
    const { deleteQuestionImages } = await import('@/lib/image-cleanup');
    await deleteQuestionImages(question);

    // Recalculate section's total marks (do not renumber here to avoid unique conflict across sections)
    if (question.sectionId) {
      const remainingQuestions = await prisma.question.findMany({
        where: { sectionId: question.sectionId },
        select: { marks: true }
      });

      const newTotalMarks = remainingQuestions.reduce((sum, q) => sum + (q.marks || 0), 0);

      await prisma.testSection.update({
        where: { id: question.sectionId },
        data: { totalMarks: newTotalMarks }
      });
    }

    return NextResponse.json({ 
      success: true, 
      message: 'Question deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting question:', error);
    return NextResponse.json({ error: 'Failed to delete question' }, { status: 500 });
  }
}

