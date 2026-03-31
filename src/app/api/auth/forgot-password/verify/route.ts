import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function POST(request: Request) {
    try {
        const { email, otp } = await request.json();

        if (!email || !otp) {
            return NextResponse.json(
                { error: 'Email and OTP are required' },
                { status: 400 }
            );
        }

        // Find the verification token
        const token = await prisma.verificationToken.findFirst({
            where: {
                identifier: email.toLowerCase(),
                token: otp
            }
        });

        if (!token) {
            return NextResponse.json(
                { error: 'Invalid OTP. Please check and try again.' },
                { status: 400 }
            );
        }

        // Check if token has expired
        if (new Date() > token.expires) {
            // Delete expired token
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

        // OTP is valid - don't delete it yet, we need it for the reset step
        return NextResponse.json({
            message: 'OTP verified successfully',
            success: true,
            verified: true
        });

    } catch (error) {
        console.error('OTP verification error:', error);
        return NextResponse.json(
            { error: 'Something went wrong. Please try again.' },
            { status: 500 }
        );
    }
}
