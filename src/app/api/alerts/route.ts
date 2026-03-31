import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function GET(request: Request) {
  try {
    const session = await getServerSession(authOptions);

    if (!session || !session.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const userRole = (session.user as any)?.role;

    // Only admin and owner can see alerts
    if (userRole !== 'admin' && userRole !== 'owner') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type'); // 'signup', 'error', or 'report'

    const where: any = {};
    if (type) {
      where.type = type;
    }

    const alerts = await prisma.alert.findMany({
      where,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            createdAt: true
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      },
      take: 100 // Limit to 100 most recent alerts
    });

    return NextResponse.json({ alerts });
  } catch (error) {
    console.error('Error fetching alerts:', error);
    return NextResponse.json(
      { error: 'Failed to fetch alerts' },
      { status: 500 }
    );
  }
}

// POST - Create a new report
export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);

    if (!session || !session.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Get user from database
    const user = await prisma.user.findUnique({
      where: { email: session.user.email }
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const body = await request.json();
    const { testId, testTitle, questionNumber, category, message, questionData } = body;

    if (!testId || !questionNumber || !category || !message) {
      return NextResponse.json(
        { error: 'testId, questionNumber, category, and message are required' },
        { status: 400 }
      );
    }

    // Create the report alert
    await prisma.alert.create({
      data: {
        type: 'report',
        title: `Question Report: Q${questionNumber}`,
        message: message,
        userId: user.id,
        testId: testId,
        testTitle: testTitle || 'Unknown Test',
        questionNumber: parseInt(questionNumber),
        reportCategory: category,
        questionData: questionData || null
      }
    });

    return NextResponse.json({ success: true, message: 'Report submitted successfully' });
  } catch (error) {
    console.error('Error creating report:', error);
    return NextResponse.json(
      { error: 'Failed to submit report' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await getServerSession(authOptions);

    if (!session || !session.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const userRole = (session.user as any)?.role;

    // Only admin and owner can mark alerts as read
    if (userRole !== 'admin' && userRole !== 'owner') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    // Safely parse request body with error handling
    let body;
    try {
      const text = await request.text();
      if (!text || text.trim() === '') {
        return NextResponse.json(
          { error: 'Request body is required' },
          { status: 400 }
        );
      }
      body = JSON.parse(text);
    } catch (parseError: any) {
      // Handle connection aborted errors gracefully
      if (parseError?.code === 'ECONNRESET' || parseError?.message?.includes('aborted')) {
        console.warn('Request was aborted before completion');
        return NextResponse.json(
          { error: 'Request was cancelled' },
          { status: 499 } // 499 Client Closed Request
        );
      }
      console.error('Error parsing request body:', parseError);
      return NextResponse.json(
        { error: 'Invalid JSON in request body' },
        { status: 400 }
      );
    }

    const { alertId } = body;

    if (!alertId) {
      return NextResponse.json(
        { error: 'Alert ID is required' },
        { status: 400 }
      );
    }

    // Delete the alert instead of marking as read
    await prisma.alert.delete({
      where: { id: alertId }
    });

    return NextResponse.json({ success: true, message: 'Alert deleted' });
  } catch (error: any) {
    // Handle connection aborted errors gracefully
    if (error?.code === 'ECONNRESET' || error?.message?.includes('aborted')) {
      console.warn('Request was aborted before completion');
      return NextResponse.json(
        { error: 'Request was cancelled' },
        { status: 499 } // 499 Client Closed Request
      );
    }

    console.error('Error updating alert:', error);

    // Handle specific Prisma errors
    if (error instanceof Error && (error.message.includes('Record to update not found') || error.message.includes('Record to delete does not exist'))) {
      return NextResponse.json(
        { error: 'Alert not found' },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { error: 'Failed to update alert' },
      { status: 500 }
    );
  }
}

