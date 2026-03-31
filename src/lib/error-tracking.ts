// Maximum size for error details (50KB)
const MAX_ERROR_DETAILS_SIZE = 50 * 1024;

function truncateString(str: string | undefined, maxLength: number): string | undefined {
  if (!str) return undefined;
  if (str.length <= maxLength) return str;
  return str.substring(0, maxLength) + '\n\n... [truncated]';
}

/**
 * Utility function to log errors and create alerts
 * Call this from API routes when errors occur (status codes > 200)
 */
export async function logError(
  errorCode: number,
  errorPath: string,
  errorDetails?: string,
  userId?: string
) {
  try {
    // Only log errors with status codes above 200
    if (errorCode <= 200) {
      return;
    }

    // Truncate error details to prevent large payloads
    const truncatedErrorDetails = truncateString(errorDetails, MAX_ERROR_DETAILS_SIZE);
    const truncatedErrorPath = truncateString(errorPath, 500);

    const response = await fetch(`${process.env.NEXTAUTH_URL || 'http://localhost:3000'}/api/alerts/create`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        type: 'error',
        title: `Error ${errorCode}`,
        message: `An error occurred: ${errorCode} at ${truncatedErrorPath || errorPath}`,
        errorCode,
        errorPath: truncatedErrorPath || errorPath,
        errorDetails: truncatedErrorDetails,
        userId: userId || null,
      }),
    });

    if (!response.ok) {
      console.error('Failed to create error alert:', await response.text());
    }
  } catch (error) {
    // Don't throw - error tracking should never break the app
    console.error('Error tracking failed:', error);
  }
}

