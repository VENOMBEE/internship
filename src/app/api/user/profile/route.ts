import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth/next"
import type { Session } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { userUpdateSchema } from "@/lib/validations";
import { apiMutationRateLimiter, getClientIp, getRateLimitHeaders } from "@/lib/rate-limiter";

export async function PUT(request: NextRequest) {
  try {
    // Rate limiting to prevent abuse
    const ip = getClientIp(request);
    const rateLimitResult = apiMutationRateLimiter.check(ip);
    if (rateLimitResult.limited) {
      return NextResponse.json(
        { error: "Too many requests. Please try again later." },
        { status: 429, headers: getRateLimitHeaders(rateLimitResult) }
      );
    }

    const session: Session | null = await getServerSession(authOptions)

    if (!session || !session.user?.email) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      )
    }

    const body = await request.json()

    // Validate input using Zod
    const validationResult = userUpdateSchema.safeParse(body);

    if (!validationResult.success) {
      return NextResponse.json(
        { error: validationResult.error.errors[0].message },
        { status: 400 }
      );
    }

    const { name, city, state, preferredExams } = validationResult.data;

    // First check if user exists
    const existingUser = await prisma.user.findUnique({
      where: { email: session.user.email }
    })

    if (!existingUser) {
      return NextResponse.json(
        { error: "User not found" },
        { status: 404 }
      )
    }

    // Update user profile with only non-null values
    const updateData: {
      name?: string
      city?: string | null
      state?: string | null
      preferredExams?: string | null
      updatedAt: Date
    } = {
      updatedAt: new Date(),
    }

    if (name !== undefined) updateData.name = name
    if (city !== undefined) updateData.city = city || null
    if (state !== undefined) updateData.state = state || null
    if (preferredExams !== undefined) {
      updateData.preferredExams = Array.isArray(preferredExams) ? JSON.stringify(preferredExams) : null
    }

    const updatedUser = await prisma.user.update({
      where: { email: session.user.email },
      data: updateData,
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
      }
    })

    return NextResponse.json(
      {
        message: "Profile updated successfully",
        user: {
          ...updatedUser,
          preferredExams: (() => {
            try {
              if (!updatedUser.preferredExams) return [];
              const parsed = JSON.parse(updatedUser.preferredExams);
              return Array.isArray(parsed) ? parsed : [];
            } catch {
              return [];
            }
          })(),
          isPremium: updatedUser.isPremium
        }
      },
      { status: 200 }
    )
  } catch (error) {
    console.error("Profile update error:", error)
    return NextResponse.json(
      {
        error: "Failed to update profile",
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}

export async function GET() {
  try {
    const session: Session | null = await getServerSession(authOptions)

    if (!session || !session.user?.email) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      )
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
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
      }
    })

    if (!user) {
      return NextResponse.json(
        { error: "User not found" },
        { status: 404 }
      )
    }

    // Parse preferredExams with error handling
    let parsedPreferredExams = [];
    try {
      if (user.preferredExams) {
        const parsed = JSON.parse(user.preferredExams);
        parsedPreferredExams = Array.isArray(parsed) ? parsed : [];
      }
    } catch (error) {
      // Invalid JSON - use empty array and try to fix it silently
      parsedPreferredExams = [];
      try {
        await prisma.user.update({
          where: { email: session.user.email },
          data: { preferredExams: '[]' }
        });
      } catch (fixError) {
        // Ignore fix errors
      }
    }

    return NextResponse.json({
      user: {
        ...user,
        preferredExams: parsedPreferredExams,
        isPremium: user.isPremium
      }
    })
  } catch (error) {
    console.error("Profile fetch error:", error)
    return NextResponse.json(
      { error: "Failed to fetch profile" },
      { status: 500 }
    )
  }
} 
