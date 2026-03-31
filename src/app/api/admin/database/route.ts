import { NextResponse } from "next/server"
import { getServerSession } from 'next-auth/next'
import type { Session } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from "@/lib/prisma"

export async function GET() {
  try {
    // Authentication check
    const session: Session | null = await getServerSession(authOptions)
    
    if (!session || !session.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Authorization check - only admin/owner can access
    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      select: { role: true }
    })

    if (!user || (user.role !== 'admin' && user.role !== 'owner')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    // Fetch users WITHOUT password hash (security fix)
    const users = await prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        city: true,
        state: true,
        preferredExams: true,
        isPremium: true,
        role: true,
        createdAt: true,
        updatedAt: true,
        // password: REMOVED - security vulnerability
      },
      orderBy: {
        createdAt: 'desc'
      }
    })

    return NextResponse.json({
      users: users
    })
  } catch (error) {
    // Log error server-side only (not exposed to client)
    if (process.env.NODE_ENV === 'development') {
      console.error("Database fetch error:", error)
    }
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
} 
