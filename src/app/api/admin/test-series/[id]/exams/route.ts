import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    // Get all exams in this test series using the many-to-many relationship
    const testSeriesExams = await prisma.testSeriesExam.findMany({
      where: {
        testSeriesId: id
      },
      select: {
        examId: true
      }
    });

    const examIds = testSeriesExams.map(tse => tse.examId);

    return NextResponse.json({ examIds });
  } catch (error) {
    console.error('Error fetching test series exams:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

