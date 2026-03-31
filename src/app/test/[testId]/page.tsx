//page.tsx
'use client'
import { useEffect, useState, useCallback, useRef } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { useParams } from 'next/navigation'
import { useSearchParams } from 'next/navigation'
import { TestInterfaceType } from '../../components/TestInterfaceModal'
import TCSInterface from './components/TCSInterface'
import EduquityInterface from './components/EduquityInterface'
import { useExamSecurity } from '../../hooks/useExamSecurity'
import { type Language, getQuestionText, getOptionText } from '@/lib/language-utils'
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
interface SectionInfo { id: string; name: string; order: number }
interface MockTest {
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
interface QuestionResponse {
  questionId: string
  selectedOption: string | null
  timeTaken: number
  isMarkedForReview: boolean
}

const CameraFeed = ({ isCameraInitRef }: { isCameraInitRef?: React.MutableRefObject<boolean> }) => {
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const [status, setStatus] = useState<'idle' | 'loading' | 'active' | 'error'>('idle')
  const [error, setError] = useState('')

  const initCamera = useCallback(async () => {
    setStatus('loading')
    // Set flag to prevent tab switch detection during permission dialog
    if (isCameraInitRef) isCameraInitRef.current = true
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Camera API not supported')
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 320 },
          height: { ideal: 240 },
          facingMode: 'user'
        },
        audio: false
      })

      streamRef.current = stream

      if (videoRef.current) {
        videoRef.current.srcObject = stream
        setStatus('active')
      }

      // Clear flag after successful camera setup
      setTimeout(() => {
        if (isCameraInitRef) isCameraInitRef.current = false
      }, 5000)
    } catch (err: any) {
      console.error('Camera error:', err)
      setStatus('error')
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setError('Permission denied. Please allow camera access.')
      } else if (err.name === 'NotFoundError') {
        setError('No camera found.')
      } else {
        setError(err.message || 'Failed to access camera')
      }
      // Clear flag on error too
      setTimeout(() => {
        if (isCameraInitRef) isCameraInitRef.current = false
      }, 1000)
    }
  }, [isCameraInitRef])

  useEffect(() => {
    // Clean up function to stop tracks when component unmounts
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(t => t.stop())
      }
    }
  }, []) // Remove initCamera from dependencies to avoid loop, it is stable

  // Auto-start camera when component mounts
  useEffect(() => {
    initCamera()
  }, [])

  return (
    <div className="mt-4 mb-4 flex flex-col items-center">
      <div
        style={{
          width: '100%',
          maxWidth: '240px', // Restrict width to fit side panel
          aspectRatio: '4/3',
          backgroundColor: '#000',
          borderRadius: '8px',
          overflow: 'hidden',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          position: 'relative',
          border: '2px solid #e5e7eb'
        }}
      >
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            transform: 'scaleX(-1)', // Mirror effect
            display: status === 'active' ? 'block' : 'none'
          }}
        />
        {status === 'active' && (
          <div style={{
            position: 'absolute',
            bottom: '8px',
            left: '8px',
            backgroundColor: 'rgba(0,0,0,0.6)',
            color: 'white',
            padding: '2px 8px',
            borderRadius: '4px',
            fontSize: '10px',
            fontWeight: '500',
            display: 'flex',
            alignItems: 'center',
            gap: '4px'
          }}>
            <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#ef4444', display: 'inline-block' }}></span>
            Live
          </div>
        )}
      </div>

      {status === 'loading' && (
        <div className="text-gray-500 text-xs mt-1">
          <p>Starting camera...</p>
          <p className="text-[10px] text-blue-600">Please allow access if prompted</p>
        </div>
      )}

      {status === 'error' && (
        <div className="flex flex-col items-center gap-2 p-4 text-center">
          <div className="text-red-500 text-xs font-medium">{error}</div>
          <button
            onClick={initCamera}
            className="px-3 py-1 bg-gray-800 text-white text-xs rounded hover:bg-gray-700"
          >
            Retry Permission
          </button>
        </div>
      )}

      {status === 'idle' && (
        <div className="text-gray-500 text-xs">Camera is off</div>
      )}


      {
        status === 'idle' && (
          <button
            onClick={initCamera}
            className="mt-2 bg-blue-700 text-white px-4 py-2 rounded text-sm font-semibold hover:bg-blue-800 transition-colors"
          >
            Show Camera
          </button>
        )
      }
    </div >
  )
}

export default function TestPage() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const params = useParams()
  const searchParams = useSearchParams()
  const testId = params.testId as string
  const urlInterface = searchParams.get('interface') as TestInterfaceType

  // Apply exam security restrictions
  useExamSecurity()

  const [mockTest, setMockTest] = useState<MockTest | null>(null)
  const [isLiveTest, setIsLiveTest] = useState(false)
  const [liveExamId, setLiveExamId] = useState<string | null>(null)
  const [liveExamPublicCode, setLiveExamPublicCode] = useState<number | null>(null)
  const [isLiveTestCompleted, setIsLiveTestCompleted] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [isStarted, setIsStarted] = useState(false)
  const [currentQuestion, setCurrentQuestion] = useState(0)
  const [activeSectionId, setActiveSectionId] = useState<string | 'all'>('all')
  const [responses, setResponses] = useState<QuestionResponse[]>([])
  const [visitedMap, setVisitedMap] = useState<Record<string, boolean>>({})
  const prevQuestionIdRef = useRef<string | null>(null)
  const [timeLeft, setTimeLeft] = useState(0)
  const [isPaused, setIsPaused] = useState(false)
  const [showReviewModal, setShowReviewModal] = useState(false)
  const [showSymbolsModal, setShowSymbolsModal] = useState(false)
  const [showInstructionsModal, setShowInstructionsModal] = useState(false)
  const [instructionsHtml, setInstructionsHtml] = useState<string | null>(null)
  const [isLoadingInstructions, setIsLoadingInstructions] = useState(false)
  const [instructionsIframeFailed, setInstructionsIframeFailed] = useState(false)
  const instructionsFrameRef = useRef<HTMLIFrameElement | null>(null)
  const [language, setLanguage] = useState<Language>('en')
  // Report modal state
  const [showReportModal, setShowReportModal] = useState(false)
  const [reportCategory, setReportCategory] = useState('')
  const [reportMessage, setReportMessage] = useState('')
  const [isSubmittingReport, setIsSubmittingReport] = useState(false)
  const [reportSuccess, setReportSuccess] = useState(false)

  const hideInstructionFooterButtons = () => {
    const doc = instructionsFrameRef.current?.contentDocument
    if (!doc) return
    const candidates = Array.from(doc.querySelectorAll('button, a')) as HTMLElement[]
    for (const el of candidates) {
      const text = (el.textContent || '').trim().toLowerCase()
      if (text === 'next' || text === 'go to tests' || text === 'go to test' || text.startsWith('next')) {
        el.style.display = 'none'
      }
    }
    // Also attempt to hide any sticky footer that contains those buttons
    const footers = Array.from(doc.querySelectorAll('div, footer')) as HTMLElement[]
    for (const f of footers) {
      const t = (f.textContent || '').toLowerCase()
      if (t.includes('next') && (t.includes('go to tests') || t.includes('go to test'))) {
        f.style.paddingBottom = '0px'
      }
    }
  }
  const [attemptId, setAttemptId] = useState<string | null>(null)
  // Window switching detection
  const [windowSwitchCount, setWindowSwitchCount] = useState(0)
  const [showWindowWarning, setShowWindowWarning] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [zoomLevel, setZoomLevel] = useState(1)
  const [hasZoomedIn, setHasZoomedIn] = useState(false)
  // Collapse/expand state for left question palette
  const [isPaletteCollapsed, setIsPaletteCollapsed] = useState(false)
  // Add a render key to force re-render when state is restored
  const [renderKey, setRenderKey] = useState(0)
  // Fullscreen state
  const [isFullscreen, setIsFullscreen] = useState(false)
  // Per-question timer state - store time for each question
  const [questionTimeLeft, setQuestionTimeLeft] = useState(0)
  const questionTimeLeftRef = useRef(0)
  const questionTimesRef = useRef<Record<string, number>>({}) // Store times per question ID
  const previousQuestionIdRef = useRef<string | null>(null)
  // Side panel state for Eduquity interface (mobile) - default to false on mobile, true on desktop
  const [isEduquitySidePanelOpen, setIsEduquitySidePanelOpen] = useState(false)
  const [isMobileViewport, setIsMobileViewport] = useState(false)
  // Bottom panel right offset for laptop view
  const [bottomPanelRight, setBottomPanelRight] = useState('0px')
  // Bookmark state for Eduity interface
  const [isBookmarked, setIsBookmarked] = useState(false)
  const [isBookmarkLoading, setIsBookmarkLoading] = useState(false)

  // Set default panel state based on screen size for Eduquity interface
  useEffect(() => {
    const checkScreenSize = () => {
      const isMobile = window.innerWidth < 640 // sm breakpoint
      setIsMobileViewport(isMobile)
      if (isMobile) {
        setIsEduquitySidePanelOpen(false)
      } else {
        setIsEduquitySidePanelOpen(true)
      }
    }
    checkScreenSize()
    window.addEventListener('resize', checkScreenSize)
    return () => window.removeEventListener('resize', checkScreenSize)
  }, [])

  // Update bottom panel right offset based on right panel state (collapsed/expanded) and screen size
  useEffect(() => {
    const updateBottomPanelRight = () => {
      if (window.innerWidth >= 640) { // sm breakpoint - laptop/desktop view
        // On desktop, check if palette is collapsed
        if (isPaletteCollapsed) {
          setBottomPanelRight('0px') // Full width when panel is collapsed
        } else {
          setBottomPanelRight('288px') // End where right panel begins (w-72 = 288px)
        }
      } else {
        // Mobile view - full width
        setBottomPanelRight('0px')
      }
    }
    updateBottomPanelRight()
    window.addEventListener('resize', updateBottomPanelRight)
    return () => window.removeEventListener('resize', updateBottomPanelRight)
  }, [isPaletteCollapsed])
  // Watermark for question + options using logged-in email
  const watermarkEmail = session?.user?.email || ''
  const watermarkDataUrl = (() => {
    const text = (watermarkEmail || 'Candidate')
    const svg =
      `<svg xmlns='http://www.w3.org/2000/svg' width='400' height='300' viewBox='0 0 400 300'>` +
      `<g transform='rotate(-45 200 150)' fill='rgba(0,0,0,0.3)' font-family='Arial, Helvetica, sans-serif'>` +
      `<text x='50' y='150' font-size='32' font-weight='bold'>${text}</text>` +
      `</g>` +
      `</svg>`
    return `data:image/svg+xml;base64,${typeof window !== 'undefined' ? btoa(svg) : ''}`
  })()

  // Debug watermark creation
  useEffect(() => {
    if (watermarkDataUrl) {
      // eslint-disable-next-line no-console
      // console.log('Watermark URL (first 100):', watermarkDataUrl.substring(0, 100))
    }
  }, [watermarkDataUrl])
  // Apply Eduquity-style global typography and selection behavior while on test page
  useEffect(() => {
    const body = document.body as any
    const previous = {
      fontFamily: body.style.fontFamily,
      userSelect: body.style.userSelect,
      webkitUserSelect: body.style.webkitUserSelect,
      msUserSelect: body.style.msUserSelect,
    }
    body.style.fontFamily = 'Gilroy-Medium, Roboto-Regular, Arial, sans-serif'
    body.style.userSelect = 'none'
    body.style.webkitUserSelect = 'none'
    body.style.msUserSelect = 'none'
    return () => {
      body.style.fontFamily = previous.fontFamily
      body.style.userSelect = previous.userSelect
      body.style.webkitUserSelect = previous.webkitUserSelect
      body.style.msUserSelect = previous.msUserSelect
    }
  }, [])
  // Preload instructions when test loads (but don't set HTML until modal opens)
  useEffect(() => {
    if (mockTest && testId && !instructionsHtml) {
      // Prefetch instructions in the background with low priority
      const controller = new AbortController()
      fetch(`/instructions/${testId}?interface=eduquity`, {
        credentials: 'include',
        cache: 'default', // Use browser cache
        signal: controller.signal
      } as RequestInit)
        .then(res => {
          if (!res.ok) return
          return res.text()
        })
        .then(rawHtml => {
          if (!rawHtml) return
          try {
            // Strip all scripts to avoid Next runtime executing inside srcDoc
            let sanitized = rawHtml.replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
            // Remove Next data and modulepreload tags
            sanitized = sanitized.replace(/<link[^>]*rel=["']modulepreload["'][^>]*>/gi, '')
            // Ensure relative URLs resolve correctly
            const baseTag = `<base href="${window.location.origin}/">`
            sanitized = sanitized.replace(/<head(.*?)>/i, `<head$1>${baseTag}`)
            setInstructionsHtml(sanitized)
          } catch (_) {
            // Silently fail preload
          }
        })
        .catch(() => {
          // Silently fail preload
        })

      return () => controller.abort()
    }
  }, [mockTest, testId, instructionsHtml])

  useEffect(() => {
    if (showInstructionsModal) {
      // If we already have instructions HTML, use it immediately
      if (instructionsHtml) {
        setIsLoadingInstructions(false)
        return
      }

      setIsLoadingInstructions(true)
      fetch(`/instructions/${testId}?interface=eduquity`, {
        credentials: 'include',
        cache: 'default' // Use browser cache instead of no-store
      })
        .then(res => {
          if (!res.ok) throw new Error('Failed to fetch instructions')
          return res.text()
        })
        .then(rawHtml => {
          try {
            // Strip all scripts to avoid Next runtime executing inside srcDoc
            let sanitized = rawHtml.replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
            // Remove Next data and modulepreload tags
            sanitized = sanitized.replace(/<link[^>]*rel=["']modulepreload["'][^>]*>/gi, '')
            // Ensure relative URLs resolve correctly
            const baseTag = `<base href="${window.location.origin}/">`
            sanitized = sanitized.replace(/<head(.*?)>/i, `<head$1>${baseTag}`)
            setInstructionsHtml(sanitized)
          } catch (_) {
            setInstructionsHtml(null)
          }
        })
        .catch(() => setInstructionsHtml(null))
        .finally(() => setIsLoadingInstructions(false))
    }
  }, [showInstructionsModal, testId, instructionsHtml])
  // Add ref to track if state has been restored
  const hasRestoredState = useRef(false)
  const isRestoringState = useRef(false)
  const attemptInitRef = useRef(false)
  const fetchInitiatedRef = useRef(false)
  // Track the last fetched testId to prevent refetching on session updates
  const lastFetchedTestIdRef = useRef<string | null>(null)
  // Test interface state - always default to TCS
  const [interfaceType, setInterfaceType] = useState<TestInterfaceType>('tcs')

  // Use interfaceType state instead of calculated selectedInterface
  const selectedInterface = interfaceType;
  const isEduquityInterface = selectedInterface === 'eduquity'
  const sidePanelClassName = `${isEduquityInterface
    ? isMobileViewport
      ? `fixed top-[140px] left-0 bottom-0 z-40 w-[80%] ${isEduquitySidePanelOpen ? 'translate-x-0' : '-translate-x-full'} pr-0`
      : `relative flex-shrink-0 ${isPaletteCollapsed ? 'w-0 pr-0 sm:w-0 sm:pr-0 overflow-hidden' : 'w-72 pr-0 sm:pr-4'}`
    : `relative ${isPaletteCollapsed ? 'w-0 pr-0' : 'w-full sm:w-72 pr-0 sm:pr-4'}`
    } bg-white border-r-0 sm:border-r border-gray-200 transition-all duration-200`
  const shouldShiftContent = isPaletteCollapsed && !isMobileViewport && !isEduquityInterface
  const contentWrapperClassName = `relative flex-1 ${shouldShiftContent ? '-ml-72' : ''}`

  // Prioritize URL parameter over localStorage for interface selection
  const getPreferredInterface = () => {
    // Use URL parameter if available
    if (urlInterface && (urlInterface === 'eduquity' || urlInterface === 'tcs')) {
      return urlInterface;
    }

    // Default to tcs
    return 'tcs';
  };

  // Refs to store current values without causing re-renders
  const responsesRef = useRef(responses)
  const timeLeftRef = useRef(timeLeft)
  const currentQuestionRef = useRef(currentQuestion)
  const windowSwitchCountRef = useRef(windowSwitchCount)
  const attemptIdRef = useRef(attemptId)
  const isPausedRef = useRef(isPaused)
  const manualPausedRef = useRef(false)
  const lastLeaveAtRef = useRef(0)
  const lastReturnAtRef = useRef(0)
  const warningTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const isCameraInitializing = useRef(false)
  // Update refs whenever state changes
  useEffect(() => {
    responsesRef.current = responses
    timeLeftRef.current = timeLeft
    currentQuestionRef.current = currentQuestion
    windowSwitchCountRef.current = windowSwitchCount
    attemptIdRef.current = attemptId
    isPausedRef.current = isPaused
    questionTimeLeftRef.current = questionTimeLeft
  }, [responses, timeLeft, currentQuestion, windowSwitchCount, attemptId, isPaused, questionTimeLeft])
  // Auto-submit function
  const handleAutoSubmit = useCallback(async (reason = 'Time is up') => {
    if (isSubmitting || !attemptId) return
    setIsSubmitting(true)
    try {
      localStorage.removeItem(`test_${testId}`)
      // Reset local state in case user lands back to test page
      setIsPaused(false)
      manualPausedRef.current = false
      setWindowSwitchCount(0)
      setIsStarted(false)
      if (mockTest) {
        setTimeLeft(mockTest.duration * 60)
      }

      let response, data

      if (isLiveTest && liveExamId) {
        // Calculate results for live test
        let correctAnswers = 0
        let wrongAnswers = 0
        let totalMarks = 0
        const negativeMarking = (mockTest as any)?.negativeMarking || 0

        for (const resp of responses) {
          const question = mockTest!.questions.find((q: Question) => q.id === resp.questionId)
          if (!question) continue

          const isCorrect = resp.selectedOption === question.correctOption

          if (resp.selectedOption) {
            if (isCorrect) {
              correctAnswers++
              totalMarks += question.marks
            } else {
              wrongAnswers++
              const questionNegativeMarks = question.hasNegativeMarks && question.negativeMarks
                ? question.negativeMarks
                : negativeMarking
              totalMarks -= questionNegativeMarks
            }
          } else {
            // Handle unattempted questions with negative marking
            if (question.hasNegativeMarksIfUnattempted && question.negativeMarksIfUnattempted) {
              totalMarks -= question.negativeMarksIfUnattempted
            }
          }
        }

        const attemptedQuestions = correctAnswers + wrongAnswers
        const totalQuestions = mockTest!.questions.length
        const testDurationSeconds = (mockTest!.duration || 90) * 60
        const timeTaken = testDurationSeconds // Auto-submit means time ran out

        // Submit live test attempt
        response = await fetch('/api/live-test-attempt', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            attemptId,
            action: 'submit',
            totalMarks: Math.round(totalMarks),
            correctAnswers,
            wrongAnswers,
            attemptedQuestions,
            totalQuestions,
            timeTaken: Math.round(timeTaken)
          })
        })
        data = await response.json()

        if (response.ok) {
          // Show completion page for live tests instead of redirecting
          setIsLiveTestCompleted(true)
          setIsSubmitting(false)
        } else {
          console.error('Error auto-submitting live test:', data.error)
          setIsSubmitting(false)
        }
      } else {
        // Submit regular mock test attempt
        response = await fetch('/api/test-attempt', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            attemptId,
            action: 'submit',
            responses,
            isCompleted: true,
            isAutoSubmit: true,
            reason
          })
        })
        data = await response.json()

        if (response.ok) {
          const code = (mockTest as any)?.publicCode
          // Replace history so back doesn't return to the active test page
          router.replace(`/test-results/${code || data.attemptId}`)
        } else {
          console.error('Error auto-submitting test:', data.error)
          setIsSubmitting(false)
        }
      }
    } catch (error) {
      console.error('Error auto-submitting test:', error)
      setIsSubmitting(false)
    }
  }, [isSubmitting, attemptId, testId, responses, router, isLiveTest, liveExamId, mockTest])
  // Check existing attempt function
  const checkExistingAttempt = useCallback(async (mockTestId: string, publicCode?: number) => {
    try {
      // Prefer numeric code in URL to avoid exposing alphanumeric ids in logs
      const query = publicCode ? `mockTestCode=${publicCode}` : `mockTestId=${mockTestId}`
      const response = await fetch(`/api/test-attempt?${query}`)
      const data = await response.json()
      if (data.attempt && !data.attempt.isCompleted) {
        setAttemptId(data.attempt.id)
      }
    } catch (error) {
      console.error('Error checking existing attempt:', error)
    }
  }, [])

  // Check existing live test attempt
  const checkExistingLiveTestAttempt = useCallback(async (examId: string) => {
    try {
      const response = await fetch(`/api/live-test-attempt?examId=${examId}`)
      const data = await response.json()
      if (data.attempt && !data.attempt.isCompleted) {
        setAttemptId(data.attempt.id)
      }
    } catch (error) {
      console.error('Error checking existing live test attempt:', error)
    }
  }, [])

  // Check if live test is already completed
  const checkIfLiveTestCompleted = useCallback(async (examId: string) => {
    try {
      const response = await fetch(`/api/live-test-attempt?examId=${examId}`)
      const data = await response.json()
      if (data.attempt && data.attempt.isCompleted) {
        setIsLiveTestCompleted(true)
      }
    } catch (error) {
      console.error('Error checking if live test completed:', error)
    }
  }, [])

  // Fetch mock test function - use refs to avoid dependency issues
  const fetchMockTest = useCallback(async () => {
    // Prevent re-fetching if already initiated
    if (fetchInitiatedRef.current) return
    fetchInitiatedRef.current = true

    try {
      setIsLoading(true)
      // Get current search params at fetch time (not from closure)
      const currentSearchParams = new URLSearchParams(window.location.search)
      const isLiveTestContext = currentSearchParams.get('live') === 'true';
      const liveExamIdParam = currentSearchParams.get('examId');

      // Build API URL with query parameters if it's a live test context
      let apiUrl = `/api/mock-test/${testId}`;
      if (isLiveTestContext && liveExamIdParam) {
        apiUrl += `?live=true&examId=${liveExamIdParam}`;
      }

      const response = await fetch(apiUrl)
      const data = await response.json()
      if (response.ok) {
        setMockTest(data.mockTest)
        setIsLiveTest(data.isLiveTest || false)
        setLiveExamId(data.liveExamId || null)
        setLiveExamPublicCode(data.liveExamPublicCode || null)
        // Default to first section if available
        if (data.mockTest?.sections && data.mockTest.sections.length > 0) {
          setActiveSectionId(data.mockTest.sections[0].id)
          setCurrentQuestion(0)
          currentQuestionRef.current = 0
        }
        // Stay on whatever URL was used; do not redirect/normalize to numeric
        // Only initialize timeLeft if there is no active attempt and we haven't restored state
        if (!attemptIdRef.current && !hasRestoredState.current) {
          setTimeLeft(data.mockTest.duration * 60)
        }
        const initialResponses: QuestionResponse[] = data.mockTest.questions.map((q: Question) => ({
          questionId: q.id,
          selectedOption: null,
          timeTaken: 0,
          isMarkedForReview: false
        }))
        // Initialize only if we haven't restored and there is no existing response state
        if (!hasRestoredState.current && responsesRef.current.length === 0) {
          setResponses(initialResponses)
          responsesRef.current = initialResponses
        }
        if (data.isLiveTest && data.liveExamId) {
          // Check for existing live test attempt
          checkExistingLiveTestAttempt(data.liveExamId)
          // Also check if the test is already completed
          checkIfLiveTestCompleted(data.liveExamId)
        } else {
          checkExistingAttempt(data.mockTest.id, data.mockTest.publicCode)
        }
      } else {
        alert('Test not found or not accessible')
        router.push('/mock-tests')
      }
    } catch (error) {
      console.error('Error fetching mock test:', error)
      alert('Error loading test')
      router.push('/mock-tests')
    } finally {
      setIsLoading(false)
    }
  }, [testId]) // Only depend on testId - use refs/current values for other dependencies
  const visibleQuestions = (() => {
    if (!mockTest) return [] as Question[]
    if (activeSectionId === 'all') return mockTest.questions
    return mockTest.questions.filter((q: any) => q.sectionId === activeSectionId)
  })()

  // Toggle bookmark function (for Eduity interface)
  const handleToggleBookmark = useCallback(async () => {
    const currentQ = visibleQuestions[currentQuestion]
    if (!currentQ?.id || !session?.user || isBookmarkLoading || selectedInterface === 'tcs') return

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
  }, [visibleQuestions, currentQuestion, session?.user, isBookmarkLoading, isBookmarked, selectedInterface])

  // On navigation: mark the PREVIOUS question as visited if it was opened but left unattempted
  useEffect(() => {
    const current = visibleQuestions[currentQuestion]
    const prevId = prevQuestionIdRef.current
    // Only mark when actually moving away from a different question
    if (prevId && current && prevId !== current.id) {
      const prevResp = responses.find(r => r.questionId === prevId)
      const unattempted = !prevResp?.selectedOption && !prevResp?.isMarkedForReview
      if (unattempted) {
        setVisitedMap(prev => (prev[prevId] ? prev : { ...prev, [prevId]: true }))
      }
    }
    prevQuestionIdRef.current = current?.id || null
  }, [currentQuestion, visibleQuestions, responses])

  // Save and restore question timer when question changes
  useEffect(() => {
    if (mockTest && visibleQuestions.length > 0) {
      const currentQ = visibleQuestions[currentQuestion]
      const currentQuestionId = currentQ?.id

      if (!currentQuestionId) return

      // Save previous question's time before switching
      if (previousQuestionIdRef.current && previousQuestionIdRef.current !== currentQuestionId) {
        questionTimesRef.current[previousQuestionIdRef.current] = questionTimeLeftRef.current
      }

      // Restore or initialize current question's time
      const savedTime = questionTimesRef.current[currentQuestionId] || 0
      setQuestionTimeLeft(savedTime)
      questionTimeLeftRef.current = savedTime
      previousQuestionIdRef.current = currentQuestionId
    }
  }, [currentQuestion, mockTest, visibleQuestions])
  // Redirect if not authenticated
  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/auth/signin?callbackUrl=' + encodeURIComponent(window.location.href))
    }
  }, [status, router])

  useEffect(() => {
    // Only fetch once when session is ready and testId is available
    // Also check if we've already fetched this specific testId
    if (session?.user?.email && testId && !fetchInitiatedRef.current && lastFetchedTestIdRef.current !== testId) {
      lastFetchedTestIdRef.current = testId
      fetchMockTest()
    }
  }, [session?.user?.email, testId, fetchMockTest]) // Use stable session identifier instead of whole session object
  // Timer effect (respects pause)
  useEffect(() => {
    if (isStarted && timeLeft > 0 && !isSubmitting && !isPaused) {
      const timer = setInterval(() => {
        setTimeLeft(prev => {
          if (prev <= 1) {
            handleAutoSubmit()
            return 0
          }
          return prev - 1
        })
      }, 1000)
      return () => clearInterval(timer)
    }
  }, [isStarted, timeLeft, isSubmitting, isPaused, handleAutoSubmit])

  // Question timer effect (counts up, only for current question)
  useEffect(() => {
    if (isStarted && !isSubmitting && !isPaused && visibleQuestions.length > 0) {
      const currentQ = visibleQuestions[currentQuestion]
      if (!currentQ?.id) return

      const currentQuestionId = currentQ.id

      const questionTimer = setInterval(() => {
        setQuestionTimeLeft(prev => {
          const newTime = prev + 1
          questionTimeLeftRef.current = newTime
          // Update the ref map as well (for persistence)
          questionTimesRef.current[currentQuestionId] = newTime
          return newTime
        })
      }, 1000)
      return () => clearInterval(questionTimer)
    }
  }, [isStarted, isSubmitting, isPaused, currentQuestion, visibleQuestions])

  // Debug timer updates
  useEffect(() => {
    if (isStarted) {
      // console.log('Timer updated:', timeLeft, 'seconds left')
    }
  }, [timeLeft, isStarted])
  // Window/tab switching detection - robust (visibilitychange + blur/focus) with debouncing
  useEffect(() => {
    if (!isStarted || isSubmitting) return

    const saveOnLeave = () => {
      // Do not track or warn about window switching when user has paused the test
      if (manualPausedRef.current || isPausedRef.current) return
      // Skip tab switch detection during camera initialization (permission dialog)
      if (isCameraInitializing.current) return
      // Debounce to avoid race when DevTools opens or quick toggles
      const now = Date.now()
      if (now - lastLeaveAtRef.current < 300) return
      // Only act if actually not visible or not focused
      const reallyLeft = document.hidden || !document.hasFocus()
      if (!reallyLeft) return
      lastLeaveAtRef.current = now
      if (!attemptIdRef.current || isSubmitting) return

      // Increment window switch count
      const newCount = windowSwitchCountRef.current + 1
      windowSwitchCountRef.current = newCount
      setWindowSwitchCount(newCount)

      // User switched away - save CURRENT state with incremented counter
      const snapshotResponses = JSON.parse(JSON.stringify(responsesRef.current))
      const testState = {
        attemptId: attemptIdRef.current,
        responses: snapshotResponses,
        timeLeft: timeLeftRef.current,
        currentQuestion: currentQuestionRef.current,
        windowSwitchCount: newCount,
        timestamp: Date.now(),
        paused: true,
        manualPaused: manualPausedRef.current
      }
      // Save to localStorage immediately
      localStorage.setItem(`test_${testId}`, JSON.stringify(testState))

      // Also trigger warning immediately if count is in warning range
      // This ensures the warning shows even if restoreOnReturn doesn't fire
      if (newCount > 0 && newCount < 3) {
        // The warning will be shown when user returns via restoreOnReturn
        // But we ensure the count is saved
      }

      // Pause timer while away
      setIsPaused(true)

      if (newCount >= 3) {
        if (!isSubmitting && attemptIdRef.current) {
          handleAutoSubmit('Window switching limit exceeded')
        }
      }
    }
    const restoreOnReturn = () => {
      const now = Date.now()
      if (now - lastReturnAtRef.current < 300) return
      // Only act if visible and focused
      const reallyBack = !document.hidden && document.hasFocus()
      if (!reallyBack) return
      lastReturnAtRef.current = now

      // Get the saved state to check window switch count
      const savedState = localStorage.getItem(`test_${testId}`)
      if (!savedState) return

      try {
        const state = JSON.parse(savedState)
        const restoredCount = state.windowSwitchCount || 0

        // Show warning if window was switched (count > 0 and < 3)
        // Check both restored count and current ref count to ensure we catch it
        const currentCount = Math.max(restoredCount, windowSwitchCountRef.current)
        if (currentCount > 0 && currentCount < 3) {
          // Set the window switch count first
          setWindowSwitchCount(currentCount)
          windowSwitchCountRef.current = currentCount

          // Clear any existing timeout
          if (warningTimeoutRef.current) {
            clearTimeout(warningTimeoutRef.current)
            warningTimeoutRef.current = null
          }

          // Force show warning - use a small delay to ensure React has processed the state
          setTimeout(() => {
            setShowWindowWarning(true)
          }, 50)

          // Auto-hide after 10 seconds (increased for better visibility)
          warningTimeoutRef.current = setTimeout(() => {
            setShowWindowWarning(false)
            warningTimeoutRef.current = null
          }, 10000)
        }

        // Only restore state if not already restoring
        if (isRestoringState.current) return
        isRestoringState.current = true

        setResponses(state.responses)
        setTimeLeft(state.timeLeft)
        setCurrentQuestion(state.currentQuestion)
        // Update refs immediately
        responsesRef.current = state.responses
        timeLeftRef.current = state.timeLeft
        currentQuestionRef.current = state.currentQuestion
        hasRestoredState.current = true
        // Auto-resume unless user manually paused
        const nextPaused = !!state.manualPaused
        setIsPaused(nextPaused)
        isPausedRef.current = nextPaused
      } catch (e) {
        // Silently handle errors
      } finally {
        setTimeout(() => { isRestoringState.current = false }, 50)
      }
    }
    const handleVisibilityChange = () => {
      if (document.hidden) {
        saveOnLeave()
      } else {
        // Delay to ensure page is fully visible, but check multiple times
        setTimeout(() => {
          restoreOnReturn()
        }, 100)
        // Also check again after a longer delay to catch any missed cases
        setTimeout(() => {
          restoreOnReturn()
        }, 500)
      }
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)
    // Also handle window focus/blur for better coverage
    window.addEventListener('blur', saveOnLeave)
    window.addEventListener('focus', () => {
      // Delay to ensure page is fully focused, check multiple times
      setTimeout(() => {
        restoreOnReturn()
      }, 100)
      // Also check again after a longer delay
      setTimeout(() => {
        restoreOnReturn()
      }, 500)
    })
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      window.removeEventListener('blur', saveOnLeave)
      if (warningTimeoutRef.current) {
        clearTimeout(warningTimeoutRef.current)
        warningTimeoutRef.current = null
      }
    }
  }, [isStarted, isSubmitting, handleAutoSubmit, testId])
  // Prevent tab closure during test
  useEffect(() => {
    if (!isStarted || isSubmitting) return
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = 'You have an ongoing test. Are you sure you want to leave? Your progress will be lost.'
      return e.returnValue
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [isStarted, isSubmitting])
  // Save state to localStorage - When responses or currentQuestion changes
  useEffect(() => {
    if (isStarted && attemptId && !isRestoringState.current) {
      // Get existing state to preserve windowSwitchCount if it was incremented
      const existingState = localStorage.getItem(`test_${testId}`)
      let existingWindowSwitchCount = windowSwitchCountRef.current
      if (existingState) {
        try {
          const parsed = JSON.parse(existingState)
          // Preserve the higher count (in case it was incremented during tab switch)
          existingWindowSwitchCount = Math.max(existingWindowSwitchCount, parsed.windowSwitchCount || 0)
        } catch (e) {
          // Ignore parse errors
        }
      }

      const snapshotResponses = JSON.parse(JSON.stringify(responsesRef.current))
      const testState = {
        attemptId: attemptIdRef.current,
        responses: snapshotResponses,
        timeLeft: timeLeftRef.current,
        currentQuestion: currentQuestionRef.current,
        windowSwitchCount: existingWindowSwitchCount,
        timestamp: Date.now(),
        paused: isPausedRef.current,
        manualPaused: manualPausedRef.current
      }
      localStorage.setItem(`test_${testId}`, JSON.stringify(testState))
      // Update ref to match
      windowSwitchCountRef.current = existingWindowSwitchCount
    }
  }, [isStarted, attemptId, responses, currentQuestion, testId, isPaused])
  // Restore state from localStorage on initial load - FIXED (honors paused state)
  useEffect(() => {
    if (mockTest && !isStarted && !attemptId && !hasRestoredState.current) {
      const savedState = localStorage.getItem(`test_${testId}`)
      if (savedState) {
        try {
          const state = JSON.parse(savedState)
          const timeDiff = Math.floor((Date.now() - state.timestamp) / 1000)
          // If it was paused when saved, do not subtract elapsed time
          const adjustedTimeLeft = state.paused
            ? state.timeLeft
            : Math.max(0, state.timeLeft - timeDiff)
          // console.log('Restoring state on mount:', state)
          if (adjustedTimeLeft > 0) {
            hasRestoredState.current = true
            isRestoringState.current = true
            setAttemptId(state.attemptId)
            setResponses(state.responses)
            setTimeLeft(adjustedTimeLeft)
            setCurrentQuestion(state.currentQuestion)
            setWindowSwitchCount(state.windowSwitchCount)
            setIsStarted(true)
            // After fresh load: auto-resume unless it was manually paused
            const nextPaused = !!state.manualPaused
            setIsPaused(nextPaused)
            setTimeout(() => {
              isRestoringState.current = false
            }, 100)
          } else {
            localStorage.removeItem(`test_${testId}`)
            handleAutoSubmit('Time expired')
          }
        } catch (error) {
          console.error('Error restoring test state:', error)
          localStorage.removeItem(`test_${testId}`)
        }
      }
    }
  }, [mockTest, testId, isStarted, attemptId, handleAutoSubmit])
  // Handle interface selection - use URL parameter if available, otherwise default to TCS
  useEffect(() => {
    // If URL has interface parameter, use it
    if (urlInterface && (urlInterface === 'eduquity' || urlInterface === 'tcs')) {
      setInterfaceType(urlInterface);
    }
    // Otherwise, keep the default TCS interface (no need to change)
  }, [urlInterface])

  // Auto-enter fullscreen when exam starts
  useEffect(() => {
    if (isStarted && !isFullscreen) {
      const elem = document.documentElement;
      if (elem.requestFullscreen) {
        elem.requestFullscreen().catch(err => {
          console.log('Error attempting to enable fullscreen:', err);
        });
      }
    }
  }, [isStarted]); // Don't include isFullscreen to avoid loop

  // Fullscreen change listener
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement)
    }

    document.addEventListener('fullscreenchange', handleFullscreenChange)
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange)
  }, [])

  // Check bookmark status on question change (for Eduity interface)
  useEffect(() => {
    const currentQ = visibleQuestions[currentQuestion]
    if (!currentQ?.id || !session?.user || selectedInterface === 'tcs') {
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
  }, [visibleQuestions, currentQuestion, session?.user, selectedInterface])

  // Ensure an attempt exists (start silently) when test loads fresh
  useEffect(() => {
    if (!mockTest) return
    if (attemptId) return
    if (hasRestoredState.current) return
    if (attemptInitRef.current) return
    attemptInitRef.current = true
    handleStartTest()
  }, [mockTest, attemptId])
  // Removed auto-start behavior; test will only start when explicitly triggered elsewhere
  const handleStartTest = async () => {
    try {
      // Clear any old localStorage data before starting
      localStorage.removeItem(`test_${testId}`)
      // Reset in-memory flags for a fresh start
      setIsPaused(false)
      manualPausedRef.current = false
      setWindowSwitchCount(0)

      let response, data
      if (isLiveTest && liveExamId) {
        // Start live test attempt
        // Use the actual exam ID (alphanumeric) from the API response, not the publicCode
        // console.log('Starting live test with examId:', liveExamId, 'isLiveTest:', isLiveTest)
        response = await fetch('/api/live-test-attempt', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            examId: liveExamId,
            action: 'start'
          })
        })
        data = await response.json()
        // console.log('Live test start response:', data)
      } else {
        // Start regular mock test attempt
        response = await fetch('/api/test-attempt', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mockTestId: mockTest!.id,
            action: 'start',
            responses: []
          })
        })
        data = await response.json()
      }

      if (response.ok) {
        setAttemptId(data.attemptId)
        setIsStarted(true)
        hasRestoredState.current = false // Reset restoration flag
        // Initialize timer fresh for the new attempt
        if (mockTest) {
          setTimeLeft(mockTest.duration * 60)
        }
        // console.log('✅ Test started fresh with attemptId:', data.attemptId)
      } else {
        alert('Error starting test: ' + data.error)
      }
    } catch (error) {
      console.error('Error starting test:', error)
      alert('Error starting test')
    }
  }
  const handleAnswerSelect = (questionId: string, option: string) => {
    setResponses(prev => {
      const updated = prev.map(r =>
        r.questionId === questionId
          ? { ...r, selectedOption: option === 'CLEAR' ? null : (r.selectedOption === option ? null : option) }
          : r
      )
      // Update ref immediately for tab switching
      responsesRef.current = updated
      return updated
    })
  }
  const handleMarkForReview = (questionId: string) => {
    setResponses(prev => prev.map(r =>
      r.questionId === questionId
        ? { ...r, isMarkedForReview: !r.isMarkedForReview }
        : r
    ))
  }
  const handleSubmitTest = async (isAutoSubmit = false, reason = '') => {
    if (!attemptId || isSubmitting) return
    setIsSubmitting(true)
    try {
      // Capture the exact timer value before any state changes
      const currentTimeLeft = timeLeft // Use state directly instead of ref

      localStorage.removeItem(`test_${testId}`)
      // Reset local state so if user navigates back, timer shows fresh
      setIsPaused(false)
      manualPausedRef.current = false
      setWindowSwitchCount(0)
      setIsStarted(false)
      if (mockTest) {
        setTimeLeft(mockTest.duration * 60)
      }

      let response, data

      if (isLiveTest && liveExamId) {
        // Calculate results for live test
        let correctAnswers = 0
        let wrongAnswers = 0
        let totalMarks = 0
        const negativeMarking = (mockTest as any)?.negativeMarking || 0

        for (const resp of responses) {
          const question = mockTest!.questions.find((q: Question) => q.id === resp.questionId)
          if (!question) continue

          const isCorrect = resp.selectedOption === question.correctOption

          if (resp.selectedOption) {
            if (isCorrect) {
              correctAnswers++
              totalMarks += question.marks
            } else {
              wrongAnswers++
              const questionNegativeMarks = question.hasNegativeMarks && question.negativeMarks
                ? question.negativeMarks
                : negativeMarking
              totalMarks -= questionNegativeMarks
            }
          } else {
            // Handle unattempted questions with negative marking
            if (question.hasNegativeMarksIfUnattempted && question.negativeMarksIfUnattempted) {
              totalMarks -= question.negativeMarksIfUnattempted
            }
          }
        }

        const attemptedQuestions = correctAnswers + wrongAnswers
        const totalQuestions = mockTest!.questions.length
        const testDurationSeconds = (mockTest!.duration || 90) * 60
        const timeTaken = Math.max(0, testDurationSeconds - currentTimeLeft)

        // Submit live test attempt
        response = await fetch('/api/live-test-attempt', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            attemptId,
            action: 'submit',
            totalMarks: Math.round(totalMarks),
            correctAnswers,
            wrongAnswers,
            attemptedQuestions,
            totalQuestions,
            timeTaken: Math.round(timeTaken)
          })
        })
        data = await response.json()

        if (response.ok) {
          // Exit fullscreen before showing completion page
          if (document.fullscreenElement) {
            try {
              await document.exitFullscreen()
            } catch (err) {
              console.log('Error exiting fullscreen:', err)
            }
          }

          // console.log('Live test submitted successfully:', data)
          // Show completion page for live tests instead of redirecting
          setIsLiveTestCompleted(true)
          setIsSubmitting(false)
        } else {
          console.error('Error submitting live test:', data)
          alert('Error submitting test: ' + (data.error || 'Unknown error'))
          setIsSubmitting(false)
        }
      } else {
        // Submit regular mock test attempt
        response = await fetch('/api/test-attempt', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            attemptId,
            action: 'submit',
            responses,
            isCompleted: true,
            isAutoSubmit,
            reason,
            timeLeft: currentTimeLeft // Send the captured timer value
          })
        })
        data = await response.json()

        if (response.ok) {
          // Exit fullscreen before navigating to results
          if (document.fullscreenElement) {
            try {
              await document.exitFullscreen()
            } catch (err) {
              console.log('Error exiting fullscreen:', err)
            }
          }

          const code = (mockTest as any)?.publicCode
          router.push(`/test-results/${code || data.attemptId}`)
        } else {
          alert('Error submitting test: ' + data.error)
          setIsSubmitting(false)
        }
      }
    } catch (error) {
      console.error('Error submitting test:', error)
      alert('Error submitting test')
      setIsSubmitting(false)
    }
  }
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins} : ${secs.toString().padStart(2, '0')}`
  }
  const getQuestionStatus = (questionId: string) => {
    const response = responses.find(r => r.questionId === questionId)
    if (response?.selectedOption) return 'answered'
    if (response?.isMarkedForReview) return 'review'
    if (visitedMap[questionId]) return 'visited'
    return 'not-answered'
  }
  const isSelected = (val: string | null | undefined) => ['A', 'B', 'C', 'D'].includes((val || '').toString())
  const getAnsweredCount = () => responses.filter(r => isSelected(r.selectedOption)).length
  const getNotAnsweredCount = () => responses.filter(r => !isSelected(r.selectedOption) && !r.isMarkedForReview).length
  const getMarkedForReviewCount = () => responses.filter(r => r.isMarkedForReview && !r.selectedOption).length

  // Compute section-wise stats for review modal
  const getSectionStats = (sectionId: string) => {
    const allQs = mockTest?.questions || []
    const qs = allQs.filter((q: any) => q.sectionId === sectionId)
    const total = qs.length
    let answeredOnly = 0
    let markedAnswered = 0
    let markedForReview = 0
    let visited = 0
    const currentOpenId = visibleQuestions[currentQuestion]?.id
    for (const q of qs) {
      const r = responses.find(rr => rr.questionId === q.id)
      const isVisited = !!visitedMap[q.id] || !!r?.selectedOption || !!r?.isMarkedForReview || q.id === currentOpenId
      const isAnswered = !!r?.selectedOption
      const isMarked = !!r?.isMarkedForReview
      if (isAnswered && !isMarked) answeredOnly++
      if (isAnswered && isMarked) markedAnswered++
      if (!isAnswered && isMarked) markedForReview++
      if (isVisited) visited++
    }
    const notAnswered = qs.filter(q => {
      const r = responses.find(rr => rr.questionId === q.id)
      return !r?.selectedOption && !r?.isMarkedForReview
    }).length
    const notVisited = total - visited
    return { total, answered: answeredOnly, notAnswered, markedAnswered, markedForReview, visited, notVisited }
  }
  if (status === 'loading' || isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600">Loading test...</p>
        </div>
      </div>
    )
  }
  if (!session) {
    return null
  }

  // Show completion page for live tests
  if (isLiveTestCompleted && isLiveTest) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="bg-white rounded-xl shadow-lg p-8 max-w-md w-full mx-4 text-center">
          <div className="mx-auto mb-6 w-20 h-20 rounded-full bg-green-100 flex items-center justify-center">
            <svg className="w-10 h-10 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h1 className="text-3xl font-bold text-gray-900 mb-4">Test Completed</h1>
          <p className="text-gray-600">
            Your test has been submitted successfully. You can view the leaderboard once the test end time has passed and all participants have completed the test.
          </p>
        </div>
      </div>
    )
  }

  if (!mockTest) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-600">Test not found</p>
        </div>
      </div>
    )
  }

  // Render TCS Interface
  if (selectedInterface === 'tcs') {
    return (
      <TCSInterface ctx={{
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
        setLanguage
      }} />
    )
  }

  // No pre-test screen or loader; render exam interface directly
  const currentQ = visibleQuestions[currentQuestion]

  return (
    <div className="min-h-screen bg-white relative">
      {/* Header */}
      <div className="bg-white shadow-md border-b border-gray-200">
        <div className="max-w-full mx-auto px-2 sm:px-4 py-2">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 sm:gap-0">
            {/* Mobile: Single row with Title/Zoom, Time, and Pause button */}
            <div className="flex items-center justify-between w-full sm:w-auto sm:flex-1 min-w-0 sm:justify-start">
              {/* Title and zoom controls */}
              <div className="flex items-center space-x-2 sm:space-x-4 flex-1 min-w-0">
                <img src="/images/logo.svg" alt="Sarkari Parcha" className="hidden md:block h-6 sm:h-8" />
                <div className="flex items-center space-x-1">
                  <button
                    onClick={() => {
                      setHasZoomedIn(true);
                      setZoomLevel(prev => Math.min(prev + 0.1, 1.5));
                    }}
                    className={`${zoomLevel >= 1.5 ? 'bg-gray-300 text-gray-700' : 'bg-blue-600 text-white'} px-2 sm:px-3 py-1 rounded text-xs font-semibold`}
                  >
                    <span className="hidden sm:inline">Zoom (+)</span>
                    <span className="sm:hidden">+</span>
                  </button>
                  <button
                    onClick={() => {
                      if (hasZoomedIn) {
                        setZoomLevel(prev => Math.max(prev - 0.1, 1));
                        if (zoomLevel <= 1.1) {
                          setHasZoomedIn(false);
                        }
                      }
                    }}
                    className={`${!hasZoomedIn ? 'bg-gray-300 text-gray-700' : 'bg-blue-600 text-white'} px-2 sm:px-3 py-1 rounded text-xs font-semibold`}
                  >
                    <span className="hidden sm:inline">Zoom (-)</span>
                    <span className="sm:hidden">-</span>
                  </button>
                </div>
              </div>
              {/* Time on mobile - middle */}
              <div className="px-2 py-1 rounded sm:hidden mx-2 flex-shrink-0">
                <div className="text-[10px] font-semibold text-center">Time Left</div>
                <div className={`text-xs font-bold text-center ${isPaused ? 'bg-gray-300 text-gray-700' : 'bg-yellow-400'}`}>{formatTime(timeLeft)}</div>
              </div>
              {/* Pause button on mobile - extreme right */}
              <button
                onClick={() => {
                  const next = !isPaused
                  setIsPaused(next)
                  isPausedRef.current = next
                  manualPausedRef.current = next
                  // persist immediately
                  if (attemptIdRef.current) {
                    const snapshotResponses = JSON.parse(JSON.stringify(responsesRef.current))
                    const testState = {
                      attemptId: attemptIdRef.current,
                      responses: snapshotResponses,
                      timeLeft: timeLeftRef.current,
                      currentQuestion: currentQuestionRef.current,
                      windowSwitchCount: windowSwitchCountRef.current,
                      timestamp: Date.now(),
                      paused: next,
                      manualPaused: next
                    }
                    localStorage.setItem(`test_${testId}`, JSON.stringify(testState))
                  }
                }}
                className="flex items-center space-x-1 border border-gray-300 px-2 py-1 rounded text-xs sm:hidden flex-shrink-0"
              >
                <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zM7 8a1 1 0 012 0v4a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v4a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                </svg>
                <span>{isPaused ? 'Resume' : 'Pause'}</span>
              </button>
            </div>
            <div className="text-center hidden sm:block">
              <p className="text-xs text-gray-600">{session.user?.name || 'Candidate'}</p>
            </div>
            <div className="flex items-center space-x-2 sm:space-x-3 w-full sm:w-auto justify-between sm:justify-end">
              {/* Language Dropdown */}
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as Language)}
                className="px-2 sm:px-3 py-1 sm:py-1.5 border border-gray-300 rounded text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
              >
                <option value="en">English</option>
                <option value="hi">हिंदी</option>
              </select>
              <button className="text-gray-600 hover:text-gray-800 hidden sm:block">
                <svg
                  className="w-5 h-5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 3v2m0 14v2m9-9h-2M5 12H3m15.364 6.364l-1.414-1.414M6.05 6.05L4.636 4.636m12.728 0l-1.414 1.414M6.05 17.95l-1.414 1.414M12 8a4 4 0 100 8 4 4 0 000-8z"
                  />
                </svg>
              </button>
              <button
                onClick={() => {
                  const next = !isPaused
                  setIsPaused(next)
                  isPausedRef.current = next
                  manualPausedRef.current = next
                  // persist immediately
                  if (attemptIdRef.current) {
                    const snapshotResponses = JSON.parse(JSON.stringify(responsesRef.current))
                    const testState = {
                      attemptId: attemptIdRef.current,
                      responses: snapshotResponses,
                      timeLeft: timeLeftRef.current,
                      currentQuestion: currentQuestionRef.current,
                      windowSwitchCount: windowSwitchCountRef.current,
                      timestamp: Date.now(),
                      paused: next,
                      manualPaused: next
                    }
                    localStorage.setItem(`test_${testId}`, JSON.stringify(testState))
                  }
                }}
                className="flex items-center space-x-1 border border-gray-300 px-2 py-1 rounded text-xs hidden sm:flex"
              >
                <svg className="w-3 h-3 sm:w-4 sm:h-4" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zM7 8a1 1 0 012 0v4a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v4a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                </svg>
                <span className="hidden sm:inline">{isPaused ? 'Resume' : 'Pause'}</span>
              </button>
              {/* Time on desktop - original position */}
              <div className="px-2 sm:px-3 py-1 rounded hidden sm:block">
                <div className="text-[10px] sm:text-xs font-semibold">Time Left</div>
                <div className={`text-xs sm:text-sm font-bold ${isPaused ? 'bg-gray-300 text-gray-700' : 'bg-yellow-400'}`}>{formatTime(timeLeft)}</div>
              </div>
              <div className="flex items-center space-x-1 sm:space-x-2 hidden sm:flex">
                <div className="w-8 h-8 bg-gray-400 flex items-center justify-center">
                  <svg className="w-5 h-5 text-white" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" clipRule="evenodd" />
                  </svg>
                </div>
                <div className="w-8 h-8 bg-gray-400 flex items-center justify-center">
                  <svg className="w-5 h-5 text-white" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" clipRule="evenodd" />
                  </svg>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      {/* Symbols/Instructions + dynamic section chips directly under header */}
      <div className="max-w-full mx-auto px-2 sm:px-4 pt-2 pb-0">
        <div className="flex items-center gap-4 sm:gap-8 mb-2">
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowSymbolsModal(v => !v)}
              style={{ background: 'transparent', border: 'none', fontWeight: 600, color: 'rgb(255, 102, 0)', textDecoration: 'underline' }}
              className="cursor-pointer p-1 font-bold text-xs sm:text-sm"
            >
              SYMBOLS
            </button>
            {showSymbolsModal && (
              <div className="absolute left-0 mt-2 z-50 bg-white border border-gray-300 shadow-xl rounded">
                <div className="relative">
                  <button onClick={() => setShowSymbolsModal(false)} className="absolute top-2 right-2 text-gray-600 hover:text-black">✕</button>
                  <img src="/images/instructions-symbols.png" alt="Symbols instructions" className="block max-w-[85vw] md:max-w-[900px] h-auto" />
                </div>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setShowInstructionsModal(true)}
            style={{ background: 'transparent', border: 'none', fontWeight: 600, color: 'rgb(255, 102, 0)', textDecoration: 'underline' }}
            className="cursor-pointer p-1 font-extrabold text-xs sm:text-sm"
          >
            INSTRUCTIONS
          </button>
        </div>
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 sm:gap-8 mb-4 relative pt-2">
          {/* Section chips - only show if sections exist */}
          {(mockTest.sections && mockTest.sections.length > 0) && (
            <div className="flex gap-2 sm:gap-3 flex-wrap">
              {mockTest.sections.map((s, idx) => (
                <button
                  key={s.id}
                  onClick={() => { setActiveSectionId(s.id); setCurrentQuestion(0); currentQuestionRef.current = 0 }}
                  className="text-white rounded cursor-pointer m-1 p-1 text-center text-xs sm:text-sm"
                  style={{
                    backgroundColor: activeSectionId === s.id ? '#008000' : '#0000FF',
                    borderRadius: '4px',
                    minWidth: '60px',
                    height: 'fit-content'
                  }}
                >
                  {`PART-${String.fromCharCode(65 + idx)}`}
                </button>
              ))}
            </div>
          )}
          {/* Action buttons at the top - always visible */}
          <div className="flex items-center justify-center gap-2 sm:gap-3 flex-wrap flex-1">
            <button
              onClick={() => {
                if (currentQuestion < visibleQuestions.length - 1) {
                  const newVal = currentQuestion + 1
                  setCurrentQuestion(newVal)
                  currentQuestionRef.current = newVal
                  return
                }
                const sections = mockTest.sections || []
                const idx = sections.findIndex(s => s.id === activeSectionId)
                if (idx !== -1 && idx < sections.length - 1) {
                  const nextSectionId = sections[idx + 1].id
                  setActiveSectionId(nextSectionId)
                  setCurrentQuestion(0)
                  currentQuestionRef.current = 0
                }
              }}
              disabled={mockTest.sections ? (activeSectionId === (mockTest.sections[mockTest.sections.length - 1]?.id) && currentQuestion === visibleQuestions.length - 1) : currentQuestion === visibleQuestions.length - 1}
              className="bg-blue-600 text-white px-2 sm:px-4 py-1 sm:py-1.5 rounded text-xs sm:text-sm font-semibold hover:bg-blue-700 disabled:bg-gray-400"
            >
              Save & Next
            </button>
            <button
              onClick={() => setCurrentQuestion(prev => {
                const newVal = Math.max(0, prev - 1)
                currentQuestionRef.current = newVal
                return newVal
              })}
              disabled={currentQuestion === 0}
              className="bg-blue-600 text-white px-2 sm:px-4 py-1 sm:py-1.5 rounded text-xs sm:text-sm font-semibold hover:bg-blue-700 disabled:bg-gray-400"
            >
              Previous
            </button>
            <button
              onClick={() => handleMarkForReview(currentQ.id)}
              className={`px-2 sm:px-4 py-1 sm:py-1.5 rounded text-xs sm:text-sm font-semibold transition-colors ${(responses.find(r => r.questionId === currentQ.id)?.isMarkedForReview)
                ? 'bg-gray-400 text-white'
                : 'bg-blue-600 text-white hover:bg-blue-700'
                }`}
            >
              <span className="hidden sm:inline">{(responses.find(r => r.questionId === currentQ.id)?.isMarkedForReview)
                ? 'Unmark Review'
                : 'Mark for Review'}</span>
              <span className="sm:hidden">{(responses.find(r => r.questionId === currentQ.id)?.isMarkedForReview)
                ? 'Unmark'
                : 'Mark'}</span>
            </button>
            <button
              onClick={() => setShowReviewModal(true)}
              className="bg-blue-600 text-white px-2 sm:px-4 py-1 sm:py-1.5 rounded text-xs sm:text-sm font-semibold hover:bg-blue-700"
            >
              <span className="hidden sm:inline">Submit Test</span>
              <span className="sm:hidden">Submit</span>
            </button>
          </div>
          {/* Right-aligned total answered counter on same row as buttons */}
          <div className="absolute right-0 top-0 hidden sm:block">
            <div className="text-gray-700 font-bold text-sm sm:text-base">
              Total Questions Answered:
              <span
                className="inline-block font-extrabold px-1 ml-1"
                style={{ backgroundColor: '#FFFF00', color: '#FF0000' }}
              >
                {getAnsweredCount()}
              </span>
            </div>
          </div>
        </div>
      </div>
      <div className={`max-w-full mx-auto px-2 sm:px-0 pt-0 pb-2 ${isPaused ? 'blur-xl pointer-events-none' : ''} relative`}>
        {/* Content section below header (visible) */}
        {/* Buttons moved up next to section tabs */}

        <div className={`flex flex-col sm:flex-row ${isPaused ? 'blur-xl pointer-events-none' : ''} relative`}>
          {/* Blur overlay on mobile when side panel is open - Default/Eduquity interface only */}
          {isEduquityInterface && isEduquitySidePanelOpen && (
            <div
              className="fixed inset-0 bg-black/50 backdrop-blur-sm z-30 sm:hidden"
              onClick={() => setIsEduquitySidePanelOpen(false)}
              style={{ top: '140px' }}
            />
          )}
          <div className={sidePanelClassName}>
            {/* Persistent toggle arrow at top of scrollbar */}
            {/* Close button on mobile - Default/Eduquity interface only */}
            {isEduquityInterface && (
              <button
                onClick={() => setIsEduquitySidePanelOpen(false)}
                className="sm:hidden absolute top-2 right-2 bg-gray-700 hover:bg-gray-800 text-white rounded-full p-1 z-50"
                aria-label="Close panel"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            )}
            {!isPaletteCollapsed && (
              <button
                aria-label="Hide panel"
                onClick={() => setIsPaletteCollapsed(prev => !prev)}
                className="select-none hidden sm:block absolute right-0 z-50"
                style={{ top: '12px', zIndex: showSymbolsModal ? 10 : 50 }}
              >
                <img src="/images/pt-left.png" alt="toggle panel" style={{ height: '30px', width: 'auto' }} />
              </button>
            )}
            <div className={`${isPaletteCollapsed ? 'hidden' : ''} mt-2`}>
              {/* Palette header */}
              <div className="text-center mb-3">
                {(() => {
                  const sections = mockTest.sections || []
                  const active = sections.find(s => s.id === activeSectionId)
                  const heading = active?.name || 'Section A'
                  return (
                    <div className="text-lg font-semibold text-gray-800">{heading}</div>
                  )
                })()}
              </div>

              {/* Question buttons palette - 5 fixed columns */}
              <div className={`${isPaletteCollapsed ? 'relative' : 'relative mb-6'}`}>
                <div className={`${isPaletteCollapsed ? 'hidden' : 'grid grid-cols-5 gap-x-[14px] gap-y-[18px] justify-items-center box-border h-[250px] pb-[24px] pr-[10px] overflow-y-auto overflow-x-hidden'}`}>
                  {visibleQuestions.slice(0, 25).map((q, index) => {
                    const isActive = index === currentQuestion
                    const response = responses.find(r => r.questionId === q.id)
                    const isAnswered = !!response?.selectedOption
                    const isMarked = !!response?.isMarkedForReview
                    const isVisited = visitedMap[q.id] || isAnswered || isMarked || isActive

                    // Styles replicated from reference: width 34px, height 15px, padding 8px, radius 4px, line-height 1px
                    let baseClass = 'w-[34px] h-[15px] rounded-[4px] text-[16px] font-medium leading-[1px] flex items-center justify-center px-[8px] py-[8px]'
                    let colorClass = 'text-white'
                    // Colors per spec:
                    // not attempted = blue #0000FF
                    // attempted only = green #008000
                    // marked for review & not attempted = red #FF0000
                    // marked for review & attempted = yellow
                    let bgColor = '#0000FF'
                    if (isMarked && isAnswered) bgColor = 'yellow'
                    else if (isMarked && !isAnswered) bgColor = '#FF0000'
                    else if (!isMarked && isAnswered) bgColor = '#008000'

                    return (
                      <div key={`${q.id}-${index}`} className="relative flex flex-col items-center w-[60px] text-center">
                        <button
                          onClick={() => { setCurrentQuestion(index); currentQuestionRef.current = index }}
                          className={`${baseClass} ${colorClass}`}
                          style={{ fontFamily: 'Gilroy, Gilroy-Medium, Roboto, Arial, sans-serif', backgroundColor: bgColor }}
                        >
                          {index + 1}
                        </button>
                        <div
                          className="mx-auto"
                          style={{
                            height: '14px',
                            width: '10px',
                            marginTop: '6px',
                            backgroundImage: isMarked ? 'url(/images/arw.gif)' : 'none',
                            backgroundRepeat: 'no-repeat',
                            backgroundSize: 'contain',
                            backgroundPosition: 'center'
                          }}
                        />
                      </div>
                    )
                  })}
                </div>

                {/* PART Analysis header spanning full width, no boxed border */}
                <div className="w-full">
                  {(() => {
                    const sections = mockTest.sections || []
                    const idx = sections.findIndex(s => s.id === activeSectionId)
                    const partLabel = idx >= 0 ? `PART-${String.fromCharCode(65 + idx)}` : 'PART-A'
                    return (
                      <div
                        className="text-gray-900 text-base font-bold text-center px-3 py-2 w-full -mx-3 sm:-mx-4"
                        style={{ backgroundColor: '#c4c4c4' }}
                      >
                        {partLabel} Analysis
                      </div>
                    )
                  })()}
                  <div className="px-3 py-2 flex items-center justify-between text-sm">
                    <div>Answered</div>
                    <span
                      className="inline-block font-bold px-1"
                      style={{ backgroundColor: '#FFFF00', color: '#FF0000' }}
                    >
                      {getAnsweredCount()}
                    </span>
                  </div>
                  <div className="px-3 pb-2 flex items-center justify-between text-sm">
                    <div>Not Answered</div>
                    <span
                      className="inline-block font-bold px-1"
                      style={{ backgroundColor: '#FFFF00', color: '#FF0000' }}
                    >
                      {getNotAnsweredCount()}
                    </span>
                  </div>
                </div>
              </div>

              {/* Camera button and placeholder */}
              {/* Camera Feed */}
              <CameraFeed isCameraInitRef={isCameraInitializing} />
            </div>
          </div>
          <div className={contentWrapperClassName}>
            {/* Arrow button when collapsed - positioned outside the collapsed panel */}
            {isPaletteCollapsed && (
              <button
                aria-label="Show panel"
                onClick={() => setIsPaletteCollapsed(prev => !prev)}
                className="select-none hidden sm:block absolute left-0 top-0 z-50"
                style={{ zIndex: 50 }}
              >
                <img src="/images/pt-left.png" alt="toggle panel" style={{ height: '30px', width: 'auto', transform: 'scaleX(-1)' }} />
              </button>
            )}
            {/* Panel-wide watermark overlay (above content, clicks pass through) */}
            <div aria-hidden className="pointer-events-none absolute inset-0 z-20" style={{ backgroundImage: `url(${watermarkDataUrl})`, backgroundRepeat: 'repeat', backgroundSize: '300px 200px', backgroundPosition: 'top left', opacity: 0.25, mixBlendMode: 'normal' }} />
            <div className={`flex-1 ${isPaletteCollapsed ? 'pl-0' : 'pl-2 sm:pl-0'} relative z-10`}>
              {/* Header row ABOVE the table: question number and time, not inside wrapper */}
              <div className={`flex flex-row justify-between items-center py-0 mb-0 gap-2 ${isPaletteCollapsed ? 'pl-12 pr-1' : 'px-1'}`}>
                <div className="flex items-center space-x-2">
                  <h3 className="text-sm sm:text-base font-semibold">Question : {currentQuestion + 1}</h3>
                </div>
                <div className="text-red-600 font-bold text-base sm:text-xl flex-shrink-0">
                  Last <span className="text-blue-600">{Math.floor(timeLeft / 60)}</span> Minutes
                </div>
              </div>
              {/* Wrapper ONLY for controls + table */}
              <div className="border border-gray-300 rounded mb-4 overflow-hidden relative z-10">
                {/* Controls box below time, right-aligned */}
                <div className="px-2 sm:px-4 py-1 flex flex-col sm:flex-row justify-end border-b border-gray-300 bg-white relative z-10 gap-2 sm:gap-3">
                  <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                    <div className="flex items-center gap-2">
                      <span className="text-xs sm:text-sm font-medium text-gray-700">Select Language:</span>
                      <select className="border border-gray-300 rounded px-2 sm:px-3 py-1 sm:py-1.5 text-xs sm:text-sm bg-white">
                        <option>English</option>
                      </select>
                    </div>
                    {session?.user && (
                      <button
                        onClick={handleToggleBookmark}
                        disabled={isBookmarkLoading}
                        className="px-2 sm:px-3 py-1 sm:py-1.5 rounded border-2 transition-colors disabled:opacity-50 flex items-center justify-center"
                        style={{
                          backgroundColor: isBookmarked ? 'transparent' : 'transparent',
                          borderColor: isBookmarked ? '#fbbf24' : '#d1d5db',
                          color: isBookmarked ? '#fbbf24' : '#6b7280',
                          minWidth: '40px'
                        }}
                        aria-label={isBookmarked ? 'Remove bookmark' : 'Add bookmark'}
                      >
                        {isBookmarked ? (
                          <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                            <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                          </svg>
                        ) : (
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
                          </svg>
                        )}
                      </button>
                    )}
                    <button
                      onClick={() => setShowReportModal(true)}
                      className="px-2 sm:px-4 py-1 sm:py-1.5 rounded bg-red-600 text-white text-xs sm:text-sm font-semibold hover:bg-red-700"
                    >
                      Report
                    </button>
                  </div>
                </div>
                <div className="bg-white p-0 relative z-10" style={{ fontSize: `${zoomLevel}rem` }}>
                  <div className="relative z-10 px-2 sm:px-4 py-2 sm:py-3 text-gray-800 leading-relaxed border-b border-gray-300">
                    {getQuestionText(currentQ, language)}
                  </div>
                  {currentQ.questionImage && (
                    <div className="relative z-10 px-2 sm:px-4 py-2 sm:py-3 border-b border-gray-300">
                      <img
                        src={currentQ.questionImage}
                        alt="Question"
                        className="max-w-full h-auto rounded border"
                        style={{ maxHeight: '500px', objectFit: 'contain' }}
                        onError={(e) => {
                          console.error('[Page] Question image failed to load:', currentQ.questionImage, e)
                        }}
                        onLoad={() => {
                          // console.log('[Page] Question image loaded:', currentQ.questionImage)
                        }}
                      />
                    </div>
                  )}
                  <table className="relative z-10 w-full table-fixed">
                    <tbody>
                      {(() => {
                        const isTF = (currentQ.optionA === 'True' && currentQ.optionB === 'False') && (!currentQ.optionC && !currentQ.optionD)
                        const letters: ('A' | 'B' | 'C' | 'D')[] = isTF ? ['A', 'B'] : ['A', 'B', 'C', 'D']
                        return letters.map((option) => {
                          const optionTextRaw = getOptionText(currentQ, option, language).trim()
                          const normalizedPlaceholder = optionTextRaw
                            .replace(/[\s:\-_.]+/g, '')
                            .toLowerCase()
                          const expectedPlaceholder = `option${option.toLowerCase()}`
                          const lowerRaw = optionTextRaw.toLowerCase()
                          const isPlaceholderLabel =
                            optionTextRaw &&
                            (normalizedPlaceholder === expectedPlaceholder ||
                              lowerRaw === `option ${option.toLowerCase()}` ||
                              lowerRaw === `option-${option.toLowerCase()}` ||
                              lowerRaw === `option${option.toLowerCase()}` ||
                              lowerRaw === `${option.toLowerCase()})` ||
                              lowerRaw === `${option.toLowerCase()}.` ||
                              lowerRaw === `${option.toLowerCase()}) option` ||
                              lowerRaw === `${option.toLowerCase()}. option`)
                          let optionText = ''
                          if (optionTextRaw && !isPlaceholderLabel) {
                            optionText = optionTextRaw
                          } else if (!optionTextRaw && isTF) {
                            optionText = option === 'A' ? 'True' : 'False'
                          }
                          const optionImageKey = `option${option}Image` as 'optionAImage' | 'optionBImage' | 'optionCImage' | 'optionDImage'
                          const optionImage = currentQ[optionImageKey] as string | undefined
                          const currentResponse = responses.find(r => r.questionId === currentQ.id)
                          const isSelected = currentResponse?.selectedOption === option
                          return (
                            <tr key={`${currentQ.id}_${option}_${renderKey}`} className="border-t border-gray-300">
                              <td className="w-12 sm:w-16 border-r border-gray-300 px-2 sm:px-4 py-3 sm:py-4 align-middle">
                                <input
                                  type="radio"
                                  id={`option${option}_${currentQ.id}_${renderKey}`}
                                  name={`question_${currentQ.id}`}
                                  checked={isSelected}
                                  onChange={() => handleAnswerSelect(currentQ.id, option)}
                                  onClick={(e) => {
                                    // Allow deselection by clicking selected radio
                                    if (isSelected) {
                                      e.preventDefault()
                                      handleAnswerSelect(currentQ.id, option)
                                    }
                                  }}
                                  className="align-middle"
                                  style={{ transform: `scale(${zoomLevel})`, transformOrigin: 'center' }}
                                />
                              </td>
                              <td className="px-3 sm:px-6 py-3 sm:py-4 text-gray-800">
                                {optionText && <div>{optionText}</div>}
                                {optionImage && (
                                  <div className="mt-2">
                                    <img
                                      src={optionImage}
                                      alt={`Option ${option}`}
                                      className="max-w-full h-auto rounded border"
                                      style={{ maxHeight: '300px', objectFit: 'contain' }}
                                      onError={(e) => {
                                        console.error(`[Page] Option ${option} image failed to load:`, optionImage, e)
                                      }}
                                      onLoad={() => {
                                        // console.log(`[Page] Option ${option} image loaded:`, optionImage)
                                      }}
                                    />
                                  </div>
                                )}
                              </td>
                            </tr>
                          )
                        })
                      })()}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
        {/* Hamburger button at bottom left - mobile only, Default/Eduquity interface only */}
        {isEduquityInterface && (
          <div className="sm:hidden fixed bottom-4 left-4 z-50">
            <button
              onClick={() => setIsEduquitySidePanelOpen(!isEduquitySidePanelOpen)}
              className="bg-blue-600 text-white px-4 py-2 rounded shadow-lg focus:outline-none focus:ring-2 focus:ring-blue-500 hover:bg-blue-700"
              aria-label="Toggle question palette"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
          </div>
        )}
      </div>
      {showInstructionsModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-2xl w-full max-w-6xl overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-200" />
            <div className="flex justify-center pt-2">
              <button onClick={() => setShowInstructionsModal(false)} className="px-4 py-1 rounded-md border border-orange-400 text-orange-600 font-semibold bg-white shadow">Close (x)</button>
            </div>
            <div className="w-full" style={{ height: '80vh' }}>
              {isLoadingInstructions && (
                <div className="w-full h-full flex items-center justify-center text-gray-600">Loading…</div>
              )}
              {!isLoadingInstructions && instructionsHtml && (
                <iframe ref={instructionsFrameRef} onLoad={hideInstructionFooterButtons} className="w-full h-full" title="Exam Instructions" srcDoc={instructionsHtml} />
              )}
              {!isLoadingInstructions && !instructionsHtml && (
                <div className="p-6 text-center text-gray-700">
                  Unable to display instructions in a popup due to frame policy.
                  <a href={`/instructions/${testId}?interface=eduquity`} target="_blank" rel="noreferrer" className="text-blue-600 underline">Open in a new tab</a>.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      {/* Symbols popover handled inline near the button */}
      {isPaused && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-2xl flex items-center justify-center">
          <div className="bg-white rounded-xl shadow-2xl p-6 max-w-md w-full mx-4 text-center">
            <div className="mx-auto mb-4 w-14 h-14 rounded-full bg-yellow-100 flex items-center justify-center">
              <svg className="w-7 h-7 text-yellow-600" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM7 8a1 1 0 012 0v4a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v4a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" /></svg>
            </div>
            <h3 className="text-lg font-semibold text-gray-900">Test Paused</h3>
            <p className="text-sm text-gray-600 mt-1">Your timer is stopped. Click resume to continue the test.</p>
            <div className="mt-5 flex items-center justify-center gap-3">
              <button
                onClick={() => {
                  const next = false
                  setIsPaused(next)
                  isPausedRef.current = next
                  manualPausedRef.current = next
                  if (attemptIdRef.current) {
                    const snapshotResponses = JSON.parse(JSON.stringify(responsesRef.current))
                    const testState = {
                      attemptId: attemptIdRef.current,
                      responses: snapshotResponses,
                      timeLeft: timeLeftRef.current,
                      currentQuestion: currentQuestionRef.current,
                      windowSwitchCount: windowSwitchCountRef.current,
                      timestamp: Date.now(),
                      paused: next,
                      manualPaused: next
                    }
                    localStorage.setItem(`test_${testId}`, JSON.stringify(testState))
                  }
                }}
                className="px-4 py-2 rounded bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700"
              >
                Resume
              </button>
            </div>
          </div>
        </div>
      )}
      {showReviewModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-xl flex items-center justify-center p-4 z-50">
          <div className="bg-[#151a22] text-white rounded-xl shadow-xl w-full max-w-4xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-700">
              <h3 className="text-lg font-semibold">Review test before submit</h3>
              <button onClick={() => setShowReviewModal(false)} className="text-gray-300 hover:text-white">✕</button>
            </div>
            <div className="p-6 overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="bg-[#0f1319] text-gray-300">
                    <th className="text-left px-4 py-2 font-medium">Section name</th>
                    <th className="text-left px-4 py-2 font-medium">Questions count</th>
                    <th className="text-left px-4 py-2 font-medium">Answered</th>
                    <th className="text-left px-4 py-2 font-medium">Not Answered</th>
                    <th className="text-left px-4 py-2 font-medium">Marked Answered</th>
                    <th className="text-left px-4 py-2 font-medium">Marked for Review</th>
                    <th className="text-left px-4 py-2 font-medium">Visited</th>
                    <th className="text-left px-4 py-2 font-medium">Not Visited</th>
                  </tr>
                </thead>
                <tbody>
                  {(mockTest.sections || []).map((s) => {
                    const { total, answered, notAnswered, markedAnswered, markedForReview, visited, notVisited } = getSectionStats(s.id)
                    return (
                      <tr key={s.id} className="border-b border-gray-800">
                        <td className="px-4 py-3 text-gray-200">{s.name || 'Section A'}</td>
                        <td className="px-4 py-3">{total}</td>
                        <td className="px-4 py-3">{answered}</td>
                        <td className="px-4 py-3">{notAnswered}</td>
                        <td className="px-4 py-3">{markedAnswered}</td>
                        <td className="px-4 py-3">{markedForReview}</td>
                        <td className="px-4 py-3">{visited}</td>
                        <td className="px-4 py-3">{notVisited}</td>
                      </tr>
                    )
                  })}
                  {(!mockTest.sections || mockTest.sections.length === 0) && (() => {
                    const total = visibleQuestions.length
                    let answered = 0, markedAnswered = 0, markedForReview = 0, visited = 0
                    const currentOpenId = visibleQuestions[currentQuestion]?.id
                    for (const q of visibleQuestions) {
                      const r = responses.find(rr => rr.questionId === q.id)
                      if (r?.selectedOption && !r?.isMarkedForReview) answered++
                      if (r?.selectedOption && r?.isMarkedForReview) markedAnswered++
                      if (!r?.selectedOption && r?.isMarkedForReview) markedForReview++
                      if (visitedMap[q.id] || r?.selectedOption || r?.isMarkedForReview || q.id === currentOpenId) visited++
                    }
                    const notAnswered = visibleQuestions.filter(q => {
                      const r = responses.find(rr => rr.questionId === q.id)
                      return !r?.selectedOption && !r?.isMarkedForReview
                    }).length
                    const notVisited = total - visited
                    return (
                      <tr className="border-b border-gray-800">
                        <td className="px-4 py-3 text-gray-200">All</td>
                        <td className="px-4 py-3">{total}</td>
                        <td className="px-4 py-3">{answered}</td>
                        <td className="px-4 py-3">{notAnswered}</td>
                        <td className="px-4 py-3">{markedAnswered}</td>
                        <td className="px-4 py-3">{markedForReview}</td>
                        <td className="px-4 py-3">{visited}</td>
                        <td className="px-4 py-3">{notVisited}</td>
                      </tr>
                    )
                  })()}
                </tbody>
              </table>
            </div>
            <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-800">
              <button onClick={() => setShowReviewModal(false)} className="px-4 py-2 rounded bg-gray-700 hover:bg-gray-600">Back</button>
              <button onClick={() => { setShowReviewModal(false); handleSubmitTest(false) }} className="px-4 py-2 rounded bg-blue-600 hover:bg-blue-700">Submit Test</button>
            </div>
          </div>
        </div>
      )}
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
      {/* Report Modal */}
      {showReportModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md">
            <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-gray-900">Report Question Issue</h3>
              <button
                onClick={() => {
                  setShowReportModal(false)
                  setReportCategory('')
                  setReportMessage('')
                  setReportSuccess(false)
                }}
                className="text-gray-500 hover:text-gray-700"
              >
                ✕
              </button>
            </div>
            {reportSuccess ? (
              <div className="p-6 text-center">
                <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <h4 className="text-lg font-semibold text-gray-900 mb-2">Report Submitted!</h4>
                <p className="text-gray-600 mb-4">Thank you for your feedback. Our team will review it shortly.</p>
                <button
                  onClick={() => {
                    setShowReportModal(false)
                    setReportCategory('')
                    setReportMessage('')
                    setReportSuccess(false)
                  }}
                  className="px-6 py-2 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700"
                >
                  Close
                </button>
              </div>
            ) : (
              <div className="p-6">
                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Question: {currentQuestion + 1}
                  </label>
                </div>
                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 mb-2">Issue Category</label>
                  <select
                    value={reportCategory}
                    onChange={(e) => setReportCategory(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">Select a category...</option>
                    <option value="wrong_answer">Wrong Answer / Incorrect Key</option>
                    <option value="unclear_question">Unclear / Ambiguous Question</option>
                    <option value="image_issue">Image Not Loading / Broken</option>
                    <option value="language_issue">Translation / Language Issue</option>
                    <option value="other">Other Issue</option>
                  </select>
                </div>
                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 mb-2">Details</label>
                  <textarea
                    value={reportMessage}
                    onChange={(e) => setReportMessage(e.target.value)}
                    placeholder="Please describe the issue in detail..."
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                    rows={4}
                  />
                </div>
                <div className="flex gap-3">
                  <button
                    onClick={() => {
                      setShowReportModal(false)
                      setReportCategory('')
                      setReportMessage('')
                    }}
                    className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 font-medium hover:bg-gray-50"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={async () => {
                      if (!reportCategory || !reportMessage.trim()) {
                        alert('Please select a category and describe the issue')
                        return
                      }
                      setIsSubmittingReport(true)
                      try {
                        // Get current question data
                        const currentQ = visibleQuestions[currentQuestion]
                        const questionData = currentQ ? {
                          questionText: currentQ.questionText || '',
                          questionImage: currentQ.questionImage || null,
                          optionA: currentQ.optionA || '',
                          optionB: currentQ.optionB || '',
                          optionC: currentQ.optionC || '',
                          optionD: currentQ.optionD || '',
                          optionAImage: currentQ.optionAImage || null,
                          optionBImage: currentQ.optionBImage || null,
                          optionCImage: currentQ.optionCImage || null,
                          optionDImage: currentQ.optionDImage || null,
                          correctOption: currentQ.correctOption || null
                        } : null

                        const response = await fetch('/api/alerts', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({
                            testId: testId,
                            testTitle: mockTest?.title || 'Unknown Test',
                            questionNumber: currentQuestion + 1,
                            category: reportCategory,
                            message: reportMessage,
                            questionData: questionData ? JSON.stringify(questionData) : null
                          })
                        })
                        if (response.ok) {
                          setReportSuccess(true)
                        } else {
                          const data = await response.json()
                          alert(data.error || 'Failed to submit report')
                        }
                      } catch (error) {
                        console.error('Error submitting report:', error)
                        alert('Failed to submit report. Please try again.')
                      } finally {
                        setIsSubmittingReport(false)
                      }
                    }}
                    disabled={isSubmittingReport || !reportCategory || !reportMessage.trim()}
                    className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg font-medium hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isSubmittingReport ? 'Submitting...' : 'Submit Report'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )

}

