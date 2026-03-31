import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    const [mockTestCount, liveTestCount, pyqCount] = await Promise.all([
      // Count all active mock tests
      prisma.mockTest.count({
        where: {
          isActive: true
        }
      }),
      // Count all active live tests
      prisma.exam.count({
        where: {
          examType: 'live',
          isActive: true
        }
      }),
      // Count all active PYQ tests
      prisma.exam.count({
        where: {
          examType: 'pyq',
          isActive: true
        }
      })
    ]);

    return NextResponse.json({
      mockTests: mockTestCount || 0,
      liveTests: liveTestCount || 0,
      pyqs: pyqCount || 0
    });
  } catch (error) {
    console.error('Error fetching feature stats:', error);
    // Return default values instead of error to prevent undefined
    return NextResponse.json({
      mockTests: 0,
      liveTests: 0,
      pyqs: 0
    });
  }
}

