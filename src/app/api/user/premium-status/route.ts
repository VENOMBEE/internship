import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import type { Session } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    const session: Session | null = await getServerSession(authOptions);
    
    if (!session || !session.user?.email) {
      return NextResponse.json({ isPremium: false });
    }

    // Use session data if available to avoid database call
    if (session.user?.isPremium !== undefined) {
      const isPremiumActive = session.user.isPremium && 
        session.user.premiumUntil && 
        new Date(session.user.premiumUntil) > new Date();

      const response = NextResponse.json({
        isPremium: isPremiumActive || false,
        premiumUntil: session.user.premiumUntil
      });

      // Add caching headers to reduce database calls
      response.headers.set('Cache-Control', 'private, max-age=300'); // 5 minutes cache
      response.headers.set('CDN-Cache-Control', 'private, max-age=300');

      return response;
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      select: {
        isPremium: true,
        premiumUntil: true
      }
    });

    if (!user) {
      return NextResponse.json({ isPremium: false });
    }

    // Check if premium is still valid
    const isPremiumActive = user.isPremium && 
      user.premiumUntil && 
      new Date(user.premiumUntil) > new Date();

    const response = NextResponse.json({
      isPremium: isPremiumActive || false,
      premiumUntil: user.premiumUntil
    });

    // Add caching headers to reduce database calls
    response.headers.set('Cache-Control', 'private, max-age=300'); // 5 minutes cache
    response.headers.set('CDN-Cache-Control', 'private, max-age=300');

    return response;

  } catch (error) {
    console.error('Error checking premium status:', error);
    return NextResponse.json({ isPremium: false });
  }
} 
