import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import type { Session } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function POST(request: NextRequest) {
  try {
    // Authentication check - require admin or owner role
    const session: Session | null = await getServerSession(authOptions);

    if (!session || !session.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Check if user has admin/owner role
    const adminUser = await prisma.user.findUnique({
      where: { email: session.user.email },
      select: { role: true }
    });

    if (!adminUser || (adminUser.role !== 'admin' && adminUser.role !== 'owner')) {
      return NextResponse.json({ error: 'Forbidden - Only admins can upgrade users to premium' }, { status: 403 });
    }

    const { userEmail, couponUsed, amountPaid } = await request.json();

    if (!userEmail) {
      return NextResponse.json({ error: 'User email is required' }, { status: 400 });
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(userEmail)) {
      return NextResponse.json({ error: 'Invalid email format' }, { status: 400 });
    }

    // Calculate premium end date (365 days from now)
    const premiumUntil = new Date();
    premiumUntil.setDate(premiumUntil.getDate() + 365);

    // Update user to premium
    const updatedUser = await prisma.user.update({
      where: {
        email: userEmail
      },
      data: {
        isPremium: true,
        premiumUntil: premiumUntil,
        updatedAt: new Date()
      }
    });

    // Create subscription record for tracking
    await prisma.subscription.create({
      data: {
        userId: updatedUser.id,
        type: `ADMIN_UPGRADE_${Date.now()}`,
        status: 'ACTIVE',
        startDate: new Date(),
        endDate: premiumUntil,
        amount: amountPaid || 0,
        currency: 'INR',
        couponCode: couponUsed || null,
        createdAt: new Date(),
        updatedAt: new Date(),
      }
    });

    // Log in production-safe way (no sensitive amounts)
    if (process.env.NODE_ENV === 'development') {
      console.log(`Premium upgrade completed for user: ${userEmail} by admin: ${session.user.email}`);
    }

    return NextResponse.json({
      message: 'Premium upgrade successful',
      user: {
        id: updatedUser.id,
        email: updatedUser.email,
        isPremium: updatedUser.isPremium,
        premiumUntil: updatedUser.premiumUntil
      }
    });

  } catch (error) {
    console.error('Error upgrading to premium:', error);

    if (error instanceof Error && error.message.includes('Record to update not found')) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
