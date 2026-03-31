/**
 * Audit Logging System
 * Tracks admin actions for security and accountability
 */

import { prisma } from './prisma';

// Audit action types
export type AuditAction =
  | 'USER_ROLE_CHANGE'
  | 'USER_DELETE'
  | 'USER_UPDATE'
  | 'PREMIUM_GRANT'
  | 'PREMIUM_REVOKE'
  | 'SUBSCRIPTION_MODIFY'
  | 'TEST_CREATE'
  | 'TEST_UPDATE'
  | 'TEST_DELETE'
  | 'CATEGORY_CREATE'
  | 'CATEGORY_UPDATE'
  | 'CATEGORY_DELETE'
  | 'MATERIAL_CREATE'
  | 'MATERIAL_UPDATE'
  | 'MATERIAL_DELETE'
  | 'SETTINGS_UPDATE'
  | 'BULK_UPLOAD'
  | 'LOGIN_SUCCESS'
  | 'LOGIN_FAILED'
  | 'PASSWORD_RESET'
  | 'COUPON_CREATE'
  | 'COUPON_UPDATE'
  | 'COUPON_DELETE';

// Target types
export type AuditTargetType =
  | 'USER'
  | 'TEST'
  | 'CATEGORY'
  | 'MATERIAL'
  | 'SETTINGS'
  | 'SUBSCRIPTION'
  | 'COUPON';

interface AuditLogParams {
  userId: string;          // Admin who performed the action
  action: AuditAction;
  targetType?: AuditTargetType;
  targetId?: string;
  details?: Record<string, any>;
  ipAddress?: string | null;
  userAgent?: string | null;
}

/**
 * Create an audit log entry
 * This function is non-blocking and will not throw errors to avoid disrupting main operations
 */
export async function createAuditLog(params: AuditLogParams): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        userId: params.userId,
        action: params.action,
        targetType: params.targetType || null,
        targetId: params.targetId || null,
        details: params.details ? JSON.stringify(params.details) : null,
        ipAddress: params.ipAddress || null,
        userAgent: params.userAgent ? params.userAgent.substring(0, 500) : null,
      },
    });
  } catch (error) {
    // Log error but don't throw - audit logging should never break main operations
    if (process.env.NODE_ENV === 'development') {
      console.error('Failed to create audit log:', error);
    }
  }
}

/**
 * Helper to extract request info for audit logging
 */
export function getRequestInfo(request: Request): {
  ipAddress: string | null;
  userAgent: string | null;
} {
  const forwardedFor = request.headers.get('x-forwarded-for');
  const ipAddress = forwardedFor
    ? forwardedFor.split(',')[0].trim()
    : request.headers.get('x-real-ip');

  const userAgent = request.headers.get('user-agent');

  return {
    ipAddress,
    userAgent,
  };
}

/**
 * Get recent audit logs (for admin dashboard)
 */
export async function getRecentAuditLogs(limit: number = 100): Promise<any[]> {
  try {
    const logs = await prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
    return logs;
  } catch (error) {
    console.error('Failed to fetch audit logs:', error);
    return [];
  }
}

/**
 * Get audit logs for a specific user
 */
export async function getUserAuditLogs(
  userId: string,
  limit: number = 50
): Promise<any[]> {
  try {
    const logs = await prisma.auditLog.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
    return logs;
  } catch (error) {
    console.error('Failed to fetch user audit logs:', error);
    return [];
  }
}

/**
 * Get audit logs for a specific target
 */
export async function getTargetAuditLogs(
  targetId: string,
  limit: number = 50
): Promise<any[]> {
  try {
    const logs = await prisma.auditLog.findMany({
      where: { targetId },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
    return logs;
  } catch (error) {
    console.error('Failed to fetch target audit logs:', error);
    return [];
  }
}
