import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    // Get all active categories
    const categories = await prisma.examCategory.findMany({
      where: {
        isActive: true
      },
      orderBy: {
        name: 'asc'
      }
    });

    // For each category, count exam types (exam names) that have mock tests
    const categoriesWithCounts = await Promise.all(
      categories.map(async (category) => {
        const examTypeCount = await prisma.examName.count({
          where: {
            categoryId: category.id,
            isActive: true,
            mockTests: {
              some: {
                isActive: true,
                testType: 'mock',
                questions: { some: {} } // Only count exam types with tests that have questions
              }
            }
          }
        });

        return {
          ...category,
          _count: {
            exams: examTypeCount
          }
        };
      })
    );

    // Filter out categories with no exam types
    const categoriesWithExamTypes = categoriesWithCounts.filter(category => category._count.exams > 0);

    const response = NextResponse.json({ categories: categoriesWithExamTypes });
    
    // Add caching headers for better performance (cache for 10 minutes - categories change rarely)
    response.headers.set('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=1200');
    
    return response;
  } catch (error) {
    console.error('Error fetching mock test categories:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
} 
