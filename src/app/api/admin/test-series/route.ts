import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    const testSeries = await prisma.testSeries.findMany({
      include: {
        category: true,
        _count: {
          select: {
            testSeriesExams: true  // Count through many-to-many relationship
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    });

    // Transform the response to use 'exams' count for frontend compatibility
    const transformedTestSeries = testSeries.map(series => ({
      ...series,
      _count: {
        exams: series._count.testSeriesExams  // Map testSeriesExams count to exams for frontend
      }
    }));

    return NextResponse.json({ testSeries: transformedTestSeries });
  } catch (error) {
    console.error('Error fetching test series:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    // Authentication check - require admin, owner, or intern role
    const { getServerSession } = await import('next-auth/next');
    const { authOptions } = await import('@/lib/auth');
    const session = await getServerSession(authOptions);

    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const userRole = session.user.role;
    if (userRole !== 'admin' && userRole !== 'owner' && userRole !== 'intern') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await request.json();
    const { name, description, categoryId, isFree } = body;

    // Log only in development
    if (process.env.NODE_ENV === 'development') {
      console.log('Creating test series with data:', body);
    }

    // Validate required fields
    if (!name || !categoryId) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    // Generate slug from name
    const slug = name.toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .trim();

    // Create test series
    const testSeries = await prisma.testSeries.create({
      data: {
        name,
        slug,
        description: description || null,
        categoryId,
        isFree: Boolean(isFree),
        isActive: true
      },
      include: {
        category: true,
        _count: {
          select: {
            testSeriesExams: true  // Count through many-to-many relationship
          }
        }
      }
    });

    // Transform the response to use 'exams' count for frontend compatibility
    const transformedTestSeries = {
      ...testSeries,
      _count: {
        exams: testSeries._count.testSeriesExams  // Map testSeriesExams count to exams for frontend
      }
    };

    return NextResponse.json({ testSeries: transformedTestSeries });
  } catch (error) {
    console.error('Error creating test series:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
