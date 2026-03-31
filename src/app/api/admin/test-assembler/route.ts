import { getServerSession } from 'next-auth/next'
import { authOptions } from '@/lib/auth'
import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export const runtime = 'nodejs'
// Increase timeout for copying many questions
export const maxDuration = 300

// Define the strict order of sections
const SECTION_ORDER = [
    { key: 'reasoning', name: 'General Intelligence and Reasoning' },
    { key: 'awareness', name: 'General Awareness' },
    { key: 'quant', name: 'Quantitative Aptitude' },
    { key: 'english', name: 'English Comprehension' }
]

export async function POST(request: NextRequest) {
    const session = await getServerSession(authOptions)
    if (!session?.user) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const userRole = session.user.role
    if (userRole !== 'admin' && userRole !== 'owner') {
        return NextResponse.json({ error: 'Forbidden: Admin access required' }, { status: 403 })
    }

    try {
        const body = await request.json()
        const { title, categoryId, examNameId, sections } = body

        if (!title || !categoryId || !examNameId || !sections) {
            return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
        }

        // 1. Create the new Full Mock Test
        // We'll use a transaction to ensure all or nothing
        const result = await prisma.$transaction(async (tx) => {
            const mockTest = await tx.mockTest.create({
                data: {
                    title,
                    slug: `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now()}`,
                    description: `Full Mock Test assembled from sectional PYQs`,
                    categoryId,
                    examNameId,
                    testType: 'pyq',
                    testMode: 'full', // Important: This is a full test
                    duration: 60, // Default for Tier 1
                    totalMarks: 200, // Default 100 Qs * 2 marks
                    defaultMarksPerQuestion: 2,
                    negativeMarking: 0.5,
                    isFree: true,
                    isActive: true,
                }
            })

            let currentQuestionNumber = 1
            let sectionOrderIndex = 1

            // 2. Iterate through ordered sections
            for (const { key, name } of SECTION_ORDER) {
                const sourceTestId = sections[key]
                if (!sourceTestId) continue

                // Create the section in the new test
                const newSection = await tx.testSection.create({
                    data: {
                        mockTestId: mockTest.id,
                        name: name,
                        order: sectionOrderIndex++,
                        totalMarks: 50 // Default assumption
                    }
                })

                // Fetch questions from source test
                // We order by questionNumber to maintain original sequence
                const sourceQuestions = await tx.question.findMany({
                    where: { mockTestId: sourceTestId },
                    orderBy: { questionNumber: 'asc' }
                })

                // Copy questions to the new section
                for (const q of sourceQuestions) {
                    await tx.question.create({
                        data: {
                            mockTestId: mockTest.id,
                            sectionId: newSection.id,
                            questionNumber: currentQuestionNumber++, // Renumber sequentially 1-100
                            questionText: q.questionText,
                            questionTextHindi: q.questionTextHindi,
                            questionImage: q.questionImage,
                            optionA: q.optionA,
                            optionAHindi: q.optionAHindi,
                            optionAImage: q.optionAImage,
                            optionB: q.optionB,
                            optionBHindi: q.optionBHindi,
                            optionBImage: q.optionBImage,
                            optionC: q.optionC,
                            optionCHindi: q.optionCHindi,
                            optionCImage: q.optionCImage,
                            optionD: q.optionD,
                            optionDHindi: q.optionDHindi,
                            optionDImage: q.optionDImage,
                            correctOption: q.correctOption,
                            explanation: q.explanation,
                            explanationHindi: q.explanationHindi,
                            marks: q.marks,
                            negativeMarks: q.negativeMarks,
                            hasNegativeMarks: q.hasNegativeMarks
                        }
                    })
                }
            }

            return mockTest
        })

        return NextResponse.json({ success: true, test: result })

    } catch (error: any) {
        console.error('[TEST-ASSEMBLER] Merge error:', error)
        return NextResponse.json({ error: error.message || 'Merge failed' }, { status: 500 })
    }
}
