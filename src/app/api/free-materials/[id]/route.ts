import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // Check authentication and admin/intern role
    const session = await getServerSession(authOptions);
    
    if (!session || !session.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      select: { role: true }
    });

    // Allow admin, owner, and intern to update materials
    if (!user || (user.role !== 'admin' && user.role !== 'owner' && user.role !== 'intern')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;
    const materialId = parseInt(id);

    if (isNaN(materialId)) {
      return NextResponse.json({ error: 'Invalid material ID' }, { status: 400 });
    }

    const body = await request.json();
    const { isActive } = body;

    // Update the material
    const updatedMaterial = await prisma.freeMaterialItem.update({
      where: { id: materialId },
      data: {
        ...(isActive !== undefined && { isActive }),
      },
      include: {
        parent: true,
        children: true,
        exam: true
      }
    });

    return NextResponse.json({ 
      message: 'Material updated successfully',
      material: updatedMaterial 
    });
  } catch (error) {
    console.error('Error updating free material:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // Check authentication and admin role
    const session = await getServerSession(authOptions);
    
    if (!session || !session.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      select: { role: true }
    });

    if (!user || (user.role !== 'admin' && user.role !== 'owner')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;
    const materialId = parseInt(id);

    if (isNaN(materialId)) {
      return NextResponse.json({ error: 'Invalid material ID' }, { status: 400 });
    }

    // Find the material
    const material = await prisma.freeMaterialItem.findUnique({
      where: { id: materialId },
      select: {
        id: true,
        type: true,
        title: true,
        examId: true
      }
    });

    if (!material) {
      return NextResponse.json({ error: 'Material not found' }, { status: 404 });
    }

    // For EXAM_LINK type, just delete the free_material_items record
    // The actual exam in the database is not deleted
    if (material.type === 'EXAM_LINK') {
      await prisma.freeMaterialItem.delete({
        where: { id: materialId }
      });

      return NextResponse.json({ 
        message: 'Test removed from free materials',
        deleted: true 
      });
    }

    // For other types (FOLDER, FILE, LINK), delete from database
    // Cascade delete will handle children automatically (based on schema)
    await prisma.freeMaterialItem.delete({
      where: { id: materialId }
    });

    return NextResponse.json({ 
      message: 'Material deleted successfully',
      deleted: true 
    });
  } catch (error) {
    console.error('Error deleting free material:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}




