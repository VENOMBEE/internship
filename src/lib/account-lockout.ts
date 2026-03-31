/**
 * Account Lockout System
 * Prevents brute-force attacks by temporarily locking accounts after failed attempts
 */

import { prisma } from './prisma';

// Configuration
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_DURATION_MINUTES = 15;
const ATTEMPT_WINDOW_MINUTES = 15;

interface LoginAttemptResult {
  isLocked: boolean;
  remainingAttempts: number;
  lockedUntil: Date | null;
  shouldBlock: boolean;
}

/**
 * Record a login attempt and check if the account should be locked
 */
export async function recordLoginAttempt(
  email: string,
  ipAddress: string | null,
  success: boolean
): Promise<LoginAttemptResult> {
  const normalizedEmail = email.toLowerCase().trim();
  const now = new Date();
  const windowStart = new Date(now.getTime() - ATTEMPT_WINDOW_MINUTES * 60 * 1000);

  try {
    // Check existing login attempt record
    let loginAttempt = await prisma.loginAttempt.findUnique({
      where: { email: normalizedEmail },
    });

    // Check if currently locked
    if (loginAttempt?.lockedUntil && loginAttempt.lockedUntil > now) {
      return {
        isLocked: true,
        remainingAttempts: 0,
        lockedUntil: loginAttempt.lockedUntil,
        shouldBlock: true,
      };
    }

    // Reset if outside window or previously locked but now unlocked
    const shouldReset = !loginAttempt ||
      loginAttempt.updatedAt < windowStart ||
      (loginAttempt.lockedUntil && loginAttempt.lockedUntil <= now);

    if (success) {
      // Successful login - reset attempts
      await prisma.loginAttempt.upsert({
        where: { email: normalizedEmail },
        update: {
          failureCount: 0,
          ipAddress,
          success: true,
          lockedUntil: null,
        },
        create: {
          email: normalizedEmail,
          failureCount: 0,
          ipAddress,
          success: true,
        },
      });

      return {
        isLocked: false,
        remainingAttempts: MAX_FAILED_ATTEMPTS,
        lockedUntil: null,
        shouldBlock: false,
      };
    }

    // Failed login attempt
    const newFailureCount = shouldReset ? 1 : (loginAttempt?.failureCount || 0) + 1;
    const isNowLocked = newFailureCount >= MAX_FAILED_ATTEMPTS;
    const newLockedUntil = isNowLocked
      ? new Date(now.getTime() + LOCKOUT_DURATION_MINUTES * 60 * 1000)
      : null;

    await prisma.loginAttempt.upsert({
      where: { email: normalizedEmail },
      update: {
        failureCount: newFailureCount,
        ipAddress,
        success: false,
        lockedUntil: newLockedUntil,
      },
      create: {
        email: normalizedEmail,
        failureCount: newFailureCount,
        ipAddress,
        success: false,
        lockedUntil: newLockedUntil,
      },
    });

    return {
      isLocked: isNowLocked,
      remainingAttempts: Math.max(0, MAX_FAILED_ATTEMPTS - newFailureCount),
      lockedUntil: newLockedUntil,
      shouldBlock: false,
    };
  } catch (error) {
    // On database error, fail open but log
    if (process.env.NODE_ENV === 'development') {
      console.error('Login attempt tracking error:', error);
    }
    return {
      isLocked: false,
      remainingAttempts: MAX_FAILED_ATTEMPTS,
      lockedUntil: null,
      shouldBlock: false,
    };
  }
}

/**
 * Check if an email is currently locked (without recording an attempt)
 */
export async function isAccountLocked(email: string): Promise<{
  isLocked: boolean;
  lockedUntil: Date | null;
  remainingMinutes: number;
}> {
  const normalizedEmail = email.toLowerCase().trim();
  const now = new Date();

  try {
    const loginAttempt = await prisma.loginAttempt.findUnique({
      where: { email: normalizedEmail },
    });

    if (loginAttempt?.lockedUntil && loginAttempt.lockedUntil > now) {
      const remainingMs = loginAttempt.lockedUntil.getTime() - now.getTime();
      return {
        isLocked: true,
        lockedUntil: loginAttempt.lockedUntil,
        remainingMinutes: Math.ceil(remainingMs / 60000),
      };
    }

    return {
      isLocked: false,
      lockedUntil: null,
      remainingMinutes: 0,
    };
  } catch (error) {
    return {
      isLocked: false,
      lockedUntil: null,
      remainingMinutes: 0,
    };
  }
}

/**
 * Manually unlock an account (for admin use)
 */
export async function unlockAccount(email: string): Promise<boolean> {
  const normalizedEmail = email.toLowerCase().trim();

  try {
    await prisma.loginAttempt.update({
      where: { email: normalizedEmail },
      data: {
        failureCount: 0,
        lockedUntil: null,
      },
    });
    return true;
  } catch (error) {
    return false;
  }
}

/**
 * Get login attempt statistics for an email
 */
export async function getLoginAttemptStats(email: string): Promise<{
  failureCount: number;
  lastAttempt: Date | null;
  isLocked: boolean;
  lockedUntil: Date | null;
} | null> {
  const normalizedEmail = email.toLowerCase().trim();
  const now = new Date();

  try {
    const loginAttempt = await prisma.loginAttempt.findUnique({
      where: { email: normalizedEmail },
    });

    if (!loginAttempt) return null;

    return {
      failureCount: loginAttempt.failureCount,
      lastAttempt: loginAttempt.updatedAt,
      isLocked: loginAttempt.lockedUntil ? loginAttempt.lockedUntil > now : false,
      lockedUntil: loginAttempt.lockedUntil,
    };
  } catch (error) {
    return null;
  }
}
