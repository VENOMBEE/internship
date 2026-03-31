/**
 * PYQ Bulk Upload API
 * Handles batch upload of PYQ documents with detailed tracking and reporting
 */

import { getServerSession } from 'next-auth/next'
import { authOptions } from '@/lib/auth'
import { NextRequest, NextResponse } from 'next/server'
import { parsePYQFilename, ParsedFilename } from '@/lib/pyq-filename-parser'
import { prisma } from '@/lib/prisma'
import mammoth from 'mammoth'

export const runtime = 'nodejs'
export const maxDuration = 300  // 5 minutes for large batches

// Parsed question interface
interface ExtractedQuestion {
    questionText: string
    optionA: string
    optionB: string
    optionC: string
    optionD: string
    answer: string
    solution?: string
}

// Status for each file in batch
export interface FileUploadStatus {
    filename: string
    parsedInfo: ParsedFilename
    status: 'pending' | 'processing' | 'success' | 'failed'
    testId: string | null
    questionsCount: number
    error: string | null
    processingTime: number | null
}

// Batch summary
export interface BatchReport {
    batchId: string
    createdAt: string
    totalFiles: number
    successful: number
    failed: number
    pending: number
    files: FileUploadStatus[]
    categoryId: string
    examNameId: string
}

// Store batch reports in memory (in production, use Redis or DB)
const batchReports = new Map<string, BatchReport>()

function generateBatchId(): string {
    return `batch_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
}

function slugify(text: string): string {
    return text
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '')
        .slice(0, 100)
}

// Simple question parser from HTML text
function parseQuestionsFromHtml(html: string): ExtractedQuestion[] {
    const questions: ExtractedQuestion[] = []

    // Convert HTML to text and clean up
    const text = html
        .replace(/<[^>]*>/g, '\n')
        .replace(/&nbsp;/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/\r\n?/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim()

    // Split by question patterns
    const questionPatterns = [
        /Q\d+\./g,
        /^\d+\.\s/gm,
        /Question\s+\d+/gi,
    ]

    let blocks: string[] = [text]
    for (const pattern of questionPatterns) {
        const matches = text.match(pattern)
        if (matches && matches.length >= 2) {
            blocks = text.split(pattern).filter(b => b.trim().length > 20)
            break
        }
    }

    // If no patterns found, try splitting by double newlines
    if (blocks.length === 1) {
        blocks = text.split(/\n\s*\n/).filter(b => b.trim().length > 50)
    }

    for (const block of blocks) {
        const question = parseQuestionBlock(block)
        if (question) {
            questions.push(question)
        }
    }

    return questions
}

// Parse a single question block
function parseQuestionBlock(block: string): ExtractedQuestion | null {
    // Extract options using line-by-line approach
    let optionA = '', optionB = '', optionC = '', optionD = ''
    let questionText = ''
    let answer = 'a'
    let solution = ''

    const lines = block.split('\n')
    const questionLines: string[] = []
    let inOptions = false

    for (const line of lines) {
        const trimmed = line.trim()

        // Check for options
        if (trimmed.match(/^[aA][.\)]\s*/) || trimmed.match(/^\([aA]\)\s*/)) {
            optionA = trimmed.replace(/^[aA][.\)]\s*/, '').replace(/^\([aA]\)\s*/, '').trim()
            inOptions = true
        } else if (trimmed.match(/^[bB][.\)]\s*/) || trimmed.match(/^\([bB]\)\s*/)) {
            optionB = trimmed.replace(/^[bB][.\)]\s*/, '').replace(/^\([bB]\)\s*/, '').trim()
            inOptions = true
        } else if (trimmed.match(/^[cC][.\)]\s*/) || trimmed.match(/^\([cC]\)\s*/)) {
            optionC = trimmed.replace(/^[cC][.\)]\s*/, '').replace(/^\([cC]\)\s*/, '').trim()
            inOptions = true
        } else if (trimmed.match(/^[dD][.\)]\s*/) || trimmed.match(/^\([dD]\)\s*/)) {
            optionD = trimmed.replace(/^[dD][.\)]\s*/, '').replace(/^\([dD]\)\s*/, '').trim()
            inOptions = true
        } else if (trimmed.match(/^(?:Ans\.?|Answer)[:\s]+([a-dA-D])/i)) {
            const m = trimmed.match(/^(?:Ans\.?|Answer)[:\s]+([a-dA-D])/i)
            if (m) answer = m[1].toLowerCase()
        } else if (trimmed.match(/^(?:Sol\.?|Solution|Explanation)[:\s-]*/i)) {
            solution = trimmed.replace(/^(?:Sol\.?|Solution|Explanation)[:\s-]*/i, '').trim()
        } else if (!inOptions && trimmed.length > 0) {
            questionLines.push(trimmed)
        }
    }

    // Skip if no valid options found
    if (!optionA && !optionB) return null

    // Build question text
    questionText = questionLines.join(' ')
        .replace(/^\d+\.\s*/, '')
        .replace(/^Q\d*\.?\s*/i, '')
        .trim()

    return {
        questionText,
        optionA,
        optionB,
        optionC,
        optionD,
        answer,
        solution
    }
}

// Parse DOCX file to questions
async function parseDocxToQuestions(buffer: Buffer): Promise<{ success: boolean; questions: ExtractedQuestion[]; error?: string }> {
    try {
        const result = await mammoth.convertToHtml({ buffer })
        const questions = parseQuestionsFromHtml(result.value)

        if (questions.length === 0) {
            return { success: false, questions: [], error: 'No questions found in document' }
        }

        return { success: true, questions }
    } catch (error: any) {
        return { success: false, questions: [], error: error.message || 'Failed to parse document' }
    }
}

// GET - Retrieve batch reports or specific batch
export async function GET(request: NextRequest) {
    const session = await getServerSession(authOptions)
    if (!session?.user) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const userRole = session.user.role
    if (userRole !== 'admin' && userRole !== 'owner') {
        return NextResponse.json({ error: 'Forbidden: Admin access required' }, { status: 403 })
    }

    const { searchParams } = new URL(request.url)
    const batchId = searchParams.get('batchId')

    if (batchId) {
        const report = batchReports.get(batchId)
        if (!report) {
            return NextResponse.json({ error: 'Batch not found' }, { status: 404 })
        }
        return NextResponse.json({ report })
    }

    // Return all batch reports (latest 20)
    const allReports = Array.from(batchReports.values())
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 20)

    return NextResponse.json({ reports: allReports })
}

// POST - Upload batch of PYQ files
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
        const formData = await request.formData()
        const files = formData.getAll('files') as File[]
        const categoryId = formData.get('categoryId') as string
        const examNameId = formData.get('examNameId') as string
        const fileMetadataJson = formData.get('fileMetadata') as string

        // Create lookup map for edited names: originalName -> editedName
        const fileMetadataMap = new Map<string, string>()
        try {
            if (fileMetadataJson) {
                const metadata = JSON.parse(fileMetadataJson)
                if (Array.isArray(metadata)) {
                    metadata.forEach((m: any) => {
                        if (m.originalName && m.editedName) {
                            fileMetadataMap.set(m.originalName, m.editedName)
                        }
                    })
                }
            }
        } catch (e) {
            console.error('Failed to parse file metadata', e)
        }

        if (!files || files.length === 0) {
            return NextResponse.json({ error: 'No files provided' }, { status: 400 })
        }

        if (!categoryId || !examNameId) {
            return NextResponse.json({ error: 'Category and Exam Type are required' }, { status: 400 })
        }

        // Get category and exam name details
        const category = await prisma.examCategory.findUnique({ where: { id: categoryId } })
        const examName = await prisma.examName.findUnique({ where: { id: examNameId } })

        if (!category || !examName) {
            return NextResponse.json({ error: 'Invalid category or exam type' }, { status: 400 })
        }

        // Initialize batch report
        const batchId = generateBatchId()
        const batchReport: BatchReport = {
            batchId,
            createdAt: new Date().toISOString(),
            totalFiles: files.length,
            successful: 0,
            failed: 0,
            pending: files.length,
            files: [],
            categoryId,
            examNameId
        }

        // Parse all filenames first
        for (const file of files) {
            const parsedInfo = parsePYQFilename(file.name)
            batchReport.files.push({
                filename: file.name,
                parsedInfo,
                status: 'pending',
                testId: null,
                questionsCount: 0,
                error: null,
                processingTime: null
            })
        }

        // Store initial report
        batchReports.set(batchId, batchReport)

        // Process files one by one
        for (let i = 0; i < files.length; i++) {
            const file = files[i]
            const fileStatus = batchReport.files[i]
            const startTime = Date.now()

            try {
                fileStatus.status = 'processing'
                batchReports.set(batchId, { ...batchReport })

                // Convert file to buffer
                const arrayBuffer = await file.arrayBuffer()
                const buffer = Buffer.from(arrayBuffer)

                // Process the document
                const result = await parseDocxToQuestions(buffer)

                if (!result.success || result.questions.length === 0) {
                    throw new Error(result.error || 'No questions found in document')
                }

                // Get edited name from metadata if available
                let testName = fileStatus.parsedInfo.generatedName || file.name.replace(/\.(docx?|pdf)$/i, '')

                // Check if we have an edited name passed from frontend
                if (fileMetadataMap.has(file.name)) {
                    testName = fileMetadataMap.get(file.name)!
                    // Update parsed info to reflect the actual used name
                    fileStatus.parsedInfo.generatedName = testName
                }
                // const testName = fileStatus.parsedInfo.generatedName || file.name.replace(/\.(docx?|pdf)$/i, '')
                const slug = slugify(testName)

                // Create the PYQ test with sectional settings
                const mockTest = await prisma.mockTest.create({
                    data: {
                        title: testName,
                        slug: `${slug}-${Date.now()}`,
                        description: `${category.name} ${examName.name} Previous Year Question Paper`,
                        categoryId,
                        examNameId,
                        testType: 'pyq',
                        testMode: 'sectional',
                        duration: 30,
                        totalMarks: result.questions.length * 2,
                        defaultMarksPerQuestion: 2,
                        negativeMarking: 0.5,
                        isFree: true,
                        isActive: true,
                    }
                })

                // Create questions
                for (let q = 0; q < result.questions.length; q++) {
                    const question = result.questions[q]
                    await prisma.question.create({
                        data: {
                            mockTestId: mockTest.id,
                            questionNumber: q + 1,
                            questionText: question.questionText || '',
                            optionA: question.optionA || '',
                            optionB: question.optionB || '',
                            optionC: question.optionC || '',
                            optionD: question.optionD || '',
                            correctOption: question.answer.toLowerCase(),
                            explanation: question.solution || '',
                            marks: 2,
                            negativeMarks: 0.5,
                            hasNegativeMarks: true,
                        }
                    })
                }

                // Update status
                fileStatus.status = 'success'
                fileStatus.testId = mockTest.id
                fileStatus.questionsCount = result.questions.length
                fileStatus.processingTime = Date.now() - startTime
                batchReport.successful++
                batchReport.pending--

            } catch (error: any) {
                fileStatus.status = 'failed'
                fileStatus.error = error.message || 'Unknown error'
                fileStatus.processingTime = Date.now() - startTime
                batchReport.failed++
                batchReport.pending--
                console.error(`[PYQ-BULK] Error processing ${file.name}:`, error)
            }

            // Update report after each file
            batchReports.set(batchId, { ...batchReport })
        }

        return NextResponse.json({
            success: true,
            batchId,
            report: batchReport
        })

    } catch (error: any) {
        console.error('[PYQ-BULK] Batch upload error:', error)
        return NextResponse.json({ error: error.message || 'Batch upload failed' }, { status: 500 })
    }
}

// DELETE - Delete specific file from batch or entire batch
export async function DELETE(request: NextRequest) {
    const session = await getServerSession(authOptions)
    if (!session?.user) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const userRole = session.user.role
    if (userRole !== 'admin' && userRole !== 'owner') {
        return NextResponse.json({ error: 'Forbidden: Admin access required' }, { status: 403 })
    }

    try {
        const { searchParams } = new URL(request.url)
        const batchId = searchParams.get('batchId')
        const testId = searchParams.get('testId')

        if (!batchId) {
            return NextResponse.json({ error: 'Batch ID is required' }, { status: 400 })
        }

        const batchReport = batchReports.get(batchId)
        if (!batchReport) {
            return NextResponse.json({ error: 'Batch not found' }, { status: 404 })
        }

        // Delete specific test from batch
        if (testId) {
            // Delete questions first
            await prisma.question.deleteMany({ where: { mockTestId: testId } })
            // Delete the test
            await prisma.mockTest.delete({ where: { id: testId } })

            // Update report
            const fileIndex = batchReport.files.findIndex(f => f.testId === testId)
            if (fileIndex !== -1) {
                batchReport.files[fileIndex].status = 'failed'
                batchReport.files[fileIndex].error = 'Deleted by user'
                batchReport.files[fileIndex].testId = null
                batchReport.successful--
                batchReport.failed++
                batchReports.set(batchId, batchReport)
            }

            return NextResponse.json({
                success: true,
                message: `Test ${testId} deleted successfully`,
                report: batchReport
            })
        }

        // Delete entire batch
        const testIds = batchReport.files
            .filter(f => f.testId)
            .map(f => f.testId as string)

        for (const id of testIds) {
            // Delete questions first
            await prisma.question.deleteMany({ where: { mockTestId: id } })
            // Delete the test
            await prisma.mockTest.delete({ where: { id } })
        }

        // Remove batch from memory
        batchReports.delete(batchId)

        return NextResponse.json({
            success: true,
            message: `Batch ${batchId} deleted successfully (${testIds.length} tests removed)`
        })

    } catch (error: any) {
        console.error('[PYQ-BULK] Delete error:', error)
        return NextResponse.json({ error: error.message || 'Delete failed' }, { status: 500 })
    }
}
