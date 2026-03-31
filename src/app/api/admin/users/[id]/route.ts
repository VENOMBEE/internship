import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import type { Session } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { validateAdminAccess, logAdminAction } from '@/lib/admin-utils';

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session: Session | null = await getServerSession(authOptions);

    if (!session || !session.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Check if user has admin/owner/intern role
    const adminUser = await prisma.user.findUnique({
      where: { email: session.user.email }
    });

    if (!adminUser || (adminUser.role !== 'admin' && adminUser.role !== 'owner' && adminUser.role !== 'intern')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json();
    const { name, email, phone, city, state, isPremium, role, preferredExams } = body;

    // Prevent interns from assigning roles (only admin and owner can assign roles)
    if (role && adminUser.role === 'intern') {
      return NextResponse.json({ error: 'Interns cannot assign roles' }, { status: 403 });
    }

    // Get current user data to check for premium status changes
    const currentUser = await prisma.user.findUnique({
      where: { id },
      select: { isPremium: true, premiumUntil: true }
    });

    if (!currentUser) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const now = new Date();
    const updateData: Record<string, unknown> = {
      ...(name && { name }),
      ...(email && { email }),
      ...(phone !== undefined && { phone }),
      ...(city !== undefined && { city }),
      ...(state !== undefined && { state }),
      ...(role && { role }),
      ...(preferredExams && { preferredExams: JSON.stringify(preferredExams) }),
      updatedAt: now,
    };

    // Handle premium status changes
    if (isPremium !== undefined && isPremium !== currentUser.isPremium) {
      updateData.isPremium = isPremium;

      if (isPremium) {
        // Get admin settings for default duration
        const adminSettings = await prisma.adminSettings.findFirst({
          orderBy: { createdAt: 'desc' }
        });
        const defaultDuration = adminSettings?.defaultFreeDuration || 90;

        // Admin is granting premium - use admin-configured duration
        const endDate = new Date(now);
        endDate.setDate(endDate.getDate() + defaultDuration);
        updateData.premiumUntil = endDate;

        // Create subscription record for admin grant with unique type
        await prisma.subscription.create({
          data: {
            userId: id,
            type: `ADMIN_GRANTED_${Date.now()}`,
            status: 'ACTIVE',
            startDate: now,
            endDate: endDate,
            amount: 0,
            currency: 'INR',
            couponCode: `ADMIN_GRANT_${defaultDuration}DAYS`,
            createdAt: now,
            updatedAt: now,
          }
        });
      } else {
        // Admin is removing premium
        updateData.premiumUntil = null;

        // Create subscription record for admin removal with unique type
        await prisma.subscription.create({
          data: {
            userId: id,
            type: `ADMIN_REMOVED_${Date.now()}`,
            status: 'EXPIRED',
            startDate: now,
            endDate: now,
            amount: 0,
            currency: 'INR',
            couponCode: 'ADMIN_REMOVE_PREMIUM',
            createdAt: now,
            updatedAt: now,
          }
        });

        // Mark any existing active subscriptions as expired
        await prisma.subscription.updateMany({
          where: {
            userId: id,
            status: 'ACTIVE'
          },
          data: {
            status: 'EXPIRED',
            updatedAt: now
          }
        });
      }
    }

    const updatedUser = await prisma.user.update({
      where: { id },
      data: updateData,
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        city: true,
        state: true,
        isPremium: true,
        role: true,
        preferredExams: true,
        createdAt: true,
        updatedAt: true,
      }
    });

    // Parse preferredExams back to array with error handling
    let parsedPreferredExams: string[] = [];
    try {
      parsedPreferredExams = updatedUser.preferredExams ? JSON.parse(updatedUser.preferredExams) : [];
      if (!Array.isArray(parsedPreferredExams)) {
        parsedPreferredExams = [];
      }
    } catch {
      // Invalid JSON - use empty array and fix the data
      parsedPreferredExams = [];
      try {
        await prisma.user.update({
          where: { id },
          data: { preferredExams: '[]' }
        });
      } catch {
        // Ignore fix errors
      }
    }

    const userWithParsedExams = {
      ...updatedUser,
      preferredExams: parsedPreferredExams
    };

    return NextResponse.json({ user: userWithParsedExams });
  } catch (error) {
    console.error('Error updating user:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // Use admin validation with rate limiting
    const result = await validateAdminAccess(request, { allowedRoles: ['admin', 'owner'] });
    if (result.error) return result.error;
    const { context } = result;

    const { id } = await params;

    // Prevent self-deletion
    if (id === context.adminUser.id) {
      return NextResponse.json({ error: 'Cannot delete your own account' }, { status: 400 });
    }

    // Get user info before deletion for audit log
    const userToDelete = await prisma.user.findUnique({
      where: { id },
      select: { email: true, name: true, role: true }
    });

    if (!userToDelete) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    await prisma.user.delete({
      where: { id }
    });

    // Log the user deletion
    await logAdminAction(context, 'USER_DELETE', 'USER', id, {
      deletedUserEmail: userToDelete.email,
      deletedUserName: userToDelete.name,
      deletedUserRole: userToDelete.role,
    });

    return NextResponse.json({ message: 'User deleted successfully' });
  } catch (error) {
    console.error('Error deleting user:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}