import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { contactRateLimiter, getClientIp, getRateLimitHeaders } from '@/lib/rate-limiter';

// Sanitize input to prevent XSS
function sanitizeInput(input: string): string {
  return input
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .trim();
}

export async function POST(request: NextRequest) {
  try {
    // Rate limiting by IP using centralized rate limiter
    const ip = getClientIp(request);
    const rateLimitResult = contactRateLimiter.check(ip);

    if (rateLimitResult.limited) {
      return NextResponse.json(
        { error: 'Too many messages. Please try again later.' },
        { 
          status: 429,
          headers: getRateLimitHeaders(rateLimitResult)
        }
      );
    }

    const body = await request.json();
    const { name, email, phone, subject, message, category } = body;

    // Validate required fields
    if (!name || !email || !subject || !message) {
      return NextResponse.json(
        { error: 'Missing required fields: name, email, subject, and message are required' },
        { status: 400 }
      );
    }

    // Validate field lengths
    if (name.length > 100 || email.length > 255 || subject.length > 200 || message.length > 5000) {
      return NextResponse.json(
        { error: 'Field length exceeded maximum allowed' },
        { status: 400 }
      );
    }

    // Validate email format (stricter regex)
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    if (!emailRegex.test(email)) {
      return NextResponse.json(
        { error: 'Invalid email format' },
        { status: 400 }
      );
    }

    // Validate phone format if provided (optional, 10-15 digits)
    if (phone && !/^\+?[\d\s-]{10,15}$/.test(phone)) {
      return NextResponse.json(
        { error: 'Invalid phone number format' },
        { status: 400 }
      );
    }

    // Sanitize inputs before storing
    const sanitizedData = {
      name: sanitizeInput(name),
      email: email.toLowerCase().trim(),
      phone: phone ? sanitizeInput(phone) : null,
      subject: sanitizeInput(subject),
      message: sanitizeInput(message),
      category: category ? sanitizeInput(category) : 'general',
      status: 'new'
    };

    // Create contact message in database
    const contactMessage = await prisma.contactMessage.create({
      data: sanitizedData
    });

    return NextResponse.json({
      success: true,
      message: 'Your message has been sent successfully. We will get back to you soon!',
      id: contactMessage.id
    });
  } catch (error) {
    console.error('Error creating contact message:', error);
    return NextResponse.json(
      { error: 'Failed to send message. Please try again later.' },
      { status: 500 }
    );
  }
}
