/**
 * Client-side error tracking
 * Tracks errors that occur in the browser and sends them to the server
 */

export function initClientErrorTracking() {
  if (typeof window === 'undefined') return;

  // Track unhandled errors
  window.addEventListener('error', (event) => {
    trackClientError({
      message: event.message,
      source: event.filename,
      line: event.lineno,
      col: event.colno,
      stack: event.error?.stack,
      type: 'error'
    });
  });

  // Track unhandled promise rejections
  window.addEventListener('unhandledrejection', (event) => {
    trackClientError({
      message: event.reason?.message || String(event.reason),
      stack: event.reason?.stack,
      type: 'unhandledrejection'
    });
  });

  // Track API call errors
  const originalFetch = window.fetch;
  window.fetch = async function (...args) {
    try {
      const response = await originalFetch.apply(this, args);

      // If response has error status, track it
      if (response.status > 200 && response.status !== 401 && response.status !== 403) {
        // Don't track auth errors as they're expected
        const url = typeof args[0] === 'string' ? args[0] : (args[0] instanceof URL ? args[0].href : (args[0] as Request).url);
        const method = typeof args[0] === 'string' ? 'GET' : (args[0] instanceof URL ? 'GET' : ((args[0] as Request).method || 'GET'));

        let errorDetails: string | undefined;
        try {
          const cloned = response.clone();
          const data = await cloned.json();
          errorDetails = data.error || JSON.stringify(data);
        } catch {
          errorDetails = response.statusText;
        }

        trackClientError({
          message: `API Error ${response.status}`,
          source: url,
          errorCode: response.status,
          errorDetails,
          method,
          type: 'api_error'
        });
      }

      return response;
    } catch (error) {
      // Track fetch errors
      trackClientError({
        message: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
        type: 'fetch_error'
      });
      throw error;
    }
  };
}

async function trackClientError(errorInfo: {
  message: string;
  source?: string;
  line?: number;
  col?: number;
  stack?: string;
  errorCode?: number;
  errorDetails?: string;
  method?: string;
  type: string;
}) {
  try {
    // Get current user ID from session if available
    // This is a simple approach - you might want to get it from a context or store
    let userId: string | undefined;
    try {
      // Try to get user info from localStorage or cookies
      const sessionData = localStorage.getItem('next-auth.session-token') ||
        document.cookie.split('; ').find(row => row.startsWith('next-auth.session-token'));
      // Note: In production, you'd want to get userId from your auth system
      // For now, we'll send the error without userId and let the server try to identify it
    } catch {
      // Ignore
    }

    // Maximum size for error details (50KB)
    const MAX_ERROR_DETAILS_SIZE = 50 * 1024;

    function truncateString(str: string | undefined, maxLength: number): string | undefined {
      if (!str) return undefined;
      if (str.length <= maxLength) return str;
      return str.substring(0, maxLength) + '\n\n... [truncated]';
    }

    const errorPath = errorInfo.source || window.location.pathname;
    const errorMessage = `${errorInfo.type}: ${errorInfo.message}`;
    const fullDetails = [
      errorInfo.stack,
      errorInfo.errorDetails,
      errorInfo.source ? `File: ${errorInfo.source}:${errorInfo.line}:${errorInfo.col}` : null
    ].filter(Boolean).join('\n');

    // Truncate error details to prevent large payloads
    const truncatedErrorDetails = truncateString(fullDetails, MAX_ERROR_DETAILS_SIZE);
    const truncatedErrorPath = truncateString(errorPath, 500);
    const truncatedMessage = truncateString(errorMessage, 1000);

    await fetch('/api/alerts/create', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        type: 'error',
        title: `Client Error: ${errorInfo.errorCode || errorInfo.message.substring(0, 50)}`,
        message: truncatedMessage || errorMessage,
        errorCode: errorInfo.errorCode || 0, // 0 indicates client-side error
        errorPath: `${errorInfo.method || 'CLIENT'} ${truncatedErrorPath || errorPath}`,
        errorDetails: truncatedErrorDetails,
        userId: userId || null,
      }),
    });
  } catch (error) {
    // Silently fail - don't break the app
    console.error('Failed to track client error:', error);
  }
}

