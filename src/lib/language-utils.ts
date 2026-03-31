/**
 * Language utility functions for handling English/Hindi content
 */

export type Language = 'en' | 'hi';

/**
 * Get the appropriate field value based on selected language
 * Falls back to English if Hindi is not available
 */
export function getLocalizedField<T extends { [key: string]: any }>(
  item: T,
  field: string,
  language: Language
): string | null {
  if (language === 'hi') {
    const hindiField = `${field}Hindi` as keyof T;
    const hindiValue = item[hindiField];
    // If Hindi exists, return it; otherwise fall back to English
    if (hindiValue && typeof hindiValue === 'string' && hindiValue.trim()) {
      return hindiValue;
    }
  }
  
  // Return English field
  const englishValue = item[field as keyof T];
  return englishValue && typeof englishValue === 'string' ? englishValue : null;
}

/**
 * Get localized question text
 */
export function getQuestionText(question: any, language: Language): string {
  return getLocalizedField(question, 'questionText', language) || '';
}

/**
 * Get localized option text
 */
export function getOptionText(question: any, option: 'A' | 'B' | 'C' | 'D', language: Language): string {
  return getLocalizedField(question, `option${option}`, language) || '';
}

/**
 * Get localized explanation
 */
export function getExplanation(question: any, language: Language): string | null {
  return getLocalizedField(question, 'explanation', language);
}

/**
 * Get localized section name
 */
export function getSectionName(section: any, language: Language): string {
  return getLocalizedField(section, 'name', language) || '';
}

/**
 * Get localized section description
 */
export function getSectionDescription(section: any, language: Language): string | null {
  return getLocalizedField(section, 'description', language);
}

/**
 * Get localized exam/mockTest title
 */
export function getExamTitle(exam: any, language: Language): string {
  return getLocalizedField(exam, 'title', language) || '';
}

/**
 * Get localized exam/mockTest description
 */
export function getExamDescription(exam: any, language: Language): string | null {
  return getLocalizedField(exam, 'description', language);
}

/**
 * Get localized mockTest instructions
 */
export function getMockTestInstructions(mockTest: any, language: Language): string | null {
  return getLocalizedField(mockTest, 'instructions', language);
}

