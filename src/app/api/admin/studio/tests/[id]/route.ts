import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { Session } from 'next-auth';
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

    if (!user || (user.role !== 'admin' && user.role !== 'owner' && user.role !== 'intern')) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
    }

    const { id: rawId } = await params;

    // Allow numeric publicCode in place of internal id
    let test = null as any;
    let isMockTest = false;
    let isExam = false;

    // Try to find as MockTest first
    if (/^\d{5}$/.test(rawId)) {
      test = await prisma.mockTest.findFirst({ where: { publicCode: Number(rawId) } as any, include: {
        _count: { select: { questions: true } },
        category: { select: { id: true, name: true } },
        examName: { select: { id: true, name: true } },
        folder: { select: { id: true, name: true } },
        sections: {
          include: {
            _count: { select: { questions: true } },
            questions: { orderBy: { questionNumber: 'asc' } }
          },
          orderBy: { order: 'asc' }
        },
        questions: { orderBy: { questionNumber: 'asc' } }
      } });
      if (test) isMockTest = true;
    }

    if (!test) {
      test = await prisma.mockTest.findUnique({
        where: { id: rawId },
        include: {
          _count: { select: { questions: true } },
          category: { select: { id: true, name: true } },
          examName: { select: { id: true, name: true } },
          folder: { select: { id: true, name: true } },
          sections: {
            include: {
              _count: {
                select: { questions: true }
              },
              questions: {
                orderBy: { questionNumber: 'asc' }
              }
            },
            orderBy: { order: 'asc' }
          },
          questions: {
            orderBy: { questionNumber: 'asc' }
          }
        }
      });
      if (test) isMockTest = true;
    }

    // If not found as MockTest, try as Exam (any exam type, e.g., 'live' or 'pyq')
    if (!test) {
      if (/^\d{5}$/.test(rawId)) {
        test = await prisma.exam.findFirst({ 
          where: { publicCode: Number(rawId) }, 
          include: {
            _count: { select: { questions: true } },
            examYear: { 
              select: { 
                id: true, 
                category: { select: { id: true, name: true } }
              } 
            },
            examName: { select: { id: true, name: true } },
            sections: {
              include: {
                _count: { select: { questions: true } },
                questions: { orderBy: { questionNumber: 'asc' } }
              },
              orderBy: { order: 'asc' }
            },
            questions: { orderBy: { questionNumber: 'asc' } }
          } 
        });
        if (test) isExam = true;
      }

      if (!test) {
        test = await prisma.exam.findUnique({
          where: { id: rawId },
          include: {
            _count: { select: { questions: true } },
            examYear: { 
              select: { 
                id: true, 
                category: { select: { id: true, name: true } }
              } 
            },
            examName: { select: { id: true, name: true } },
            sections: {
              include: {
                _count: {
                  select: { questions: true }
                },
                questions: {
                  orderBy: { questionNumber: 'asc' }
                }
              },
              orderBy: { order: 'asc' }
            },
            questions: {
              orderBy: { questionNumber: 'asc' }
            }
          }
        });
        if (test) isExam = true;
      }
    }

    if (!test) {
      return NextResponse.json({ error: 'Test not found' }, { status: 404 });
    }

    // Format the response
    const formattedTest = {
      id: test.id,
      title: test.title,
      category: isMockTest ? test.category : test.examYear?.category,
      examName: test.examName,
      duration: test.duration,
      totalMarks: test.totalMarks,
      questionsCount: test._count.questions,
      isFree: test.isFree,
      isActive: test.isActive,
      publicCode: isMockTest ? (test as any).publicCode : (test as any).publicCode, // Include publicCode for redirect
      folderId: isMockTest ? test.folderId : undefined,
      folder: isMockTest ? test.folder : undefined,
      createdAt: test.createdAt.toISOString(),
      sections: test.sections,
      questions: test.questions,
      examType: isExam ? (test.examType || 'exam') : 'mock',
      defaultMarksPerQuestion: (test as any).defaultMarksPerQuestion ?? 1,
      defaultHasNegativeMarks: (test as any).defaultHasNegativeMarks ?? false,
      defaultNegativeMarks: (test as any).defaultNegativeMarks ?? null,
      defaultHasNegativeMarksIfUnattempted: (test as any).defaultHasNegativeMarksIfUnattempted ?? false,
      defaultNegativeMarksIfUnattempted: (test as any).defaultNegativeMarksIfUnattempted ?? null
    };

    return NextResponse.json(formattedTest);
  } catch (error) {
    console.error('[STUDIO-TEST][GET] Error:', error);
    return NextResponse.json({ error: 'Failed to fetch test' }, { status: 500 });
  }
}

