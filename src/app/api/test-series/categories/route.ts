import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    // Get all test series directly instead of categories
    const testSeries = await prisma.testSeries.findMany({
      where: {
        isActive: true
      },
      include: {
        category: true,
        _count: {
          select: {
            testSeriesExams: true  // Count through many-to-many relationship
          }
        }
      },
      orderBy: {
        name: 'asc'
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
