import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import type { Session } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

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

    const { id: rawId, sectionId } = await params;
    // Resolve whether this is a mock test or a live test (exam)
    let testId = rawId;
    let isMockTest = false;
    if (/^\d{5}$/.test(rawId)) {
      const mt = await prisma.mockTest.findFirst({ where: { publicCode: Number(rawId) } as any, select: { id: true } });
      if (mt) {
        testId = mt.id;
        isMockTest = true;
      } else {
        const exam = await prisma.exam.findFirst({ where: { publicCode: Number(rawId) }, select: { id: true } });
        if (exam) {
          testId = exam.id;
        } else {
          return NextResponse.json({ error: 'Test not found' }, { status: 404 });
        }
      }
    } else {
      const mt = await prisma.mockTest.findUnique({ where: { id: rawId }, select: { id: true } });
      if (mt) {
        isMockTest = true;
      } else {
        const exam = await prisma.exam.findUnique({ where: { id: rawId }, select: { id: true } });
        if (!exam) {
          return NextResponse.json({ error: 'Test not found' }, { status: 404 });
        }
      }
    }

    // Coerce fields from incoming payloads
    const OptionSchema = z.preprocess(
      (val) => (typeof val === 'string' ? val.toUpperCase() : val),
      z.enum(['A','B','C','D'])
    );

    const QuestionSchema = z.object({
      id: z.string().optional(),
      questionText: z.string().min(1),
      questionImage: z.string().optional().nullable(),
      optionA: z.string().optional().default(''),
      optionAImage: z.string().optional().nullable(),
      optionB: z.string().optional().default(''),
      optionBImage: z.string().optional().nullable(),
      optionC: z.string().optional().default(''),
      optionCImage: z.string().optional().nullable(),
      optionD: z.string().optional().default(''),
      optionDImage: z.string().optional().nullable(),
      // Accept lowercase and coerce to uppercase
      correctOption: OptionSchema,
      explanation: z.string().optional().nullable(),
      solutionImage: z.string().optional().nullable(),
      subject: z.string().optional().nullable(),
      difficulty: z.string().optional().nullable(),
      // Accept numeric strings for marks and coerce to number
      marks: z.preprocess((v) => (typeof v === 'string' ? parseInt(v, 10) : v), z.number().int().positive().optional().nullable()),
      negativeMarks: z.number().nonnegative().optional().nullable(),
      hasNegativeMarks: z.boolean().optional().nullable(),
      negativeMarksIfUnattempted: z.number().nonnegative().optional().nullable(),
      hasNegativeMarksIfUnattempted: z.boolean().optional().nullable(),
      partialMarking: z.boolean().optional()
    });
    const BodySchema = z.object({
      sourceTestId: z.string().min(1),
      questions: z.array(QuestionSchema).min(1)
    });
    const parsed = BodySchema.safeParse(await request.json());
    if (!parsed.success) {
      console.error('Import validation failed:', parsed.error.flatten());
      return NextResponse.json({ error: 'Invalid request body', details: parsed.error.flatten() }, { status: 400 });
    }
    const { questions, sourceTestId } = parsed.data;

    if (!questions || !Array.isArray(questions) || questions.length === 0) {
      return NextResponse.json({ error: 'No questions provided' }, { status: 400 });
    }

    if (!sourceTestId) {
      return NextResponse.json({ error: 'Source test ID is required' }, { status: 400 });
    }

    // Verify the section exists and belongs to the test
    const section = await prisma.testSection.findFirst({
      where: isMockTest ? { id: sectionId, mockTestId: testId } : { id: sectionId, examId: testId }
    });

    if (!section) {
      return NextResponse.json({ error: 'Section not found' }, { status: 404 });
    }

    // Get the next question number for the entire test
    const lastQuestion = await prisma.question.findFirst({
      where: isMockTest ? { mockTestId: testId } : { examId: testId },
      orderBy: { questionNumber: 'desc' }
    });

    let nextQuestionNumber = (lastQuestion?.questionNumber || 0) + 1;

    // Prepare questions for import
    const questionsToImport = questions.map((question) => {
      const base: any = {
        sectionId: sectionId,
        questionNumber: nextQuestionNumber++,
        questionText: question.questionText,
        questionImage: question.questionImage,
      optionA: question.optionA,
        optionAImage: question.optionAImage,
        optionB: question.optionB,
        optionBImage: question.optionBImage,
        optionC: question.optionC,
        optionCImage: question.optionCImage,
        optionD: question.optionD,
        optionDImage: question.optionDImage,
        correctOption: question.correctOption,
      explanation: question.explanation || null,
      solutionImage: question.solutionImage || null,
        subject: question.subject || null,
        difficulty: question.difficulty || null,
        marks: question.marks || 1,
        negativeMarks: question.negativeMarks || null,
        hasNegativeMarks: question.hasNegativeMarks || false,
        negativeMarksIfUnattempted: question.negativeMarksIfUnattempted || null,
        hasNegativeMarksIfUnattempted: question.hasNegativeMarksIfUnattempted || false,
        partialMarking: question.partialMarking || false
      };
      if (isMockTest) {
        base.mockTestId = testId;
      } else {
        base.examId = testId;
      }
      return base;
    });

    // Import questions in a transaction with basic retry-on-conflict
    const result = await prisma.$transaction(async (tx) => {
      let createdCount = 0;
      for (const q of questionsToImport) {
        let attempts = 0;
        while (attempts < 3) {
          try {
            await tx.question.create({ data: q });
            createdCount++;
            break;
          } catch (err: any) {
            // P2002 unique violation -> recalc questionNumber and retry
            if (err?.code === 'P2002') {
              const last = await tx.question.findFirst({
                where: isMockTest ? { mockTestId: testId } : { examId: testId },
                orderBy: { questionNumber: 'desc' },
                select: { questionNumber: true }
              });
              q.questionNumber = (last?.questionNumber || 0) + 1;
              attempts++;
              continue;
            }
            throw err;
          }
        }
      }

      // Calculate total marks for the section
      const allQuestions = await tx.question.findMany({
        where: { sectionId: sectionId },
        select: { marks: true }
      });

      const newTotalMarks = allQuestions.reduce((sum, q) => sum + (q.marks || 0), 0);

      // Update section's total marks
      await tx.testSection.update({
        where: { id: sectionId },
        data: { totalMarks: newTotalMarks }
      });

      return {
        importedCount: createdCount,
        newTotalMarks
      };
    });

    // console.log(`[IMPORT-QUESTIONS] Imported ${result.importedCount} questions to section ${sectionId}`);

    return NextResponse.json({ 
      success: true, 
      message: `Successfully imported ${result.importedCount} question(s)`,
      importedCount: result.importedCount,
      newTotalMarks: result.newTotalMarks
    });

  } catch (error) {
    console.error('[IMPORT-QUESTIONS] Error:', error);
    return NextResponse.json({ error: 'Failed to import questions' }, { status: 500 });
  }
}
