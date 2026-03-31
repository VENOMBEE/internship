import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth/next'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import type { Session } from 'next-auth'
import { bookmarkRateLimiter, getClientIp, getRateLimitHeaders } from '@/lib/rate-limiter'

export async function POST(request: NextRequest) {
  try {
    // Rate limiting to prevent abuse
    const ip = getClientIp(request);
    const rateLimitResult = bookmarkRateLimiter.check(ip);
    if (rateLimitResult.limited) {
      return NextResponse.json(
        { error: 'Too many requests. Please try again later.' },
        { status: 429, headers: getRateLimitHeaders(rateLimitResult) }
      );
    }

    const session: Session | null = await getServerSession(authOptions)
    if (!session || !session.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email }
    })

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    const { questionId } = await request.json()

    if (!questionId || typeof questionId !== 'string') {
      return NextResponse.json({ error: 'questionId is required' }, { status: 400 })
    }

    // Check if bookmark already exists
    const existingBookmark = await prisma.bookmark.findUnique({
      where: {
        userId_questionId: {
          userId: user.id,
          questionId: questionId
        }
      }
    })

    if (existingBookmark) {
      return NextResponse.json({
        success: true,
        bookmarked: true,
        message: 'Already bookmarked'
      })
    }

    // Create bookmark
    await prisma.bookmark.create({
      data: {
        userId: user.id,
        questionId: questionId
      }
    })

    return NextResponse.json({
      success: true,
      bookmarked: true
    })
  } catch (error) {
    console.error('[BOOKMARKS][POST] Error:', error)
    return NextResponse.json({ error: 'Failed to bookmark question' }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  try {
    // Rate limiting to prevent abuse
    const ip = getClientIp(request);
    const rateLimitResult = bookmarkRateLimiter.check(ip);
    if (rateLimitResult.limited) {
      return NextResponse.json(
        { error: 'Too many requests. Please try again later.' },
        { status: 429, headers: getRateLimitHeaders(rateLimitResult) }
      );
    }

    const session: Session | null = await getServerSession(authOptions)
    if (!session || !session.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email }
    })

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    const { searchParams } = new URL(request.url)
    const questionId = searchParams.get('questionId')

    if (!questionId) {
      return NextResponse.json({ error: 'questionId is required' }, { status: 400 })
    }

    // Delete bookmark
    await prisma.bookmark.deleteMany({
      where: {
        userId: user.id,
        questionId: questionId
      }
    })

    return NextResponse.json({
      success: true,
      bookmarked: false
    })
  } catch (error) {
    console.error('[BOOKMARKS][DELETE] Error:', error)
    return NextResponse.json({ error: 'Failed to remove bookmark' }, { status: 500 })
  }
}

export async function GET(request: NextRequest) {
  try {
    const session: Session | null = await getServerSession(authOptions)
    if (!session || !session.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email }
    })

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    const { searchParams } = new URL(request.url)
    const questionId = searchParams.get('questionId')

    if (questionId) {
      // Check if specific question is bookmarked
      const bookmark = await prisma.bookmark.findUnique({
        where: {
          userId_questionId: {
            userId: user.id,
            questionId: questionId
          }
        }
      })

      return NextResponse.json({
        bookmarked: !!bookmark
      })
    }

    // Get all bookmarked question IDs for the user
    const bookmarks = await prisma.bookmark.findMany({
      where: { userId: user.id },
      select: { questionId: true }
    })

    return NextResponse.json({
      questionIds: bookmarks.map(b => b.questionId)
    })
  } catch (error) {
    console.error('[BOOKMARKS][GET] Error:', error)
    return NextResponse.json({ error: 'Failed to fetch bookmarks' }, { status: 500 })
  }
}

