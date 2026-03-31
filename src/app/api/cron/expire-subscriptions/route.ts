import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { timingSafeEqual } from 'crypto';

// Timing-safe string comparison to prevent timing attacks
function secureCompare(a: string | undefined, b: string | undefined): boolean {
  if (!a || !b) return false;
  if (a.length !== b.length) return false;
  try {
    return timingSafeEqual(Buffer.from(a, 'utf-8'), Buffer.from(b, 'utf-8'));
  } catch {
    return false;
  }
}

export async function GET(request: Request) {
  // Require secret header to run cron - using timing-safe comparison
  const secret = process.env.CRON_SECRET;
  const provided = request.headers.get('x-cron-secret');
  if (!secret || !provided || !secureCompare(secret, provided)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  try {
    if (process.env.NODE_ENV === 'development') {
      console.log('🔄 Running automatic premium expiry check...');
    }

    const now = new Date();

    // Find all users with expired premium memberships
    const expiredUsers = await prisma.user.findMany({
      where: {
        isPremium: true,
        OR: [
          {
            premiumUntil: {
              lt: now
            }
          },
          {
            premiumUntil: null
          }
        ]
      },
      include: {
        subscriptions: {
          where: {
            status: 'ACTIVE'
          },
          orderBy: {
            endDate: 'desc'
          }
        }
      }
    });

    let processedCount = 0;
    let expiredSubscriptionsCount = 0;

    for (const user of expiredUsers) {
      let shouldExpire = false;

      // Check if premium is expired based on premiumUntil
      if (user.premiumUntil && user.premiumUntil < now) {
        shouldExpire = true;
      }

      // Check active subscriptions for expiry
      for (const subscription of user.subscriptions) {
        if (new Date(subscription.endDate) < now) {
          // Mark subscription as expired
          await prisma.subscription.update({
            where: { id: subscription.id },
            data: { status: 'EXPIRED' }
          });
          expiredSubscriptionsCount++;
          shouldExpire = true;
        }
      }

      // If user should be expired, update their status immediately
      if (shouldExpire) {
        await prisma.user.update({
          where: { id: user.id },
          data: {
            isPremium: false,
            premiumUntil: null
          }
        });

        if (process.env.NODE_ENV === 'development') {
          console.log(`✅ Expired user: ${user.email} (ID: ${user.id})`);
        }
        processedCount++;
      }
    }

    // Also check for any active subscriptions that have expired
    const expiredActiveSubscriptions = await prisma.subscription.findMany({
      where: {
        status: 'ACTIVE',
        endDate: {
          lt: now
        }
      },
      include: {
        user: true
      }
    });

    for (const subscription of expiredActiveSubscriptions) {
      // Mark subscription as expired
      await prisma.subscription.update({
        where: { id: subscription.id },
        data: { status: 'EXPIRED' }
      });

      // Update user premium status
      await prisma.user.update({
        where: { id: subscription.userId },
        data: {
          isPremium: false,
          premiumUntil: null
        }
      });

      if (process.env.NODE_ENV === 'development') {
        console.log(`✅ Expired subscription for user: ${subscription.user.email}`);
      }
      expiredSubscriptionsCount++;
    }

    const summary = {
      timestamp: now.toISOString(),
      expiredUsers: processedCount,
      expiredSubscriptions: expiredSubscriptionsCount,
      totalProcessed: processedCount + expiredActiveSubscriptions.length,
      message: 'Premium expiry check completed successfully'
    };

    if (process.env.NODE_ENV === 'development') {
      console.log('📊 Premium Expiry Summary:', summary);
    }

    return NextResponse.json(summary);

  } catch (error) {
    console.error('❌ Error in premium expiry cron job:', error);
    return NextResponse.json(
      {
        error: 'Internal server error',
        timestamp: new Date().toISOString(),
        message: 'Failed to process premium expiries'
      },
      { status: 500 }
    );
  }
}

// Also handle POST requests for manual triggers
export async function POST(request: Request) {
  return GET(request);
} 
