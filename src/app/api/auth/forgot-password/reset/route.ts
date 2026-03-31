import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { passwordResetRateLimiter, getClientIp, getRateLimitHeaders } from '@/lib/rate-limiter';

export async function POST(request: NextRequest) {
    try {
        // Rate limit by IP first
        const ip = getClientIp(request);
        const rateLimitResult = passwordResetRateLimiter.check(ip);

        if (rateLimitResult.limited) {
            return NextResponse.json(
                { error: 'Too many attempts. Please try again later.' },
                { 
                    status: 429,
                    headers: getRateLimitHeaders(rateLimitResult)
                }
            );
        }

        const body = await request.json();

        // Validate input using Zod
        const resetPasswordSchema = z.object({
            email: z.string().email(),
            otp: z.string().min(6),
            newPassword: z.string()
                .min(8, "Password must be at least 8 characters")
                .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
                .regex(/[a-z]/, "Password must contain at least one lowercase letter")
                .regex(/[0-9]/, "Password must contain at least one number")
        });

        const validationResult = resetPasswordSchema.safeParse(body);

        if (!validationResult.success) {
            return NextResponse.json(
                { error: validationResult.error.errors[0].message },
                { status: 400 }
            );
        }

        const { email, otp, newPassword } = validationResult.data;

        // Find and verify the token
        const token = await prisma.verificationToken.findFirst({
            where: {
                identifier: email.toLowerCase(),
                token: otp
            }
        });

        if (!token) {
            return NextResponse.json(
                { error: 'Invalid or expired OTP. Please try again.' },
                { status: 400 }
            );
        }

        // Check if token has expired
        if (new Date() > token.expires) {
            await prisma.verificationToken.delete({
                where: {
                    identifier_token: {
                        identifier: email.toLowerCase(),
                        token: otp
                    }
                }
            });

            return NextResponse.json(
                { error: 'OTP has expired. Please request a new one.' },
                { status: 400 }
            );
        }

        // Find the user
        const user = await prisma.user.findUnique({
            where: { email: email.toLowerCase() }
        });

        if (!user) {
            return NextResponse.json(
                { error: 'User not found' },
                { status: 404 }
            );
        }

        // Hash the new password
        const hashedPassword = await bcrypt.hash(newPassword, 10);

        // Update user password
        await prisma.user.update({
            where: { email: email.toLowerCase() },
            data: { password: hashedPassword }
        });

        // Delete the used token
        await prisma.verificationToken.delete({
            where: {
                identifier_token: {
                    identifier: email.toLowerCase(),
                    token: otp
                }
            }
        });

        // Log without exposing email in production
        if (process.env.NODE_ENV === 'development') {
            console.log(`Password reset successful for: ${email}`);
        }

        return NextResponse.json({
            message: 'Password reset successfully! You can now sign in with your new password.',
            success: true
        });

    } catch (error) {
        // Log error without exposing sensitive details in production
        if (process.env.NODE_ENV === 'development') {
            console.error('Password reset error:', error);
        } else {
            console.error('Password reset error occurred');
        }
        return NextResponse.json(
            { error: 'Something went wrong. Please try again.' },
            { status: 500 }
        );
    }
}
