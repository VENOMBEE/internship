
import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { subscriptionRateLimiter, getClientIp, getRateLimitHeaders } from '@/lib/rate-limiter';

export async function POST(req: NextRequest) {
    try {
        // Rate Limit (Public endpoint needs protection)
        const ip = getClientIp(req);
        const limit = subscriptionRateLimiter.check(ip);
        if (limit.limited) {
            return NextResponse.json(
                { error: 'Too many attempts. Please try again later.' },
                { status: 429, headers: getRateLimitHeaders(limit) }
            );
        }

        const { code } = await req.json();

        if (!code || code.trim().length < 3) {
            return NextResponse.json({ valid: false, error: 'Invalid code format' }, { status: 400 });
        }

        const coupon = await prisma.coupon.findUnique({
            where: { code: code.toUpperCase() }
        });

        if (!coupon) {
            return NextResponse.json({ valid: false, error: 'Invalid coupon code' }, { status: 400 });
        }

        if (!coupon.isActive) {
            return NextResponse.json({ valid: false, error: 'Coupon is inactive' }, { status: 400 });
        }

        const now = new Date();
        if (coupon.validFrom > now) {
            return NextResponse.json({ valid: false, error: 'Coupon is not yet active' }, { status: 400 });
        }
        if (coupon.validUntil && coupon.validUntil < now) {
            return NextResponse.json({ valid: false, error: 'Coupon has expired' }, { status: 400 });
        }

        if (coupon.maxRedemptions && coupon.currentRedemptions >= coupon.maxRedemptions) {
            return NextResponse.json({ valid: false, error: 'Coupon usage limit reached' }, { status: 400 });
        }

        // Check user specific limits if logged in
        const session = await getServerSession(authOptions);
        if (session?.user?.email) {
            const user = await prisma.user.findUnique({ where: { email: session.user.email } });
            if (user) {
                const usedCount = await prisma.couponRedemption.count({
                    where: {
                        couponId: coupon.id,
                        userId: user.id
                    }
                });
                if (usedCount >= coupon.maxPerUser) {
                    return NextResponse.json({ valid: false, error: 'You have already used this coupon' }, { status: 400 });
                }
            }
        }

        return NextResponse.json({
            valid: true,
            coupon: {
                code: coupon.code,
                discountType: coupon.discountType,
                discountValue: coupon.discountValue,
                description: coupon.description
            }
        });

    } catch (error) {
        console.error('Validation error:', error);
        return NextResponse.json({ valid: false, error: 'Internal server error' }, { status: 500 });
    }
}
