/**
 * Google Cloud Translate API integration
 * Handles batch translation of exam content to Hindi
 */

interface TranslationItem {
  id: string; // Unique identifier to map back to original
  text: string; // Text to translate
  field: string; // Field name (e.g., 'questionText', 'optionA')
}

interface TranslationResult {
  id: string;
  translatedText: string;
  field: string;
}

/**
 * Batch translate texts to Hindi using Google Cloud Translate API
 * @param items Array of translation items with id, text, and field
 * @returns Array of translated results mapped by id and field
 */
export async function translateBatchToHindi(
  items: TranslationItem[]
): Promise<Map<string, Map<string, string>>> {
  const apiKey = process.env.GOOGLE_TRANSLATE_API_KEY;

  if (!apiKey) {
    console.warn('GOOGLE_TRANSLATE_API_KEY not set, skipping translation');
    // Return empty map - translations will be null in database
    return new Map();
  }

  // Filter out empty texts
  const validItems = items.filter(item => item.text && item.text.trim().length > 0);

  if (validItems.length === 0) {
    return new Map();
  }

  try {
    // Google Cloud Translate API v2 endpoint
    const url = `https://translation.googleapis.com/language/translate/v2?key=${apiKey}`;

    // Prepare texts for batch translation - Google Translate API accepts multiple 'q' parameters
    const texts = validItems.map(item => item.text);
    const formData = new URLSearchParams();
    texts.forEach(text => {
      formData.append('q', text);
    });
    formData.append('target', 'hi');
    formData.append('source', 'en');

    // Make batch translation request
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: formData.toString(),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Translation API error:', response.status, errorText);
      throw new Error(`Translation API failed: ${response.status} - ${errorText}`);
    }

    const data = await response.json();

    // Map translations back to original items
    const resultMap = new Map<string, Map<string, string>>();

    if (data.data && data.data.translations) {
      data.data.translations.forEach((translation: any, index: number) => {
        const item = validItems[index];
        if (!resultMap.has(item.id)) {
          resultMap.set(item.id, new Map());
        }
        resultMap.get(item.id)!.set(item.field, translation.translatedText);
      });
    }

    return resultMap;
  } catch (error) {
    console.error('Translation error:', error);
    // Return empty map on error - translations will be null
    // This allows exam creation to continue even if translation fails
    return new Map();
  }
}

/**
 * Translate exam content structure
 */
export interface ExamTranslationData {
  exam?: {
    title?: string;
    description?: string;
  };
  mockTest?: {
    title?: string;
    description?: string;
    instructions?: string;
  };
  sections?: Array<{
    id: string;
    name?: string;
    description?: string;
  }>;
  questions?: Array<{
    id: string;
    questionText?: string;
    optionA?: string;
    optionB?: string;
    optionC?: string;
    optionD?: string;
    explanation?: string;
  }>;
}

/**
 * Prepare translation items from exam data structure
 */
export function prepareTranslationItems(data: ExamTranslationData): TranslationItem[] {
  const items: TranslationItem[] = [];

  // Exam/MockTest metadata
  if (data.exam) {
    if (data.exam.title) {
      items.push({ id: 'exam', text: data.exam.title, field: 'title' });
    }
    if (data.exam.description) {
      items.push({ id: 'exam', text: data.exam.description, field: 'description' });
    }
  }

  if (data.mockTest) {
    if (data.mockTest.title) {
      items.push({ id: 'mockTest', text: data.mockTest.title, field: 'title' });
    }
    if (data.mockTest.description) {
      items.push({ id: 'mockTest', text: data.mockTest.description, field: 'description' });
    }
    if (data.mockTest.instructions) {
      items.push({ id: 'mockTest', text: data.mockTest.instructions, field: 'instructions' });
    }
  }

  // Sections
  if (data.sections) {
    data.sections.forEach(section => {
      if (section.name) {
        items.push({ id: section.id, text: section.name, field: 'name' });
      }
      if (section.description) {
        items.push({ id: section.id, text: section.description, field: 'description' });
      }
    });
  }

  // Questions
  if (data.questions) {
    data.questions.forEach(question => {
      if (question.questionText) {
        items.push({ id: question.id, text: question.questionText, field: 'questionText' });
      }
      if (question.optionA) {
        items.push({ id: question.id, text: question.optionA, field: 'optionA' });
      }
      if (question.optionB) {
        items.push({ id: question.id, text: question.optionB, field: 'optionB' });
      }
      if (question.optionC) {
        items.push({ id: question.id, text: question.optionC, field: 'optionC' });
      }
      if (question.optionD) {
        items.push({ id: question.id, text: question.optionD, field: 'optionD' });
      }
      if (question.explanation) {
        items.push({ id: question.id, text: question.explanation, field: 'explanation' });
      }
    });
  }

  return items;
}

/**
 * Extract Hindi translations from result map
 */
export function extractTranslations(
  resultMap: Map<string, Map<string, string>>,
  id: string,
  field: string
): string | null {
  const idMap = resultMap.get(id);
  if (!idMap) return null;
  return idMap.get(field) || null;
}

