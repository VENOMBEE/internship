import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ category: string }> }
) {
  try {
    const { category } = await params;

    // Try to find category by slug first, then by id
    const categoryData = await prisma.examCategory.findFirst({
      where: {
        OR: [
          { slug: category },
          { id: category }
        ]
      },
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        isActive: true,
        showDialog: true
      }
    });

    if (!categoryData) {
      return NextResponse.json({ error: 'Category not found' }, { status: 404 });
    }

    return NextResponse.json({ category: categoryData });
  } catch (error) {
    console.error('Error fetching category:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
