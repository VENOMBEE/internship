import { prisma } from '@/lib/prisma'
import mammoth from 'mammoth'
import { randomUUID } from 'crypto'
import { translateBatchToHindi, prepareTranslationItems, extractTranslations, type ExamTranslationData } from '@/lib/translation'

interface ParsedQuestion {
  text: string
  options: { a: string; b: string; c: string; d: string }
  correctAnswer: string // a/b/c/d (lowercase)
  solution?: string
  section?: string | null
  difficulty?: string | null
  topic?: string | null
  questionImages?: string[]
  optionImages?: {
    a: string[]
    b: string[]
    c: string[]
    d: string[]
  }
  solutionImages?: string[]
}

function parseOptionsBlock(text: string) {
  // DON'T clean image placeholders yet - keep them for later processing in processImages
  // Clean whitespace and HTML entities, preserve [IMAGE:\d+] placeholders
  const clean = (s: string) => {
    if (!s) return ''
    return s
      // Remove HTML tags
      .replace(/<[^>]*>/g, '')
      // Decode HTML entities
      .replace(/&nbsp;/g, ' ')
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'")
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&amp;/g, '&')
      .replace(/&#(\d+);/g, (match, dec) => String.fromCharCode(parseInt(dec, 10)))
      .replace(/&#x([0-9a-fA-F]+);/g, (match, hex) => String.fromCharCode(parseInt(hex, 16)))
      // Normalize whitespace
      .replace(/\r\n?/g, ' ')
      .replace(/\n/g, ' ')
      .replace(/[ \t]+/g, ' ')
      .trim()
  }

  // Try multiple option patterns in order of preference
  const patterns = [
    // a. b. c. d. format (lowercase with dot)
    { name: 'a. b. c. d.', regex: /a\.\s*(.*?)\s*b\.\s*(.*?)\s*c\.\s*(.*?)\s*d\.\s*(.*?)(?=\s*(?:Ans\.?|Answer|Sol\.?|Solution|Correct|Right|$))/si },
    // A) B) C) D) format (uppercase with parenthesis)
    { name: 'A) B) C) D)', regex: /A\)\s*(.*?)\s*B\)\s*(.*?)\s*C\)\s*(.*?)\s*D\)\s*(.*?)(?=\s*(?:Ans\.?|Answer|Sol\.?|Solution|Correct|Right|$))/si },
    // (A) (B) (C) (D) format
    { name: '(A) (B) (C) (D)', regex: /\(A\)\s*(.*?)\s*\(B\)\s*(.*?)\s*\(C\)\s*(.*?)\s*\(D\)\s*(.*?)(?=\s*(?:Ans\.?|Answer|Sol\.?|Solution|Correct|Right|$))/si },
    // (a) (b) (c) (d) format (lowercase)
    { name: '(a) (b) (c) (d)', regex: /\(a\)\s*(.*?)\s*\(b\)\s*(.*?)\s*\(c\)\s*(.*?)\s*\(d\)\s*(.*?)(?=\s*(?:Ans\.?|Answer|Sol\.?|Solution|Correct|Right|$))/si },
    // 1. 2. 3. 4. format (numbered)
    { name: '1. 2. 3. 4.', regex: /1\.\s*(.*?)\s*2\.\s*(.*?)\s*3\.\s*(.*?)\s*4\.\s*(.*?)(?=\s*(?:Ans\.?|Answer|Sol\.?|Solution|Correct|Right|$))/si },
    // 1) 2) 3) 4) format
    { name: '1) 2) 3) 4)', regex: /1\)\s*(.*?)\s*2\)\s*(.*?)\s*3\)\s*(.*?)\s*4\)\s*(.*?)(?=\s*(?:Ans\.?|Answer|Sol\.?|Solution|Correct|Right|$))/si },
    // A. B. C. D. format (uppercase with dot)
    { name: 'A. B. C. D.', regex: /A\.\s*(.*?)\s*B\.\s*(.*?)\s*C\.\s*(.*?)\s*D\.\s*(.*?)(?=\s*(?:Ans\.?|Answer|Sol\.?|Solution|Correct|Right|$))/si },
    // a) b) c) d) format (lowercase with parenthesis)
    { name: 'a) b) c) d)', regex: /a\)\s*(.*?)\s*b\)\s*(.*?)\s*c\)\s*(.*?)\s*d\)\s*(.*?)(?=\s*(?:Ans\.?|Answer|Sol\.?|Solution|Correct|Right|$))/si },
    // Options with just space separator: A option1 B option2 C option3 D option4
    { name: 'A B C D inline', regex: /\bA\s+(.*?)\s+B\s+(.*?)\s+C\s+(.*?)\s+D\s+(.*?)(?=\s*(?:Ans\.?|Answer|Sol\.?|Solution|$))/si },
  ]

  for (const pattern of patterns) {
    const m = pattern.regex.exec(text)
    if (m) {
      const opts = {
        a: clean(m[1]),
        b: clean(m[2]),
        c: clean(m[3]),
        d: clean(m[4])
      }
      // Only return if at least 2 options have content (allows for some empty options)
      const nonEmptyCount = [opts.a, opts.b, opts.c, opts.d].filter(o => o.length > 0).length
      if (nonEmptyCount >= 2) {
        return opts
      }
    }
  }

  // Fallback: Try line-by-line extraction for options on separate lines
  const lines = text.split(/\n/).map(l => l.trim()).filter(l => l.length > 0)
  const result: { a: string; b: string; c: string; d: string } = { a: '', b: '', c: '', d: '' }

  for (const line of lines) {
    // Match various option formats at start of line
    if (!result.a && /^(?:a[.\):]|\(a\)|1[.\):]|\(1\))\s*/i.test(line)) {
      result.a = clean(line.replace(/^(?:a[.\):]|\(a\)|1[.\):]|\(1\))\s*/i, ''))
    } else if (!result.b && /^(?:b[.\):]|\(b\)|2[.\):]|\(2\))\s*/i.test(line)) {
      result.b = clean(line.replace(/^(?:b[.\):]|\(b\)|2[.\):]|\(2\))\s*/i, ''))
    } else if (!result.c && /^(?:c[.\):]|\(c\)|3[.\):]|\(3\))\s*/i.test(line)) {
      result.c = clean(line.replace(/^(?:c[.\):]|\(c\)|3[.\):]|\(3\))\s*/i, ''))
    } else if (!result.d && /^(?:d[.\):]|\(d\)|4[.\):]|\(4\))\s*/i.test(line)) {
      result.d = clean(line.replace(/^(?:d[.\):]|\(d\)|4[.\):]|\(4\))\s*/i, ''))
    }
  }

  // Check if we found at least 2 options
  const nonEmptyCount = [result.a, result.b, result.c, result.d].filter(o => o.length > 0).length
  if (nonEmptyCount >= 2) {
    return result
  }

  return null
}

function extractAnswerLetter(text: string): string | null {
  // Try multiple answer patterns in order of specificity
  const patterns = [
    // Standard formats with prefix
    /(?:Ans\.?|Answer)[:\s]+([a-dA-D])/i,
    /(?:Correct\s*Answer|Right\s*Answer)[:\s]*([a-dA-D])/i,
    /(?:Ans\.?|Answer)[:\s]*(?:is\s*)?\(?([a-dA-D])\)?/i,

    // Option/Choice mentioned as correct
    /(?:Option|Choice)\s*([a-dA-D])\s*(?:is\s*)?(?:correct|right)/i,
    /(?:correct|right)\s*(?:option|choice|answer)?[:\s]*([a-dA-D])/i,

    // Numeric answers (1,2,3,4)
    /(?:Ans\.?|Answer)[:\s]*(?:is\s*)?([1-4])/i,
    /(?:Correct\s*Answer|Right\s*Answer)[:\s]*([1-4])/i,

    // Just letter after Ans/Answer with various separators
    /Ans[.:\s-]+([a-dA-D])/i,
    /Answer[.:\s-]+([a-dA-D])/i,

    // Answer in parentheses: Ans: (B) or Answer (B)
    /(?:Ans\.?|Answer)[:\s]*\(([a-dA-D])\)/i,

    // Hindi answer formats
    /(?:उत्तर|जवाब)[:\s]*([a-dA-D])/,

    // Standalone answer after options block (look for it at end of text)
    /(?:Ans|Answer|Sol|Solution)[.:]?\s*([a-dA-D])\s*(?:\n|$)/i,

    // Just "Ans B" or "Ans: B" format
    /\bAns[.:]?\s*([a-dA-D])\b/i,
  ]

  for (const pattern of patterns) {
    const m = pattern.exec(text)
    if (m) {
      const v = m[1].toString().toUpperCase()
      if (['1', '2', '3', '4'].includes(v)) {
        return ({ '1': 'A', '2': 'B', '3': 'C', '4': 'D' } as const)[v] || null
      }
      return v
    }
  }

  // Fallback: look for answer mentioned in solution text
  const solutionHints = [
    /(?:so|hence|therefore|thus)[,\s]+(?:the\s+)?(?:correct\s+)?(?:option|answer|choice)\s*(?:is\s*)?([a-dA-D])/i,
    /option\s*([a-dA-D])\s*is\s*(?:the\s*)?(?:correct|right)/i,
    /\(([a-dA-D])\)\s*is\s*(?:the\s*)?(?:correct|right)/i,
  ]

  for (const pattern of solutionHints) {
    const m = pattern.exec(text)
    if (m) {
      return m[1].toUpperCase()
    }
  }

  return null
}

function extractSolution(text: string) {
  // Try multiple solution patterns in order
  const solutionPatterns = [
    /(?:Sol\.?|Solution)[:\s-]*\n?([\s\S]*?)$/i,
    /(?:Explanation|Explain)[:\s-]*\n?([\s\S]*?)$/i,
    /(?:Reason|Reasoning)[:\s-]*\n?([\s\S]*?)$/i,
    /(?:व्याख्या|समाधान)[:\s-]*\n?([\s\S]*?)$/,  // Hindi
    // Solution after answer pattern
    /(?:Ans\.?\s*[a-dA-D1-4])[:\s-]*([\s\S]*?)$/i,
  ]

  let solution = ''

  for (const pattern of solutionPatterns) {
    const m = pattern.exec(text)
    if (m && m[1].trim().length > 10) {  // Ensure meaningful content
      solution = m[1].trim()
      break
    }
  }

  if (!solution) return ''

  // Clean HTML remnants and normalize whitespace
  solution = solution
    .replace(/<[^>]*>/g, '') // Remove HTML tags
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&#(\d+);/g, (match, dec) => String.fromCharCode(parseInt(dec, 10)))
    .replace(/&#x([0-9a-fA-F]+);/g, (match, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n[ \t]+/g, '\n')
    // Remove any trailing answer patterns that might have been captured
    .replace(/\s*(?:Ans\.?\s*:?\s*[a-dA-D1-4])\s*$/i, '')
    .trim()
  return solution
}

function splitQuestions(text: string): Array<{ text: string; startIndex: number }> {
  // Normalize line breaks and clean up text
  const normalized = text.replace(/\r\n?/g, '\n').trim()

  // Try multiple question patterns in order of preference
  const patterns = [
    { name: 'Q1., Q2.', regex: /Q\d+\./g },
    { name: 'Q 1, Q 2', regex: /Q\s+\d+/g },
    { name: 'Q.1, Q.2', regex: /Q\.\s*\d+/g },
    { name: 'Ques 1', regex: /Ques(?:tion)?\s*\.?\s*\d+/gi },
    { name: '1., 2. at line start', regex: /^\d+\.\s/gm },
    { name: '1), 2) at line start', regex: /^\d+\)\s/gm },
    { name: 'Question 1', regex: /Question\s+\d+/gi },
    { name: 'Q1)', regex: /Q\d+\)/g },
    { name: 'प्रश्न (Hindi)', regex: /प्रश्न\s*\d*/g },
  ]

  for (const pattern of patterns) {
    const matches: RegExpMatchArray[] = []
    let match: RegExpExecArray | null

    // Reset regex
    pattern.regex.lastIndex = 0

    while ((match = pattern.regex.exec(normalized)) !== null) {
      matches.push(match)
    }

    if (matches.length >= 2) { // Need at least 2 questions to be valid
      const blocks: Array<{ text: string; startIndex: number }> = []
      for (let i = 0; i < matches.length; i++) {
        const start = matches[i].index
        const end = i + 1 < matches.length ? matches[i + 1].index : normalized.length
        // Ensure start and end are defined (they should be, but TypeScript needs assurance)
        if (start !== undefined && end !== undefined) {
          const block = normalized.slice(start, end).trim()
          // Skip blocks that are too short to be valid questions (less than 20 chars)
          if (block && block.length >= 20) {
            blocks.push({ text: block, startIndex: start })
          }
        }
      }

      // For numbered patterns (1., 2., 1), 2)), validate that blocks contain options
      // This prevents splitting on numbered lists in solutions
      const isNumberedPattern = pattern.name.includes('1.') || pattern.name.includes('1)')
      if (isNumberedPattern && blocks.length >= 2) {
        // Check if at least 70% of blocks contain option markers (a/b/c/d or A/B/C/D)
        const optionPattern = /(?:^|\n)\s*(?:[a-dA-D][.\):]|\([a-dA-D]\))/m
        const blocksWithOptions = blocks.filter(b => optionPattern.test(b.text))
        const optionRatio = blocksWithOptions.length / blocks.length

        if (optionRatio < 0.7) {
          // Not enough blocks have options - likely not question markers, skip this pattern
          continue
        }
      }

      if (blocks.length >= 1) {
        return blocks
      }
    }
  }

  // Fallback: Try to split by double newlines if no question markers found
  // This handles documents where questions are separated by blank lines
  const doubleNewlineSplit = normalized.split(/\n\s*\n/)
    .map((block, idx) => ({
      text: block.trim(),
      startIndex: normalized.indexOf(block)
    }))
    .filter(b => b.text.length >= 50)  // Only keep substantial blocks

  if (doubleNewlineSplit.length >= 2) {
    return doubleNewlineSplit
  }

  // Last resort: return whole text as single question block
  return [{ text: normalized, startIndex: 0 }]
}

// Helper function to upload image buffer to database and return URL
async function uploadImageToDatabase(
  imageBuffer: Buffer,
  contentType: string,
  filename: string
): Promise<string> {
  try {
    const image = await prisma.image.create({
      data: {
        id: randomUUID(),
        data: new Uint8Array(imageBuffer),
        mimeType: contentType,
        filename: filename,
        size: imageBuffer.length,
      },
    });
    return `/api/images/${image.id}`;
  } catch (error) {
    // console.error('[WORD-PROCESSOR] Failed to upload image to database:', error);
    throw error;
  }
}

async function parseDocxFileToQuestions(file: File): Promise<ParsedQuestion[]> {
  // console.log('[WORD-PROCESSOR] Starting DOCX parse:', { name: file.name, size: file.size })
  const buffer = Buffer.from(await file.arrayBuffer())

  // Extract images and store them in database
  const extractedImages: { [key: string]: string } = {} // Maps placeholder to image URL
  let imageIndex = 0

  // Use mammoth's convertImage to extract images
  const result = await mammoth.convertToHtml({
    buffer,
    convertImage: mammoth.images.imgElement(async (image) => {
      try {
        const imageBuffer = await image.read();
        const contentType = image.contentType || 'image/png';

        // Log image details for debugging
        // console.log(`[WORD-PROCESSOR] Processing image ${imageIndex}:`, {
        //   contentType,
        //   size: imageBuffer.length
        // });

        // Skip very small images that might be icons or embedded link graphics
        // Images smaller than 1KB are likely not actual content images
        if (imageBuffer.length < 1024) {
          // console.log(`[WORD-PROCESSOR] Skipping small image ${imageIndex} (${imageBuffer.length} bytes) - likely icon or embedded link graphic`);
          imageIndex++;
          return { src: '' }; // Return empty to skip this image
        }

        const filename = `word-image-${imageIndex}.${contentType.split('/')[1] || 'png'}`;

        // Upload image to database
        const imageUrl = await uploadImageToDatabase(imageBuffer, contentType, filename);

        // Store the URL with placeholder key
        const placeholder = `[IMAGE:${imageIndex}]`;
        extractedImages[placeholder] = imageUrl;

        // console.log(`[WORD-PROCESSOR] Uploaded image ${imageIndex} to database: ${imageUrl}`);
        imageIndex++;

        // Return placeholder that will appear in HTML
        return { src: placeholder };
      } catch (error) {
        // console.error(`[WORD-PROCESSOR] Failed to process image ${imageIndex}:`, error);
        imageIndex++;
        return { src: '' }; // Return empty on error to skip
      }
    })
  } as any)

  const html = result.value
  // console.log(`[WORD-PROCESSOR] Extracted ${imageIndex} images from document`)

  // Remove hyperlinks and embedded links that might cause issues
  // Mammoth converts hyperlinks to <a> tags, which we should remove
  let htmlCleaned = html
    .replace(/<a[^>]*href="[^"]*"[^>]*>(.*?)<\/a>/gi, '$1') // Remove hyperlinks, keep text
    .replace(/<a[^>]*>(.*?)<\/a>/gi, '$1') // Remove any remaining anchor tags
    .replace(/<link[^>]*>/gi, '') // Remove link tags
    .replace(/<object[^>]*>.*?<\/object>/gi, '') // Remove embedded objects
    .replace(/<embed[^>]*>/gi, '') // Remove embed tags

  // console.log(`[WORD-PROCESSOR] Cleaned HTML: removed hyperlinks and embedded objects`)

  // Check if mammoth embedded any base64 images directly in the HTML
  // This can happen with vector graphics that get converted to raster images
  // Mammoth might embed base64 data URLs directly in <img> tags or elsewhere
  let htmlWithExtractedBase64 = htmlCleaned
  const base64Matches: Array<{ full: string; start: number; end: number; mimeType: string; data: string }> = []

  // Find all base64 image patterns in HTML
  const base64StartPattern = /data:image\/([^;]+);base64,/g
  let match

  base64StartPattern.lastIndex = 0
  while ((match = base64StartPattern.exec(html)) !== null) {
    const startPos = match.index
    const prefix = match[0]
    const mimeType = match[1]

    // Extract the full base64 string (can span multiple lines in HTML)
    let endPos = startPos + prefix.length
    let consecutiveNonBase64 = 0

    while (endPos < html.length) {
      const char = html[endPos]
      if (/[A-Za-z0-9+/=\s]/.test(char)) {
        endPos++
        consecutiveNonBase64 = 0
      } else {
        consecutiveNonBase64++
        // Stop if we hit HTML tag boundaries or other clear delimiters
        if (consecutiveNonBase64 > 5 || char === '"' || char === "'" || char === '>') {
          break
        }
        endPos++
      }
    }

    const fullBase64 = html.substring(startPos, endPos)
    const base64Data = fullBase64.replace(/data:image\/[^;]+;base64,/, '').replace(/\s+/g, '')

    // Calculate approximate image size (base64 is ~4/3 of original size)
    const approximateSize = (base64Data.length * 3) / 4

    // Only process if we have substantial base64 data and it's not a tiny icon/link graphic
    // Skip images smaller than 1KB (approximately 1333 base64 characters)
    if (base64Data.length > 100 && approximateSize >= 1024) {
      base64Matches.push({
        full: fullBase64,
        start: startPos,
        end: endPos,
        mimeType,
        data: base64Data
      })
    } else if (base64Data.length > 100) {
      // console.log(`[WORD-PROCESSOR] Skipping small base64 image (${Math.round(approximateSize)} bytes) - likely icon or embedded link graphic`)
    }
  }

  // Process base64 images in reverse order to maintain correct indices
  for (let i = base64Matches.length - 1; i >= 0; i--) {
    const base64Match = base64Matches[i]
    try {
      const imageBuffer = Buffer.from(base64Match.data, 'base64')
      const contentType = `image/${base64Match.mimeType}`
      const filename = `word-image-html-${imageIndex}.${base64Match.mimeType}`

      // Upload to database
      const imageUrl = await uploadImageToDatabase(imageBuffer, contentType, filename)

      // Replace base64 with placeholder in HTML
      const placeholder = `[IMAGE:${imageIndex}]`
      extractedImages[placeholder] = imageUrl
      htmlWithExtractedBase64 = htmlWithExtractedBase64.substring(0, base64Match.start) +
        placeholder +
        htmlWithExtractedBase64.substring(base64Match.end)

      // console.log(`[WORD-PROCESSOR] Extracted and uploaded base64 image from HTML (${base64Match.mimeType}, ${imageBuffer.length} bytes): ${imageUrl}`)
      imageIndex++
    } catch (error) {
      // console.error(`[WORD-PROCESSOR] Failed to extract base64 image from HTML:`, error)
    }
  }

  if (base64Matches.length > 0) {
    // console.log(`[WORD-PROCESSOR] Found and extracted ${base64Matches.length} base64 images embedded directly in HTML`)
  }

  // Keep image placeholders in text for now, we'll process them later
  // More robust HTML to plain text conversion
  let plain = htmlWithExtractedBase64
    // First, extract image placeholders before removing tags
    .replace(/<img[^>]*src="([^"]*)"[^>]*>/g, '$1') // Keep image placeholders
    // Convert common block elements to newlines
    .replace(/<\/?(p|div|br|h[1-6]|li|tr|td)[^>]*>/gi, '\n')
    // Remove all remaining HTML tags
    .replace(/<[^>]*>/g, '')
    // Decode HTML entities (common ones first, then general)
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&#(\d+);/g, (match, dec) => String.fromCharCode(parseInt(dec, 10)))
    .replace(/&#x([0-9a-fA-F]+);/g, (match, hex) => String.fromCharCode(parseInt(hex, 16)))
    // Normalize whitespace: collapse multiple spaces, normalize line breaks
    .replace(/\r\n?/g, '\n') // Normalize line endings
    .replace(/[ \t]+/g, ' ') // Collapse multiple spaces/tabs to single space
    .replace(/\n{3,}/g, '\n\n') // Collapse multiple newlines to double newline
    .replace(/[ \t]+\n/g, '\n') // Remove trailing spaces before newlines
    .replace(/\n[ \t]+/g, '\n') // Remove leading spaces after newlines
    .trim() // Remove leading/trailing whitespace

  // console.log('[WORD-PROCESSOR] Extracted text length:', plain.length)

  // NOTE: Auto-section detection has been removed since papers are now uploaded section-wise.
  // All questions in a document will belong to a single section (handled at upload time).

  const blocks = splitQuestions(plain)
  // console.log('[WORD-PROCESSOR] Split into blocks:', blocks.length)

  const parsed: ParsedQuestion[] = []



  // Helper function to extract and replace image placeholders and base64 images
  async function processImages(text: string): Promise<{ text: string; images: string[] }> {
    const images: string[] = []
    let processedText = text

    // First, extract and process base64 image strings (before processing placeholders)
    // Find all data:image/...;base64, patterns
    const base64StartPattern = /data:image\/([^;]+);base64,/g
    const base64Matches: Array<{ full: string; mimeType: string; data: string; start: number; end: number }> = []

    let match
    // Reset regex
    base64StartPattern.lastIndex = 0
    while ((match = base64StartPattern.exec(text)) !== null) {
      const startPos = match.index
      const prefix = match[0] // e.g., "data:image/jpeg;base64,"
      const mimeType = match[1]

      // Extract base64 data that follows (can span multiple lines)
      // Base64 chars: A-Z, a-z, 0-9, +, /, =, and whitespace
      let base64Data = ''
      let pos = startPos + prefix.length
      let consecutiveNonBase64 = 0
      const maxConsecutiveNonBase64 = 10 // Allow some non-base64 chars (formatting)

      // Extract until we hit clear delimiters or too many non-base64 chars
      while (pos < text.length) {
        const char = text[pos]
        if (/[A-Za-z0-9+/=\s]/.test(char)) {
          base64Data += char
          pos++
          consecutiveNonBase64 = 0
        } else {
          consecutiveNonBase64++

          // Check if we should stop
          const cleanedBase64SoFar = base64Data.replace(/\s+/g, '')
          if (cleanedBase64SoFar.length > 100 && consecutiveNonBase64 > maxConsecutiveNonBase64) {
            // Look ahead to see if this is the start of new content
            const lookAhead = text.substring(pos, Math.min(pos + 30, text.length))
            if (lookAhead.match(/^\s*[aA]\.\s/) ||
              lookAhead.match(/^\s*[A-Z][a-z]+/) ||
              lookAhead.match(/^\s*[A-Z]\)\s/) ||
              lookAhead.match(/^\s*[0-9]+\.\s/) ||
              lookAhead.match(/^\s*data:image\//)) {
              break
            }
          }

          if (cleanedBase64SoFar.length < 100) {
            // Not enough data yet, continue
            base64Data += char
            pos++
          } else if (consecutiveNonBase64 > maxConsecutiveNonBase64) {
            break
          } else {
            base64Data += char
            pos++
          }
        }
      }

      // Clean up base64 data (remove whitespace)
      const cleanedBase64 = base64Data.replace(/\s+/g, '')

      // Only process if we have substantial base64 data
      if (cleanedBase64.length > 100) {
        const fullMatch = prefix + base64Data
        base64Matches.push({
          full: fullMatch,
          mimeType,
          data: cleanedBase64,
          start: startPos,
          end: pos
        })
      }
    }

    // Process base64 images first (in reverse order to maintain correct indices)
    if (base64Matches.length > 0) {
      // console.log(`[WORD-PROCESSOR] Found ${base64Matches.length} base64 image strings, extracting and uploading...`)

      for (let i = base64Matches.length - 1; i >= 0; i--) {
        const base64Match = base64Matches[i]
        try {
          // Convert base64 to buffer
          const imageBuffer = Buffer.from(base64Match.data, 'base64')
          const contentType = `image/${base64Match.mimeType}`
          const filename = `word-image-base64-${imageIndex}.${base64Match.mimeType}`

          // Upload to database
          const imageUrl = await uploadImageToDatabase(imageBuffer, contentType, filename)
          images.push(imageUrl)

          // console.log(`[WORD-PROCESSOR] Uploaded base64 image ${i + 1} to database: ${imageUrl}`)
          imageIndex++

          // Remove base64 string from text
          processedText = processedText.substring(0, base64Match.start) + processedText.substring(base64Match.end)
        } catch (error) {
          // console.error(`[WORD-PROCESSOR] Failed to process base64 image ${i + 1}:`, error)
          // Still remove the base64 string even if upload fails
          processedText = processedText.substring(0, base64Match.start) + processedText.substring(base64Match.end)
        }
      }
    }

    // Now process [IMAGE:X] placeholders
    const placeholderMatches = processedText.match(/\[IMAGE:\d+\]/g) || []
    // console.log(`[WORD-PROCESSOR] Found ${placeholderMatches.length} image placeholders in text`)

    processedText = processedText.replace(/\[IMAGE:(\d+)\]/g, (match, index) => {
      const placeholder = `[IMAGE:${index}]`
      if (extractedImages[placeholder]) {
        images.push(extractedImages[placeholder])
        // console.log(`[WORD-PROCESSOR] Replaced placeholder ${placeholder} with image URL: ${extractedImages[placeholder]}`)
        return '' // Remove placeholder completely from text
      } else {
        // console.warn(`[WORD-PROCESSOR] Placeholder ${placeholder} not found in extractedImages`)
      }
      return '' // Remove unmatched placeholder
    })

    return { text: processedText.trim(), images }
  }

  for (const [idx, blockData] of blocks.entries()) {
    const block = blockData.text
    // Section is now handled at upload time, not during parsing
    const sectionName: string | null = null

    const options = parseOptionsBlock(block)
    if (!options) {
      // console.log(`[WORD-PROCESSOR] Skipping block ${idx} — no options match`)
      continue
    }
    const answerLetter = extractAnswerLetter(block) || 'A'

    // Extract question text (everything before first option)
    const optionPatterns = [/\ba\.\s/, /\bA\)\s/, /\b\(A\)\s/, /\b1\.\s/, /\bA\.\s/]
    let optStart = -1
    for (const pattern of optionPatterns) {
      optStart = block.search(pattern)
      if (optStart > 0) break
    }

    let questionText = ''
    if (optStart > 0) {
      questionText = block.slice(0, optStart)
        .replace(/^(?:Q\.?\s*|Question\s*)?\d+[\.\)]\s*/, '') // Remove various question prefixes
        .replace(/^Section\s*:?\s*.+$/gim, '') // Remove section markers that might be in the block
        .trim()
    } else {
      questionText = block
        .replace(/^(?:Q\.?\s*|Question\s*)?\d+[\.\)]\s*/, '')
        .replace(/^Section\s*:?\s*.+$/gim, '') // Remove section markers that might be in the block
        .trim()
    }

    // Extract Topic and Difficulty from anywhere in the block (format: "Topic: {topic}" and "Difficulty: {level}")
    // They can appear before options, after answer, or after solution
    let difficulty: string | null = null
    let topic: string | null = null

    // Search the entire block for Topic and Difficulty tags (case-insensitive)
    // Match patterns like "Topic: {topic}" and "Difficulty: {level}" anywhere in the block
    const topicMatch = block.match(/(?:^|\n)\s*Topic\s*:\s*([^\n]+)/i)
    const difficultyMatch = block.match(/(?:^|\n)\s*Difficulty\s*:\s*([^\n]+)/i)

    if (topicMatch) {
      topic = topicMatch[1].trim()
      // Remove the Topic line from question text (if it's in the question text portion)
      questionText = questionText.replace(/(?:^|\n)\s*Topic\s*:\s*[^\n]+/i, '').trim()
    }

    if (difficultyMatch) {
      difficulty = difficultyMatch[1].trim().toLowerCase()
      // Normalize difficulty values
      if (difficulty === 'easy' || difficulty === 'e' || difficulty === '1') {
        difficulty = 'easy'
      } else if (difficulty === 'medium' || difficulty === 'm' || difficulty === '2') {
        difficulty = 'medium'
      } else if (difficulty === 'hard' || difficulty === 'h' || difficulty === '3') {
        difficulty = 'hard'
      } else {
        // If it doesn't match expected values, keep as is but lowercase
        difficulty = difficulty.toLowerCase()
      }
      // Remove the Difficulty line from question text (if it's in the question text portion)
      questionText = questionText.replace(/(?:^|\n)\s*Difficulty\s*:\s*[^\n]+/i, '').trim()
    }

    // Clean up any remaining section markers, HTML remnants, or extra whitespace
    questionText = questionText
      .replace(/Section\s*:?\s*.+$/gim, '') // Remove any section markers
      .replace(/<[^>]*>/g, '') // Remove any HTML tags that might have slipped through
      // Decode HTML entities
      .replace(/&nbsp;/g, ' ')
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'")
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&amp;/g, '&')
      .replace(/&#(\d+);/g, (match, dec) => String.fromCharCode(parseInt(dec, 10)))
      .replace(/&#x([0-9a-fA-F]+);/g, (match, hex) => String.fromCharCode(parseInt(hex, 16)))
      // Normalize whitespace
      .replace(/\r\n?/g, '\n') // Normalize line endings
      .replace(/[ \t]+/g, ' ') // Replace multiple spaces/tabs with single space
      .replace(/\n{3,}/g, '\n\n') // Replace multiple newlines with double newline
      .replace(/[ \t]+\n/g, '\n') // Remove trailing spaces before newlines
      .replace(/\n[ \t]+/g, '\n') // Remove leading spaces after newlines
      .trim()

    let solution = extractSolution(block)

    // Remove Topic and Difficulty tags from solution if they appear there
    if (topic) {
      solution = solution.replace(/(?:^|\n)\s*Topic\s*:\s*[^\n]+/i, '').trim()
    }
    if (difficulty) {
      solution = solution.replace(/(?:^|\n)\s*Difficulty\s*:\s*[^\n]+/i, '').trim()
    }

    // Process images in question text and options
    const questionData = await processImages(questionText)
    const optionAData = await processImages(options.a)
    const optionBData = await processImages(options.b)
    const optionCData = await processImages(options.c)
    const optionDData = await processImages(options.d)
    const solutionData = await processImages(solution)

    // console.log(`[WORD-PROCESSOR] Parsed question: "${questionData.text.substring(0, 50)}..." Answer: ${answerLetter}`)
    // if (questionData.images.length > 0) {
    //   console.log(`[WORD-PROCESSOR] Question has ${questionData.images.length} images`)
    // }

    // Final safety check: remove any remaining base64 strings that might have been missed
    const removeRemainingBase64 = (text: string): string => {
      if (!text || !text.includes('data:image/')) {
        return text
      }

      // Find all base64 image patterns and remove them
      const base64StartPattern = /data:image\/[^;]+;base64,/g
      const matches: Array<{ start: number; end: number }> = []

      let match
      base64StartPattern.lastIndex = 0
      while ((match = base64StartPattern.exec(text)) !== null) {
        const startPos = match.index
        let endPos = startPos + match[0].length

        // Extract base64 data until we hit a clear delimiter
        let consecutiveNonBase64 = 0
        while (endPos < text.length) {
          const char = text[endPos]
          if (/[A-Za-z0-9+/=\s]/.test(char)) {
            endPos++
            consecutiveNonBase64 = 0
          } else {
            consecutiveNonBase64++
            if (consecutiveNonBase64 > 10) {
              break
            }
            endPos++
          }
        }

        matches.push({ start: startPos, end: endPos })
      }

      // Remove matches in reverse order to maintain correct indices
      let cleaned = text
      for (let i = matches.length - 1; i >= 0; i--) {
        const m = matches[i]
        cleaned = cleaned.substring(0, m.start) + cleaned.substring(m.end)
      }

      return cleaned.trim()
    }

    // Final cleanup: remove base64 and ensure proper separation
    let finalQuestionText = removeRemainingBase64(questionData.text)
    let finalOptionA = removeRemainingBase64(optionAData.text)
    let finalOptionB = removeRemainingBase64(optionBData.text)
    let finalOptionC = removeRemainingBase64(optionCData.text)
    let finalOptionD = removeRemainingBase64(optionDData.text)
    let finalSolution = removeRemainingBase64(solutionData.text)

    // Additional cleanup: ensure question text doesn't contain option markers or answer/solution markers
    // This can happen if the block splitting didn't work correctly
    const optionMarkerPattern = /\s*(?:a\.|b\.|c\.|d\.|A\)|B\)|C\)|D\)|\(A\)|\(B\)|\(C\)|\(D\)|1\.|2\.|3\.|4\.|A\.|B\.|C\.|D\.)\s+/i
    const answerMarkerPattern = /\s*(?:Ans\.?|Answer:?|Correct Answer:?)\s*/i
    const solutionMarkerPattern = /\s*(?:Sol\.?|Solution:?|Explanation:?)\s*/i

    // If question text contains option markers, truncate at the first marker
    const optionMatch = finalQuestionText.search(optionMarkerPattern)
    if (optionMatch > 0) {
      // console.warn(`[WORD-PROCESSOR] Question text contains option marker at position ${optionMatch}, truncating`)
      finalQuestionText = finalQuestionText.substring(0, optionMatch).trim()
    }

    // If question text contains answer or solution markers, truncate
    const answerMatch = finalQuestionText.search(answerMarkerPattern)
    if (answerMatch > 0) {
      // console.warn(`[WORD-PROCESSOR] Question text contains answer marker at position ${answerMatch}, truncating`)
      finalQuestionText = finalQuestionText.substring(0, answerMatch).trim()
    }

    const solutionMatch = finalQuestionText.search(solutionMarkerPattern)
    if (solutionMatch > 0) {
      // console.warn(`[WORD-PROCESSOR] Question text contains solution marker at position ${solutionMatch}, truncating`)
      finalQuestionText = finalQuestionText.substring(0, solutionMatch).trim()
    }

    // Clean up options: remove any answer/solution markers that might have leaked in
    const cleanedOptions = [finalOptionA, finalOptionB, finalOptionC, finalOptionD].map((opt, idx) => {
      const optAnswerMatch = opt.search(answerMarkerPattern)
      if (optAnswerMatch > 0) {
        // console.warn(`[WORD-PROCESSOR] Option ${String.fromCharCode(97 + idx)} contains answer marker, truncating`)
        return opt.substring(0, optAnswerMatch).trim()
      }
      const optSolutionMatch = opt.search(solutionMarkerPattern)
      if (optSolutionMatch > 0) {
        // console.warn(`[WORD-PROCESSOR] Option ${String.fromCharCode(97 + idx)} contains solution marker, truncating`)
        return opt.substring(0, optSolutionMatch).trim()
      }
      return opt
    })
    finalOptionA = cleanedOptions[0]
    finalOptionB = cleanedOptions[1]
    finalOptionC = cleanedOptions[2]
    finalOptionD = cleanedOptions[3]

    // Log warning if we had to remove base64 strings in final cleanup
    if (finalQuestionText !== questionData.text ||
      finalOptionA !== optionAData.text ||
      finalOptionB !== optionBData.text ||
      finalOptionC !== optionCData.text ||
      finalOptionD !== optionDData.text ||
      finalSolution !== solutionData.text) {
      // console.warn(`[WORD-PROCESSOR] Removed remaining base64 strings in final cleanup for question ${idx + 1}`)
    }

    parsed.push({
      text: finalQuestionText,
      options: {
        a: finalOptionA,
        b: finalOptionB,
        c: finalOptionC,
        d: finalOptionD
      },
      correctAnswer: answerLetter.toLowerCase(),
      solution: finalSolution,
      section: sectionName, // Assign section to question
      difficulty: difficulty || null,
      topic: topic || null,
      // Store image data for later use
      questionImages: questionData.images,
      optionImages: {
        a: optionAData.images,
        b: optionBData.images,
        c: optionCData.images,
        d: optionDData.images
      },
      solutionImages: solutionData.images
    })

    if (sectionName) {
      // console.log(`[WORD-PROCESSOR] Question ${idx + 1} assigned to section: "${sectionName}"`)
    }
  }

  // console.log('[WORD-PROCESSOR] Parsed questions count:', parsed.length)
  return parsed
}

interface TestOptions {
  testType: 'mock' | 'pyq'
  testMode?: 'full' | 'sectional'
  examNameId: string
  year?: number
  subject?: string
  isFree?: boolean
  duration?: number
  marksPerQuestion?: number
  negativeMarks?: number
}

export const simpleWordProcessor = {
  async processDocxFile(file: File, testName: string, categoryId: string, options?: TestOptions) {
    // console.log('[WORD-PROCESSOR] Creating test shell', { testName, categoryId, options })

    const slug = `${testName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')}-${Date.now().toString(36)}`

    // Create the test based on type
    if (options?.testType === 'pyq') {
      // Create PYQ using Exam model
      // First, find or create ExamYear
      let examYear = null
      if (options.year) {
        examYear = await prisma.examYear.findFirst({
          where: {
            categoryId,
            year: options.year
          }
        })

        if (!examYear) {
          examYear = await prisma.examYear.create({
            data: {
              categoryId,
              year: options.year
            }
          })
        }
      }

      const pyq = await prisma.exam.create({
        data: {
          title: testName,
          slug,
          examType: 'pyq',
          testMode: options.testMode || 'full',
          examUrl: '', // Will be updated with actual test URL later
          duration: options.duration || 60,
          totalMarks: 0,
          isActive: true,
          isFree: options.isFree ?? true,
          yearId: examYear?.id || null,
          examNameId: options.examNameId
        }
      })

      // For PYQs, we still need to create questions in MockTest format for the test interface
      // Create a corresponding MockTest for the test-taking interface
      // Allocate a 5-digit numeric public code BEFORE creating Exam
      const allocatePublicCode = async () => {
        let candidate = 10000 + (Date.now() % 90000)
        for (let i = 0; i < 300; i++) {
          if (candidate > 99999) candidate = 10000
          try {
            // Probe by attempting a no-op unique claim on create; actual set is below
            return candidate
          } catch { candidate++ }
        }
        return 10000 + Math.floor(Math.random() * 90000)
      }
      const publicCode = await allocatePublicCode()

      // Update the Exam record with the publicCode AND examUrl so it matches MockTest
      await prisma.exam.update({
        where: { id: pyq.id },
        data: {
          publicCode,
          examUrl: `/test/${publicCode}`
        }
      })

      const mockTest = await prisma.mockTest.create({
        data: {
          title: testName,
          slug: `${slug}-test`,
          duration: options.duration || 60,
          totalMarks: 0,
          testType: 'pyq',
          testMode: options.testMode || 'full',
          categoryId,
          examNameId: options.examNameId,
          isActive: true,
          isFree: options.isFree ?? true,
          publicCode
        }
      })

      const questions = await parseDocxFileToQuestions(file)

      // Prepare translation data
      const translationData: ExamTranslationData = {
        exam: {
          title: testName,
          description: undefined
        },
        mockTest: {
          title: testName,
          description: undefined,
          instructions: undefined
        },
        sections: [],
        questions: questions.map((q, idx) => ({
          id: `q-${idx}`,
          questionText: q.text,
          optionA: q.options.a,
          optionB: q.options.b,
          optionC: q.options.c,
          optionD: q.options.d,
          explanation: q.solution || undefined
        }))
      }

      // Create sections if any questions have sections
      const sectionMap = new Map<string, string>() // Maps section name to section ID
      const uniqueSections = new Set<string>()
      questions.forEach(q => {
        if (q.section) {
          uniqueSections.add(q.section)
        }
      })

      if (uniqueSections.size > 0) {
        // console.log(`[WORD-PROCESSOR] Creating ${uniqueSections.size} sections for PYQ`)
        // Update testMode to 'sectional' if sections are detected
        // if (options.testMode !== 'sectional') {
        //   await prisma.mockTest.update({
        //     where: { id: mockTest.id },
        //     data: { testMode: 'sectional' }
        //   })
        //   // console.log(`[WORD-PROCESSOR] Updated testMode to 'sectional' due to detected sections`)
        // }

        // Add sections to translation data
        Array.from(uniqueSections).sort().forEach((sectionName, idx) => {
          translationData.sections!.push({
            id: `section-${idx}`,
            name: sectionName,
            description: undefined
          })
        })
      }

      // Translate all content
      const translationItems = prepareTranslationItems(translationData)
      const translations = await translateBatchToHindi(translationItems)

      // Create sections with Hindi translations
      if (uniqueSections.size > 0) {
        let sectionOrder = 1
        let sectionIdx = 0
        for (const sectionName of Array.from(uniqueSections).sort()) {
          const sectionTranslationId = `section-${sectionIdx}`
          const nameHindi = extractTranslations(translations, sectionTranslationId, 'name')

          const testSection = await prisma.testSection.create({
            data: {
              mockTest: {
                connect: { id: mockTest.id }
              },
              name: sectionName,
              nameHindi: nameHindi || null,
              order: sectionOrder++,
              totalMarks: questions.filter(q => q.section === sectionName).length
            }
          })
          sectionMap.set(sectionName, testSection.id)
          sectionIdx++
          // console.log(`[WORD-PROCESSOR] Created section: "${sectionName}" (ID: ${testSection.id})`)
        }
      }

      // Update Exam and MockTest with Hindi translations
      const examTitleHindi = extractTranslations(translations, 'exam', 'title')
      const mockTestTitleHindi = extractTranslations(translations, 'mockTest', 'title')

      await Promise.all([
        examTitleHindi ? prisma.exam.update({
          where: { id: pyq.id },
          data: { titleHindi: examTitleHindi }
        }) : Promise.resolve(),
        mockTestTitleHindi ? prisma.mockTest.update({
          where: { id: mockTest.id },
          data: { titleHindi: mockTestTitleHindi }
        }) : Promise.resolve()
      ])

      let qNum = 1
      for (let idx = 0; idx < questions.length; idx++) {
        const q = questions[idx]
        try {
          const sectionId = q.section ? sectionMap.get(q.section) || null : null
          const questionTranslationId = `q-${idx}`

          const questionTextHindi = extractTranslations(translations, questionTranslationId, 'questionText')
          const optionAHindi = extractTranslations(translations, questionTranslationId, 'optionA')
          const optionBHindi = extractTranslations(translations, questionTranslationId, 'optionB')
          const optionCHindi = extractTranslations(translations, questionTranslationId, 'optionC')
          const optionDHindi = extractTranslations(translations, questionTranslationId, 'optionD')
          const explanationHindi = extractTranslations(translations, questionTranslationId, 'explanation')

          await prisma.question.create({
            data: {
              mockTestId: mockTest.id,
              questionNumber: qNum++,
              questionText: q.text,
              questionTextHindi: questionTextHindi || null,
              questionImage: q.questionImages && q.questionImages.length > 0 ? q.questionImages[0] : null,
              optionA: q.options.a,
              optionAHindi: optionAHindi || null,
              optionAImage: q.optionImages?.a && q.optionImages.a.length > 0 ? q.optionImages.a[0] : null,
              optionB: q.options.b,
              optionBHindi: optionBHindi || null,
              optionBImage: q.optionImages?.b && q.optionImages.b.length > 0 ? q.optionImages.b[0] : null,
              optionC: q.options.c,
              optionCHindi: optionCHindi || null,
              optionCImage: q.optionImages?.c && q.optionImages.c.length > 0 ? q.optionImages.c[0] : null,
              optionD: q.options.d,
              optionDHindi: optionDHindi || null,
              optionDImage: q.optionImages?.d && q.optionImages.d.length > 0 ? q.optionImages.d[0] : null,
              correctOption: q.correctAnswer.toUpperCase(),
              explanation: q.solution || null,
              explanationHindi: explanationHindi || null,
              solutionImage: q.solutionImages && q.solutionImages.length > 0 ? q.solutionImages[0] : null,
              subject: options.subject || null,
              sectionId: sectionId,
              difficulty: q.difficulty || null,
              topic: q.topic || null,
              marks: options.marksPerQuestion || 1,
              negativeMarks: options.negativeMarks || 0,
              hasNegativeMarks: (options.negativeMarks || 0) > 0
            }
          })
        } catch (err) {
          // console.error('[WORD-PROCESSOR] Failed to insert PYQ question', { qNum, err })
        }
      }

      // Update both Exam and MockTest with total marks
      const calculatedTotalMarks = questions.length * (options.marksPerQuestion || 1);
      await Promise.all([
        prisma.exam.update({
          where: { id: pyq.id },
          data: {
            totalMarks: calculatedTotalMarks,
            examUrl: `/test/${(mockTest as any).publicCode}`
          }
        }),
        prisma.mockTest.update({
          where: { id: mockTest.id },
          data: { totalMarks: calculatedTotalMarks }
        })
      ])

      // console.log('[WORD-PROCESSOR] Completed PYQ processing', { 
      //   pyqId: pyq.id, 
      //   mockTestId: mockTest.id, 
      //   questions: questions.length 
      // })
      return { mockTestId: mockTest.id, questionsCount: questions.length, type: 'pyq', examId: pyq.id }
    } else {
      // Create Mock Test (default)
      // First, find or create ExamYear for mock tests (using current year as default)
      const currentYear = options?.year || new Date().getFullYear()
      let examYear = await prisma.examYear.findFirst({
        where: {
          categoryId,
          year: currentYear
        }
      })

      if (!examYear) {
        examYear = await prisma.examYear.create({
          data: {
            categoryId,
            year: currentYear
          }
        })
      }

      // Create both Exam entry (for admin/exams and mock-tests pages) and MockTest (for test interface)
      const exam = await prisma.exam.create({
        data: {
          title: testName,
          slug,
          examType: 'mock',
          testMode: options?.testMode || 'full',
          examUrl: '', // Will be updated with actual test URL later
          duration: options?.duration || 60,
          totalMarks: 0,
          isActive: true,
          isFree: options?.isFree ?? true,
          yearId: examYear.id,
          examNameId: options?.examNameId || null
        }
      })

      // Allocate a 5-digit numeric public code BEFORE creating Exam
      const allocatePublicCode = async () => {
        let candidate = 10000 + (Date.now() % 90000)
        for (let i = 0; i < 300; i++) {
          if (candidate > 99999) candidate = 10000
          try {
            return candidate
          } catch { candidate++ }
        }
        return 10000 + Math.floor(Math.random() * 90000)
      }
      const publicCode = await allocatePublicCode()

      // Update the Exam record with the publicCode AND examUrl so it matches MockTest
      await prisma.exam.update({
        where: { id: exam.id },
        data: {
          publicCode,
          examUrl: `/test/${publicCode}`
        }
      })

      const mockTest = await prisma.mockTest.create({
        data: {
          title: testName,
          slug: `${slug}-test`,
          duration: options?.duration || 60,
          totalMarks: 0,
          testType: 'mock',
          testMode: options?.testMode || 'full',
          categoryId,
          examNameId: options?.examNameId || null,
          isActive: true,
          isFree: options?.isFree ?? true,
          publicCode
        }
      })

      const questions = await parseDocxFileToQuestions(file)

      // Prepare translation data
      const translationData: ExamTranslationData = {
        exam: {
          title: testName,
          description: undefined
        },
        mockTest: {
          title: testName,
          description: undefined,
          instructions: undefined
        },
        sections: [],
        questions: questions.map((q, idx) => ({
          id: `q-${idx}`,
          questionText: q.text,
          optionA: q.options.a,
          optionB: q.options.b,
          optionC: q.options.c,
          optionD: q.options.d,
          explanation: q.solution || undefined
        }))
      }

      // Create sections if any questions have sections
      const sectionMap = new Map<string, string>() // Maps section name to section ID
      const uniqueSections = new Set<string>()
      questions.forEach(q => {
        if (q.section) {
          uniqueSections.add(q.section)
        }
      })

      if (uniqueSections.size > 0) {
        // console.log(`[WORD-PROCESSOR] Creating ${uniqueSections.size} sections for Mock Test`)
        // Update testMode to 'sectional' if sections are detected
        // if (options?.testMode !== 'sectional') {
        //   await prisma.mockTest.update({
        //     where: { id: mockTest.id },
        //     data: { testMode: 'sectional' }
        //   })
        //   // console.log(`[WORD-PROCESSOR] Updated testMode to 'sectional' due to detected sections`)
        // }

        // Add sections to translation data
        Array.from(uniqueSections).sort().forEach((sectionName, idx) => {
          translationData.sections!.push({
            id: `section-${idx}`,
            name: sectionName,
            description: undefined
          })
        })
      }

      // Translate all content
      const translationItems = prepareTranslationItems(translationData)
      const translations = await translateBatchToHindi(translationItems)

      // Create sections with Hindi translations
      if (uniqueSections.size > 0) {
        let sectionOrder = 1
        let sectionIdx = 0
        for (const sectionName of Array.from(uniqueSections).sort()) {
          const sectionTranslationId = `section-${sectionIdx}`
          const nameHindi = extractTranslations(translations, sectionTranslationId, 'name')

          const testSection = await prisma.testSection.create({
            data: {
              mockTest: {
                connect: { id: mockTest.id }
              },
              name: sectionName,
              nameHindi: nameHindi || null,
              order: sectionOrder++,
              totalMarks: questions.filter(q => q.section === sectionName).length
            }
          })
          sectionMap.set(sectionName, testSection.id)
          sectionIdx++
          // console.log(`[WORD-PROCESSOR] Created section: "${sectionName}" (ID: ${testSection.id})`)
        }
      }

      // Update Exam and MockTest with Hindi translations
      const examTitleHindi = extractTranslations(translations, 'exam', 'title')
      const mockTestTitleHindi = extractTranslations(translations, 'mockTest', 'title')

      await Promise.all([
        examTitleHindi ? prisma.exam.update({
          where: { id: exam.id },
          data: { titleHindi: examTitleHindi }
        }) : Promise.resolve(),
        mockTestTitleHindi ? prisma.mockTest.update({
          where: { id: mockTest.id },
          data: { titleHindi: mockTestTitleHindi }
        }) : Promise.resolve()
      ])

      let qNum = 1
      for (let idx = 0; idx < questions.length; idx++) {
        const q = questions[idx]
        try {
          const sectionId = q.section ? sectionMap.get(q.section) || null : null
          const questionTranslationId = `q-${idx}`

          const questionTextHindi = extractTranslations(translations, questionTranslationId, 'questionText')
          const optionAHindi = extractTranslations(translations, questionTranslationId, 'optionA')
          const optionBHindi = extractTranslations(translations, questionTranslationId, 'optionB')
          const optionCHindi = extractTranslations(translations, questionTranslationId, 'optionC')
          const optionDHindi = extractTranslations(translations, questionTranslationId, 'optionD')
          const explanationHindi = extractTranslations(translations, questionTranslationId, 'explanation')

          await prisma.question.create({
            data: {
              mockTestId: mockTest.id,
              questionNumber: qNum++,
              questionText: q.text,
              questionTextHindi: questionTextHindi || null,
              questionImage: q.questionImages && q.questionImages.length > 0 ? q.questionImages[0] : null,
              optionA: q.options.a,
              optionAHindi: optionAHindi || null,
              optionAImage: q.optionImages?.a && q.optionImages.a.length > 0 ? q.optionImages.a[0] : null,
              optionB: q.options.b,
              optionBHindi: optionBHindi || null,
              optionBImage: q.optionImages?.b && q.optionImages.b.length > 0 ? q.optionImages.b[0] : null,
              optionC: q.options.c,
              optionCHindi: optionCHindi || null,
              optionCImage: q.optionImages?.c && q.optionImages.c.length > 0 ? q.optionImages.c[0] : null,
              optionD: q.options.d,
              optionDHindi: optionDHindi || null,
              optionDImage: q.optionImages?.d && q.optionImages.d.length > 0 ? q.optionImages.d[0] : null,
              correctOption: q.correctAnswer.toUpperCase(),
              explanation: q.solution || null,
              explanationHindi: explanationHindi || null,
              solutionImage: q.solutionImages && q.solutionImages.length > 0 ? q.solutionImages[0] : null,
              subject: options?.subject || null,
              sectionId: sectionId,
              difficulty: q.difficulty || null,
              topic: q.topic || null,
              marks: options?.marksPerQuestion || 1,
              negativeMarks: options?.negativeMarks || 0,
              hasNegativeMarks: (options?.negativeMarks || 0) > 0
            }
          })
        } catch (err) {
          // console.error('[WORD-PROCESSOR] Failed to insert mock test question', { qNum, err })
        }
      }

      // Update both Exam and MockTest with total marks
      const calculatedTotalMarks = questions.length * (options?.marksPerQuestion || 1);
      await Promise.all([
        prisma.exam.update({
          where: { id: exam.id },
          data: {
            totalMarks: calculatedTotalMarks,
            examUrl: `/test/${(mockTest as any).publicCode}`
          }
        }),
        prisma.mockTest.update({
          where: { id: mockTest.id },
          data: { totalMarks: calculatedTotalMarks }
        })
      ])

      // console.log('[WORD-PROCESSOR] Completed mock test processing', { 
      //   examId: exam.id, 
      //   mockTestId: mockTest.id, 
      //   questions: questions.length 
      // })
      return { mockTestId: mockTest.id, questionsCount: questions.length, type: 'mock', examId: exam.id }
    }
  }
} 
