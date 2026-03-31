import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

/**
 * Wrapper function to automatically catch and log errors in API routes
 * Usage: export const GET = withErrorTracking(async (request) => { ... })
 */
export function withErrorTracking(
  handler: (request: Request, context?: any) => Promise<NextResponse>
) {
  return async (request: Request, context?: any): Promise<NextResponse> => {
    try {
      const response = await handler(request, context);

      // If response has error status (> 200), log it
      if (response.status > 200) {
        // Get user info from session if available
        let userId: string | undefined;
        try {
          const session = await getServerSession(authOptions);
          if (session?.user?.email) {
            // Look up user ID from email
            const user = await prisma.user.findUnique({
              where: { email: session.user.email },
              select: { id: true }
            });
            userId = user?.id;
          }
        } catch {
          // Ignore session errors
        }

        // Get error details from response
        let errorDetails: string | undefined;
        try {
          const clonedResponse = response.clone();
          const data = await clonedResponse.json();
          errorDetails = data.error || JSON.stringify(data);
        } catch {
          // If can't parse, use status text
          errorDetails = response.statusText;
        }

        // Log the error asynchronously (don't block the response)
        logErrorAsync(
          response.status,
          new URL(request.url).pathname,
          errorDetails,
          userId,
          request.method
        );
      }

      return response;
    } catch (error) {
      // Catch unhandled errors
      const errorMessage = error instanceof Error ? error.message : String(error);
      const errorStack = error instanceof Error ? error.stack : undefined;

      // Get user info
      let userId: string | undefined;
      try {
        const session = await getServerSession(authOptions);
        if (session?.user?.email) {
          // Look up user ID from email
          const user = await prisma.user.findUnique({
            where: { email: session.user.email },
            select: { id: true }
          });
          userId = user?.id;
        }
      } catch {
        // Ignore session errors
      }

      // Log the error
      logErrorAsync(
        500,
        new URL(request.url).pathname,
        `${errorMessage}${errorStack ? '\n' + errorStack : ''}`,
        userId,
        request.method
      );

      return NextResponse.json(
        { error: 'Internal server error' },
        { status: 500 }
      );
    }
  };
}

// Maximum size for error details (50KB)
const MAX_ERROR_DETAILS_SIZE = 50 * 1024;

function truncateString(str: string | undefined, maxLength: number): string | undefined {
  if (!str) return undefined;
  if (str.length <= maxLength) return str;
  return str.substring(0, maxLength) + '\n\n... [truncated]';
}

/**
 * Asynchronously log errors without blocking the response
 */
async function logErrorAsync(
  errorCode: number,
  errorPath: string,
  errorDetails?: string,
  userId?: string,
  method?: string
) {
  // Run in background - don't await
  Promise.resolve().then(async () => {
    try {
      // Only log errors with status codes above 200
      if (errorCode <= 200) {
        return;
      }

      // Get user email/name for better context
      let userInfo = '';
      if (userId) {
        try {
          const user = await prisma.user.findUnique({
            where: { id: userId },
            select: { email: true, name: true }
          });
          if (user) {
            userInfo = ` (User: ${user.name || user.email})`;
          }
        } catch {
          // Ignore user lookup errors
        }
      }

      // Truncate error details to prevent database issues
      const truncatedErrorDetails = truncateString(errorDetails, MAX_ERROR_DETAILS_SIZE);
      const truncatedErrorPath = truncateString(errorPath, 500);

      // Only track in production if database is available
      // In development, you might want to skip tracking or use a different method
      if (process.env.NODE_ENV === 'production' || process.env.ENABLE_ERROR_TRACKING !== 'false') {
        await prisma.alert.create({
          data: {
            type: 'error',
            title: `Error ${errorCode}${userInfo ? userInfo : ''}`,
            message: `${method || 'Request'} ${errorCode} at ${truncatedErrorPath || errorPath}${userInfo}`,
            errorCode,
            errorPath: `${method || 'GET'} ${truncatedErrorPath || errorPath}`,
            errorDetails: truncatedErrorDetails,
            userId: userId || null,
            isRead: false
          }
        });
      }
    } catch (error) {
      // Don't throw - error tracking should never break the app
      // In production, you might want to send to external error tracking service (Sentry, etc.)
      if (process.env.NODE_ENV === 'production') {
        console.error('Error tracking failed (production):', error);
        // Optionally: Send to external service like Sentry here
      } else {
        console.error('Error tracking failed:', error);
      }
    }
  });
}

