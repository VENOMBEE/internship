import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const itemId = parseInt(id);

    if (isNaN(itemId)) {
      return NextResponse.json({ error: 'Invalid item ID' }, { status: 400 });
    }

    const item = await prisma.currentAffairItem.findUnique({
      where: { id: itemId },
      select: {
        fileData: true,
        mimeType: true,
        originalName: true,
        title: true,
        type: true,
        sourceId: true,
      },
    });

    if (!item) {
      return NextResponse.json({ error: 'Item not found' }, { status: 404 });
    }

    if (item.type !== 'FILE') {
      return NextResponse.json({ error: 'File not available' }, { status: 400 });
    }

    let fileData = item.fileData;
    let mimeType = item.mimeType;
    let originalName = item.originalName;
    let title = item.title;

    if (!fileData && item.sourceId) {
      const source = await prisma.currentAffairItem.findUnique({
        where: { id: item.sourceId },
        select: {
          fileData: true,
          mimeType: true,
          originalName: true,
          title: true,
        },
      });

      if (!source || !source.fileData) {
        return NextResponse.json({ error: 'File not available' }, { status: 400 });
      }

      fileData = source.fileData;
      mimeType = mimeType || source.mimeType;
      originalName = originalName || source.originalName;
      title = title || source.title;
    }

    if (!fileData) {
      return NextResponse.json({ error: 'File not available' }, { status: 400 });
    }

    const buffer = Buffer.from(fileData);

    const isPdf =
      (mimeType && mimeType.toLowerCase().includes('pdf')) ||
      (originalName && originalName.toLowerCase().endsWith('.pdf'));

    // Use the document title from database, fallback to originalName, then 'file'
    // Sanitize the title for use as filename (remove special characters, limit length)
    let displayName = title || originalName || 'file';
    if (title) {
      // Sanitize title: remove/replace characters that might cause issues in filenames
      displayName = title
        .replace(/[<>:"/\\|?*]/g, '_') // Replace invalid filename characters
        .replace(/\s+/g, '_') // Replace spaces with underscores
        .substring(0, 200); // Limit length
    }
    
    // Add .pdf extension if it's a PDF and the displayName doesn't already have it
    if (isPdf && !displayName.toLowerCase().endsWith('.pdf')) {
      displayName += '.pdf';
    }

    // Sanitize filename to prevent header injection attacks
    const sanitizedName = displayName
      .replace(/[\r\n]/g, '') // Remove newlines (header injection)
      .replace(/["\\/]/g, '_') // Replace quotes and slashes
      .replace(/[^\x20-\x7E]/g, '_'); // Keep only printable ASCII

    // RFC 5987 encoding for non-ASCII characters
    const encodedName = encodeURIComponent(displayName);

    return new NextResponse(buffer as any, {
      headers: {
        'Content-Type': isPdf ? 'application/pdf' : mimeType || 'application/octet-stream',
        'Content-Disposition': `inline; filename="${sanitizedName}"; filename*=UTF-8''${encodedName}`,
        'Cache-Control': 'no-store',
        'Content-Length': buffer.length.toString(),
        'X-Frame-Options': 'SAMEORIGIN',
      },
    });
  } catch (error) {
    console.error('Error viewing current affair file:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

