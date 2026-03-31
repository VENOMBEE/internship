import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import type { Session } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function POST(request: NextRequest) {
  try {
    const session: Session | null = await getServerSession(authOptions);
    
    if (!session || !session.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      select: { role: true }
    });

    if (!user || (user.role !== 'admin' && user.role !== 'owner' && user.role !== 'intern')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await request.json();
    const { testSeriesId, examIds } = body;

    if (!testSeriesId || !examIds || !Array.isArray(examIds)) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    // Get current exams in this test series (using new many-to-many relationship)
    const currentRelations = await prisma.testSeriesExam.findMany({
      where: {
        testSeriesId: testSeriesId
      },
      select: {
        examId: true
      }
    });

    const currentExamIds = currentRelations.map(r => r.examId);
    
    // Find exams to add (in new selection but not currently in series)
    // ONLY ADD - never remove existing tests
    const examsToAdd = examIds.filter(id => !currentExamIds.includes(id));

    // Add newly selected exams using the many-to-many table
    if (examsToAdd.length > 0) {
      // Create each relationship individually to handle duplicates
      for (const examId of examsToAdd) {
        try {
          // First, check if this ID exists in the Exam table
          let actualExamId = examId;
          const examExists = await prisma.exam.findUnique({
            where: { id: examId }
          });

          // If it doesn't exist in Exam table, it might be a MockTest ID
          // We need to find or create the corresponding Exam record
          if (!examExists) {
            const mockTest = await prisma.mockTest.findUnique({
              where: { id: examId },
              include: {
                category: true,
                examName: true
              }
            });

            if (mockTest) {
              // Find or create ExamYear for this category and year
              const currentYear = new Date(mockTest.createdAt).getFullYear();
              let examYear = await prisma.examYear.findFirst({
                where: {
                  categoryId: mockTest.categoryId,
                  year: currentYear
                }
              });

              if (!examYear) {
                examYear = await prisma.examYear.create({
                  data: {
                    categoryId: mockTest.categoryId,
                    year: currentYear
                  }
                });
              }

              // Find or create the corresponding Exam record
              const existingExam = await prisma.exam.findFirst({
                where: {
                  examUrl: `/test/${mockTest.publicCode ?? mockTest.id}`
                }
              });

              if (existingExam) {
                actualExamId = existingExam.id;
              } else {
                // Create Exam record for this MockTest
                const newExam = await prisma.exam.create({
                  data: {
                    title: mockTest.title,
                    slug: mockTest.slug,
                    description: mockTest.description || null,
                    examUrl: `/test/${mockTest.publicCode ?? mockTest.id}`,
                    examType: 'mock',
                    isActive: mockTest.isActive,
                    isFree: mockTest.isFree,
                    duration: mockTest.duration,
                    totalMarks: mockTest.totalMarks,
                    testMode: mockTest.testMode || 'full',
                    yearId: examYear.id,
                    examNameId: mockTest.examNameId || null,
                    publicCode: mockTest.publicCode || null
                  }
                });
                actualExamId = newExam.id;
              }
            } else {
              // If it's neither an Exam nor a MockTest, skip it
              if (process.env.NODE_ENV === 'development') {
                console.log(`Skipping invalid exam ID: ${examId}`);
              }
              continue;
            }
          }

          // Now create the TestSeriesExam relationship with the correct Exam ID
          await prisma.testSeriesExam.create({
            data: {
              testSeriesId: testSeriesId,
              examId: actualExamId
            }
          });
        } catch (error: any) {
          // If it's a unique constraint error, skip it (already exists)
          if (error.code === 'P2002') {
            if (process.env.NODE_ENV === 'development') {
              console.log(`Relationship already exists for exam ${examId}`);
            }
            continue;
          }
          // If it's a foreign key constraint error, log and skip
          if (error.code === 'P2003') {
            if (process.env.NODE_ENV === 'development') {
              console.log(`Foreign key constraint error for exam ${examId}:`, error.message);
            }
            continue;
          }
          throw error;
        }
      }
    }

    // Get final count of all tests in the series
    const finalCount = await prisma.testSeriesExam.count({
      where: {
        testSeriesId: testSeriesId
      }
    });

    return NextResponse.json({ 
      message: examsToAdd.length > 0 
        ? `Successfully added ${examsToAdd.length} test(s) to series` 
        : 'No new tests to add',
      added: examsToAdd.length,
      total: finalCount
    });
  } catch (error) {
    console.error('Error updating test series:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
} 
