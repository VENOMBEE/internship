/**
 * Production-ready in-memory rate limiter with automatic cleanup
 * For high-scale production, consider using Redis-based rate limiting:
 * npm install @upstash/ratelimit @upstash/redis
 */

interface RateLimitRecord {
  count: number;
  resetTime: number;
  firstAttempt: number;
}

interface RateLimiterConfig {
  windowMs: number;      // Time window in milliseconds
  maxRequests: number;   // Max requests per window
  name: string;          // Identifier for this limiter
}

class RateLimiter {
  private attempts: Map<string, RateLimitRecord> = new Map();
  private config: RateLimiterConfig;
  private cleanupInterval: NodeJS.Timeout | null = null;

  constructor(config: RateLimiterConfig) {
    this.config = config;
    this.startCleanup();
  }

  /**
   * Check if the key is rate limited
   * @returns { limited: boolean, remaining: number, resetIn: number }
   */
  check(key: string): { limited: boolean; remaining: number; resetIn: number } {
    const now = Date.now();
    const record = this.attempts.get(key);

    // No existing record - first request
    if (!record || now > record.resetTime) {
      this.attempts.set(key, {
        count: 1,
        resetTime: now + this.config.windowMs,
        firstAttempt: now,
      });
      return {
        limited: false,
        remaining: this.config.maxRequests - 1,
        resetIn: this.config.windowMs,
      };
    }

    // Check if limit exceeded
    if (record.count >= this.config.maxRequests) {
      return {
        limited: true,
        remaining: 0,
        resetIn: record.resetTime - now,
      };
    }

    // Increment count
    record.count++;
    return {
      limited: false,
      remaining: this.config.maxRequests - record.count,
      resetIn: record.resetTime - now,
    };
  }

  /**
   * Reset rate limit for a key (useful after successful actions)
   */
  reset(key: string): void {
    this.attempts.delete(key);
  }

  /**
   * Get current count for a key
   */
  getCount(key: string): number {
    const record = this.attempts.get(key);
    if (!record || Date.now() > record.resetTime) return 0;
    return record.count;
  }

  /**
   * Cleanup expired entries to prevent memory leaks
   */
  private cleanup(): void {
    const now = Date.now();
    let cleaned = 0;
    for (const [key, record] of this.attempts.entries()) {
      if (now > record.resetTime) {
        this.attempts.delete(key);
        cleaned++;
      }
    }
    if (cleaned > 0 && process.env.NODE_ENV === 'development') {
      console.log(`[RateLimiter:${this.config.name}] Cleaned ${cleaned} expired entries`);
    }
  }

  /**
   * Start automatic cleanup interval
   */
  private startCleanup(): void {
    // Cleanup every 5 minutes
    this.cleanupInterval = setInterval(() => this.cleanup(), 5 * 60 * 1000);
    // Ensure cleanup doesn't prevent process exit
    if (this.cleanupInterval.unref) {
      this.cleanupInterval.unref();
    }
  }

  /**
   * Stop cleanup (for testing or shutdown)
   */
  stopCleanup(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
  }

  /**
   * Get stats for monitoring
   */
  getStats(): { activeKeys: number; name: string } {
    return {
      activeKeys: this.attempts.size,
      name: this.config.name,
    };
  }
}

// ============================================
// Pre-configured rate limiters for different use cases
// ============================================

// Authentication rate limiters
export const authRateLimiter = new RateLimiter({
  name: 'auth',
  windowMs: 15 * 60 * 1000, // 15 minutes
  maxRequests: 5,           // 5 login attempts per 15 minutes
});

export const registrationRateLimiter = new RateLimiter({
  name: 'registration',
  windowMs: 60 * 60 * 1000, // 1 hour
  maxRequests: 5,           // 5 registrations per hour per IP
});

export const passwordResetRateLimiter = new RateLimiter({
  name: 'password-reset',
  windowMs: 15 * 60 * 1000, // 15 minutes
  maxRequests: 3,           // 3 password reset attempts per 15 minutes
});

// API rate limiters
export const apiMutationRateLimiter = new RateLimiter({
  name: 'api-mutation',
  windowMs: 60 * 1000,      // 1 minute
  maxRequests: 30,          // 30 mutations per minute
});

export const contactRateLimiter = new RateLimiter({
  name: 'contact',
  windowMs: 60 * 60 * 1000, // 1 hour
  maxRequests: 5,           // 5 contact messages per hour
});

export const testAttemptRateLimiter = new RateLimiter({
  name: 'test-attempt',
  windowMs: 60 * 1000,      // 1 minute
  maxRequests: 10,          // 10 test actions per minute
});

export const bookmarkRateLimiter = new RateLimiter({
  name: 'bookmark',
  windowMs: 60 * 1000,      // 1 minute
  maxRequests: 30,          // 30 bookmark actions per minute
});

export const adminRateLimiter = new RateLimiter({
  name: 'admin',
  windowMs: 60 * 1000,      // 1 minute
  maxRequests: 60,          // 60 admin actions per minute
});

export const subscriptionRateLimiter = new RateLimiter({
  name: 'subscription',
  windowMs: 60 * 60 * 1000, // 1 hour
  maxRequests: 5,           // 5 attempts per hour
});

// ============================================
// Helper functions
// ============================================

/**
 * Extract client IP from request headers
 */
export function getClientIP(request: Request): string {
  const forwardedFor = request.headers.get('x-forwarded-for');
  if (forwardedFor) {
    return forwardedFor.split(',')[0].trim();
  }
  const realIP = request.headers.get('x-real-ip');
  if (realIP) {
    return realIP;
  }
  return 'unknown';
}

// Alias for backward compatibility
export const getClientIp = getClientIP;

/**
 * Create rate limit response headers
 */
export function rateLimitHeaders(remaining: number, resetIn: number): Record<string, string> {
  return {
    'X-RateLimit-Remaining': remaining.toString(),
    'X-RateLimit-Reset': Math.ceil(Date.now() / 1000 + resetIn / 1000).toString(),
    'Retry-After': Math.ceil(resetIn / 1000).toString(),
  };
}

/**
 * Get rate limit headers from check result
 */
export function getRateLimitHeaders(result: { remaining: number; resetIn: number }): Record<string, string> {
  return rateLimitHeaders(result.remaining, result.resetIn);
}

// Export the class for custom rate limiters
export { RateLimiter };
export type { RateLimiterConfig };
