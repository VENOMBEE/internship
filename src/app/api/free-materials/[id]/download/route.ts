import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const materialId = parseInt(id);

    if (isNaN(materialId)) {
      return NextResponse.json({ error: 'Invalid material ID' }, { status: 400 });
    }

    const material = await prisma.freeMaterialItem.findUnique({
      where: { id: materialId },
      select: {
        fileData: true,
        mimeType: true,
        originalName: true,
        title: true,
        type: true,
        sourceId: true,
      },
    });

    if (!material) {
      return NextResponse.json({ error: 'Material not found' }, { status: 404 });
    }

    if (material.type !== 'FILE') {
      return NextResponse.json({ error: 'File not available' }, { status: 400 });
    }

    let fileData = material.fileData;
    let mimeType = material.mimeType;
    let originalName = material.originalName;
    let title = material.title;

    // If this is a linked material without its own fileData, use the source file
    if (!fileData && material.sourceId) {
      const source = await prisma.freeMaterialItem.findUnique({
        where: { id: material.sourceId },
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
    let displayName: string;
    
    if (title && title.trim() && title.toLowerCase() !== 'view') {
      // Use title from database, sanitize it
      displayName = title
        .trim()
        .replace(/[<>:"/\\|?*]/g, '_') // Replace invalid filename characters
        .replace(/\s+/g, ' ') // Keep spaces but normalize them
        .substring(0, 200); // Limit length
    } else if (originalName && originalName.toLowerCase() !== 'view' && originalName.toLowerCase() !== 'view.pdf') {
      // Use originalName if title is not available or is "view"
      displayName = originalName;
    } else {
      // Last resort fallback
      displayName = 'document';
    }
    
    // Add .pdf extension if it's a PDF and the displayName doesn't already have it
    if (isPdf && !displayName.toLowerCase().endsWith('.pdf')) {
      displayName += '.pdf';
    }

    // Sanitize filename to prevent header injection attacks
    // Remove any characters that could be used for injection
    const sanitizedName = displayName
      .replace(/[\r\n]/g, '') // Remove newlines (header injection)
      .replace(/["\\/]/g, '_') // Replace quotes and slashes
      .replace(/[^\x20-\x7E]/g, '_'); // Keep only printable ASCII

    // RFC 5987 encoding for non-ASCII characters
    const encodedName = encodeURIComponent(displayName);

    return new NextResponse(buffer as any, {
      headers: {
        'Content-Type': isPdf ? 'application/pdf' : mimeType || 'application/octet-stream',
        'Content-Disposition': `attachment; filename="${sanitizedName}"; filename*=UTF-8''${encodedName}`,
        'Cache-Control': 'no-store',
        'Content-Length': buffer.length.toString(),
      },
    });
  } catch (error) {
    console.error('Error downloading file:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}










