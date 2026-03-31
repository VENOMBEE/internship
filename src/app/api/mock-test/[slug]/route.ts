import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

// Enable route segment config for better performance
export const dynamic = 'force-dynamic'; // Disable static optimization for dynamic data

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    const { searchParams } = new URL(request.url);
    const isLiveTestContext = searchParams.get('live') === 'true';
    const liveExamId = searchParams.get('examId');

    // Optimized: Load only essential question data initially
    // Full question data can be loaded lazily when needed
    const includeConfig = {
      category: true,
      examName: true,
      questions: {
        orderBy: { questionNumber: 'asc' },
        select: {
          id: true,
          questionNumber: true,
          questionText: true,
          questionImage: true,
          optionA: true,
          optionAImage: true,
          optionB: true,
          optionBImage: true,
          optionC: true,
          optionCImage: true,
          optionD: true,
          optionDImage: true,
          correctOption: true,
          sectionId: true,
          subject: true,
          difficulty: true,
          topic: true,
          marks: true,
          negativeMarks: true,
          hasNegativeMarks: true,
          negativeMarksIfUnattempted: true,
          hasNegativeMarksIfUnattempted: true,
        },
        // Limit initial load - questions will be loaded in full when test starts
        // This reduces initial payload size significantly
      },
      sections: {
        orderBy: { order: 'asc' },
        select: {
          id: true,
          name: true,
          order: true,
        }
      }
    } as const;

    let mockTest = null as Awaited<ReturnType<typeof prisma.mockTest.findUnique>>;

    // Optimize: Try all lookups in parallel for better performance
    const isNumericCode = /^\d{5}$/.test(slug);
    
    if (isNumericCode) {
      // If it's a numeric code, try that first (most common case)
      const code = Number(slug);
      mockTest = await prisma.mockTest.findFirst({ 
        where: { publicCode: code } as any, 
        include: includeConfig 
      });
    } else {
      // Try slug and id in parallel for non-numeric slugs
      const [bySlug, byId] = await Promise.all([
        prisma.mockTest.findUnique({ where: { slug }, include: includeConfig }),
        prisma.mockTest.findUnique({ where: { id: slug }, include: includeConfig })
      ]);
      mockTest = bySlug || byId;
    }

    if (!mockTest) {
      // Check if this is a standalone live test (Exam with examType='live')
      // First, try to find by publicCode or id - optimize with parallel queries
      let liveExam = null;
      if (isNumericCode) {
        const code = Number(slug);
        // Use findFirst with specific where clause for better index usage
        liveExam = await prisma.exam.findFirst({
          where: {
            publicCode: code,
            examType: 'live',
            isActive: true
          },
          include: {
            examYear: {
              include: {
                category: true
              }
            },
            examName: true,
            sections: {
              orderBy: { order: 'asc' },
              select: {
                id: true,
                name: true,
                order: true,
              }
            },
            questions: {
              orderBy: { questionNumber: 'asc' },
              select: {
                id: true,
                questionNumber: true,
                questionText: true,
                questionImage: true,
                optionA: true,
                optionAImage: true,
                optionB: true,
                optionBImage: true,
                optionC: true,
                optionCImage: true,
                optionD: true,
                optionDImage: true,
                correctOption: true,
                sectionId: true,
                subject: true,
                difficulty: true,
                marks: true,
                negativeMarks: true,
                hasNegativeMarks: true,
                negativeMarksIfUnattempted: true,
                hasNegativeMarksIfUnattempted: true,
              }
            }
          }
        });
      } else {
        liveExam = await prisma.exam.findFirst({
          where: {
            id: slug,
            examType: 'live',
            isActive: true
          },
          include: {
            examYear: {
              include: {
                category: true
              }
            },
            examName: true,
            sections: {
              orderBy: { order: 'asc' },
              select: {
                id: true,
                name: true,
                order: true,
              }
            },
            questions: {
              orderBy: { questionNumber: 'asc' },
              select: {
                id: true,
                questionNumber: true,
                questionText: true,
                questionImage: true,
                optionA: true,
                optionAImage: true,
                optionB: true,
                optionBImage: true,
                optionC: true,
                optionCImage: true,
                optionD: true,
                optionDImage: true,
                correctOption: true,
                sectionId: true,
                subject: true,
                difficulty: true,
                marks: true,
                negativeMarks: true,
                hasNegativeMarks: true,
                negativeMarksIfUnattempted: true,
                hasNegativeMarksIfUnattempted: true,
              }
            }
          }
        });
      }

      // If found a standalone live test (with empty or no examUrl), convert it to MockTest format
      if (liveExam && liveExam.examType === 'live' && (!liveExam.examUrl || liveExam.examUrl === '')) {
        // If examId is provided in query params, verify it matches
        if (isLiveTestContext && liveExamId) {
          const examIdMatches = 
            liveExam.id === liveExamId || 
            (liveExam.publicCode && String(liveExam.publicCode) === liveExamId);
          
          if (!examIdMatches) {
            return NextResponse.json({ error: 'Live test examId mismatch' }, { status: 400 });
          }
        }

        // Convert Exam to MockTest format
        const mockTestFormat = {
          id: liveExam.id,
          title: liveExam.title,
          slug: liveExam.slug,
          description: liveExam.description || '',
          duration: liveExam.duration || 120,
          totalMarks: liveExam.totalMarks || 100,
          isActive: liveExam.isActive,
          isFree: liveExam.isFree,
          publicCode: liveExam.publicCode,
          category: liveExam.examYear?.category || null,
          examName: liveExam.examName || null,
          questions: liveExam.questions || [],
          sections: liveExam.sections || []
        };

        return NextResponse.json({ 
          mockTest: mockTestFormat,
          isLiveTest: true,
          liveExamId: liveExam.id,
          liveExamPublicCode: liveExam.publicCode
        });
      }

      // Check if this is a live test that points to a mock test via examUrl
      // Only query if we don't already have a liveExam
      if (!liveExam) {
        // Optimize: Use more specific queries instead of multiple OR conditions
        // Try exact match first (fastest), then fallback to contains
        const examUrlLiveExam = await prisma.exam.findFirst({
          where: {
            examType: 'live',
            isActive: true,
            OR: [
              { examUrl: `/test/${slug}` },
              { examUrl: `/instructions/${slug}` },
              { examUrl: { startsWith: `/test/${slug}?` } },
              { examUrl: { startsWith: `/test/${slug}/` } },
              { examUrl: { startsWith: `/instructions/${slug}?` } },
              { examUrl: { startsWith: `/instructions/${slug}/` } }
            ]
          },
          include: {
            examYear: {
              include: {
                category: true
              }
            },
            examName: true
          },
          take: 1 // Limit to 1 result for better performance
        });
        
        if (examUrlLiveExam) {
          liveExam = examUrlLiveExam;
        }
      }
      
      if (liveExam) {
        // Check if this live exam points to a mock test via examUrl
        if (liveExam.examUrl && liveExam.examUrl !== '') {
          // This is a live test that points to a mock test
          // Extract the testId from examUrl
          const testIdMatch = liveExam.examUrl.match(/\/(?:test|instructions)\/([^?\/]+)/);
          if (testIdMatch) {
            const actualTestId = testIdMatch[1];
            // Optimize: Try all lookups in parallel
            const isNumericTestId = /^\d{5}$/.test(actualTestId);
            let actualMockTest = null;
            
            if (isNumericTestId) {
              const code = Number(actualTestId);
              actualMockTest = await prisma.mockTest.findFirst({ 
                where: { publicCode: code } as any, 
                include: includeConfig 
              });
            } else {
              const [bySlug, byId] = await Promise.all([
                prisma.mockTest.findUnique({ where: { slug: actualTestId }, include: includeConfig }),
                prisma.mockTest.findUnique({ where: { id: actualTestId }, include: includeConfig })
              ]);
              actualMockTest = bySlug || byId;
            }
            
            if (actualMockTest && actualMockTest.isActive) {
              // Return mock test with live exam info
              return NextResponse.json({ 
                mockTest: actualMockTest,
                isLiveTest: true,
                liveExamId: liveExam.id,
                liveExamPublicCode: liveExam.publicCode
              });
            }
          }
        }
      }
      
      return NextResponse.json({ error: 'Mock test not found' }, { status: 404 });
    }

    if (!mockTest.isActive) {
      return NextResponse.json({ error: 'Mock test is not active' }, { status: 403 });
    }

    // Only check for live test if explicitly requested via query parameter
    // This allows the same test to be attempted as both live test and mock test
    let liveExam = null;
    if (isLiveTestContext && liveExamId) {
      // Verify that the examId (can be publicCode or id) is a valid live test that uses this mock test
      // Support both numeric publicCode and alphanumeric id
      const whereClause: any = {
        examType: 'live',
        OR: [
          { examUrl: `/test/${slug}` },
          { examUrl: { startsWith: `/test/${slug}?` } },
          { examUrl: { startsWith: `/test/${slug}/` } },
          { examUrl: { contains: `/test/${slug}` } },
          { examUrl: { contains: `/instructions/${slug}` } }
        ],
        isActive: true
      };
      
      // Check if examId is numeric (publicCode) or alphanumeric (id)
      if (/^\d{5}$/.test(liveExamId)) {
        whereClause.publicCode = Number(liveExamId);
      } else {
        whereClause.id = liveExamId;
      }
      
      liveExam = await prisma.exam.findFirst({
        where: whereClause
      });
    }

    // Do not auto-assign here; codes are allocated on creation and via backfill

    const response = NextResponse.json({ 
      mockTest,
      isLiveTest: !!liveExam,
      liveExamId: liveExam?.id || null,
      liveExamPublicCode: liveExam?.publicCode || null
    });

    // Add caching headers for better performance (cache for 5 minutes)
    response.headers.set('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
    
    return response;
  } catch (error) {
    console.error('Error fetching mock test:', error);
    return NextResponse.json({ error: 'Failed to fetch mock test' }, { status: 500 });
  }
}