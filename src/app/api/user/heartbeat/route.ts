import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import type { Session } from 'next-auth';
import { authOptions } from '@/lib/auth';

// Optimize route segment config for faster compilation
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  const session: Session | null = await getServerSession(authOptions);
  if (!session || !session.user?.email) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  const res = NextResponse.json({ success: true });
  // Set HttpOnly last-activity cookie (trusted by server)
  res.cookies.set('sv_lastActivity', Date.now().toString(), {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
  });
  return res;
}


