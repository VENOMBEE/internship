// Type definitions for TCSInterface component
import React from 'react'
import type { Session } from 'next-auth'
import type { Language } from '@/lib/language-utils'

export interface Question {
  id: string
  questionNumber: number
  questionText: string
  questionImage?: string
  optionA: string
  optionAImage?: string
  optionB: string
  optionBImage?: string
  optionC: string
  optionCImage?: string
  optionD: string
  optionDImage?: string
  correctOption: string
  subject?: string
  difficulty?: string
  marks: number
  negativeMarks?: number
  hasNegativeMarks?: boolean
  negativeMarksIfUnattempted?: number
  hasNegativeMarksIfUnattempted?: boolean
  partialMarking?: boolean
  sectionId?: string
}

export interface SectionInfo {
  id: string
  name: string
  order: number
}

export interface MockTest {
  id: string
  title: string
  duration: number
  totalMarks: number
  isActive: boolean
  isFree: boolean
  category: { name: string }
  examName?: { name: string }
  questions: Question[]
  sections?: SectionInfo[]
}

export interface QuestionResponse {
  questionId: string
  selectedOption: string | null
  timeTaken: number
  isMarkedForReview: boolean
}

export interface EduquityInterfaceContext {
  mockTest: MockTest | null
  timeLeft: number
  isPaused: boolean
  visibleQuestions: Question[]
  currentQuestion: number
  responses: QuestionResponse[]
  visitedMap: Record<string, boolean>
  setCurrentQuestion: (index: number | ((prev: number) => number)) => void
  handleAnswerSelect: (questionId: string, option: string) => void
  handleMarkForReview: (questionId: string) => void
  formatTime: (seconds: number) => string
  setShowReviewModal: (show: boolean) => void
  language: Language
  setLanguage: (language: Language) => void
}

export interface TCSInterfaceContext {
  session: Session | null | undefined
  mockTest: MockTest | null
  visibleQuestions: Question[]
  currentQuestion: number
  activeSectionId: string | 'all'
  setActiveSectionId: (id: string | 'all') => void
  timeLeft: number
  isPaused: boolean
  setIsPaused: (paused: boolean) => void
  isFullscreen: boolean
  setIsFullscreen: (fullscreen: boolean) => void
  responses: QuestionResponse[]
  visitedMap: Record<string, boolean>
  setCurrentQuestion: (index: number | ((prev: number) => number)) => void
  handleMarkForReview: (questionId: string) => void
  handleAnswerSelect: (questionId: string, option: string) => void
  handleSubmitTest: (confirmed: boolean) => void
  isSubmitting: boolean
  formatTime: (seconds: number) => string
  showReviewModal: boolean
  setShowReviewModal: (show: boolean) => void
  responsesRef: React.MutableRefObject<QuestionResponse[]>
  timeLeftRef: React.MutableRefObject<number>
  currentQuestionRef: React.MutableRefObject<number>
  windowSwitchCountRef: React.MutableRefObject<number>
  attemptIdRef: React.MutableRefObject<string | null>
  isPausedRef: React.MutableRefObject<boolean>
  manualPausedRef: React.MutableRefObject<boolean>
  testId: string
  questionTimeLeft: number
  showWindowWarning: boolean
  setShowWindowWarning: (show: boolean) => void
  windowSwitchCount: number
  language: Language
  setLanguage: (language: Language) => void
}

