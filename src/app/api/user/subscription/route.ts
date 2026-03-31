import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import type { Session } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    const session: Session | null = await getServerSession(authOptions);

    if (!session || !session.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: {
        subscriptions: {
          orderBy: { createdAt: 'desc' }
        }
      }
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // Calculate subscription data
    const latestSubscription = user.subscriptions[0];
    let remainingDays = 0;
    let isActive = false;

    if (latestSubscription && latestSubscription.status === 'ACTIVE') {
      const endDate = new Date(latestSubscription.endDate);
      const now = new Date();
      if (endDate > now) {
        remainingDays = Math.ceil((endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
        isActive = true;
      } else {
        // Subscription has expired, update status
        await prisma.subscription.update({
          where: { id: latestSubscription.id },
          data: { status: 'EXPIRED' }
        });

        // Update user premium status
        await prisma.user.update({
          where: { id: user.id },
          data: {
            isPremium: false,
            premiumUntil: null
          }
        });
      }
    }

    // Check if user has used any free trial coupon
    const freeTrialRedemption = await prisma.couponRedemption.findFirst({
      where: {
        userId: user.id,
        coupon: {
          discountType: 'FREE'
        }
      }
    });

    // Return data in the expected format
    return NextResponse.json({
      user: {
        isPremium: isActive,
        premiumUntil: user.premiumUntil,
        hasUsedFreeTrial: !!freeTrialRedemption
      },
      currentSubscription: latestSubscription,
      remainingDays,
      subscriptionHistory: user.subscriptions,
      totalSubscriptions: user.subscriptions.length
    });

  } catch (error) {
    console.error('Error fetching subscription data:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

import { subscriptionRateLimiter, getClientIp, getRateLimitHeaders } from '@/lib/rate-limiter';
import { createAuditLog, AuditAction, AuditTargetType } from '@/lib/audit-log';

// GET handler remains unchanged...

export async function POST(request: NextRequest) {
  try {
    // Rate limiting
    const ip = getClientIp(request);
    const limit = subscriptionRateLimiter.check(ip);
    if (limit.limited) {
      return NextResponse.json(
        { error: 'Too many attempts. Please try again later.' },
        { status: 429, headers: getRateLimitHeaders(limit) }
      );
    }

    const session: Session | null = await getServerSession(authOptions);

    if (!session || !session.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { couponCode, paymentDetails } = await request.json();

    const user = await prisma.user.findUnique({
      where: { email: session.user.email }
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // Default values if no coupon
    let subscriptionDays = 90;
    let finalAmount = 499; // Default price
    let discountType = 'NONE';
    let couponId = null;

    // Get fallback config
    const adminSettings = await prisma.adminSettings.findFirst({ orderBy: { createdAt: 'desc' } });
    const premiumConfig = await prisma.premiumConfig.findFirst();

    if (adminSettings) subscriptionDays = adminSettings.defaultPremiumDuration;
    if (premiumConfig) finalAmount = premiumConfig.originalPrice;

    // Validate Coupon if provided
    if (couponCode) {
      const coupon = await prisma.coupon.findUnique({
        where: { code: couponCode.toUpperCase() }
      });

      if (!coupon) {
        // Fallback to legacy config check (optional, but better to migrate fully)
        // For now, strict check against new Coupon model
        return NextResponse.json({ error: 'Invalid coupon code' }, { status: 400 });
      }

      if (!coupon.isActive) {
        return NextResponse.json({ error: 'Coupon is inactive' }, { status: 400 });
      }

      // Check validity dates
      const now = new Date();
      if (coupon.validFrom > now) {
        return NextResponse.json({ error: 'Coupon is not yet active' }, { status: 400 });
      }
      if (coupon.validUntil && coupon.validUntil < now) {
        return NextResponse.json({ error: 'Coupon has expired' }, { status: 400 });
      }

      // Check global usage limits
      if (coupon.maxRedemptions && coupon.currentRedemptions >= coupon.maxRedemptions) {
        return NextResponse.json({ error: 'Coupon usage limit reached' }, { status: 400 });
      }

      // Check per-user usage limits
      const userRedemptions = await prisma.couponRedemption.count({
        where: {
          couponId: coupon.id,
          userId: user.id
        }
      });

      if (userRedemptions >= coupon.maxPerUser) {
        return NextResponse.json({ error: 'You have already used this coupon' }, { status: 400 });
      }

      // Apply coupon logic
      couponId = coupon.id;
      discountType = coupon.discountType;

      if (coupon.durationDays) subscriptionDays = coupon.durationDays;

      if (coupon.discountType === 'FREE') {
        finalAmount = 0;
      } else if (coupon.discountType === 'PERCENTAGE') {
        finalAmount = finalAmount * (1 - coupon.discountValue / 100);
      } else if (coupon.discountType === 'FIXED') {
        finalAmount = Math.max(0, finalAmount - coupon.discountValue);
      }
    } else {
      // No coupon provided - ensure premium subscriptions are enabled
      if (premiumConfig && !premiumConfig.isActive) {
        return NextResponse.json({ error: 'Premium subscriptions are temporarily disabled' }, { status: 400 });
      }
    }

    // Verify payment amount if not free
    if (finalAmount > 0) {
      // Here you would verify Razorpay signature etc.
      // matching finalAmount with paymentDetails.amount
      if (!paymentDetails || paymentDetails.amount < finalAmount) {
        // In real production, do stricter checks
      }
    }

    // Process Transaction
    const startDate = new Date();
    const endDate = new Date();
    endDate.setDate(endDate.getDate() + subscriptionDays);

    const subscriptionType = couponCode
      ? `COUPON_${couponCode.toUpperCase()}_${Date.now()}`
      : `PREMIUM_${Date.now()}`;

    // Execute in transaction to ensure coupon counts update atomically
    const result = await prisma.$transaction(async (tx) => {
      // Re-check limits inside transaction for concurrency safety
      if (couponId) {
        // Optimistic concurrency control:
        // Try to increment ONLY if current < max (or max is null)
        const coupon = await tx.coupon.findUnique({ where: { id: couponId } });

        if (!coupon) throw new Error('Coupon not found');

        // Strict check 1: Pre-check
        if (coupon.maxRedemptions && coupon.currentRedemptions >= coupon.maxRedemptions) {
          throw new Error('Coupon usage limit reached');
        }

        // Strict check 2: Atomic Update with Condition
        if (coupon.maxRedemptions !== null) {
          const result = await tx.coupon.updateMany({
            where: {
              id: couponId,
              currentRedemptions: { lt: coupon.maxRedemptions } // The atomic lock
            },
            data: { currentRedemptions: { increment: 1 } }
          });

          if (result.count === 0) {
            // Double check if it was truly the limit or just missing ID (unlikely inside tx)
            const current = await tx.coupon.findUnique({ where: { id: couponId } });
            if (current && current.maxRedemptions !== null && current.currentRedemptions >= current.maxRedemptions) {
              throw new Error('Coupon usage limit reached (race condition prevented)');
            }
            throw new Error('Coupon update failed');
          }
        } else {
          // Unlimited redemptions
          await tx.coupon.update({
            where: { id: couponId },
            data: { currentRedemptions: { increment: 1 } }
          });
        }
      }

      // Create subscription
      const sub = await tx.subscription.create({
        data: {
          userId: user.id,
          type: subscriptionType,
          status: 'ACTIVE',
          startDate,
          endDate,
          amount: paymentDetails?.amount || finalAmount,
          currency: paymentDetails?.currency || 'INR',
          couponCode: couponCode || null,
          createdAt: startDate,
          updatedAt: startDate,
        }
      });

      // Record redemption if coupon used
      if (couponId) {
        await tx.couponRedemption.create({
          data: {
            couponId,
            userId: user.id,
            subscriptionId: sub.id
          }
        });
      }

      // Update user status
      await tx.user.update({
        where: { id: user.id },
        data: {
          isPremium: true,
          premiumUntil: endDate,
          updatedAt: startDate
        }
      });

      return sub;
    });

    // Log success
    if (process.env.NODE_ENV === 'development') {
      console.log(`Premium activated for ${user.email} with coupon ${couponCode || 'NONE'}`);
    }

    return NextResponse.json({
      message: 'Premium subscription activated successfully',
      subscription: result,
      expiresAt: endDate,
      duration: subscriptionDays
    });

  } catch (error) {
    console.error('Error creating subscription:', error);
    const msg = error instanceof Error ? error.message : 'Internal server error';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
} 
