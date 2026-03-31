import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';

// Match free-materials API config (for uploads)
export const maxDuration = 60;
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const parentId = searchParams.get('parentId');

    const where: any = {};

    if (parentId) {
      where.parentId = parseInt(parentId);
    } else {
      where.parentId = null;
    }

    // Using any-cast here because the generated Prisma client in this environment
    // doesn't yet expose currentAffairItem on its type, even though the model
    // exists in the schema. At runtime this delegate is available.
    const items = await (prisma as any).currentAffairItem.findMany({
      where,
      include: {
        parent: true,
        children: {
          orderBy: {
            title: 'asc',
          },
        },
        source: true,
      },
      orderBy: {
        title: 'asc',
      },
    });

    return NextResponse.json({ items });
  } catch (error) {
    console.error('Error fetching current affairs:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session || !session.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      select: { role: true },
    });

    // Allow admin, owner, and intern to create/update current affairs
    if (!user || (user.role !== 'admin' && user.role !== 'owner' && user.role !== 'intern')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const contentType = request.headers.get('content-type') || '';

    let type: string;
    let title: string;
    let description: string | null = null;
    let url: string | null = null;
    let parentId: number | null = null;
    let sourceId: number | null = null;
    let fileData: Buffer | null = null;
    let mimeType: string | null = null;
    let originalName: string | null = null;

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();

      type = formData.get('type') as string;
      title = formData.get('title') as string;
      description = (formData.get('description') as string) || null;
      url = (formData.get('url') as string) || null;
      const parentIdStr = formData.get('parentId') as string;
      parentId = parentIdStr ? parseInt(parentIdStr) : null;
      const sourceIdStr = formData.get('sourceId') as string;
      sourceId = sourceIdStr ? parseInt(sourceIdStr) : null;

      const file = formData.get('file') as File | null;
      if (file) {
        const bytes = await file.arrayBuffer();
        const buffer = Buffer.from(bytes);
        mimeType = file.type;
        originalName = file.name;
        fileData = buffer;
      }
    } else {
      const body = await request.json();
      type = body.type;
      title = body.title;
      description = body.description || null;
      url = body.url || null;
      parentId = body.parentId ? parseInt(body.parentId) : null;
      sourceId = body.sourceId ? parseInt(body.sourceId) : null;
    }

    if (!type || !title) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const item = await (prisma as any).currentAffairItem.create({
      data: {
        type,
        title,
        description,
        url,
        parentId,
        sourceId,
        fileData,
        mimeType,
        originalName,
      },
      include: {
        parent: true,
        children: true,
        source: true,
      },
    });

    return NextResponse.json({ item }, { status: 201 });
  } catch (error) {
    console.error('Error creating current affair item:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}


