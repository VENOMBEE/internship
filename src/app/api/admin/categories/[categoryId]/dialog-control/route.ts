import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import type { Session } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ categoryId: string }> }
) {
  try {
    const session: Session | null = await getServerSession(authOptions);

    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const userRole = session.user.role;
    if (userRole !== 'admin' && userRole !== 'owner' && userRole !== 'intern') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { categoryId } = await params;
    const { showDialog } = await request.json();

    if (typeof showDialog !== 'boolean') {
      return NextResponse.json({ error: 'showDialog must be a boolean' }, { status: 400 });
    }

    // Update the category's dialog control setting
    const updatedCategory = await prisma.examCategory.update({
      where: { id: categoryId },
      data: { showDialog },
      select: {
        id: true,
        name: true,
        slug: true,
        showDialog: true,
        isActive: true,
        createdAt: true,
        updatedAt: true
      }
    });

    return NextResponse.json({
      success: true,
      category: updatedCategory
    });
  } catch (error) {
    console.error('Error updating category dialog control:', error);

    if (error instanceof Error && error.message.includes('Record to update not found')) {
      return NextResponse.json({ error: 'Category not found' }, { status: 404 });
    }

    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ categoryId: string }> }
) {
  try {
    // Allow public read access to check dialog setting (no auth required for GET)
    const { categoryId } = await params;

    // Get the category's dialog control setting
    const category = await prisma.examCategory.findUnique({
      where: { id: categoryId },
      select: {
        id: true,
        name: true,
        slug: true,
        showDialog: true,
        isActive: true
      }
    });

    if (!category) {
      return NextResponse.json({ error: 'Category not found' }, { status: 404 });
    }

    return NextResponse.json({ category });
  } catch (error) {
    console.error('Error fetching category dialog control:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
