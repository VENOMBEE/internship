/**
 * Smart PYQ Filename Parser
 * Parses messy intern-generated filenames to extract test details
 * 
 * Example inputs:
 * - Sarkari_Parcha_SSC_CGL_TIER1_18JUL2023_SHIFT2_English.docx
 * - Sarkari_Parcha_CGL_26-Sept2023_Shift-1_English.docx
 * - Sarkari_Parcha_SSC-GD_18/11/2021_SHIFT1_General Intelligence and Reasoning.docx
 * - Sarkari_Parcha_CGL_08_10_2024__12_30 PM - 2_30 PM_General Awareness.docx
 */

export interface ParsedFilename {
    originalFilename: string
    category: string | null       // SSC, RRB, etc.
    examType: string | null       // CGL, CHSL, GD, MTS, etc.
    date: string | null           // Formatted date like "26 Sep 2023"
    year: number | null           // Year extracted from date
    shift: string | null          // "Shift 1", "Shift 2" or null for time-based
    section: string | null        // English, Reasoning, General Awareness, etc.
    generatedName: string         // Final formatted test name
    confidence: number            // 0-100 confidence score
    warnings: string[]            // Any parsing issues
}

// Known exam categories
const KNOWN_CATEGORIES = ['SSC', 'RRB', 'UPSC', 'BANKING', 'RAILWAY', 'STATE']

// Known exam types with their variants
const EXAM_TYPE_MAP: Record<string, string> = {
    'CGL': 'CGL',
    'CHSL': 'CHSL',
    'MTS': 'MTS',
    'GD': 'GD',
    'CONSTABLE': 'GD',
    'CPO': 'CPO',
    'STENO': 'Stenographer',
    'STENOGRAPHER': 'Stenographer',
    'JE': 'JE',
    'JHT': 'JHT',
    'TIER1': '',  // Tier info, not exam type
    'TIER2': '',
    'TIER-1': '',
    'TIER-2': '',
    'NTPC': 'NTPC',
    'GROUP-D': 'Group D',
    'GROUPD': 'Group D',
    'ALP': 'ALP',
    'JEE': 'JE',
}

// Known sections with normalized names
const SECTION_MAP: Record<string, string> = {
    'ENGLISH': 'English',
    'ENGLISH LANGUAGE': 'English',
    'ENGLISH LANGUAGE AND COMPREHENSION': 'English',
    'REASONING': 'Reasoning',
    'GENERAL INTELLIGENCE': 'Reasoning',
    'GENERAL INTELLIGENCE AND REASONING': 'Reasoning',
    'GENERAL-INTELLIGENCE-AND-REASONING': 'Reasoning',
    'QUANTITATIVE APTITUDE': 'Quantitative Aptitude',
    'QUANTITATIVE': 'Quantitative Aptitude',
    'QUANT': 'Quantitative Aptitude',
    'APTITUDE': 'Quantitative Aptitude',
    'MATHS': 'Quantitative Aptitude',
    'MATHEMATICS': 'Quantitative Aptitude',
    'GENERAL AWARENESS': 'General Awareness',
    'GA': 'General Awareness',
    'GK': 'General Awareness',
    'GENERAL KNOWLEDGE': 'General Awareness',
    'CURRENT AFFAIRS': 'General Awareness',
    'HINDI': 'Hindi',
}

// Month mappings
const MONTH_MAP: Record<string, string> = {
    'JAN': 'Jan', 'JANUARY': 'Jan',
    'FEB': 'Feb', 'FEBRUARY': 'Feb',
    'MAR': 'Mar', 'MARCH': 'Mar',
    'APR': 'Apr', 'APRIL': 'Apr',
    'MAY': 'May',
    'JUN': 'Jun', 'JUNE': 'Jun',
    'JUL': 'Jul', 'JULY': 'Jul',
    'AUG': 'Aug', 'AUGUST': 'Aug',
    'SEP': 'Sep', 'SEPT': 'Sep', 'SEPTEMBER': 'Sep',
    'OCT': 'Oct', 'OCTOBER': 'Oct',
    'NOV': 'Nov', 'NOVEMBER': 'Nov',
    'DEC': 'Dec', 'DECEMBER': 'Dec',
}

export function parsePYQFilename(filename: string): ParsedFilename {
    const warnings: string[] = []
    let confidence = 100

    // Remove extension and common prefixes
    let cleaned = filename
        .replace(/\.(docx?|pdf)$/i, '')
        .replace(/^Sarkari[_\s-]*Parcha[_\s-]*/i, '')
        .replace(/_+/g, ' ')
        .replace(/-+/g, '-')
        .trim()

    // Extract category
    let category: string | null = null
    for (const cat of KNOWN_CATEGORIES) {
        const catRegex = new RegExp(`\\b${cat}\\b`, 'i')
        if (catRegex.test(cleaned)) {
            category = cat
            cleaned = cleaned.replace(catRegex, ' ')
            break
        }
    }

    // Extract exam type
    let examType: string | null = null
    for (const [variant, normalized] of Object.entries(EXAM_TYPE_MAP)) {
        const examRegex = new RegExp(`\\b${variant}\\b`, 'i')
        if (examRegex.test(cleaned)) {
            if (normalized) {
                examType = normalized
            }
            cleaned = cleaned.replace(examRegex, ' ')
        }
    }

    // Handle SSC-GD, SSC-CGL style formats
    if (!category && !examType) {
        const combinedMatch = filename.match(/SSC[_\-\s]*(CGL|CHSL|MTS|GD|CPO|JE)/i)
        if (combinedMatch) {
            category = 'SSC'
            examType = EXAM_TYPE_MAP[combinedMatch[1].toUpperCase()] || combinedMatch[1].toUpperCase()
        }
    }

    // Extract date - multiple formats
    let date: string | null = null
    let year: number | null = null

    // Format: 18JUL2023 or 21JULY2023
    const dateMatch1 = cleaned.match(/(\d{1,2})\s*([A-Za-z]{3,9})\s*(\d{4})/i)
    if (dateMatch1) {
        const day = dateMatch1[1].padStart(2, '0')
        const monthStr = dateMatch1[2].toUpperCase()
        const month = MONTH_MAP[monthStr] || monthStr.slice(0, 3)
        year = parseInt(dateMatch1[3])
        date = `${day} ${month} ${year}`
        cleaned = cleaned.replace(dateMatch1[0], ' ')
    }

    // Format: 26-Sept2023 or 26-Sep-2023
    const dateMatch2 = !date && cleaned.match(/(\d{1,2})[_\-\s]*([A-Za-z]{3,9})[_\-\s]*(\d{4})/i)
    if (dateMatch2) {
        const day = dateMatch2[1].padStart(2, '0')
        const monthStr = dateMatch2[2].toUpperCase()
        const month = MONTH_MAP[monthStr] || monthStr.slice(0, 3)
        year = parseInt(dateMatch2[3])
        date = `${day} ${month} ${year}`
        cleaned = cleaned.replace(dateMatch2[0], ' ')
    }

    // Format: 18/11/2021 or 08_10_2024 or 08-10-2024
    const dateMatch3 = !date && cleaned.match(/(\d{1,2})[\/\\_\-](\d{1,2})[\/\\_\-](\d{4})/)
    if (dateMatch3) {
        const day = dateMatch3[1].padStart(2, '0')
        const monthNum = parseInt(dateMatch3[2])
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
        const month = months[monthNum - 1] || 'Unknown'
        year = parseInt(dateMatch3[3])
        date = `${day} ${month} ${year}`
        cleaned = cleaned.replace(dateMatch3[0], ' ')
    }

    if (!date) {
        warnings.push('Could not extract date from filename')
        confidence -= 20
    }

    // Extract shift
    let shift: string | null = null
    const shiftMatch = cleaned.match(/shift[_\-\s]*(\d)/i)
    if (shiftMatch) {
        shift = `Shift ${shiftMatch[1]}`
        cleaned = cleaned.replace(shiftMatch[0], ' ')
    }

    // Check for time-based pattern (ignore as shift)
    const timePattern = /\d{1,2}[_:]?\d{2}\s*(?:AM|PM)/i
    if (timePattern.test(cleaned)) {
        // Don't set shift for time-based exams
        shift = null
        cleaned = cleaned.replace(/\d{1,2}[_:]?\d{2}\s*(?:AM|PM)[_\s-]*\d{1,2}[_:]?\d{2}\s*(?:AM|PM)/gi, ' ')
        cleaned = cleaned.replace(timePattern, ' ')
    }

    // Extract section
    let section: string | null = null
    const cleanedUpper = cleaned.toUpperCase().replace(/-/g, ' ').replace(/\s+/g, ' ').trim()

    for (const [variant, normalized] of Object.entries(SECTION_MAP)) {
        if (cleanedUpper.includes(variant)) {
            section = normalized
            break
        }
    }

    if (!section) {
        // Try to extract last meaningful word as section
        const lastPart = cleaned.split(/[\s_-]+/).filter(p => p.length > 2).pop()
        if (lastPart && lastPart.length > 3) {
            section = lastPart.charAt(0).toUpperCase() + lastPart.slice(1).toLowerCase()
            warnings.push(`Section guessed from filename: "${section}"`)
            confidence -= 10
        } else {
            warnings.push('Could not extract section from filename')
            confidence -= 15
        }
    }

    // Generate test name
    const nameParts: string[] = []
    if (category) nameParts.push(category)
    if (examType) nameParts.push(examType)
    if (date) nameParts.push(date)
    if (shift) nameParts.push(shift)
    if (section) nameParts.push(section)

    const generatedName = nameParts.join(' ') || filename.replace(/\.(docx?|pdf)$/i, '')

    // Adjust confidence
    if (!category) confidence -= 15
    if (!examType) confidence -= 15

    return {
        originalFilename: filename,
        category,
        examType,
        date,
        year,
        shift,
        section,
        generatedName,
        confidence: Math.max(0, confidence),
        warnings
    }
}

/**
 * Parse multiple filenames and generate a batch report
 */
export function parsePYQBatch(filenames: string[]): {
    results: ParsedFilename[]
    summary: {
        total: number
        highConfidence: number
        mediumConfidence: number
        lowConfidence: number
        categories: string[]
        examTypes: string[]
    }
} {
    const results = filenames.map(parsePYQFilename)

    const categories = [...new Set(results.map(r => r.category).filter(Boolean))] as string[]
    const examTypes = [...new Set(results.map(r => r.examType).filter(Boolean))] as string[]

    return {
        results,
        summary: {
            total: results.length,
            highConfidence: results.filter(r => r.confidence >= 80).length,
            mediumConfidence: results.filter(r => r.confidence >= 50 && r.confidence < 80).length,
            lowConfidence: results.filter(r => r.confidence < 50).length,
            categories,
            examTypes
        }
    }
}
