'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import Header from '../../components/Header'
import TestInterfaceModal, { TestInterfaceType } from '../../components/TestInterfaceModal'
import { getQuestionText, getOptionText, getExplanation, getSectionName, type Language } from '@/lib/language-utils'

interface Question {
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
  explanation?: string
  solutionImage?: string
  marks: number
  sectionId?: string
  difficulty?: string
  topic?: string
  // Optional negative marking fields (present on some questions)
  hasNegativeMarks?: boolean
  negativeMarks?: number
  hasNegativeMarksIfUnattempted?: boolean
  negativeMarksIfUnattempted?: number
}

interface QuestionResponse {
  id: string
  selectedOption?: string
  isCorrect: boolean
  timeTaken?: number
  question: Question
}

interface TestAttempt {
  id: string
  attemptNumber: number
  startTime: string
  endTime: string
  totalQuestions: number
  attemptedQuestions: number
  correctAnswers: number
  wrongAnswers: number
  skippedQuestions: number
  totalMarks: number
  percentage: number
  timeTaken: number
  isCompleted: boolean
  mockTest: {
    id: string
    title: string
    duration: number
    totalMarks: number
    // Some tests define default negative marking at test level
    negativeMarking?: number
    category: {
      id: string
      name: string
      slug: string
    }
    examName: {
      name: string
      slug: string
    }
    sections: {
      id: string
      name: string
      order: number
      duration?: number
      totalMarks?: number
    }[]
  }
  responses: QuestionResponse[]
}

interface LeaderboardEntry {
  rank: number
  userName: string
  totalMarks: number
  percentage: number
  timeTaken: number
  attemptNumber: number
}

interface AttemptData {
  id: string
  attemptNumber: number
  startTime: string
  endTime: string
  totalMarks: number
  percentage: number
  timeTaken: number
  isCompleted: boolean
  displayNumber?: number // Consecutive display number (1, 2, 3...)
  originalAttemptNumber?: number // Original database attempt number
}

export default function TestResultsPage() {
  const params = useParams()
  const router = useRouter()
  const attemptId = params.attemptId as string

  const [attempt, setAttempt] = useState<TestAttempt | null>(null)
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<'overview' | 'solutions' | 'analysis' | 'leaderboard'>('overview')
  const [activeSectionTab, setActiveSectionTab] = useState<string | null>(null)
  const [showSolution, setShowSolution] = useState<string | null>(null)
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const [availableAttempts, setAvailableAttempts] = useState<AttemptData[]>([])
  const [showInterfaceModal, setShowInterfaceModal] = useState(false)
  const [pendingTestCode, setPendingTestCode] = useState<string | null>(null)
  const [language, setLanguage] = useState<Language>('en')

  // Navigate to mock tests page when back button is pressed
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const handlePop = () => {
        // When back button is pressed, navigate to mock tests page
        router.push('/mock-tests')
      }

      // Push current state to history so back button triggers popstate
      window.history.pushState(null, '', window.location.href)

      window.addEventListener('popstate', handlePop)
      return () => {
        window.removeEventListener('popstate', handlePop)
      }
    }
  }, [router])

  // Reset active section tab when switching away from solutions tab
  useEffect(() => {
    if (activeTab !== 'solutions') {
      setActiveSectionTab(null)
    }
  }, [activeTab])

  // Initialize active section tab when solutions tab is opened and sections are available
  useEffect(() => {
    if (activeTab === 'solutions' && attempt?.isCompleted && attempt?.mockTest?.sections && attempt.mockTest.sections.length > 0) {
      if (activeSectionTab === null) {
        // Sort sections by order and set the first one as active
        const sortedSections = [...attempt.mockTest.sections].sort((a, b) => (a.order || 0) - (b.order || 0))
        if (sortedSections.length > 0) {
          setActiveSectionTab(sortedSections[0].id)
        }
      }
    }
  }, [activeTab, attempt, activeSectionTab])

  useEffect(() => {
    if (!attemptId) return
    // If it's a 5-digit numeric code, resolve specific attempt for this test for current user
    if (/^\d{5}$/.test(attemptId)) {
      ; (async () => {
        try {
          // Check if there's an attempt number parameter in the URL
          const urlParams = new URLSearchParams(window.location.search)
          const attemptNumber = urlParams.get('attempt')

          if (attemptNumber) {
            // Fetch specific attempt by attempt number
            const resAttempt = await fetch(`/api/test-attempt?mockTestCode=${attemptId}&attemptNumber=${attemptNumber}`)
            if (resAttempt.ok) {
              const data = await resAttempt.json()
              if (data.attempt?.id) {
                // Fetch full attempt details (with mockTest and responses)
                const fullRes = await fetch(`/api/test-attempt?attemptId=${data.attempt.id}`)
                if (fullRes.ok) {
                  const fullData = await fullRes.json()
                  setAttempt(fullData.attempt)
                  loadLeaderboardForCode(attemptId)
                  setLoading(false)
                  return
                }
              }
            }
          } else {
            // Fetch latest attempt for this test for current user
            const resAttempt = await fetch(`/api/test-attempt?mockTestCode=${attemptId}&full=1`)
            if (resAttempt.ok) {
              const data = await resAttempt.json()
              if (data.attempt?.id) {
                // Fetch full attempt details (with mockTest and responses)
                const fullRes = await fetch(`/api/test-attempt?attemptId=${data.attempt.id}`)
                if (fullRes.ok) {
                  const fullData = await fullRes.json()
                  setAttempt(fullData.attempt)
                  loadLeaderboardForCode(attemptId)
                  setLoading(false)
                  return
                }
              }
            }
          }
          setLoading(false)
        } catch (e) {
          console.error('Error resolving numeric code to attempt:', e)
          setLoading(false)
        }
      })()
      return
    }
    // If we arrived with an alphanumeric attempt id, load the specific attempt
    ; (async () => {
      try {
        const res = await fetch(`/api/test-attempt?attemptId=${attemptId}`)
        if (!res.ok) { setLoading(false); return }
        const data = await res.json()

        if (data.attempt) {
          // Display the specific attempt directly
          setAttempt(data.attempt)
          loadLeaderboardForAttempt(attemptId)
          setLoading(false)
        } else {
          setLoading(false)
        }
      } catch (e) {
        console.error('Error loading attempt:', e)
        setLoading(false)
      }
    })()
  }, [attemptId])

  // Load available attempts when attempt data is available
  useEffect(() => {
    if (attempt && attempt.mockTest?.id) {
      // If it's a numeric code, use the code-based method
      if (/^\d{5}$/.test(attemptId)) {
        loadAvailableAttemptsByCode(attemptId)
      } else {
        loadAvailableAttempts(attempt.mockTest.id)
      }
    }
  }, [attempt, attemptId])

  const loadAttemptData = async () => {
    try {
      const res = await fetch(`/api/test-attempt?attemptId=${attemptId}`)
      if (res.ok) {
        const data = await res.json()
        // Redirect to dashboard if attempt is incomplete
        if (data.attempt && !data.attempt.isCompleted) {
          router.push('/my-progress')
          return
        }
        setAttempt(data.attempt)
      } else {
        console.error('Failed to load attempt data')
      }
    } catch (error) {
      console.error('Error loading attempt:', error)
    } finally {
      setLoading(false)
    }
  }

  const loadLeaderboard = async () => {
    try {
      const res = await fetch(`/api/test-leaderboard/${attemptId}`)
      if (res.ok) {
        const data = await res.json()
        setLeaderboard(data.leaderboard || [])
      }
    } catch (error) {
      console.error('Error loading leaderboard:', error)
    }
  }

  const loadLeaderboardForAttempt = async (id: string) => {
    try {
      const res = await fetch(`/api/test-leaderboard/${id}`)
      if (res.ok) {
        const data = await res.json()
        setLeaderboard(data.leaderboard || [])
      }
    } catch (error) {
      console.error('Error loading leaderboard:', error)
    }
  }

  const loadLeaderboardForCode = async (code: string) => {
    try {
      const res = await fetch(`/api/test-leaderboard/${code}`)
      if (res.ok) {
        const data = await res.json()
        setLeaderboard(data.leaderboard || [])
      }
    } catch (error) {
      console.error('Error loading leaderboard:', error)
    }
  }

  const loadAvailableAttempts = async (mockTestId: string) => {
    try {
      // Fetch all attempts for this test
      const res = await fetch(`/api/test-attempt?mockTestId=${mockTestId}&allAttempts=true`)

      if (res.ok) {
        const data = await res.json()
        const attempts = data.attempts || []
        const sortedAttempts = attempts.sort((a: any, b: any) => b.attemptNumber - a.attemptNumber)
        setAvailableAttempts(sortedAttempts)
      } else {
        // Fallback: generate attempt numbers based on current attempt
        if (attempt && attempt.attemptNumber > 1) {
          const attemptNumbers = Array.from({ length: attempt.attemptNumber }, (_, i) => ({
            id: `fallback-${i + 1}`,
            attemptNumber: i + 1,
            startTime: '',
            endTime: '',
            totalMarks: 0,
            percentage: 0,
            timeTaken: 0,
            isCompleted: true
          })).reverse()
          setAvailableAttempts(attemptNumbers)
        }
      }
    } catch (error) {
      console.error('Error loading available attempts:', error)
      // Fallback: generate attempt numbers based on current attempt
      if (attempt && attempt.attemptNumber > 1) {
        const attemptNumbers = Array.from({ length: attempt.attemptNumber }, (_, i) => ({
          id: `fallback-${i + 1}`,
          attemptNumber: i + 1,
          startTime: '',
          endTime: '',
          totalMarks: 0,
          percentage: 0,
          timeTaken: 0,
          isCompleted: true
        })).reverse()
        setAvailableAttempts(attemptNumbers)
      }
    }
  }

  const loadAvailableAttemptsByCode = async (mockTestCode: string) => {
    try {
      // Fetch all attempts for this test using the numeric code
      const res = await fetch(`/api/test-attempt?mockTestCode=${mockTestCode}&allAttempts=true`)

      if (res.ok) {
        const data = await res.json()
        const attempts = data.attempts || []
        // Sort by original attempt number in ascending order first
        const sortedByOriginal = attempts.sort((a: any, b: any) => a.attemptNumber - b.attemptNumber)
        // Renumber consecutively (1, 2, 3...) to avoid gaps from incomplete attempts
        const renumberedAttempts = sortedByOriginal.map((attempt: any, index: number) => ({
          ...attempt,
          displayNumber: index + 1, // Consecutive display number
          originalAttemptNumber: attempt.attemptNumber // Keep original for reference
        }))
        // Reverse for display (newest first)
        setAvailableAttempts(renumberedAttempts.reverse())
      } else {
        // Fallback: generate attempt numbers based on current attempt
        if (attempt && attempt.attemptNumber > 1) {
          const attemptNumbers = Array.from({ length: attempt.attemptNumber }, (_, i) => ({
            id: `fallback-${i + 1}`,
            attemptNumber: i + 1,
            startTime: '',
            endTime: '',
            totalMarks: 0,
            percentage: 0,
            timeTaken: 0,
            isCompleted: true
          })).reverse()
          setAvailableAttempts(attemptNumbers)
        }
      }
    } catch (error) {
      console.error('Error loading available attempts:', error)
      // Fallback: generate attempt numbers based on current attempt
      if (attempt && attempt.attemptNumber > 1) {
        const attemptNumbers = Array.from({ length: attempt.attemptNumber }, (_, i) => ({
          id: `fallback-${i + 1}`,
          attemptNumber: i + 1,
          startTime: '',
          endTime: '',
          totalMarks: 0,
          percentage: 0,
          timeTaken: 0,
          isCompleted: true
        })).reverse()
        setAvailableAttempts(attemptNumbers)
      }
    }
  }

  const handleReAttempt = async () => {
    if (!attempt) return

    try {
      // Get the test code from the current attempt
      const code = (attempt as any)?.mockTest?.publicCode
      if (!code) {
        alert('This test does not have a numeric code yet. Please contact admin.');
        return;
      }

      // Check if we need to show the dialog based on category's showDialog setting
      let shouldShowDialog = true // Default to showing dialog

      // Try to get category showDialog setting
      if (attempt.mockTest.category?.id) {
        try {
          const categoryResponse = await fetch(`/api/admin/categories/${attempt.mockTest.category.id}/dialog-control`)
          if (categoryResponse.ok) {
            const categoryData = await categoryResponse.json()
            shouldShowDialog = categoryData.category?.showDialog ?? true
          }
        } catch (error) {
          console.error('Error fetching category dialog setting:', error)
          // Default to showing dialog if fetch fails
        }
      } else if (attempt.mockTest.category?.slug) {
        // Fallback: try to fetch category by slug
        try {
          const categoryRes = await fetch(`/api/categories/${attempt.mockTest.category.slug}`)
          if (categoryRes.ok) {
            const categoryData = await categoryRes.json()
            shouldShowDialog = categoryData.category?.showDialog ?? true
          }
        } catch (error) {
          console.error('Error fetching category by slug:', error)
          // Default to showing dialog if fetch fails
        }
      }

      if (shouldShowDialog) {
        // Show the interface selection modal
        setPendingTestCode(code.toString())
        setShowInterfaceModal(true)
      } else {
        // Skip dialog and go directly to TCS interface in a new tab
        window.open(`/instructions/${code}`, '_blank', 'noopener,noreferrer')
      }
    } catch (error) {
      console.error('Error starting re-attempt:', error)
      alert('Error starting re-attempt')
    }
  }

  const handleInterfaceSelection = (interfaceType: TestInterfaceType) => {
    if (!pendingTestCode) return

    setShowInterfaceModal(false)

    // Only pass interface parameter if Eduquity is explicitly selected
    // Default to TCS by not passing the parameter
    const instructionsUrl = interfaceType === 'eduquity'
      ? `/instructions/${pendingTestCode}?interface=${interfaceType}`
      : `/instructions/${pendingTestCode}`

    // Open in a new tab
    window.open(instructionsUrl, '_blank', 'noopener,noreferrer')
    setPendingTestCode(null)
  }

  const formatTime = (timeInSeconds: number) => {
    // For old tests with unrealistic times (more than 2 hours), show 0m 0s
    if (timeInSeconds > 7200) { // 2 hours = 7200 seconds
      return `0m 0s`;
    }

    // For new tests, timeInSeconds is already in seconds
    const mins = Math.floor(timeInSeconds / 60);
    const secs = timeInSeconds % 60;

    return `${mins}m ${secs}s`;
  };

  const getScoreColor = (percentage: number) => {
    if (percentage >= 80) return 'text-green-600'
    if (percentage >= 60) return 'text-yellow-600'
    return 'text-red-600'
  }

  const getUserRank = () => {
    const userEntry = leaderboard.find(entry => entry.userName === 'You')
    return userEntry ? userEntry.rank : null
  }

  const getRankPercentage = () => {
    const userRank = getUserRank()
    if (!userRank || leaderboard.length === 0) return 0
    // Calculate percentile: (total - rank + 1) / total * 100
    return ((leaderboard.length - userRank + 1) / leaderboard.length) * 100
  }

  // Get consecutive display number for current attempt
  const getCurrentDisplayNumber = () => {
    if (!attempt) return 1
    // Find the current attempt in availableAttempts and return its displayNumber
    const currentAttemptData = availableAttempts.find(a => a.attemptNumber === attempt.attemptNumber)
    return currentAttemptData?.displayNumber || availableAttempts.length || 1
  }

  const getSectionPerformance = (sectionId: string) => {
    if (!attempt) return { correct: 0, wrong: 0, skipped: 0, attempted: 0, total: 0, marks: 0, totalMarks: 0 }

    const sectionResponses = attempt.responses.filter(response => response.question.sectionId === sectionId)
    const correct = sectionResponses.filter(r => r.isCorrect).length
    const wrong = sectionResponses.filter(r => r.selectedOption && !r.isCorrect).length
    const skipped = sectionResponses.filter(r => !r.selectedOption).length
    const attempted = correct + wrong
    const total = sectionResponses.length

    // Calculate positive marks from correct answers
    const positiveMarks = sectionResponses.filter(r => r.isCorrect).reduce((sum, r) => sum + r.question.marks, 0)

    // Calculate negative marks from wrong answers
    const negativeMarks = sectionResponses
      .filter(r => r.selectedOption && !r.isCorrect)
      .reduce((sum, r) => {
        const question = r.question
        const negativeMarkValue = question.hasNegativeMarks && question.negativeMarks
          ? question.negativeMarks
          : (attempt.mockTest.negativeMarking || 0)
        return sum + negativeMarkValue
      }, 0)

    // Calculate negative marks from unattempted questions
    const unattemptedNegativeMarks = sectionResponses
      .filter(r => !r.selectedOption)
      .reduce((sum, r) => {
        const question = r.question
        if (question.hasNegativeMarksIfUnattempted && question.negativeMarksIfUnattempted) {
          return sum + question.negativeMarksIfUnattempted
        }
        return sum
      }, 0)

    // Net marks = positive marks - negative marks
    const marks = positiveMarks - negativeMarks - unattemptedNegativeMarks
    const totalMarks = sectionResponses.reduce((sum, r) => sum + r.question.marks, 0)

    return { correct, wrong, skipped, attempted, total, marks, totalMarks }
  }


  const getOptionClass = (response: QuestionResponse, option: string) => {
    const isSelected = response.selectedOption === option
    const isCorrect = response.question.correctOption === option

    if (isSelected && isCorrect) return 'bg-green-100 border-green-500 text-green-800'
    if (isSelected && !isCorrect) return 'bg-red-100 border-red-500 text-red-800'
    if (isCorrect) return 'bg-green-50 border-green-300 text-green-700'
    return 'bg-gray-50 border-gray-200'
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading your results...</p>
        </div>
      </div>
    )
  }

  if (!attempt) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-4">Test Results Not Found</h1>
          <Link href="/my-progress" className="text-blue-600 hover:text-blue-800">
            Return to Dashboard
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Sarkari Parcha Header */}
      <Header
        isMobileMenuOpen={isMobileMenuOpen}
        setIsMobileMenuOpen={setIsMobileMenuOpen}
      />

      {/* Test Results Header */}
      <div className="bg-gradient-to-r from-blue-400 to-blue-500 text-white">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 lg:px-8 py-4 sm:py-6 lg:py-8">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 sm:gap-6">
            {/* Test Info */}
            <div className="flex-1">
              <div className="flex items-center gap-2 sm:gap-3 mb-2 sm:mb-3">
                <div className="w-10 h-10 sm:w-12 sm:h-12 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0">
                  <span className="text-xl sm:text-2xl">📊</span>
                </div>
                <div className="min-w-0 flex-1">
                  <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold truncate">{attempt.mockTest.title}</h1>
                  <div className="flex items-center gap-1 sm:gap-2 mt-1 flex-wrap">
                    <span className="bg-white/20 px-2 sm:px-3 py-1 rounded-full text-xs sm:text-sm font-medium">
                      {attempt.mockTest.category.name}
                    </span>
                    <span className="bg-white/20 px-2 sm:px-3 py-1 rounded-full text-xs sm:text-sm font-medium">
                      {attempt.mockTest.examName.name}
                    </span>
                  </div>
                </div>
              </div>

              {/* Attempt Status */}
              <div className="mt-3 sm:mt-4">
                <div className={`inline-flex items-center justify-center px-3 sm:px-4 py-1.5 sm:py-2 rounded-full text-xs sm:text-sm font-medium ${attempt.isCompleted
                  ? 'bg-green-100 text-green-800'
                  : 'bg-yellow-100 text-yellow-800'
                  }`}>
                  {attempt.isCompleted ? 'Completed' : 'Incomplete'}
                </div>
              </div>

              {/* Quick Stats */}
              {/* <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-4 mt-4 sm:mt-6">
                <div className="bg-white/10 rounded-lg p-3 sm:p-4">
                  <div className="text-xl sm:text-2xl font-bold">{attempt.percentage.toFixed(1)}%</div>
                  <div className="text-xs sm:text-sm opacity-90">Score</div>
                </div>
                <div className="bg-white/10 rounded-lg p-3 sm:p-4">
                  <div className="text-xl sm:text-2xl font-bold">{attempt.correctAnswers}</div>
                  <div className="text-xs sm:text-sm opacity-90">Correct</div>
                </div>
                <div className="bg-white/10 rounded-lg p-3 sm:p-4">
                  <div className="text-xl sm:text-2xl font-bold">{attempt.attemptedQuestions}</div>
                  <div className="text-xs sm:text-sm opacity-90">Attempted</div>
                </div>
                <div className="bg-white/10 rounded-lg p-3 sm:p-4">
                  <div className="text-lg sm:text-2xl font-bold">{formatTime(attempt.timeTaken)}</div>
                  <div className="text-xs sm:text-sm opacity-90">Time Taken</div>
                </div>
              </div> */}
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 w-full sm:w-auto">
              <button
                onClick={handleReAttempt}
                className="px-4 sm:px-6 py-2.5 sm:py-3 bg-white text-blue-500 rounded-lg hover:bg-gray-100 transition-colors font-semibold flex items-center justify-center gap-2 text-sm sm:text-base"
              >
                <span>🔄</span>
                <span className="hidden sm:inline">Re-attempt Test</span>
                <span className="sm:hidden">Re-attempt</span>
              </button>

              {/* Attempt Selection Dropdown */}
              <div className="relative">
                <select
                  value={attempt.attemptNumber}
                  onChange={async (e) => {
                    const selectedAttempt = parseInt(e.target.value);
                    if (selectedAttempt !== attempt.attemptNumber) {
                      // If it's a numeric code, load the specific attempt without changing URL
                      if (/^\d{5}$/.test(attemptId)) {
                        try {
                          const res = await fetch(`/api/test-attempt?mockTestCode=${attemptId}&attemptNumber=${selectedAttempt}`)
                          if (res.ok) {
                            const data = await res.json()
                            if (data.attempt?.id) {
                              // Load the full attempt details without changing URL
                              const fullRes = await fetch(`/api/test-attempt?attemptId=${data.attempt.id}`)
                              if (fullRes.ok) {
                                const fullData = await fullRes.json()
                                setAttempt(fullData.attempt)
                              }
                            }
                          }
                        } catch (error) {
                          console.error('Error loading attempt:', error)
                        }
                      } else {
                        // For alphanumeric attempt IDs, try to navigate to the attempt
                        router.push(`/test-results/${attemptId.replace(attempt.attemptNumber.toString(), selectedAttempt.toString())}`)
                      }
                    }
                  }}
                  className="w-full sm:w-auto px-4 sm:px-6 py-2.5 sm:py-3 bg-white text-gray-900 rounded-lg hover:bg-gray-50 transition-colors font-semibold flex items-center gap-2 appearance-none cursor-pointer border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500 pr-8 sm:pr-10 text-sm sm:text-base"
                >
                  {availableAttempts.length > 0 ? (
                    availableAttempts.map((attemptData) => (
                      <option key={attemptData.id || attemptData.attemptNumber} value={attemptData.originalAttemptNumber || attemptData.attemptNumber} className="text-gray-900">
                        Attempt #{attemptData.displayNumber || attemptData.attemptNumber}
                      </option>
                    ))
                  ) : (
                    <option value={attempt.attemptNumber} className="text-gray-900">
                      Attempt #{getCurrentDisplayNumber()}
                    </option>
                  )}
                </select>
                <div className="absolute inset-y-0 right-0 flex items-center justify-center pr-2 sm:pr-3 pointer-events-none">
                  <svg className="w-4 h-4 sm:w-5 sm:h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs - Only show for completed attempts */}
      {attempt.isCompleted && (
        <div className="bg-white shadow-sm overflow-x-auto">
          <div className="max-w-7xl mx-auto px-2 sm:px-4 lg:px-8">
            <div className="flex items-center justify-between gap-4">
              <nav className="flex space-x-1 min-w-max sm:min-w-0 flex-1">
                {[
                  { key: 'overview', label: 'Overview', icon: '📊', shortLabel: 'Overview' },
                  { key: 'solutions', label: 'Solutions', icon: '💡', shortLabel: 'Solutions' },
                  { key: 'analysis', label: 'Analysis', icon: '📈', shortLabel: 'Analysis' },
                  { key: 'leaderboard', label: 'Leaderboard', icon: '🏆', shortLabel: 'Board' }
                ].map((tab) => (
                  <button
                    key={tab.key}
                    onClick={() => setActiveTab(tab.key as any)}
                    className={`py-3 sm:py-4 px-3 sm:px-6 border-b-3 font-medium text-xs sm:text-sm transition-all duration-200 flex items-center gap-1 sm:gap-2 whitespace-nowrap ${activeTab === tab.key
                      ? 'border-blue-300 text-white bg-blue-500'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 hover:bg-gray-50'
                      }`}
                  >
                    <span className="text-base sm:text-lg">{tab.icon}</span>
                    <span className="hidden sm:inline">{tab.label}</span>
                    <span className="sm:hidden">{tab.shortLabel}</span>
                  </button>
                ))}
              </nav>
              {/* Language Dropdown */}
              <div className="flex items-center gap-2 flex-shrink-0">
                <label className="text-xs sm:text-sm text-gray-600 whitespace-nowrap">Language:</label>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as Language)}
                  className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                >
                  <option value="en">English</option>
                  <option value="hi">हिंदी (Hindi)</option>
                </select>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="max-w-7xl mx-auto px-3 sm:px-4 lg:px-8 py-4 sm:py-6 lg:py-8">
        {/* Incomplete Attempt Message */}
        {!attempt.isCompleted && (
          <div className="bg-white rounded-xl shadow-sm border p-6 sm:p-8 text-center">
            <div className="w-12 h-12 sm:w-16 sm:h-16 bg-yellow-100 rounded-full flex items-center justify-center mx-auto mb-3 sm:mb-4">
              <span className="text-xl sm:text-2xl">⚠️</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-gray-900 mb-3 sm:mb-4">Attempt Incomplete</h2>
            <p className="text-sm sm:text-base text-gray-600 mb-4 sm:mb-6 max-w-md mx-auto">
              This test attempt was not completed. You can re-attempt the test to get your full results and analysis.
            </p>
            <button
              onClick={handleReAttempt}
              className="px-4 sm:px-6 py-2.5 sm:py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-semibold flex items-center gap-2 mx-auto text-sm sm:text-base"
            >
              <span>🔄</span>
              <span className="hidden sm:inline">Re-attempt Test</span>
              <span className="sm:hidden">Re-attempt</span>
            </button>
          </div>
        )}

        {/* Overview Tab - Only show for completed attempts */}
        {activeTab === 'overview' && attempt.isCompleted && (
          <div className="space-y-4 sm:space-y-6 lg:space-y-8">
            {/* Header with Cut-off */}
            <div className="bg-white rounded-xl shadow-sm border p-4 sm:p-6">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-0">
                <h2 className="text-xl sm:text-2xl font-bold text-gray-900">Overall Performance Summary</h2>
                <div className="bg-red-100 text-red-800 px-3 py-1 rounded-full text-xs sm:text-sm font-medium">
                  Cut Off: {Math.round(attempt.mockTest.totalMarks * 0.65)}
                </div>
              </div>
            </div>

            {/* Circular Progress Indicators */}
            <div className="bg-white rounded-xl shadow-sm border p-4 sm:p-6 lg:p-8">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 lg:gap-8">
                {/* Rank Circle */}
                <div className="flex flex-col items-center">
                  <div className="relative w-24 h-24 sm:w-28 sm:h-28 lg:w-32 lg:h-32 mb-3 sm:mb-4">
                    <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                      <circle
                        cx="50"
                        cy="50"
                        r="40"
                        stroke="#e5e7eb"
                        strokeWidth="8"
                        fill="none"
                      />
                      <circle
                        cx="50"
                        cy="50"
                        r="40"
                        stroke="#ef4444"
                        strokeWidth="8"
                        fill="none"
                        strokeDasharray={`${2 * Math.PI * 40}`}
                        strokeDashoffset={`${2 * Math.PI * 40 * (1 - (getRankPercentage() / 100))}`}
                        strokeLinecap="round"
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <div className="text-lg font-bold text-gray-900">
                        {getUserRank() ? `#${getUserRank()}` : 'N/A'}
                      </div>
                      <div className="text-sm text-gray-600">Rank</div>
                    </div>
                  </div>
                </div>

                {/* Score Circle */}
                <div className="flex flex-col items-center">
                  <div className="relative w-24 h-24 sm:w-28 sm:h-28 lg:w-32 lg:h-32 mb-3 sm:mb-4">
                    <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                      <circle
                        cx="50"
                        cy="50"
                        r="40"
                        stroke="#e5e7eb"
                        strokeWidth="8"
                        fill="none"
                      />
                      <circle
                        cx="50"
                        cy="50"
                        r="40"
                        stroke="#3b82f6"
                        strokeWidth="8"
                        fill="none"
                        strokeDasharray={`${2 * Math.PI * 40}`}
                        strokeDashoffset={`${2 * Math.PI * 40 * (1 - (attempt.totalMarks / attempt.mockTest.totalMarks))}`}
                        strokeLinecap="round"
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <div className="text-xs sm:text-sm lg:text-lg font-bold text-gray-900 text-center px-1">
                        {attempt.totalMarks} / {attempt.mockTest.totalMarks}
                      </div>
                      <div className="text-xs sm:text-sm text-gray-600">Score</div>
                    </div>
                  </div>
                </div>

                {/* Attempted Circle */}
                <div className="flex flex-col items-center">
                  <div className="relative w-24 h-24 sm:w-28 sm:h-28 lg:w-32 lg:h-32 mb-3 sm:mb-4">
                    <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                      <circle
                        cx="50"
                        cy="50"
                        r="40"
                        stroke="#e5e7eb"
                        strokeWidth="8"
                        fill="none"
                      />
                      <circle
                        cx="50"
                        cy="50"
                        r="40"
                        stroke="#10b981"
                        strokeWidth="8"
                        fill="none"
                        strokeDasharray={`${2 * Math.PI * 40}`}
                        strokeDashoffset={`${2 * Math.PI * 40 * (1 - (attempt.attemptedQuestions / attempt.totalQuestions))}`}
                        strokeLinecap="round"
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <div className="text-xs sm:text-sm lg:text-lg font-bold text-gray-900 text-center px-1">
                        {attempt.attemptedQuestions} / {attempt.totalQuestions}
                      </div>
                      <div className="text-xs sm:text-sm text-gray-600">Attempted</div>
                    </div>
                  </div>
                </div>

                {/* Accuracy Circle */}
                <div className="flex flex-col items-center">
                  <div className="relative w-24 h-24 sm:w-28 sm:h-28 lg:w-32 lg:h-32 mb-3 sm:mb-4">
                    <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                      <circle
                        cx="50"
                        cy="50"
                        r="40"
                        stroke="#e5e7eb"
                        strokeWidth="8"
                        fill="none"
                      />
                      <circle
                        cx="50"
                        cy="50"
                        r="40"
                        stroke="#f59e0b"
                        strokeWidth="8"
                        fill="none"
                        strokeDasharray={`${2 * Math.PI * 40}`}
                        strokeDashoffset={`${2 * Math.PI * 40 * (1 - (attempt.attemptedQuestions > 0 ? (attempt.correctAnswers / attempt.attemptedQuestions) : 0))}`}
                        strokeLinecap="round"
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <div className="text-sm sm:text-base lg:text-lg font-bold text-gray-900">
                        {attempt.attemptedQuestions > 0
                          ? ((attempt.correctAnswers / attempt.attemptedQuestions) * 100).toFixed(1)
                          : 0}%
                      </div>
                      <div className="text-xs sm:text-sm text-gray-600">Accuracy</div>
                    </div>
                  </div>
                </div>

              </div>
            </div>

            {/* Additional Metrics */}
            <div className="grid md:grid-cols-2 gap-4 sm:gap-6">
              <div className="bg-white rounded-xl shadow-sm border p-4 sm:p-6">
                <h3 className="text-base sm:text-lg font-semibold text-gray-900 mb-3 sm:mb-4">📊 Performance Breakdown</h3>
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-3 bg-green-50 rounded-lg">
                    <div className="flex items-center">
                      <div className="w-3 h-3 bg-green-500 rounded-full mr-3"></div>
                      <span className="text-gray-700">Correct Answers</span>
                    </div>
                    <span className="font-bold text-green-600">{attempt.correctAnswers}</span>
                  </div>
                  <div className="flex items-center justify-between p-3 bg-red-50 rounded-lg">
                    <div className="flex items-center">
                      <div className="w-3 h-3 bg-red-500 rounded-full mr-3"></div>
                      <span className="text-gray-700">Wrong Answers</span>
                    </div>
                    <span className="font-bold text-red-600">{attempt.wrongAnswers}</span>
                  </div>
                  <div className="flex items-center justify-between p-3 bg-yellow-50 rounded-lg">
                    <div className="flex items-center">
                      <div className="w-3 h-3 bg-yellow-500 rounded-full mr-3"></div>
                      <span className="text-gray-700">Skipped Questions</span>
                    </div>
                    <span className="font-bold text-yellow-600">{attempt.skippedQuestions}</span>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-xl shadow-sm border p-4 sm:p-6">
                <h3 className="text-base sm:text-lg font-semibold text-gray-900 mb-3 sm:mb-4">⏱️ Time Analysis</h3>
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <span className="text-gray-600">Total Duration:</span>
                    <span className="font-semibold">{attempt.mockTest.duration} min</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-gray-600">Time Taken:</span>
                    <span className="font-semibold">{formatTime(attempt.timeTaken)}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-gray-600">Time Saved:</span>
                    <span className={`font-semibold ${(attempt.mockTest.duration * 60) - attempt.timeTaken >= 0
                      ? 'text-green-600'
                      : 'text-red-600'
                      }`}>
                      {formatTime(Math.max(0, (attempt.mockTest.duration * 60) - attempt.timeTaken))}
                    </span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-3">
                    <div
                      className={`h-3 rounded-full ${attempt.timeTaken <= (attempt.mockTest.duration * 60)
                        ? 'bg-blue-600'
                        : 'bg-red-600'
                        }`}
                      style={{
                        width: `${Math.min(100, (attempt.timeTaken / (attempt.mockTest.duration * 60)) * 100)}%`
                      }}
                    ></div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Solutions Tab - Only show for completed attempts */}
        {activeTab === 'solutions' && attempt.isCompleted && (() => {
          // Group responses by section
          const responsesBySection = new Map<string, QuestionResponse[]>()
          const sectionMap = new Map<string, { id: string; name: string; order: number }>()

          // Create section map from test sections
          if (attempt.mockTest.sections && attempt.mockTest.sections.length > 0) {
            attempt.mockTest.sections.forEach(section => {
              sectionMap.set(section.id, section as any)
            })
          }

          // Group responses by sectionId
          attempt.responses.forEach(response => {
            const sectionId = response.question.sectionId || 'no-section'
            if (!responsesBySection.has(sectionId)) {
              responsesBySection.set(sectionId, [])
            }
            responsesBySection.get(sectionId)!.push(response)
          })

          // Sort sections by order
          const sortedSections = Array.from(responsesBySection.keys()).sort((a, b) => {
            const sectionA = sectionMap.get(a)
            const sectionB = sectionMap.get(b)
            if (!sectionA && !sectionB) return 0
            if (!sectionA) return 1
            if (!sectionB) return -1
            return (sectionA.order || 0) - (sectionB.order || 0)
          })

          // Get the currently active section's responses
          const currentSectionId = activeSectionTab || sortedSections[0] || ''
          const currentSectionResponses = responsesBySection.get(currentSectionId) || []
          const sortedCurrentSectionResponses = [...currentSectionResponses].sort((a, b) =>
            a.question.questionNumber - b.question.questionNumber
          )
          const currentSection = sectionMap.get(currentSectionId)
          const currentSectionName = currentSection ? getSectionName(currentSection, language) : 'General Questions'

          return (
            <div className="space-y-6">
              {/* Section Tabs with Integrated Header */}
              {sortedSections.length > 1 ? (
                <div className="bg-white rounded-2xl shadow-lg border border-gray-200 overflow-hidden">
                  {/* Section Tabs */}
                  <div className="bg-gray-50 border-b border-gray-200 px-4 sm:px-6 py-3">
                    <div className="flex flex-wrap gap-2 sm:gap-3 overflow-x-auto scrollbar-hide">
                      {sortedSections.map((sectionId) => {
                        const section = sectionMap.get(sectionId)
                        const sectionName = section ? getSectionName(section, language) : 'General Questions'
                        const sectionResponses = responsesBySection.get(sectionId) || []
                        const isActive = activeSectionTab === sectionId

                        return (
                          <button
                            key={sectionId}
                            onClick={() => setActiveSectionTab(sectionId)}
                            className={`relative px-5 sm:px-6 py-2.5 sm:py-3 rounded-xl font-semibold text-sm sm:text-base transition-all duration-300 whitespace-nowrap ${isActive
                              ? 'bg-gradient-to-r from-blue-600 to-blue-700 text-white shadow-lg transform scale-105'
                              : 'bg-white text-gray-700 hover:bg-gray-100 border border-gray-200 hover:border-gray-300 hover:shadow-md'
                              }`}
                          >
                            <span className="relative z-10">{sectionName}</span>
                            <span className={`ml-2 text-xs sm:text-sm font-medium ${isActive ? 'text-blue-100' : 'text-gray-500'
                              }`}>
                              ({sectionResponses.length})
                            </span>
                            {isActive && (
                              <div className="absolute bottom-0 left-0 right-0 h-1 bg-white rounded-t-full"></div>
                            )}
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  {/* Active Section Info */}
                  <div className="bg-gradient-to-r from-blue-600 via-blue-600 to-blue-700 p-6 sm:p-8">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-xl sm:text-2xl font-bold text-white mb-2">{currentSectionName}</h3>
                        <div className="flex items-center gap-2 text-blue-100">
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                          </svg>
                          <span className="text-sm sm:text-base font-medium">
                            {currentSectionResponses.length} {currentSectionResponses.length === 1 ? 'question' : 'questions'}
                          </span>
                        </div>
                      </div>
                      <div className="hidden sm:flex items-center gap-2 bg-white/20 backdrop-blur-sm rounded-xl px-4 py-2">
                        <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                        </svg>
                        <span className="text-sm font-semibold text-white">
                          {Math.round((currentSectionResponses.filter(r => r.isCorrect).length / currentSectionResponses.length) * 100) || 0}% Accuracy
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                /* Single Section Header (when only one section) */
                <div className="bg-gradient-to-r from-blue-600 via-blue-600 to-blue-700 rounded-2xl shadow-lg p-6 sm:p-8">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-xl sm:text-2xl font-bold text-white mb-2">{currentSectionName}</h3>
                      <div className="flex items-center gap-2 text-blue-100">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                        <span className="text-sm sm:text-base font-medium">
                          {currentSectionResponses.length} {currentSectionResponses.length === 1 ? 'question' : 'questions'}
                        </span>
                      </div>
                    </div>
                    <div className="hidden sm:flex items-center gap-2 bg-white/20 backdrop-blur-sm rounded-xl px-4 py-2">
                      <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                      </svg>
                      <span className="text-sm font-semibold text-white">
                        {Math.round((currentSectionResponses.filter(r => r.isCorrect).length / currentSectionResponses.length) * 100) || 0}% Accuracy
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* Questions Grid for Current Section */}
              <div className="grid grid-cols-1 gap-6">
                {sortedCurrentSectionResponses.map((response, index) => {
                  // Question number starts from 1 for each section
                  const questionNumberInSection = index + 1

                  return (
                    <div key={response.id} className="bg-white rounded-xl shadow-sm border overflow-hidden">
                      {/* Question Header */}
                      <div className={`p-3 sm:p-4 border-b ${response.isCorrect
                        ? 'bg-green-50 border-green-200'
                        : response.selectedOption
                          ? 'bg-red-50 border-red-200'
                          : 'bg-yellow-50 border-yellow-200'
                        }`}>
                        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 sm:gap-0">
                          <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
                            <div className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-xs sm:text-sm font-bold flex-shrink-0 ${response.isCorrect
                              ? 'bg-green-500 text-white'
                              : response.selectedOption
                                ? 'bg-red-500 text-white'
                                : 'bg-yellow-500 text-white'
                              }`}>
                              {questionNumberInSection}
                            </div>
                            <div className="min-w-0">
                              <h4 className="font-semibold text-sm sm:text-base text-gray-900">Question {questionNumberInSection}</h4>
                              <div className="flex items-center gap-2 flex-wrap mt-1">
                                <span className={`text-xs px-2 py-0.5 sm:py-1 rounded-full ${response.isCorrect
                                  ? 'bg-green-100 text-green-800'
                                  : response.selectedOption
                                    ? 'bg-red-100 text-red-800'
                                    : 'bg-yellow-100 text-yellow-800'
                                  }`}>
                                  {response.isCorrect ? '✓ Correct' : response.selectedOption ? '✗ Wrong' : '⊝ Skipped'}
                                </span>
                                {/* Difficulty and Topic Tags - Near question number */}
                                {response.question.difficulty && (
                                  <span className="px-2 py-0.5 sm:py-1 bg-blue-100 text-blue-800 rounded-full text-xs font-medium">
                                    Difficulty: {response.question.difficulty.charAt(0).toUpperCase() + response.question.difficulty.slice(1)}
                                  </span>
                                )}
                                {response.question.topic && (
                                  <span className="px-2 py-0.5 sm:py-1 bg-purple-100 text-purple-800 rounded-full text-xs font-medium">
                                    Topic: {response.question.topic}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="inline-flex items-center px-2 py-1 bg-green-100 text-green-700 rounded-full text-xs sm:text-sm font-medium">
                              +{response.question.marks}
                            </span>
                            {response.question.hasNegativeMarks && response.question.negativeMarks && (
                              <span className="inline-flex items-center px-2 py-1 bg-red-100 text-red-700 rounded-full text-xs sm:text-sm font-medium">
                                -{response.question.negativeMarks}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Question Content */}
                      <div className="p-4 sm:p-6">
                        <div className="mb-6">
                          <p className="text-gray-800 leading-relaxed">{getQuestionText(response.question, language)}</p>
                          {response.question.questionImage && (
                            <img
                              src={response.question.questionImage}
                              alt="Question"
                              className="mt-4 max-w-full rounded-lg border"
                            />
                          )}
                        </div>

                        {/* Options - Horizontal Grid (2 per row) */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4 sm:mb-6">
                          {['A', 'B', 'C', 'D'].map((option) => {
                            const optionImageKey = `option${option}Image` as keyof Question;
                            const optionText = getOptionText(response.question, option as 'A' | 'B' | 'C' | 'D', language);
                            const optionImage = response.question[optionImageKey] as string | undefined;

                            // Show option if it has text or image
                            const hasContent = (optionText && optionText.trim() !== '') || optionImage;

                            if (!hasContent) {
                              return null;
                            }

                            return (
                              <div
                                key={option}
                                className={`p-4 rounded-lg border-2 transition-all ${getOptionClass(response, option)}`}
                              >
                                <div className="flex items-start gap-3">
                                  <span className="font-bold text-lg">{option})</span>
                                  <div className="flex-1">
                                    {optionText && optionText.trim() && (
                                      <span className="block">{optionText}</span>
                                    )}
                                    {optionImage && (
                                      <img
                                        src={optionImage}
                                        alt={`Option ${option}`}
                                        className={`max-w-full h-auto rounded border object-contain ${optionText && optionText.trim() ? 'mt-2 max-h-48' : 'max-h-96'}`}
                                      />
                                    )}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {/* Answer Summary */}
                        <div className="bg-gray-50 rounded-lg p-3 sm:p-4">
                          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 sm:gap-4 mb-3">
                            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 sm:gap-4">
                              <div className="flex items-center gap-2">
                                <span className="text-xs sm:text-sm font-medium text-gray-600">Correct Answer:</span>
                                <span className="px-2 sm:px-3 py-1 bg-green-100 text-green-800 rounded-full text-xs sm:text-sm font-bold">
                                  {response.question.correctOption}
                                </span>
                              </div>
                              {response.selectedOption && (
                                <div className="flex items-center gap-2">
                                  <span className="text-xs sm:text-sm font-medium text-gray-600">Your Answer:</span>
                                  <span className={`px-2 sm:px-3 py-1 rounded-full text-xs sm:text-sm font-bold ${response.isCorrect
                                    ? 'bg-green-100 text-green-800'
                                    : 'bg-red-100 text-red-800'
                                    }`}>
                                    {response.selectedOption}
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Solution/Explanation Section */}
                          <div className="pt-3 border-t border-gray-200">
                            <h5 className="font-medium text-gray-900 mb-2">💡 Solution</h5>
                            {getExplanation(response.question, language) && (
                              <p className="text-sm text-gray-700 leading-relaxed mb-3">
                                {getExplanation(response.question, language)}
                              </p>
                            )}
                            {response.question.solutionImage ? (
                              <img
                                src={response.question.solutionImage}
                                alt="Solution"
                                className="max-w-md h-auto rounded border"
                              />
                            ) : !response.question.explanation ? (
                              <p className="text-sm text-gray-500 italic">No solution provided for this question.</p>
                            ) : null}
                          </div>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )
        })()}

        {/* Analysis Tab - Only show for completed attempts */}
        {activeTab === 'analysis' && attempt.isCompleted && (
          <div className="space-y-6">
            {/* Section-wise Performance Header */}
            <div className="bg-white rounded-xl shadow-sm border p-4 sm:p-6">
              <h2 className="text-xl sm:text-2xl font-bold text-gray-900 text-center mb-4 sm:mb-6 lg:mb-8">Section wise performance</h2>

              {/* Section Performance Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
                {attempt.mockTest.sections && attempt.mockTest.sections.length > 0 ? (
                  attempt.mockTest.sections.map((section) => {
                    const performance = getSectionPerformance(section.id)
                    const accuracy = performance.attempted > 0 ? (performance.correct / performance.attempted) * 100 : 0

                    return (
                      <div key={section.id} className="bg-white rounded-lg shadow-sm border p-4 sm:p-6">
                        <h3 className="text-base sm:text-lg font-semibold text-gray-900 mb-3 sm:mb-4">{getSectionName(section as any, language)}</h3>
                        <div className="space-y-3">
                          <div className="flex justify-between">
                            <span className="text-gray-600">Score:</span>
                            <span className="font-semibold text-gray-900">
                              {performance.marks} / {performance.totalMarks}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-gray-600">Attempted:</span>
                            <span className="font-semibold text-gray-900">
                              {performance.attempted} / {performance.total}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-gray-600">Accuracy:</span>
                            <span className="font-semibold text-gray-900">
                              {accuracy.toFixed(1)}%
                            </span>
                          </div>
                          <div className="border-t border-gray-200 pt-3">
                            <div className="flex justify-between">
                              <span className="text-gray-600">Cut-Off:</span>
                              <span className="font-semibold text-gray-900">NA</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    )
                  })
                ) : (
                  // Fallback for tests without sections - show overall performance
                  <div className="col-span-full">
                    <div className="bg-white rounded-lg shadow-sm border p-6">
                      <h3 className="text-lg font-semibold text-gray-900 mb-4">Overall Performance</h3>
                      <div className="space-y-3">
                        <div className="flex justify-between">
                          <span className="text-gray-600">Score:</span>
                          <span className="font-semibold text-gray-900">
                            {attempt.totalMarks} / {attempt.mockTest.totalMarks}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">Attempted:</span>
                          <span className="font-semibold text-gray-900">
                            {attempt.attemptedQuestions} / {attempt.totalQuestions}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">Accuracy:</span>
                          <span className="font-semibold text-gray-900">
                            {attempt.attemptedQuestions > 0
                              ? ((attempt.correctAnswers / attempt.attemptedQuestions) * 100).toFixed(1)
                              : 0}%
                          </span>
                        </div>
                        <div className="border-t border-gray-200 pt-3">
                          <div className="flex justify-between">
                            <span className="text-gray-600">Cut-Off:</span>
                            <span className="font-semibold text-gray-900">NA</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Leaderboard Tab - Only show for completed attempts */}
        {activeTab === 'leaderboard' && attempt.isCompleted && (
          <div className="space-y-6">
            {/* Leaderboard Header */}
            <div className="bg-white rounded-xl shadow-sm border p-4 sm:p-6">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 sm:gap-4">
                <h2 className="text-xl sm:text-2xl font-bold text-gray-900">🏆 Test Leaderboard</h2>
                <div className="flex items-center gap-4 text-xs sm:text-sm text-gray-600">
                  <span>Total Participants: {leaderboard.length}</span>
                </div>
              </div>
            </div>

            {/* Leaderboard Content */}
            {leaderboard.length > 0 ? (
              <div className="space-y-4">
                {/* Top 3 Podium */}
                {leaderboard.slice(0, 3).map((entry, index) => (
                  <div
                    key={index}
                    className={`bg-white rounded-xl shadow-sm border overflow-hidden ${entry.userName === 'You' ? 'ring-2 ring-blue-500' : ''
                      }`}
                  >
                    <div className={`p-4 sm:p-6 ${index === 0 ? 'bg-gradient-to-r from-yellow-50 to-yellow-100' :
                      index === 1 ? 'bg-gradient-to-r from-gray-50 to-gray-100' :
                        index === 2 ? 'bg-gradient-to-r from-orange-50 to-orange-100' :
                          'bg-white'
                      }`}>
                      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-0">
                        <div className="flex items-center gap-3 sm:gap-4">
                          <div className={`w-10 h-10 sm:w-12 sm:h-12 rounded-full flex items-center justify-center text-base sm:text-lg font-bold flex-shrink-0 ${index === 0 ? 'bg-yellow-500 text-white' :
                            index === 1 ? 'bg-gray-400 text-white' :
                              index === 2 ? 'bg-orange-500 text-white' :
                                'bg-blue-500 text-white'
                            }`}>
                            {index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : entry.rank}
                          </div>
                          <div className="min-w-0">
                            <h3 className="text-base sm:text-lg font-semibold text-gray-900">
                              {entry.userName}
                              {entry.userName === 'You' && (
                                <span className="ml-2 text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded-full">
                                  You
                                </span>
                              )}
                            </h3>
                            <p className="text-xs sm:text-sm text-gray-600">Attempt #{entry.attemptNumber}</p>
                          </div>
                        </div>
                        <div className="text-left sm:text-right w-full sm:w-auto">
                          <div className="text-xl sm:text-2xl font-bold text-gray-900">{entry.totalMarks} marks</div>
                          <div className={`text-base sm:text-lg font-semibold ${getScoreColor(entry.percentage)}`}>
                            {entry.percentage.toFixed(1)}%
                          </div>
                          <div className="text-xs sm:text-sm text-gray-600">{formatTime(entry.timeTaken)}</div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}

                {/* Rest of the Leaderboard */}
                {leaderboard.length > 3 && (
                  <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
                    <div className="px-4 sm:px-6 py-3 sm:py-4 bg-gray-50 border-b">
                      <h3 className="text-sm sm:text-base font-semibold text-gray-900">Other Participants</h3>
                    </div>
                    <div className="divide-y divide-gray-200">
                      {leaderboard.slice(3).map((entry, index) => (
                        <div
                          key={index + 3}
                          className={`p-3 sm:p-4 hover:bg-gray-50 transition-colors ${entry.userName === 'You' ? 'bg-blue-50' : ''
                            }`}
                        >
                          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-0">
                            <div className="flex items-center gap-3 sm:gap-4">
                              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-gray-200 flex items-center justify-center text-xs sm:text-sm font-bold text-gray-700 flex-shrink-0">
                                #{entry.rank}
                              </div>
                              <div className="min-w-0">
                                <h4 className="text-sm sm:text-base font-medium text-gray-900">
                                  {entry.userName}
                                  {entry.userName === 'You' && (
                                    <span className="ml-2 text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded-full">
                                      You
                                    </span>
                                  )}
                                </h4>
                                <p className="text-xs sm:text-sm text-gray-600">Attempt #{entry.attemptNumber}</p>
                              </div>
                            </div>
                            <div className="flex items-center gap-4 sm:gap-6 w-full sm:w-auto justify-between sm:justify-end">
                              <div className="text-left sm:text-right">
                                <div className="text-sm sm:text-base font-semibold text-gray-900">{entry.totalMarks} marks</div>
                                <div className={`text-xs sm:text-sm font-medium ${getScoreColor(entry.percentage)}`}>
                                  {entry.percentage.toFixed(1)}%
                                </div>
                              </div>
                              <div className="text-left sm:text-right text-xs sm:text-sm text-gray-600">
                                {formatTime(entry.timeTaken)}
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-white rounded-xl shadow-sm border p-12">
                <div className="text-center">
                  <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <span className="text-2xl">🏆</span>
                  </div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">No Leaderboard Data</h3>
                  <p className="text-gray-600">Be the first to take this test and appear on the leaderboard!</p>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Test Interface Selection Modal */}
      <TestInterfaceModal
        isOpen={showInterfaceModal}
        onClose={() => {
          setShowInterfaceModal(false)
          setPendingTestCode(null)
        }}
        onSelect={handleInterfaceSelection}
        currentInterface="tcs"
      />
    </div>
  )
}
