import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { Session } from 'next-auth';
import { translateBatchToHindi, prepareTranslationItems, extractTranslations, type ExamTranslationData } from '@/lib/translation';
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
      // Try as Exam by id (any type)
      const exam = await prisma.exam.findUnique({ where: { id: rawId }, select: { id: true } });
      if (exam) {
        isExam = true;
        return { testId, isMockTest, isExam };
      }
      return null;
    }
  }
}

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

    const { id: rawId, sectionId } = await params;
    const testInfo = await resolveTestId(rawId);
    if (!testInfo) {
      return NextResponse.json({ error: 'Test not found' }, { status: 404 });
    }

    const { testId, isMockTest } = testInfo;
    
    // Fetch exam/mockTest to get default marks
    let examDefaults = {
      defaultMarksPerQuestion: 1,
      defaultHasNegativeMarks: false,
      defaultNegativeMarks: null as number | null,
      defaultHasNegativeMarksIfUnattempted: false,
      defaultNegativeMarksIfUnattempted: null as number | null
    };
    
    if (isMockTest) {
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
      if (mockTest) {
        examDefaults = {
          defaultMarksPerQuestion: mockTest.defaultMarksPerQuestion || 1,
          defaultHasNegativeMarks: mockTest.defaultHasNegativeMarks || false,
          defaultNegativeMarks: mockTest.defaultNegativeMarks,
          defaultHasNegativeMarksIfUnattempted: mockTest.defaultHasNegativeMarksIfUnattempted || false,
          defaultNegativeMarksIfUnattempted: mockTest.defaultNegativeMarksIfUnattempted
        };
      }
    } else {
      const exam = await prisma.exam.findUnique({
        where: { id: testId },
        select: {
          defaultMarksPerQuestion: true,
          defaultHasNegativeMarks: true,
          defaultNegativeMarks: true,
          defaultHasNegativeMarksIfUnattempted: true,
          defaultNegativeMarksIfUnattempted: true
        }
      });
      if (exam) {
        examDefaults = {
          defaultMarksPerQuestion: exam.defaultMarksPerQuestion || 1,
          defaultHasNegativeMarks: exam.defaultHasNegativeMarks || false,
          defaultNegativeMarks: exam.defaultNegativeMarks,
          defaultHasNegativeMarksIfUnattempted: exam.defaultHasNegativeMarksIfUnattempted || false,
          defaultNegativeMarksIfUnattempted: exam.defaultNegativeMarksIfUnattempted
        };
      }
    }
    
    const body = await request.json();
    
    const { 
      numberOfQuestions, 
      marksPerQuestion, 
      hasNegativeMarks,
      negativeMarks,
      hasNegativeMarksIfUnattempted,
      negativeMarksUnattempted,
      partialMarking,
      // Fields for copying a question
      questionText,
      optionA,
      optionB,
      optionC,
      optionD,
      correctOption,
      explanation,
      difficulty,
      topic,
      insertBeforeFirstComprehension,
      insertAtEndOfComprehension,
      insertBeforeNextComprehension
    } = body;
    const numQuestions = parseInt(numberOfQuestions) || 1;
    const normalizeOption = (value: unknown) =>
      typeof value === 'string' ? value.trim() : '';

    // Decide insertion point
    let insertAt = null as number | null;
    
    // console.log('Server insertion logic:', {
    //   insertBeforeFirstComprehension,
    //   insertAtEndOfComprehension,
    //   insertBeforeNextComprehension,
    //   numQuestions
    // });
    
    if (insertBeforeFirstComprehension) {
      // Left panel: insert before first comprehension
      const existing = await prisma.question.findMany({
        where: { sectionId },
        orderBy: { questionNumber: 'asc' },
        select: { id: true, questionNumber: true, questionText: true }
      });
      const firstPara = existing.find(q => typeof q.questionText === 'string' && q.questionText.startsWith('[PARA] '));
      if (firstPara) insertAt = firstPara.questionNumber;
      // console.log('Left panel: inserting before first comprehension at', insertAt);
    } else if (insertAtEndOfComprehension) {
      // Comprehension bar: add to end of current comprehension
      const whereClause = isMockTest ? { mockTestId: testId } : { examId: testId };
      const lastQuestion = await prisma.question.findFirst({
        where: whereClause,
        orderBy: { questionNumber: 'desc' },
        select: { questionNumber: true }
      });
      insertAt = (lastQuestion?.questionNumber || 0) + 1;
      // console.log('Comprehension bar: adding to end at', insertAt);
    } else if (insertBeforeNextComprehension) {
      // Comprehension bar: add before next comprehension
      insertAt = insertBeforeNextComprehension;
      // console.log('Comprehension bar: adding before next comprehension at', insertAt);
    }

    // If no specific insertion point, append to end
    if (insertAt === null) {
      const whereClause = isMockTest ? { mockTestId: testId } : { examId: testId };
      const lastQuestion = await prisma.question.findFirst({
        where: whereClause,
        orderBy: { questionNumber: 'desc' },
        select: { questionNumber: true }
      });
      insertAt = (lastQuestion?.questionNumber || 0) + 1;
    } else {
      // Shift existing questions at/after insertAt
      // Important: filter by sectionId to only shift questions in the same section
      const whereClause = isMockTest 
        ? { sectionId, mockTestId: testId, questionNumber: { gte: insertAt } }
        : { sectionId, examId: testId, questionNumber: { gte: insertAt } };
      const toShift = await prisma.question.findMany({
        where: whereClause,
        select: { id: true, questionNumber: true }
      });
      
      if (toShift.length > 0) {
        // Use two-phase update to avoid unique conflicts
        // Phase 1: Move to negative numbers
        const tempUpdates = toShift.map((q) => 
          prisma.question.update({ 
            where: { id: q.id }, 
            data: { questionNumber: -(q.questionNumber + numQuestions) } 
          })
        );
        await Promise.all(tempUpdates);
        
        // Phase 2: Move to final positive numbers
        const finalUpdates = toShift.map((q) => 
          prisma.question.update({ 
            where: { id: q.id }, 
            data: { questionNumber: q.questionNumber + numQuestions } 
          })
        );
        await Promise.all(finalUpdates);
      }
    }

    // Ensure insertAt is positive
    if (insertAt <= 0) {
      const whereClause = isMockTest ? { mockTestId: testId } : { examId: testId };
      const lastQuestion = await prisma.question.findFirst({
        where: whereClause,
        orderBy: { questionNumber: 'desc' },
        select: { questionNumber: true }
      });
      insertAt = (lastQuestion?.questionNumber || 0) + 1;
    }

    // Prepare translation data for all questions
    const translationData: ExamTranslationData = {
      questions: []
    };
    
    for (let i = 0; i < numQuestions; i++) {
      const questionNumber = insertAt + i;
      const qText = questionText || `Question ${questionNumber}`;
      translationData.questions!.push({
        id: `q-${i}`,
        questionText: qText,
        optionA: normalizeOption(optionA),
        optionB: normalizeOption(optionB),
        optionC: normalizeOption(optionC),
        optionD: normalizeOption(optionD),
        explanation: explanation || undefined
      });
    }
    
    // Translate all questions
    const translationItems = prepareTranslationItems(translationData);
    const translations = await translateBatchToHindi(translationItems);

    // Create questions with assigned numbers and Hindi translations
    const questions = [] as any[];
    for (let i = 0; i < numQuestions; i++) {
      const questionNumber = insertAt + i;
      
      // Use provided values or fall back to exam defaults
      const finalMarksPerQuestion = marksPerQuestion !== undefined ? parseInt(marksPerQuestion) : examDefaults.defaultMarksPerQuestion;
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
      
      // Get Hindi translations
      const questionTranslationId = `q-${i}`;
      const questionTextHindi = extractTranslations(translations, questionTranslationId, 'questionText');
      const optionAHindi = extractTranslations(translations, questionTranslationId, 'optionA');
      const optionBHindi = extractTranslations(translations, questionTranslationId, 'optionB');
      const optionCHindi = extractTranslations(translations, questionTranslationId, 'optionC');
      const optionDHindi = extractTranslations(translations, questionTranslationId, 'optionD');
      const explanationHindi = extractTranslations(translations, questionTranslationId, 'explanation');
      
      const questionData: any = {
        sectionId: sectionId,
        questionNumber: questionNumber,
        questionText: questionText || `Question ${questionNumber}`,
        questionTextHindi: questionTextHindi || null,
        questionImage: body.questionImage || null,
        optionA: normalizeOption(optionA),
        optionAHindi: optionAHindi || null,
        optionAImage: body.optionAImage || null,
        optionB: normalizeOption(optionB),
        optionBHindi: optionBHindi || null,
        optionBImage: body.optionBImage || null,
        optionC: normalizeOption(optionC),
        optionCHindi: optionCHindi || null,
        optionCImage: body.optionCImage || null,
        optionD: normalizeOption(optionD),
        optionDHindi: optionDHindi || null,
        optionDImage: body.optionDImage || null,
        correctOption: (typeof correctOption === 'string' ? correctOption.toUpperCase() : 'A') || 'A',
        // marks column is Int in schema - use exam default if not provided
        marks: finalMarksPerQuestion,
        negativeMarks: finalNegativeMarks,
        hasNegativeMarks: finalHasNegativeMarks,
        negativeMarksIfUnattempted: finalNegativeMarksIfUnattempted,
        hasNegativeMarksIfUnattempted: finalHasNegativeMarksIfUnattempted,
        partialMarking: partialMarking || false,
        subject: null,
        difficulty: difficulty || null,
        topic: topic || null,
        explanation: explanation || null,
        explanationHindi: explanationHindi || null,
        solutionImage: body.solutionImage || null
      };

      if (isMockTest) {
        questionData.mockTestId = testId;
      } else {
        questionData.examId = testId;
      }

      questions.push(questionData);
    }

    const createdQuestions = await prisma.question.createMany({ data: questions });

    // Update section's total marks
    const section = await prisma.testSection.findUnique({
      where: { id: sectionId }
    });

    if (section) {
      // Calculate total marks using positive marks only (negative marks are penalties, not part of max score)
      const positiveMarks = parseFloat(marksPerQuestion) || 1;
      const totalMarks = (section.totalMarks || 0) + (numQuestions * positiveMarks);
      
      await prisma.testSection.update({
        where: { id: sectionId },
        data: {
          totalMarks: totalMarks
        }
      });
    }

    return NextResponse.json({ 
      success: true, 
      message: `${numQuestions} question(s) created successfully`,
      count: createdQuestions.count
    });
  } catch (error: any) {
    // Surface more context to help diagnose (code/message)
    console.error('Error creating questions:', error);
    const code = (error && typeof error === 'object' && 'code' in error) ? (error as any).code : undefined;
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ error: `Failed to create questions${code ? ` (${code})` : ''}: ${message}` }, { status: 500 });
  }
}

