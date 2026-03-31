import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

// Increase body size limit for this route (though we truncate anyway)
export const maxDuration = 30;
export const dynamic = 'force-dynamic';

// Maximum size for error details (50KB)
const MAX_ERROR_DETAILS_SIZE = 50 * 1024; // 50KB

function truncateString(str: string | null | undefined, maxLength: number): string | null {
  if (!str) return null;
  if (str.length <= maxLength) return str;
  return str.substring(0, maxLength) + '\n\n... [truncated]';
}

export async function POST(request: Request) {
  try {
    // Safely parse request body with size checking
    let body;
    try {
      const text = await request.text();

      // Check if body is too large (warn but don't fail)
      if (text.length > 10 * 1024 * 1024) { // 10MB
        console.warn(`Alert request body is very large: ${(text.length / 1024 / 1024).toFixed(2)}MB`);
      }

      body = JSON.parse(text);
    } catch (parseError: any) {
      // Handle JSON parsing errors
      if (parseError?.message?.includes('Unterminated string') || parseError?.message?.includes('Unexpected end')) {
        console.error('Request body too large or malformed JSON. Attempting to create alert with limited data.');
        // Try to create a basic alert with minimal info
        return NextResponse.json(
          {
            error: 'Request body too large. Error details were truncated.',
            alert: null
          },
          { status: 413 } // Payload Too Large
        );
      }
      throw parseError;
    }

    const { type, title, message, userId, errorCode, errorPath, errorDetails } = body;

    if (!type || !title || !message) {
      return NextResponse.json(
        { error: 'Type, title, and message are required' },
        { status: 400 }
      );
    }

    // If userId not provided, try to get it from session
    let finalUserId: string | null = userId || null;
    if (!finalUserId) {
      try {
        const session = await getServerSession(authOptions);
        if (session?.user?.email) {
          const user = await prisma.user.findUnique({
            where: { email: session.user.email },
            select: { id: true }
          });
          finalUserId = user?.id || null;
        }
      } catch {
        // Ignore session errors - continue without userId
      }
    }

    // Truncate error details to prevent database issues
    const truncatedErrorDetails = truncateString(errorDetails, MAX_ERROR_DETAILS_SIZE);
    const truncatedErrorPath = truncateString(errorPath, 500); // Limit path to 500 chars
    const truncatedMessage = truncateString(message, 1000); // Limit message to 1000 chars
    const truncatedTitle = truncateString(title, 200); // Limit title to 200 chars

    // Deduplication: Check if a similar error alert was created in the last 10 minutes
    // This prevents spam from the same error happening repeatedly
    if (type === 'error' && errorCode != null && truncatedErrorPath) {
      const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);

      const existingAlert = await prisma.alert.findFirst({
        where: {
          type: 'error',
          errorCode: errorCode,
          errorPath: truncatedErrorPath,
          createdAt: {
            gte: tenMinutesAgo
          },
          isRead: false // Only check unread alerts
        },
        orderBy: {
          createdAt: 'desc'
        }
      });

      if (existingAlert) {
        // Similar error already exists, return the existing one instead of creating duplicate
        return NextResponse.json({
          alert: existingAlert,
          duplicate: true,
          message: 'Similar error alert already exists (within last 10 minutes)'
        }, { status: 200 }); // 200 instead of 201 since we're not creating a new one
      }
    }

    const alert = await prisma.alert.create({
      data: {
        type,
        title: truncatedTitle || title,
        message: truncatedMessage || message,
        userId: finalUserId,
        errorCode: errorCode != null ? errorCode : null,
        errorPath: truncatedErrorPath,
        errorDetails: truncatedErrorDetails,
        isRead: false
      }
    });

    return NextResponse.json({ alert }, { status: 201 });
  } catch (error) {
    console.error('Error creating alert:', error);
    return NextResponse.json(
      { error: 'Failed to create alert' },
      { status: 500 }
    );
  }
}

