import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import type { Session } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

export async function GET() {
  try {
    const session: Session | null = await getServerSession(authOptions);

    if (!session || !session.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const userRole = session.user.role;
    if (userRole !== 'admin' && userRole !== 'owner' && userRole !== 'intern') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    let users;
    try {
      users = await prisma.user.findMany({
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          createdAt: true,
          updatedAt: true,
          phone: true,
          city: true,
          state: true,
          preferredExams: true,
          isPremium: true,
          premiumUntil: true,
          subscriptions: {
            orderBy: { createdAt: 'desc' },
            take: 1
          }
        }
      });
    } catch (error) {
      console.error('Error fetching users from database:', error);
      return NextResponse.json({ error: 'Database error' }, { status: 500 });
    }

    // Collect users that need their preferredExams fixed
    const usersToFix: Array<{ id: string; preferredExams: string }> = [];

    // Process users with subscription info and remaining days calculation
    const usersWithSubscriptionInfo = users.map((user) => {
      const latestSubscription = user.subscriptions[0] || null;

      let remainingDays = 0;
      try {
        if (user.isPremium && user.premiumUntil) {
          const endDate = new Date(user.premiumUntil);
          const now = new Date();
          if (endDate > now) {
            remainingDays = Math.ceil((endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
          }
        } else if (latestSubscription && latestSubscription.status === 'ACTIVE') {
          const endDate = new Date(latestSubscription.endDate);
          const now = new Date();
          if (endDate > now) {
            remainingDays = Math.ceil((endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
          }
        }
      } catch (error) {
        console.error('Error calculating remaining days for user:', user.id, error);
        remainingDays = 0;
      }

      let preferredExams = [];
      try {
        if (user.preferredExams) {
          // Try to parse as JSON
          const parsed = JSON.parse(user.preferredExams);
          preferredExams = Array.isArray(parsed) ? parsed : [];

          // If parsing succeeded but data is invalid, mark for cleanup
          if (preferredExams.length === 0 && user.preferredExams.trim() !== '[]' && user.preferredExams.trim() !== 'null') {
            // Data might be corrupted, fix it silently
            usersToFix.push({ id: user.id, preferredExams: '[]' });
          }
        }
      } catch (error) {
        // Invalid JSON - try to fix it silently (don't log every time)
        try {
          // If it looks like a comma-separated string, try to convert it
          if (user.preferredExams && typeof user.preferredExams === 'string' && !user.preferredExams.startsWith('[')) {
            const items = user.preferredExams.split(',').map(s => s.trim()).filter(s => s);
            if (items.length > 0) {
              preferredExams = items;
              // Fix the data in database silently
              usersToFix.push({ id: user.id, preferredExams: JSON.stringify(items) });
            } else {
              preferredExams = [];
              // Fix the data in database silently
              usersToFix.push({ id: user.id, preferredExams: '[]' });
            }
          } else {
            preferredExams = [];
            // Fix corrupted data in database silently
            usersToFix.push({ id: user.id, preferredExams: '[]' });
          }
        } catch (fixError) {
          // If we can't fix it, just use empty array (silently)
          preferredExams = [];
        }
      }

      return {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        city: user.city,
        state: user.state,
        role: user.role,
        isPremium: user.isPremium,
        premiumUntil: user.premiumUntil,
        preferredExams,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
        latestSubscription: latestSubscription ? {
          id: latestSubscription.id,
          type: latestSubscription.type,
          status: latestSubscription.status,
          startDate: latestSubscription.startDate,
          endDate: latestSubscription.endDate,
          couponCode: latestSubscription.couponCode,
          amount: latestSubscription.amount
        } : null,
        remainingDays
      };
    });

    // Fix corrupted data in background (don't wait for it)
    if (usersToFix.length > 0) {
      Promise.all(
        usersToFix.map(({ id, preferredExams }) =>
          prisma.user.update({
            where: { id },
            data: { preferredExams }
          }).catch(() => { }) // Ignore update errors
        )
      ).catch(() => { }); // Ignore any errors
    }

    return NextResponse.json({ users: usersWithSubscriptionInfo });

  } catch (error) {
    console.error('Error in admin users API:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    // Authentication check - require admin or owner role
    const session: Session | null = await getServerSession(authOptions);

    if (!session || !session.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const userRole = session.user.role;
    if (userRole !== 'admin' && userRole !== 'owner') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await request.json();

    // Validate input using Zod (reusing userRegistrationSchema but making password optional since admin creates user without password initially or we can generate one)
    // Actually for admin creation, we might want a specific schema. Let's use a subset of registration schema.
    const adminCreateUserSchema = z.object({
      name: z.string().min(2).max(100),
      email: z.string().email(),
      role: z.enum(['user', 'admin', 'intern', 'owner']).optional(),
    });

    const validationResult = adminCreateUserSchema.safeParse(body);

    if (!validationResult.success) {
      return NextResponse.json(
        { error: validationResult.error.errors[0].message },
        { status: 400 }
      );
    }

    const { name, email, role = 'user' } = validationResult.data;

    const user = await prisma.user.create({
      data: {
        name,
        email,
        role
      }
    });

    return NextResponse.json({ user });
  } catch (error) {
    console.error('Error creating user:', error);
    if (error instanceof Error && error.message.includes('Unique constraint')) {
      return NextResponse.json({ error: 'Email already exists' }, { status: 400 });
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
} 
