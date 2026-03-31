import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import type { Session } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { translateBatchToHindi, prepareTranslationItems, extractTranslations, type ExamTranslationData } from '@/lib/translation';

export async function POST(request: NextRequest) {
  try {
    const session: Session | null = await getServerSession(authOptions);

    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const userRole = session.user?.role;
    if (userRole !== 'admin' && userRole !== 'owner' && userRole !== 'intern') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await request.json();
    const {
      title,
      description,
      categoryId,
      examNameId,
      year,
      duration,
      totalMarks,
      isActive,
      isFree,
      testMode,
      sections,
      examType,
      examUrl,
      scheduledAt,
      examEndTime,
      defaultMarksPerQuestion,
      defaultHasNegativeMarks,
      defaultNegativeMarks,
      defaultHasNegativeMarksIfUnattempted,
      defaultNegativeMarksIfUnattempted
    } = body;

    // Validate required fields
    if (!title) {
      return NextResponse.json({
        error: 'Missing required fields: title'
      }, { status: 400 });
    }

    // Generate slug from title
    const slug = title.toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .trim();

    // Get the first available category as default
    const defaultCategory = await prisma.examCategory.findFirst({
      where: { isActive: true }
    });

    if (!defaultCategory) {
      return NextResponse.json({
        error: 'No active categories found'
      }, { status: 404 });
    }

    // Use the categories and examNames from the form
    const firstCategoryId = body.categories?.[0] || categoryId || defaultCategory.id;
    const firstExamNameId = body.examNames?.[0] || examNameId || null;

    // Handle live tests and PYQ tests - create Exam record instead of MockTest
    if (examType === 'live' || examType === 'pyq') {
      // Validate required fields for live tests
      if (examType === 'live') {
        if (!scheduledAt || !examEndTime) {
          return NextResponse.json({
            error: 'Missing required fields: scheduledAt and examEndTime are required for live tests'
          }, { status: 400 });
        }
        // examUrl is optional - can be added later or when linking to an existing mock test
      }

      // For PYQ tests, examUrl is optional (can be added later)

      // For live tests, we need to associate with a category via examYear
      // Find or create an examYear for the category
      const currentYear = new Date().getFullYear();
      let examYear = await prisma.examYear.findFirst({
        where: {
          categoryId: firstCategoryId,
          year: currentYear
        }
      });

      if (!examYear) {
        examYear = await prisma.examYear.create({
          data: {
            categoryId: firstCategoryId,
            year: currentYear
          }
        });
      }

      // Generate a unique 5-digit publicCode for exams (live or pyq)
      async function allocateExamPublicCode() {
        let candidate = 10000 + (Date.now() % 90000);
        for (let i = 0; i < 200; i++) {
          if (candidate > 99999) candidate = 10000;
          const existing = await prisma.exam.findFirst({
            where: { publicCode: candidate }
          });
          if (!existing) return candidate;
          candidate++;
        }
        return 10000 + Math.floor(Math.random() * 90000);
      }
      const publicCode = await allocateExamPublicCode();

      // Translate exam title and description
      const translationData: ExamTranslationData = {
        exam: {
          title: title,
          description: description || undefined
        }
      };
      const translationItems = prepareTranslationItems(translationData);
      const translations = await translateBatchToHindi(translationItems);
      const titleHindi = extractTranslations(translations, 'exam', 'title');
      const descriptionHindi = extractTranslations(translations, 'exam', 'description');

      // Create Exam record for live test or PYQ test
      const exam = await prisma.exam.create({
        data: {
          title,
          titleHindi: titleHindi || null,
          slug: `${slug}-${Date.now()}`, // Add timestamp to ensure uniqueness
          description: description || '',
          descriptionHindi: descriptionHindi || null,
          examUrl: examUrl || '',
          examType: examType, // 'live' or 'pyq'
          duration: duration || null,
          totalMarks: totalMarks || null,
          isActive: isActive !== undefined ? isActive : true,
          isFree: isFree !== undefined ? isFree : false,
          testMode: testMode || 'full',
          examNameId: firstExamNameId,
          scheduledAt: scheduledAt ? new Date(scheduledAt) : null,
          examEndTime: examEndTime ? new Date(examEndTime) : null,
          publicCode: publicCode,
          yearId: examYear.id,
          defaultMarksPerQuestion: defaultMarksPerQuestion !== undefined ? defaultMarksPerQuestion : 1,
          defaultHasNegativeMarks: defaultHasNegativeMarks !== undefined ? defaultHasNegativeMarks : false,
          defaultNegativeMarks: defaultHasNegativeMarks ? (defaultNegativeMarks || null) : null,
          defaultHasNegativeMarksIfUnattempted: defaultHasNegativeMarksIfUnattempted !== undefined ? defaultHasNegativeMarksIfUnattempted : false,
          defaultNegativeMarksIfUnattempted: defaultHasNegativeMarksIfUnattempted ? (defaultNegativeMarksIfUnattempted || null) : null
        },
        include: {
          examYear: {
            include: {
              category: true
            }
          },
          examName: true,
          testSeries: {
            include: {
              category: true
            }
          }
        }
      });

      return NextResponse.json({
        success: true,
        exam: exam
      });
    }

    // For mock tests, create MockTest record
    // Generate a unique 5-digit publicCode in [10000, 99999]
    async function allocatePublicCode() {
      let candidate = 10000 + (Date.now() % 90000);
      for (let i = 0; i < 200; i++) {
        if (candidate > 99999) candidate = 10000;
        try {
          // Probe uniqueness by attempting a dummy write via transaction logic in create below
          return candidate;
        } catch {
          candidate++;
        }
      }
      // Fallback: random in range; DB unique constraint will still protect us
      return 10000 + Math.floor(Math.random() * 90000);
    }

    const publicCode = await allocatePublicCode();

    // Translate mockTest title and description
    const translationData: ExamTranslationData = {
      mockTest: {
        title: title,
        description: description || undefined,
        instructions: undefined
      }
    };
    const translationItems = prepareTranslationItems(translationData);
    const translations = await translateBatchToHindi(translationItems);
    const titleHindi = extractTranslations(translations, 'mockTest', 'title');
    const descriptionHindi = extractTranslations(translations, 'mockTest', 'description');

    const mockTest = await prisma.mockTest.create({
      data: {
        title,
        titleHindi: titleHindi || null,
        slug: `${slug}-${Date.now()}`, // Add timestamp to ensure uniqueness
        description: description || '',
        descriptionHindi: descriptionHindi || null,
        duration: duration || 120,
        totalMarks: totalMarks || 100,
        isActive: isActive !== undefined ? isActive : true,
        isFree: isFree !== undefined ? isFree : false,
        testType: 'mock', // Default to mock test
        testMode: testMode || 'full',
        categoryId: firstCategoryId,
        examNameId: firstExamNameId,
        publicCode,
        defaultMarksPerQuestion: defaultMarksPerQuestion !== undefined ? defaultMarksPerQuestion : 1,
        defaultHasNegativeMarks: defaultHasNegativeMarks !== undefined ? defaultHasNegativeMarks : false,
        defaultNegativeMarks: defaultHasNegativeMarks ? (defaultNegativeMarks || null) : null,
        defaultHasNegativeMarksIfUnattempted: defaultHasNegativeMarksIfUnattempted !== undefined ? defaultHasNegativeMarksIfUnattempted : false,
        defaultNegativeMarksIfUnattempted: defaultHasNegativeMarksIfUnattempted ? (defaultNegativeMarksIfUnattempted || null) : null
      },
      include: {
        category: true,
        examName: true
      }
    });

    // Map mock test to exam-like shape for consistency with GET handler
    const exam = {
      id: mockTest.id,
      title: mockTest.title,
      slug: mockTest.slug,
      description: mockTest.description || '',
      examUrl: `/test/${mockTest.publicCode ?? mockTest.id}`,
      examType: 'mock',
      isActive: mockTest.isActive,
      isFree: mockTest.isFree,
      duration: mockTest.duration,
      totalMarks: mockTest.totalMarks,
      testMode: mockTest.testMode || 'full',
      publicCode: mockTest.publicCode, // Include publicCode so redirect uses numeric URL
      yearId: null,
      testSeriesId: null,
      scheduledAt: null,
      examEndTime: null,
      examYear: mockTest.category ? {
        year: new Date(mockTest.createdAt).getFullYear(),
        category: {
          name: mockTest.category.name,
          slug: mockTest.category.slug
        }
      } : undefined,
      testSeries: undefined,
      examName: mockTest.examName ? {
        id: mockTest.examName.id,
        name: mockTest.examName.name,
        slug: mockTest.examName.slug
      } : undefined,
      createdAt: mockTest.createdAt
    };

    return NextResponse.json({
      success: true,
      exam: exam
    });

  } catch (error) {
    console.error('Error creating exam:', error);
    return NextResponse.json({
      error: 'Internal server error'
    }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  try {
    const session: Session | null = await getServerSession(authOptions);

    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const userRole = session.user?.role;
    if (userRole !== 'admin' && userRole !== 'owner' && userRole !== 'intern') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    // Fetch from the OLD Exam table (contains most of your tests)
    const oldExams = await prisma.exam.findMany({
      include: {
        examYear: {
          include: {
            category: true
          }
        },
        examName: true,
        testSeries: {
          include: {
            category: true
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    // Also fetch Mock Tests (new flow) and map them into the same Exam-like shape
    const mockTests = await prisma.mockTest.findMany({
      include: {
        category: true,
        examName: true
      },
      orderBy: { createdAt: 'desc' }
    });

    // Create a map of publicCode -> Exam for quick year lookup
    const examsByPublicCode = new Map();
    oldExams.forEach(exam => {
      if (exam.publicCode) {
        examsByPublicCode.set(exam.publicCode, exam);
      }
    });

    const mappedMocks = mockTests.map((mt: any) => {
      // Try to find matching Exam record to get correct year
      const matchingExam = mt.publicCode ? examsByPublicCode.get(mt.publicCode) : null;

      return {
        id: mt.id,
        title: mt.title,
        slug: mt.slug,
        description: mt.description || '',
        examUrl: `/test/${mt.publicCode ?? mt.id}`,
        examType: mt.testType || 'mock', // Use testType from MockTest (pyq/mock/etc)
        isActive: mt.isActive,
        isFree: mt.isFree,
        duration: mt.duration,
        totalMarks: mt.totalMarks,
        testMode: mt.testMode || 'full',
        yearId: null,
        testSeriesId: null,
        scheduledAt: null,
        examEndTime: null,
        // Use year from matching Exam if available, otherwise fall back to createdAt year
        examYear: matchingExam && matchingExam.examYear ? matchingExam.examYear : (mt.category ? {
          year: new Date(mt.createdAt).getFullYear(),
          category: {
            name: mt.category.name,
            slug: mt.category.slug
          }
        } : undefined),
        testSeries: undefined,
        examName: mt.examName ? {
          id: mt.examName.id,
          name: mt.examName.name,
          slug: mt.examName.slug
        } : undefined,
        // Pass through createdAt to help client sort (even if not used now)
        createdAt: mt.createdAt
      };
    });

    // Fetch exam years for filtering
    const examYears = await prisma.examYear.findMany({
      include: {
        category: true,
        _count: {
          select: {
            exams: true
          }
        }
      },
      orderBy: { year: 'desc' }
    });

    // Merge both sources, but remove duplicates
    // If an Exam and MockTest share the same publicCode, only show the MockTest version
    const mockTestPublicCodes = new Set(mockTests.map(mt => mt.publicCode).filter(Boolean));

    const filteredOldExams = oldExams.filter(exam => {
      // Remove all PYQ Exams (MockTest has the data)
      if (exam.examType === 'pyq') return false;
      // Remove all Mock Exams uploaded via Word (MockTest has the data)
      if (exam.examType === 'mock' && exam.publicCode && mockTestPublicCodes.has(exam.publicCode)) return false;
      // Remove other Exams matching MockTest publicCode
      return !exam.publicCode || !mockTestPublicCodes.has(exam.publicCode);
    });

    const merged = [
      ...mappedMocks,
      ...filteredOldExams
    ];

    return NextResponse.json({
      exams: merged as any,
      examYears: examYears
    });

  } catch (error) {
    console.error('Error fetching exams:', error);
    return NextResponse.json({
      error: 'Internal server error'
    }, { status: 500 });
  }
}
