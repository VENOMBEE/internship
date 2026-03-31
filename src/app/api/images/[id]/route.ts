import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export const runtime = 'nodejs';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    
    // Fetch image from PostgreSQL database
    const image = await prisma.image.findUnique({
      where: { id },
      select: {
        data: true,
        mimeType: true,
        filename: true,
      },
    });

    if (!image) {
      return new NextResponse('Image not found', { status: 404 });
    }

    // Prisma returns BYTEA as Buffer, convert to ArrayBuffer for NextResponse
    const imageBuffer = Buffer.isBuffer(image.data) 
      ? image.data 
      : Buffer.from(image.data as any);

    // Sanitize filename to prevent header injection attacks
    const sanitizedFilename = (image.filename || 'image')
      .replace(/[\r\n]/g, '') // Remove newlines
      .replace(/["\\/]/g, '_') // Replace quotes and slashes
      .replace(/[^\x20-\x7E]/g, '_'); // Keep only printable ASCII
    
    // Return the image with proper content type
    return new NextResponse(imageBuffer, {
      headers: {
        'Content-Type': image.mimeType,
        'Content-Disposition': `inline; filename="${sanitizedFilename}"`,
        'Cache-Control': 'public, max-age=31536000, immutable',
        'Content-Length': imageBuffer.length.toString(),
      },
    });
  } catch (error) {
    console.error('[IMAGE_SERVE] Error fetching image from database:', error);
    return new NextResponse('Failed to serve image', { status: 500 });
  }
}

