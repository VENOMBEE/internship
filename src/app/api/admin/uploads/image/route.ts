import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import type { Session } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { randomUUID } from 'crypto';

export const runtime = 'nodejs';

// Maximum file size: 5MB
const MAX_FILE_SIZE = 5 * 1024 * 1024;

// Magic bytes (file signatures) for allowed image types
const MAGIC_BYTES: Record<string, number[][]> = {
  'image/png': [[0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]],
  'image/jpeg': [[0xFF, 0xD8, 0xFF]],
  'image/jpg': [[0xFF, 0xD8, 0xFF]],
  'image/webp': [[0x52, 0x49, 0x46, 0x46]], // RIFF header, followed by WEBP
};

/**
 * Validates file content matches claimed MIME type using magic bytes
 */
function validateMagicBytes(buffer: Buffer, mimeType: string): boolean {
  const signatures = MAGIC_BYTES[mimeType];
  if (!signatures) return false;

  for (const signature of signatures) {
    let matches = true;
    for (let i = 0; i < signature.length; i++) {
      if (buffer[i] !== signature[i]) {
        matches = false;
        break;
      }
    }
    if (matches) {
      // Additional check for WebP: bytes 8-11 should be 'WEBP'
      if (mimeType === 'image/webp') {
        const webpSignature = [0x57, 0x45, 0x42, 0x50]; // 'WEBP'
        for (let i = 0; i < 4; i++) {
          if (buffer[i + 8] !== webpSignature[i]) return false;
        }
      }
      return true;
    }
  }
  return false;
}

export async function POST(request: NextRequest) {
  try {
    const session: Session | null = await getServerSession(authOptions);
    if (!session || !session.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Verify admin/owner/intern role
    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      select: { role: true }
    });

    if (!user || (user.role !== 'admin' && user.role !== 'owner' && user.role !== 'intern')) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
    }

    const form = await request.formData();
    const file = form.get('file') as File | null;
    if (!file) {
      return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
    }

    // Check file size limit
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json({
        error: `File too large. Maximum size is ${MAX_FILE_SIZE / (1024 * 1024)}MB`
      }, { status: 400 });
    }

    // Only allow images (MIME type check)
    const allowed = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
    if (!allowed.includes(file.type)) {
      return NextResponse.json({ error: 'Unsupported file type' }, { status: 400 });
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    // Validate magic bytes to prevent disguised malicious files
    if (!validateMagicBytes(buffer, file.type)) {
      return NextResponse.json({
        error: 'Invalid file content. File does not match claimed type.'
      }, { status: 400 });
    }

    // Store image in PostgreSQL database
    const image = await prisma.image.create({
      data: {
        id: randomUUID(),
        data: buffer, // BYTEA field stores binary data
        mimeType: file.type,
        filename: file.name,
        size: file.size,
      },
    });

    // Return the image ID - frontend will use /api/images/[id] to fetch
    const url = `/api/images/${image.id}`;
    return NextResponse.json({ success: true, url, imageId: image.id });
  } catch (err) {
    console.error('[IMAGE_UPLOAD] Error:', err);
    return NextResponse.json({ error: 'Failed to upload image' }, { status: 500 });
  }
}


