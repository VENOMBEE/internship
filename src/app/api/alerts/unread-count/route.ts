import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function GET() {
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

    const count = await prisma.alert.count({
      where: {
        isRead: false
      }
    });

    return NextResponse.json({ count });
  } catch (error) {
    console.error('Error fetching unread alerts count:', error);
    return NextResponse.json(
      { error: 'Failed to fetch unread alerts count' },
      { status: 500 }
    );
  }
}

