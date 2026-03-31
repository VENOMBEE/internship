import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import type { Session } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function PUT(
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

    // Allow admin, owner, and intern to update (but not delete)
    if (!user || (user.role !== 'admin' && user.role !== 'owner' && user.role !== 'intern')) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
    }

    const { id } = await params;
    const body = await request.json();
    const { name, description, categoryId, isFree } = body;

    // Validate required fields
    if (!name || !categoryId) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    // Check if test series exists
    const existingSeries = await prisma.testSeries.findUnique({
      where: { id }
    });

    if (!existingSeries) {
      return NextResponse.json({ error: 'Test series not found' }, { status: 404 });
    }

    // Generate slug from name
    const slug = name.toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .trim();

    // Update test series
    const testSeries = await prisma.testSeries.update({
      where: { id },
      data: {
        name,
        slug,
        description: description || null,
        categoryId,
        isFree: Boolean(isFree),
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
    console.error('Error updating test series:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(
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

    if (!user || (user.role !== 'admin' && user.role !== 'owner')) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
    }

    const { id } = await params;

    // Check if test series exists
    const existingSeries = await prisma.testSeries.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            testSeriesExams: true
          }
        }
      }
    });

    if (!existingSeries) {
      return NextResponse.json({ error: 'Test series not found' }, { status: 404 });
    }

    // Delete all TestSeriesExam relationships first (though cascade should handle this)
    // This ensures clean deletion
    await prisma.testSeriesExam.deleteMany({
      where: { testSeriesId: id }
    });

    // Delete the test series
    // The cascade delete in the schema will handle TestSeriesExam records,
    // but we've already deleted them above for clarity
    await prisma.testSeries.delete({
      where: { id }
    });

    return NextResponse.json({ 
      success: true, 
      message: 'Test series deleted successfully' 
    });
  } catch (error) {
    console.error('Error deleting test series:', error);
    return NextResponse.json({ 
      error: 'Failed to delete test series',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}

