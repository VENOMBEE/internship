import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { createCouponSchema, updateCouponSchema } from '@/lib/validations/coupon';
import { adminRateLimiter, getClientIp, getRateLimitHeaders } from '@/lib/rate-limiter';
import { createAuditLog, AuditAction, AuditTargetType } from '@/lib/audit-log';

// Helper to check admin permission
async function checkAdmin(req: NextRequest) {
    const session = await getServerSession(authOptions);
    if (!session || !session.user?.email) return null;

    const user = await prisma.user.findUnique({
        where: { email: session.user.email },
        select: { id: true, role: true, email: true }
    });

    if (!user || (user.role !== 'admin' && user.role !== 'owner')) return null;
    return user;
}

// GET /api/admin/coupons - List all coupons
export async function GET(req: NextRequest) {
    try {
        const admin = await checkAdmin(req);
        if (!admin) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
        }

        const { searchParams } = new URL(req.url);
        const activeOnly = searchParams.get('active') === 'true';

        const where = activeOnly ? { isActive: true } : {};

        const coupons = await prisma.coupon.findMany({
            where,
            orderBy: { createdAt: 'desc' },
            include: {
                _count: {
                    select: { redemptions: true }
                }
            }
        });

        return NextResponse.json({ coupons });
    } catch (error) {
        console.error('Error fetching coupons:', error);
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
}

// POST /api/admin/coupons - Create new coupon
export async function POST(req: NextRequest) {
    try {
        // Rate limiting
        const ip = getClientIp(req);
        const limit = adminRateLimiter.check(ip);
        if (limit.limited) {
            return NextResponse.json(
                { error: 'Too many requests' },
                { status: 429, headers: getRateLimitHeaders(limit) }
            );
        }

        const admin = await checkAdmin(req);
        if (!admin) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
        }

        const body = await req.json();
        const validated = createCouponSchema.safeParse(body);

        if (!validated.success) {
            return NextResponse.json(
                { error: 'Validation failed', details: validated.error.flatten() },
                { status: 400 }
            );
        }

        const { code, ...data } = validated.data;

        // Check availability
        const existing = await prisma.coupon.findUnique({
            where: { code }
        });

        if (existing) {
            return NextResponse.json({ error: 'Coupon code already exists' }, { status: 409 });
        }

        const coupon = await prisma.coupon.create({
            data: {
                code,
                ...data,
                createdBy: admin.email
            }
        });

        // Audit log
        await createAuditLog({
            userId: admin.id,
            action: 'COUPON_CREATE',
            targetType: 'COUPON',
            targetId: coupon.id,
            details: { message: `Created coupon ${code}` },
            ipAddress: ip,
            userAgent: req.headers.get('user-agent') || undefined
        });

        return NextResponse.json({ coupon }, { status: 201 });

    } catch (error) {
        console.error('Error creating coupon:', error);
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
}

// PUT /api/admin/coupons - Update coupon
export async function PUT(req: NextRequest) {
    try {
        const admin = await checkAdmin(req);
        if (!admin) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
        }

        const body = await req.json();
        const { id, ...updateData } = body;

        if (!id) {
            return NextResponse.json({ error: 'Coupon ID required' }, { status: 400 });
        }

        // Validate update data
        const validated = updateCouponSchema.safeParse(updateData);
        if (!validated.success) {
            return NextResponse.json(
                { error: 'Validation failed', details: validated.error.flatten() },
                { status: 400 }
            );
        }

        // Don't allow updating code
        if ('code' in validated.data) {
            delete (validated.data as any).code;
        }

        const coupon = await prisma.coupon.update({
            where: { id },
            data: validated.data
        });

        // Audit log
        const ip = getClientIp(req);
        await createAuditLog({
            userId: admin.id,
            action: 'COUPON_UPDATE',
            targetType: 'COUPON',
            targetId: coupon.id,
            details: { message: `Updated coupon ${coupon.code}` },
            ipAddress: ip,
            userAgent: req.headers.get('user-agent') || undefined
        });

        return NextResponse.json({ coupon });

    } catch (error) {
        console.error('Error updating coupon:', error);
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
}

// DELETE /api/admin/coupons - Delete/Deactivate
export async function DELETE(req: NextRequest) {
    try {
        const admin = await checkAdmin(req);
        if (!admin) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
        }

        const { searchParams } = new URL(req.url);
        const id = searchParams.get('id');

        if (!id) {
            return NextResponse.json({ error: 'ID required' }, { status: 400 });
        }

        // Soft delete (deactivate) usually safer, but if truly delete needed:
        // Check if used
        const usedCount = await prisma.couponRedemption.count({
            where: { couponId: id }
        });

        if (usedCount > 0) {
            // Soft delete
            const coupon = await prisma.coupon.update({
                where: { id },
                data: { isActive: false }
            });
            return NextResponse.json({ message: 'Coupon deactivated (cannot delete used coupon)', coupon });
        } else {
            // Hard delete
            await prisma.coupon.delete({
                where: { id }
            });
            return NextResponse.json({ message: 'Coupon deleted' });
        }

    } catch (error) {
        console.error('Error deleting coupon:', error);
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
}
