import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { sendPasswordResetOTP, generateOTP } from '@/lib/email';
import { emailValidation } from '@/lib/validations';
import { z } from 'zod';
import { passwordResetRateLimiter, getClientIp, getRateLimitHeaders } from '@/lib/rate-limiter';

export async function POST(request: NextRequest) {
    try {
        // Rate limit by IP first (before any processing)
        const ip = getClientIp(request);
        const rateLimitResult = passwordResetRateLimiter.check(ip);

        if (rateLimitResult.limited) {
            return NextResponse.json(
                { error: 'Too many password reset requests. Please try again later.' },
                {
                    status: 429,
                    headers: getRateLimitHeaders(rateLimitResult)
                }
            );
        }

        const body = await request.json();

        // Validate email using Zod
        const emailSchema = z.object({
            email: emailValidation
        });

        const validationResult = emailSchema.safeParse(body);

        if (!validationResult.success) {
            return NextResponse.json(
                { error: 'Invalid email format' },
                { status: 400 }
            );
        }

        const { email } = validationResult.data;

        // Check if user exists
        const user = await prisma.user.findUnique({
            where: { email: email.toLowerCase() },
            select: { id: true, email: true, name: true }
        });

        if (!user) {
            return NextResponse.json(
                { error: 'This email is not registered.' },
                { status: 404 }
            );
        }

        // Generate OTP
        if (process.env.NODE_ENV === 'development') {
            console.log('Generating OTP...');
        }
        const otp = generateOTP();

        // Set expiry to 10 minutes from now
        const expires = new Date(Date.now() + 10 * 60 * 1000);

        // Delete any existing tokens for this email
        if (process.env.NODE_ENV === 'development') {
            console.log('Deleting existing tokens...');
        }
        await prisma.verificationToken.deleteMany({
            where: { identifier: email.toLowerCase() }
        });

        // Create new verification token
        if (process.env.NODE_ENV === 'development') {
            console.log('Creating new token...');
        }
        await prisma.verificationToken.create({
            data: {
                identifier: email.toLowerCase(),
                token: otp,
                expires
            }
        });

        // Send OTP via email
        if (process.env.NODE_ENV === 'development') {
            console.log('Sending email...');
        }
        const emailSent = await sendPasswordResetOTP(email, otp);
        if (process.env.NODE_ENV === 'development') {
            console.log('Email sent result:', emailSent);
        }

        if (!emailSent) {
            // Don't log email in production for privacy
            if (process.env.NODE_ENV === 'development') {
                console.error('Failed to send OTP email to:', email);
            }
            // Still return success for security (don't reveal email sending issues)
        }

        // Log OTP only in development (SECURITY: Never log OTPs in production)
        if (process.env.NODE_ENV === 'development') {
            console.log(`OTP generated for ${email}: ${otp}`);
        }

        return NextResponse.json({
            message: 'If an account exists with this email, you will receive an OTP.',
            success: true
        });

    } catch (error) {
        // Log error without exposing sensitive details in production
        if (process.env.NODE_ENV === 'development') {
            console.error('Password reset request error:', error);
        } else {
            console.error('Password reset request error occurred');
        }
        return NextResponse.json(
            { error: 'Something went wrong. Please try again.' },
            { status: 500 }
        );
    }
}
