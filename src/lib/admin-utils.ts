/**
 * Admin Route Utilities
 * Helper functions for admin API routes with rate limiting and audit logging
 */

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import type { Session } from 'next-auth';
import { authOptions } from './auth';
import { prisma } from './prisma';
import { adminRateLimiter, getRateLimitHeaders, getClientIp } from './rate-limiter';
import { createAuditLog, getRequestInfo, AuditAction, AuditTargetType } from './audit-log';

export type AdminRole = 'owner' | 'admin' | 'intern';

interface AdminContext {
  session: Session;
  adminUser: {
    id: string;
    email: string;
    role: AdminRole;
    name: string | null;
  };
  ipAddress: string | null;
  userAgent: string | null;
}

interface AdminRouteOptions {
  allowedRoles?: AdminRole[];
  skipRateLimit?: boolean;
}

/**
 * Validate admin access and return context
 * Returns null if access is denied (response already sent)
 */
export async function validateAdminAccess(
  request: NextRequest,
  options: AdminRouteOptions = {}
): Promise<{ context: AdminContext; error?: never } | { context?: never; error: NextResponse }> {
  const allowedRoles = options.allowedRoles || ['owner', 'admin', 'intern'];
  const { ipAddress, userAgent } = getRequestInfo(request);
  const clientIp = getClientIp(request);

  // Rate limiting check (unless skipped)
  if (!options.skipRateLimit) {
    const rateLimitResult = adminRateLimiter.check(clientIp);
    if (rateLimitResult.limited) {
      return {
        error: NextResponse.json(
          { error: 'Too many requests. Please slow down.' },
          {
            status: 429,
            headers: getRateLimitHeaders(rateLimitResult),
          }
        ),
      };
    }
  }

  // Session check
  const session: Session | null = await getServerSession(authOptions);
  if (!session || !session.user?.email) {
    return {
      error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }),
    };
  }

  // Admin role check
  const adminUser = await prisma.user.findUnique({
    where: { email: session.user.email },
    select: {
      id: true,
      email: true,
      role: true,
      name: true,
    },
  });

  if (!adminUser || !allowedRoles.includes(adminUser.role as AdminRole)) {
    return {
      error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }),
    };
  }

  return {
    context: {
      session,
      adminUser: {
        id: adminUser.id,
        email: adminUser.email!,
        role: adminUser.role as AdminRole,
        name: adminUser.name,
      },
      ipAddress,
      userAgent,
    },
  };
}

/**
 * Log an admin action to the audit log
 */
export async function logAdminAction(
  context: AdminContext,
  action: AuditAction,
  targetType?: AuditTargetType,
  targetId?: string,
  details?: Record<string, any>
): Promise<void> {
  await createAuditLog({
    userId: context.adminUser.id,
    action,
    targetType,
    targetId,
    details: {
      ...details,
      adminEmail: context.adminUser.email,
      adminRole: context.adminUser.role,
    },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });
}

/**
 * Create a standardized error response
 */
export function adminError(message: string, status: number = 400): NextResponse {
  return NextResponse.json({ error: message }, { status });
}

/**
 * Create a standardized success response
 */
export function adminSuccess(data: any, status: number = 200): NextResponse {
  return NextResponse.json(data, { status });
}
