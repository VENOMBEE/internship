import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { Session } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { translateBatchToHindi, prepareTranslationItems, extractTranslations, type ExamTranslationData } from '@/lib/translation';

export const runtime = 'nodejs';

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

    if (!user || (user.role !== 'admin' && user.role !== 'owner' && user.role !== 'intern')) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
    }

    const { id: rawId } = await params;
    let testId = rawId;
    let isMockTest = false;
    let isExam = false;

    // Try to find as MockTest first (by publicCode or id)
    if (/^\d{5}$/.test(rawId)) {
      const mt = await prisma.mockTest.findFirst({ where: { publicCode: Number(rawId) } as any, select: { id: true } });
      if (mt) {
        testId = mt.id;
        isMockTest = true;
      } else {
        // Try as Exam by publicCode (any exam type)
        const exam = await prisma.exam.findFirst({ where: { publicCode: Number(rawId) }, select: { id: true } });
        if (exam) {
          testId = exam.id;
          isExam = true;
        } else {
          return NextResponse.json({ error: 'Test not found' }, { status: 404 });
        }
      }
    } else {
      // Try to find as MockTest by id
      const mt = await prisma.mockTest.findUnique({ where: { id: rawId }, select: { id: true } });
      if (mt) {
        isMockTest = true;
      } else {
        // Try as Exam by id (allow any exam type e.g., 'live', 'pyq')
        const exam = await prisma.exam.findUnique({ where: { id: rawId }, select: { id: true } });
        if (exam) {
          isExam = true;
        } else {
          return NextResponse.json({ error: 'Test not found' }, { status: 404 });
        }
      }
    }

    const { name, description, totalQuestions, totalMarks, duration } = await request.json();

    if (!name) {
      return NextResponse.json({ error: 'Section name is required' }, { status: 400 });
    }

    // Get the current number of sections to determine order
    const whereClause = isMockTest ? { mockTestId: testId } : { examId: testId };
    const existingSections = await prisma.testSection.count({
      where: whereClause
    });

    // Translate section name and description
    const translationData: ExamTranslationData = {
      sections: [{
        id: 'section-0',
        name: name,
        description: description || undefined
      }]
    };
    const translationItems = prepareTranslationItems(translationData);
    const translations = await translateBatchToHindi(translationItems);
    const nameHindi = extractTranslations(translations, 'section-0', 'name');
    const descriptionHindi = extractTranslations(translations, 'section-0', 'description');

    // Create the new section
    const sectionData: any = {
      name,
      nameHindi: nameHindi || null,
      description: description || '',
      descriptionHindi: descriptionHindi || null,
      order: existingSections + 1,
      duration: duration || 0,
      totalMarks: totalMarks || 0
    };

    if (isMockTest) {
      sectionData.mockTestId = testId;
    } else {
      sectionData.examId = testId;
    }

    const section = await prisma.testSection.create({
      data: sectionData
    });

    return NextResponse.json({ 
      success: true, 
      section,
      message: 'Section added successfully' 
    });
  } catch (error) {
    console.error('[SECTIONS][POST] Error:', error);
    return NextResponse.json({ error: 'Failed to add section' }, { status: 500 });
  }
}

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

    if (!user || (user.role !== 'admin' && user.role !== 'owner' && user.role !== 'intern')) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
    }

    const { id: rawId } = await params;
    let testId = rawId;
    let isMockTest = false;
    let isLiveTest = false;

    // Try to find as MockTest first (by publicCode or id)
    if (/^\d{5}$/.test(rawId)) {
      const mt = await prisma.mockTest.findFirst({ where: { publicCode: Number(rawId) } as any, select: { id: true } });
      if (mt) {
        testId = mt.id;
        isMockTest = true;
      } else {
        // Try as Exam (live test) by publicCode
        const exam = await prisma.exam.findFirst({ where: { publicCode: Number(rawId), examType: 'live' }, select: { id: true } });
        if (exam) {
          testId = exam.id;
          isLiveTest = true;
        } else {
          return NextResponse.json({ error: 'Test not found' }, { status: 404 });
        }
      }
    } else {
      // Try to find as MockTest by id
      const mt = await prisma.mockTest.findUnique({ where: { id: rawId }, select: { id: true } });
      if (mt) {
        isMockTest = true;
      } else {
        // Try as Exam (live test) by id
        const exam = await prisma.exam.findUnique({ where: { id: rawId }, select: { id: true, examType: true } });
        if (exam) {
          if (exam.examType === 'live') {
            isLiveTest = true;
          } else {
            return NextResponse.json({ error: 'Test not found or not a live test' }, { status: 404 });
          }
        } else {
          return NextResponse.json({ error: 'Test not found' }, { status: 404 });
        }
      }
    }

    const whereClause = isMockTest ? { mockTestId: testId } : { examId: testId };
    const sections = await prisma.testSection.findMany({
      where: whereClause,
      include: {
        _count: {
          select: { questions: true }
        }
      },
      orderBy: { order: 'asc' }
    });

    return NextResponse.json({ success: true, sections });
  } catch (error) {
    console.error('[SECTIONS][GET] Error:', error);
    return NextResponse.json({ error: 'Failed to fetch sections' }, { status: 500 });
  }
}

