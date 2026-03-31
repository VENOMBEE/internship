//tcsinterface.tsx
"use client"
import React, { useMemo, useCallback } from 'react'
import { TCSInterfaceContext, Question, SectionInfo, QuestionResponse } from './types'
import { HEADER_HEIGHT, SIDE_PANEL_WIDTH, BOTTOM_BAR_HEIGHT, SECTION_HEADER_HEIGHT } from './constants'
import PausedOverlay from './PausedOverlay'
import ReviewModal from './ReviewModal'
import QuestionStats from './QuestionStats'
import InstructionsPane from './InstructionsPane'
import { getQuestionText, getOptionText, type Language } from '@/lib/language-utils'

interface TCSInterfaceProps {
  ctx: TCSInterfaceContext
}

export default function TCSInterface({ ctx }: TCSInterfaceProps) {
  const {
    session,
    mockTest,
    visibleQuestions,
    currentQuestion,
    activeSectionId,
    setActiveSectionId,
    timeLeft,
    isPaused,
    setIsPaused,
    isFullscreen,
    setIsFullscreen,
    responses,
    visitedMap,
    setCurrentQuestion,
    handleMarkForReview,
    handleAnswerSelect,
    handleSubmitTest,
    isSubmitting,
    formatTime,
    showReviewModal,
    setShowReviewModal,
    responsesRef,
    timeLeftRef,
    currentQuestionRef,
    windowSwitchCountRef,
    attemptIdRef,
    isPausedRef,
    manualPausedRef,
    testId,
    questionTimeLeft,
    showWindowWarning,
    setShowWindowWarning,
    windowSwitchCount,
    language,
    setLanguage,
  } = ctx

  // Null safety check
  if (!mockTest) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <div className="text-center">
          <p className="text-red-600 text-lg">Test data not available</p>
        </div>
      </div>
    )
  }

  const currentQ = visibleQuestions[currentQuestion] || null

  // Bookmark state
  const [isBookmarked, setIsBookmarked] = React.useState(false)
  const [isBookmarkLoading, setIsBookmarkLoading] = React.useState(false)

  // Check bookmark status on question change
  React.useEffect(() => {
    if (!currentQ?.id || !session?.user) {
      setIsBookmarked(false)
      return
    }

    const checkBookmark = async () => {
      try {
        const response = await fetch(`/api/bookmarks?questionId=${currentQ.id}`)
        if (response.ok) {
          const data = await response.json()
          setIsBookmarked(data.bookmarked || false)
        }
      } catch (error) {
        console.error('Error checking bookmark:', error)
      }
    }

    checkBookmark()
  }, [currentQ?.id, session?.user])

  // Toggle bookmark
  const handleToggleBookmark = async () => {
    if (!currentQ?.id || !session?.user || isBookmarkLoading) return

    setIsBookmarkLoading(true)
    try {
      if (isBookmarked) {
        const response = await fetch(`/api/bookmarks?questionId=${currentQ.id}`, {
          method: 'DELETE'
        })
        if (response.ok) {
          setIsBookmarked(false)
        }
      } else {
        const response = await fetch('/api/bookmarks', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ questionId: currentQ.id })
        })
        if (response.ok) {
          setIsBookmarked(true)
        }
      }
    } catch (error) {
      console.error('Error toggling bookmark:', error)
    } finally {
      setIsBookmarkLoading(false)
    }
  }

  // Local pane state to show full instructions inside the left question area
  const [showInstructionsPane, setShowInstructionsPane] = React.useState(false)
  // Right-side question panel toggle - default to false on mobile, true on desktop
  const [isSidePanelOpen, setIsSidePanelOpen] = React.useState(false)
  const [isMobileView, setIsMobileView] = React.useState(false)
  // Bottom panel right offset for TCS interface
  const [bottomPanelRight, setBottomPanelRight] = React.useState('0px')
  const headerRef = React.useRef<HTMLDivElement | null>(null)
  const [headerHeight, setHeaderHeight] = React.useState<number>(HEADER_HEIGHT)

  // Set default panel state based on screen size
  React.useEffect(() => {
    const checkScreenSize = () => {
      const mobile = window.innerWidth < 640 // sm breakpoint
      setIsMobileView(mobile)
      if (mobile) {
        setIsSidePanelOpen(false)
      } else {
        setIsSidePanelOpen(true)
      }
    }
    checkScreenSize()
    window.addEventListener('resize', checkScreenSize)
    return () => window.removeEventListener('resize', checkScreenSize)
  }, [])

  // Update bottom panel right offset based on side panel state and screen size
  React.useEffect(() => {
    if (!isMobileView && isSidePanelOpen) {
      setBottomPanelRight(`${SIDE_PANEL_WIDTH}px`)
    } else {
      setBottomPanelRight('0px')
    }
  }, [isMobileView, isSidePanelOpen])

  // Sync header height for positioning fixed elements
  React.useEffect(() => {
    const measureHeader = () => {
      if (headerRef.current) {
        const rect = headerRef.current.getBoundingClientRect()
        setHeaderHeight(Math.round(rect.height))
      }
    }
    measureHeader()
    window.addEventListener('resize', measureHeader)
    return () => window.removeEventListener('resize', measureHeader)
  }, [])

  // Memoized question time display
  const questionTimeDisplay = useMemo(() => {
    const minutes = Math.floor((questionTimeLeft || 0) / 60)
    const seconds = (questionTimeLeft || 0) % 60
    return `${minutes}:${String(seconds).padStart(2, '0')}`
  }, [questionTimeLeft])

  // Memoized active section name
  const activeSectionName = useMemo(() => {
    const sections = mockTest?.sections || []
    const activeSection = sections.find((s: SectionInfo) => s.id === activeSectionId)
    return activeSection?.name || 'Section A'
  }, [mockTest, activeSectionId])

  const normalizeOptionText = useCallback((text: unknown) => {
    if (typeof text !== 'string') return ''
    return text.trim()
  }, [])

  const isTrueFalseQuestion = useCallback((question: Question | null) => {
    if (!question) return false
    return (
      question.optionA === 'True' &&
      question.optionB === 'False' &&
      (!question.optionC || question.optionC === '') &&
      (!question.optionD || question.optionD === '')
    )
  }, [])

  const getSanitizedOptionText = useCallback(
    (question: Question | null, option: 'A' | 'B' | 'C' | 'D') => {
      if (!question) return ''
      const raw = getOptionText(question, option, language)
      const normalizedPlaceholder = raw.replace(/[\s:\-_.]+/g, '').toLowerCase()
      const expectedPlaceholder = `option${option.toLowerCase()}`
      const lowerRaw = raw.toLowerCase()
      const placeholderVariants = new Set([
        `option ${option.toLowerCase()}`,
        `option-${option.toLowerCase()}`,
        `option${option.toLowerCase()}`,
        `${option.toLowerCase()})`,
        `${option.toLowerCase()}.`,
        `${option.toLowerCase()}) option`,
        `${option.toLowerCase()}. option`,
      ])
      const isPlaceholderLabel =
        raw.length > 0 &&
        (normalizedPlaceholder === expectedPlaceholder ||
          placeholderVariants.has(lowerRaw))

      if (isPlaceholderLabel) return ''
      if (!raw && isTrueFalseQuestion(question)) {
        return option === 'A' ? 'True' : 'False'
      }
      return raw
    },
    [language, isTrueFalseQuestion]
  )

  // Memoized options for current question
  const questionOptions = useMemo<('A' | 'B' | 'C' | 'D')[]>(() => {
    if (!currentQ) return []
    return isTrueFalseQuestion(currentQ) ? ['A', 'B'] : ['A', 'B', 'C', 'D']
  }, [currentQ, isTrueFalseQuestion])

  // Memoized current response
  const currentResponse = useMemo(() => {
    if (!currentQ) return null
    return responses.find((r) => r.questionId === currentQ.id) || null
  }, [currentQ, responses])

  // Handle fullscreen toggle with error handling
  const handleFullscreenToggle = useCallback(() => {
    try {
      if (document.fullscreenElement) {
        document.exitFullscreen().catch((err) => {
          console.error('Error exiting fullscreen:', err)
        })
        setIsFullscreen(false)
      } else {
        document.documentElement.requestFullscreen().catch((err) => {
          console.error('Error entering fullscreen:', err)
        })
        setIsFullscreen(true)
      }
    } catch (err) {
      console.error('Fullscreen not supported:', err)
    }
  }, [setIsFullscreen])

  // Handle pause/resume with error handling
  const handlePauseToggle = useCallback(() => {
    try {
      const next = !isPaused
      setIsPaused(next)
      if (isPausedRef) isPausedRef.current = next
      if (manualPausedRef) manualPausedRef.current = next
      if (attemptIdRef?.current) {
        const snapshotResponses = JSON.parse(JSON.stringify(responsesRef.current))
        const testState = {
          attemptId: attemptIdRef.current,
          responses: snapshotResponses,
          timeLeft: timeLeftRef.current,
          currentQuestion: currentQuestionRef.current,
          windowSwitchCount: windowSwitchCountRef.current,
          timestamp: Date.now(),
          paused: next,
          manualPaused: next,
        }
        localStorage.setItem(`test_${testId}`, JSON.stringify(testState))
      }
    } catch (err) {
      console.error('Error saving pause state:', err)
    }
  }, [
    isPaused,
    setIsPaused,
    isPausedRef,
    manualPausedRef,
    attemptIdRef,
    responsesRef,
    timeLeftRef,
    currentQuestionRef,
    windowSwitchCountRef,
    testId,
  ])

  // Handle section change
  const handleSectionChange = useCallback(
    (sectionId: string) => {
      setActiveSectionId(sectionId)
      setCurrentQuestion(0)
      if (currentQuestionRef) currentQuestionRef.current = 0
    },
    [setActiveSectionId, setCurrentQuestion, currentQuestionRef]
  )

  // Handle next question
  const handleNextQuestion = useCallback(() => {
    if (currentQuestion < visibleQuestions.length - 1) {
      const newVal = currentQuestion + 1
      setCurrentQuestion(newVal)
      if (currentQuestionRef) currentQuestionRef.current = newVal
      return
    }
    const sections = mockTest?.sections || []
    const idx = sections.findIndex((s: SectionInfo) => s.id === activeSectionId)
    if (idx !== -1 && idx < sections.length - 1) {
      const nextSectionId = sections[idx + 1].id
      handleSectionChange(nextSectionId)
    }
  }, [
    currentQuestion,
    visibleQuestions.length,
    setCurrentQuestion,
    currentQuestionRef,
    mockTest,
    activeSectionId,
    handleSectionChange,
  ])

  // Check if next button should be disabled
  const isNextDisabled = useMemo(() => {
    if (!mockTest?.sections) {
      return currentQuestion === visibleQuestions.length - 1
    }
    const lastSection = mockTest.sections[mockTest.sections.length - 1]
    return activeSectionId === lastSection?.id && currentQuestion === visibleQuestions.length - 1
  }, [mockTest, activeSectionId, currentQuestion, visibleQuestions.length])

  // Handle mark for review and next
  const handleMarkForReviewAndNext = useCallback(() => {
    if (currentQ) {
      handleMarkForReview(currentQ.id)
      setCurrentQuestion((p: number) => Math.min(p + 1, visibleQuestions.length - 1))
    }
  }, [currentQ, handleMarkForReview, setCurrentQuestion, visibleQuestions.length])

  // Handle clear response
  const handleClearResponse = useCallback(() => {
    if (currentQ) {
      handleAnswerSelect(currentQ.id, 'CLEAR')
    }
  }, [currentQ, handleAnswerSelect])

  return (
    <div className="min-h-screen bg-gray-100 overflow-hidden">
      {/* Header */}
      <div ref={headerRef} className="bg-white border-b border-gray-200 shadow-sm">
        <div className="max-w-full mx-auto px-2 sm:px-4" style={{ minHeight: `${HEADER_HEIGHT}px` }}>
          <div className="h-full flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 sm:gap-0 py-2">
            {/* Mobile: Single row with Title, Time, and Buttons */}
            <div className="flex items-center justify-between w-full sm:w-auto sm:flex-1 min-w-0 sm:justify-start">
              {/* Title section */}
              <div className="flex items-center space-x-2 sm:space-x-4 flex-1 min-w-0">
                <div className="flex items-center space-x-2">
                  <img
                    src="/images/Sarkari Parcha.png"
                    alt="Sarkari Parcha"
                    className="hidden md:block h-12 lg:h-16 my-1 mr-2 sm:mr-3 ml-1 sm:ml-2"
                  />
                </div>
                <div className="text-gray-700 min-w-0 flex-1">
                  <h1 className="text-sm sm:text-base lg:text-lg font-semibold truncate">{mockTest.title}</h1>
                  <p className="text-xs sm:text-sm text-gray-500 truncate">
                    {mockTest.category?.name || 'Unknown Category'}{' '}
                    {mockTest.examName?.name || ''}
                  </p>
                </div>
              </div>
              {/* Time on mobile - middle */}
              <div className="text-center sm:hidden mx-2 flex-shrink-0">
                <div className="text-base font-bold text-red-600" aria-live="polite">
                  {formatTime(timeLeft)}
                </div>
                <div className="text-xs text-gray-500">Time Left</div>
              </div>
              {/* Buttons on mobile - extreme right */}
              <div className="flex space-x-1 sm:hidden flex-shrink-0">
                <button
                  onClick={handleFullscreenToggle}
                  className="px-2 py-1.5 bg-blue-600 text-white rounded text-xs hover:bg-blue-700 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
                  aria-label={isFullscreen ? 'Exit full screen' : 'Enter full screen'}
                >
                  {isFullscreen ? 'Exit' : 'Full'}
                </button>
                <button
                  onClick={handlePauseToggle}
                  className="px-2 py-1.5 bg-blue-600 text-white rounded text-xs hover:bg-blue-700 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
                  aria-label={isPaused ? 'Resume test' : 'Pause test'}
                >
                  {isPaused ? 'Resume' : 'Pause'}
                </button>
              </div>
            </div>
            {/* Desktop: Time and buttons */}
            <div className="flex items-center space-x-2 sm:space-x-4 w-full sm:w-auto justify-between sm:justify-end">
              {/* Time on desktop - original position */}
              <div className="text-center hidden sm:block">
                <div className="text-base sm:text-lg font-bold text-red-600" aria-live="polite">
                  {formatTime(timeLeft)}
                </div>
                <div className="text-xs text-gray-500">Time Left</div>
              </div>
              <div className="flex items-center space-x-1 sm:space-x-2 hidden sm:flex">
                {/* Language Dropdown */}
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as Language)}
                  className="px-2 sm:px-3 py-1.5 sm:py-2 border border-gray-300 rounded text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                >
                  <option value="en">English</option>
                  <option value="hi">हिंदी</option>
                </select>
                <button
                  onClick={handleFullscreenToggle}
                  className="px-2 sm:px-4 py-1.5 sm:py-2 bg-blue-600 text-white rounded text-xs sm:text-sm hover:bg-blue-700 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
                  aria-label={isFullscreen ? 'Exit full screen' : 'Enter full screen'}
                >
                  {isFullscreen ? 'Exit Full Screen' : 'Switch Full Screen'}
                </button>
                <button
                  onClick={handlePauseToggle}
                  className="px-2 sm:px-4 py-1.5 sm:py-2 bg-blue-600 text-white rounded text-xs sm:text-sm hover:bg-blue-700 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
                  aria-label={isPaused ? 'Resume test' : 'Pause test'}
                >
                  {isPaused ? 'Resume' : 'Pause'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div
        className="flex overflow-hidden relative"
        style={{ height: `calc(100vh - ${headerHeight}px)` }}
      >
        {/* Main Content Area */}
        <div
          className="flex-1 bg-white relative transition-all duration-300"
          style={{
            marginRight: !isMobileView && isSidePanelOpen ? `${SIDE_PANEL_WIDTH}px` : '0px',
          }}
        >
          {/* Blur overlay on mobile when side panel is open */}
          {isMobileView && isSidePanelOpen && (
            <div
              className="fixed inset-0 bg-black/50 backdrop-blur-sm z-30 sm:hidden"
              onClick={() => setIsSidePanelOpen(false)}
              style={{ top: `${headerHeight}px` }}
            />
          )}
          {/* Collapse/Expand Arrow Button - Desktop only */}
          <button
            onClick={() => setIsSidePanelOpen((p) => !p)}
            className="hidden sm:flex absolute right-[-10px] top-[50%] transform -translate-y-1/2 bg-black text-white w-6 h-10 items-center justify-center rounded-r z-20 hover:bg-gray-800 transition-colors focus:outline-none focus:ring-2 focus:ring-gray-500"
            aria-label={isSidePanelOpen ? 'Collapse panel' : 'Expand panel'}
            aria-expanded={isSidePanelOpen}
          >
            <svg
              className={`w-3 h-3 transition-transform ${!isSidePanelOpen ? 'rotate-180' : ''}`}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 19l-7-7 7-7"
              />
            </svg>
          </button>

          {/* Instructions Pane */}
          <InstructionsPane
            showInstructionsPane={showInstructionsPane}
            setShowInstructionsPane={setShowInstructionsPane}
            testId={testId}
          />

          {/* Sections and Question Info Bar */}
          <div
            className="px-2 sm:px-4 border-b border-gray-200 bg-gray-50"
            style={{
              minHeight: `${SECTION_HEADER_HEIGHT}px`,
              display: showInstructionsPane ? 'none' : undefined,
            }}
          >
            <div className="h-full flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 sm:gap-0 py-2">
              {/* Mobile: SECTIONS on left, Marks/Time on right (same line) */}
              <div className="flex items-center justify-between w-full sm:w-auto sm:flex-1 min-w-0 sm:justify-start">
                <div className="flex items-center space-x-2 flex-wrap">
                  <span className="text-[11px] sm:text-[12px] font-medium text-gray-700">SECTIONS</span>
                  {mockTest?.sections && mockTest.sections.length > 0 ? (
                    mockTest.sections.map((section: SectionInfo) => {
                      const isActive = activeSectionId === section.id
                      return (
                        <button
                          key={section.id}
                          onClick={() => handleSectionChange(section.id)}
                          className={`px-2 py-[2px] rounded-sm text-[11px] sm:text-[12px] transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 ${isActive ? '' : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                            }`}
                          style={
                            isActive ? { backgroundColor: '#166a84', color: '#fff' } : undefined
                          }
                          aria-label={`Switch to ${section.name || 'Section A'} section`}
                          aria-pressed={isActive}
                        >
                          {section.name || 'Section A'}
                        </button>
                      )
                    })
                  ) : (
                    <button
                      className="px-2 py-[2px] rounded-sm text-[11px] sm:text-[12px] focus:outline-none focus:ring-2 focus:ring-blue-500"
                      style={{ backgroundColor: '#166a84', color: '#fff' }}
                      aria-label="Test section"
                    >
                      Test
                    </button>
                  )}
                </div>
                {/* Marks and Time on mobile - right side of same line */}
                <div className="flex items-center space-x-2 sm:hidden flex-shrink-0 ml-2">
                  <div className="flex items-center space-x-1">
                    <span className="text-gray-600 text-[11px] font-medium">Marks</span>
                    <div className="flex items-center space-x-1">
                      <div
                        className="bg-green-500 text-white px-1.5 py-[2px] rounded-full text-[11px] font-semibold"
                        aria-label={`Positive marks: ${currentQ?.marks || 1}`}
                      >
                        +{currentQ?.marks || 1}
                      </div>
                      {currentQ?.hasNegativeMarks && currentQ?.negativeMarks ? (
                        <div
                          className="bg-red-500 text-white px-1.5 py-[2px] rounded-full text-[11px] font-semibold"
                          aria-label={`Negative marks: ${currentQ.negativeMarks}`}
                        >
                          -{currentQ.negativeMarks}
                        </div>
                      ) : null}
                    </div>
                  </div>
                  {session?.user && (
                    <button
                      onClick={handleToggleBookmark}
                      disabled={isBookmarkLoading}
                      className="flex items-center justify-center p-1 hover:bg-gray-100 rounded-full transition-colors disabled:opacity-50"
                      aria-label={isBookmarked ? 'Remove bookmark' : 'Add bookmark'}
                    >
                      {isBookmarked ? (
                        <svg className="w-4 h-4 text-yellow-500" fill="currentColor" viewBox="0 0 20 20">
                          <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                        </svg>
                      ) : (
                        <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
                        </svg>
                      )}
                    </button>
                  )}
                  <div className="flex items-center space-x-1">
                    <span className="text-gray-600 text-[11px]">Time</span>
                    <span className="font-semibold text-[12px]" aria-live="polite">
                      {questionTimeDisplay}
                    </span>
                  </div>
                </div>
              </div>
              {/* Desktop: Marks and Time - original position */}
              <div className="flex items-center space-x-2 sm:space-x-4 text-sm hidden sm:flex">
                <div className="flex items-center space-x-1 sm:space-x-2">
                  <span className="text-gray-600 text-[11px] sm:text-[12px] font-medium">Marks</span>
                  <div className="flex items-center space-x-1 sm:space-x-2">
                    <div
                      className="bg-green-500 text-white px-1.5 sm:px-2 py-[2px] rounded-full text-[11px] sm:text-[12px] font-semibold"
                      aria-label={`Positive marks: ${currentQ?.marks || 1}`}
                    >
                      +{currentQ?.marks || 1}
                    </div>
                    {currentQ?.hasNegativeMarks && currentQ?.negativeMarks ? (
                      <div
                        className="bg-red-500 text-white px-1.5 sm:px-2 py-[2px] rounded-full text-[11px] sm:text-[12px] font-semibold"
                        aria-label={`Negative marks: ${currentQ.negativeMarks}`}
                      >
                        -{currentQ.negativeMarks}
                      </div>
                    ) : null}
                  </div>
                </div>
                {session?.user && (
                  <button
                    onClick={handleToggleBookmark}
                    disabled={isBookmarkLoading}
                    className="flex items-center justify-center p-1.5 sm:p-2 hover:bg-gray-100 rounded-full transition-colors disabled:opacity-50"
                    aria-label={isBookmarked ? 'Remove bookmark' : 'Add bookmark'}
                  >
                    {isBookmarked ? (
                      <svg className="w-5 h-5 sm:w-6 sm:h-6 text-yellow-500" fill="currentColor" viewBox="0 0 20 20">
                        <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                      </svg>
                    ) : (
                      <svg className="w-5 h-5 sm:w-6 sm:h-6 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
                      </svg>
                    )}
                  </button>
                )}
                <div className="flex items-center space-x-1 sm:space-x-2">
                  <span className="text-gray-600 text-[11px] sm:text-[12px]">Time</span>
                  <span className="font-semibold text-[12px] sm:text-[14px]" aria-live="polite">
                    {questionTimeDisplay}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Question Content */}
          <div
            className="question-section p-3 sm:p-6 pb-[70px] max-h-[calc(100vh-160px)] overflow-y-auto pr-2 sm:pr-3"
            style={{
              display: showInstructionsPane ? 'none' : undefined,
              position: 'relative',
              zIndex: 10,
            }}
          >
            {currentQ ? (
              <>
                <div className="mb-6">
                  <h2 className="text-[14px] font-semibold text-gray-900">
                    Question No. {currentQuestion + 1}
                  </h2>
                  <div className="border-t border-gray-200 my-3"></div>
                  <p className="text-gray-800 text-[16px] leading-relaxed mb-6">
                    {getQuestionText(currentQ, language)}
                  </p>
                  {currentQ.questionImage && (
                    <img
                      src={currentQ.questionImage}
                      alt="Question"
                      className="max-w-full h-auto mb-6 rounded border"
                    />
                  )}
                </div>
                <div className="space-y-3 mb-8">
                  {questionOptions.map((option) => {
                    const optionText = getSanitizedOptionText(currentQ, option)
                    const optionImageKey = (`option${option}Image` as keyof Question)
                    const optionImage = currentQ[optionImageKey] as string | undefined
                    const isSelected = currentResponse?.selectedOption === option
                    return (
                      <label
                        key={option}
                        className={`flex items-start space-x-3 px-[10px] py-[8px] mb-3 rounded-md cursor-pointer transition-colors focus-within:ring-2 focus-within:ring-blue-500 ${isSelected ? 'bg-blue-50' : 'hover:bg-gray-100'
                          }`}
                      >
                        <input
                          type="radio"
                          name={`question-${currentQuestion}`}
                          value={option}
                          checked={isSelected}
                          onChange={() => handleAnswerSelect(currentQ.id, option)}
                          onClick={(e) => {
                            // Allow deselection by clicking selected radio
                            if (isSelected) {
                              e.preventDefault()
                              handleAnswerSelect(currentQ.id, option)
                            }
                          }}
                          className="mt-1"
                          aria-label={`Select option ${option}`}
                        />
                        <div className="flex-1">
                          {optionText && (
                            <span className="text-gray-800 text-[16px] block">{optionText}</span>
                          )}
                          {optionImage && (
                            <img
                              src={optionImage}
                              alt={`Option ${option}`}
                              className="max-w-full h-auto mt-2 rounded border max-h-48 object-contain"
                            />
                          )}
                        </div>
                      </label>
                    )
                  })}
                </div>
              </>
            ) : (
              <div className="text-center py-8">
                <p className="text-gray-600">No question available</p>
              </div>
            )}

            {/* Fixed bottom action bar */}
            <div
              className="fixed bottom-0 left-0 z-20"
              style={{
                right: bottomPanelRight,
                background: '#f5f5f5',
                minHeight: `${BOTTOM_BAR_HEIGHT}px`,
                padding: '8px 8px 0 8px',
                boxShadow: '0 -1px 2px rgba(0,0,0,.2)',
                transition: 'right 0.3s ease-in-out', // Smooth transition when panel toggles
              }}
            >
              <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center h-full gap-2 sm:gap-0">
                {/* Mobile: Mark & Next and Clear buttons half-half */}
                <div className="flex space-x-2 sm:space-x-3 w-full sm:w-auto sm:flex-initial relative">
                  {/* Hamburger button on top of Clear button - mobile only */}
                  <div className="sm:hidden absolute -top-[50px] right-0 z-10">
                    <button
                      onClick={() => setIsSidePanelOpen(!isSidePanelOpen)}
                      className="btn-primary-test text-white p-2 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                      style={{
                        backgroundColor: '#18c3d6',
                        border: '1px solid #0ca9ba',
                      }}
                      aria-label="Toggle question palette"
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                      </svg>
                    </button>
                  </div>
                  <button
                    onClick={handleMarkForReviewAndNext}
                    className="btn btn-info-test btn-sm-test mar-t0 focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs sm:text-sm flex-1 sm:flex-initial"
                    style={{ margin: '8px 4px', padding: '8px 12px' }}
                    disabled={!currentQ}
                    aria-label="Mark for review and go to next question"
                  >
                    <span className="hidden sm:inline">Mark for Review & Next</span>
                    <span className="sm:hidden">Mark & Next</span>
                  </button>
                  <button
                    onClick={handleClearResponse}
                    className="btn btn-info-test btn-sm-test mar-t0 focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs sm:text-sm flex-1 sm:flex-initial"
                    style={{ margin: '8px 4px', padding: '8px 12px' }}
                    disabled={!currentQ}
                    aria-label="Clear selected response"
                  >
                    Clear
                  </button>
                </div>
                <button
                  onClick={handleNextQuestion}
                  disabled={isNextDisabled}
                  className="btn btn-primary-test btn-sm-test mar-t0 disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs sm:text-sm"
                  style={{ margin: '8px 4px', padding: '8px 12px' }}
                  aria-label="Save and go to next question"
                >
                  <span className="hidden sm:inline">Save & Next</span>
                  <span className="sm:hidden">Save & Next→</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Side Panel */}
        <div
          className={`fixed right-0 border-l border-gray-200 actual-exam-ui transition-transform duration-300 ${isMobileView ? 'z-40' : 'z-30'
            }`}
          style={{
            top: `${headerHeight}px`,
            width: `${SIDE_PANEL_WIDTH}px`,
            height: `calc(100vh - ${headerHeight}px)`,
            backgroundColor: '#d9edf7',
            transform: isSidePanelOpen ? 'translateX(0)' : 'translateX(100%)',
            boxSizing: 'border-box',
          }}
          aria-hidden={!isSidePanelOpen && isMobileView}
        >
          {/* Close button on mobile */}
          <button
            onClick={() => setIsSidePanelOpen(false)}
            className="sm:hidden absolute top-3 right-3 bg-gray-700 hover:bg-gray-800 text-white rounded-full p-1 z-50"
            aria-label="Close panel"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
          <div className="p-4 border-b border-gray-200">
            <QuestionStats
              responses={responses}
              visibleQuestions={visibleQuestions}
              visitedMap={visitedMap}
            />
          </div>

          <div className="flex-1 overflow-hidden flex flex-col" style={{ minHeight: 0 }}>
            {/* Section header bar */}
            <div
              style={{
                height: `${SECTION_HEADER_HEIGHT}px`,
                padding: '0 10px',
                background: '#b4dbed',
                display: 'flex',
                alignItems: 'center',
              }}
            >
              <h3 className="text-[14px] font-semibold text-gray-900 m-0">
                SECTION : {activeSectionName}
              </h3>
            </div>
            {/* Question numbers grid */}
            <div
              className="flex-1 overflow-y-auto px-[10px] pt-[8px] pb-4 clearfix"
              style={{ minHeight: 0 }}
            >
              <ul className="questionList mb-6" role="list">
                {visibleQuestions.map((question: Question, index: number) => {
                  const isCurrent = index === currentQuestion
                  const response = responses.find((r: QuestionResponse) => r.questionId === question.id)
                  const isAnswered = !!response?.selectedOption
                  const isMarked = !!response?.isMarkedForReview
                  const isVisited = visitedMap[question.id] || isAnswered || isMarked || isCurrent
                  const isSkipped = isVisited && !isAnswered && !isMarked && !isCurrent
                  const classNames = [
                    'label',
                    isMarked ? 'bookmarked' : '',
                    isAnswered ? 'attempted' : '',
                    isSkipped ? 'skipped' : '',
                    isCurrent ? 'current-question' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')
                  return (
                    <li
                      key={question.id}
                      className={classNames}
                      onClick={() => setCurrentQuestion(index)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          setCurrentQuestion(index)
                        }
                      }}
                      aria-label={`Question ${index + 1}${isCurrent ? ' (current)' : ''}${isAnswered ? ' (answered)' : ''}${isMarked ? ' (marked)' : ''}`}
                    >
                      {index + 1}
                    </li>
                  )
                })}
              </ul>
            </div>
          </div>
          <div className="side-actions">
            <div className="actions-top-row">
              <button
                className="btn btn-info-test btn-sm-test mar-t0 w-full focus:outline-none focus:ring-2 focus:ring-blue-500"
                aria-label="View question paper"
              >
                Question Paper
              </button>
              <button
                className="btn btn-info-test btn-sm-test mar-t0 w-full focus:outline-none focus:ring-2 focus:ring-blue-500"
                onClick={() => setShowInstructionsPane((p) => !p)}
                aria-label={showInstructionsPane ? 'Back to questions' : 'View instructions'}
              >
                {showInstructionsPane ? 'Back to Questions' : 'Instructions'}
              </button>
            </div>
            <button
              onClick={() => setShowReviewModal(true)}
              className="w-full btn btn-primary-test btn-sm-test mar-t0 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              aria-label="Submit test"
            >
              Submit Test
            </button>
          </div>
        </div>
      </div>
      <PausedOverlay
        isPaused={isPaused}
        setIsPaused={setIsPaused}
        isPausedRef={isPausedRef}
        manualPausedRef={manualPausedRef}
        attemptIdRef={attemptIdRef}
        responsesRef={responsesRef}
        timeLeftRef={timeLeftRef}
        currentQuestionRef={currentQuestionRef}
        windowSwitchCountRef={windowSwitchCountRef}
        testId={testId}
      />
      <ReviewModal
        showReviewModal={showReviewModal}
        setShowReviewModal={setShowReviewModal}
        handleSubmitTest={handleSubmitTest}
        mockTest={mockTest}
        visibleQuestions={visibleQuestions}
        responses={responses}
        visitedMap={visitedMap}
      />
      {showWindowWarning && (() => {
        // Use ref value as fallback to ensure correct count is shown
        const displayCount = windowSwitchCountRef.current || windowSwitchCount
        return (
          <div
            className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center p-4"
            style={{
              zIndex: 99999,
              position: 'fixed',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0
            }}
            onClick={() => setShowWindowWarning(false)}
          >
            <div
              className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6 mx-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="text-center">
                <div className="w-16 h-16 bg-yellow-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <span className="text-3xl">⚠️</span>
                </div>
                <h3 className="text-2xl font-bold text-gray-900 mb-3">Tab Switch Detected!</h3>
                <p className="text-lg font-semibold text-red-600 mb-4">
                  Warning tab switch detected {displayCount}/2
                </p>
                <p className="text-gray-700 mb-4">
                  You switched tabs during the exam. Please stay focused on your test.
                </p>
                {displayCount === 2 && (
                  <div className="bg-red-50 border-2 border-red-300 rounded-lg p-3 mb-4">
                    <p className="text-sm font-semibold text-red-800">
                      ⚠️ One more tab switch will auto-submit your test!
                    </p>
                  </div>
                )}
                <button
                  onClick={() => setShowWindowWarning(false)}
                  className="px-8 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-semibold text-lg transition-colors"
                >
                  Continue Test
                </button>
              </div>
            </div>
          </div>
        )
      })()}
    </div>
  )
}
