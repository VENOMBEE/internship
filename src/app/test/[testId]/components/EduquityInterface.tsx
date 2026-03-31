'use client'
import React, { useEffect, useMemo } from 'react'
import { getQuestionText, getOptionText, type Language } from '@/lib/language-utils'

// Scoped styles to prevent conflicts with page styles
const eduquityStyles = `
  .eduquity-interface-wrapper {
    isolation: isolate;
    position: relative;
    z-index: 1;
  }
  .eduquity-interface-wrapper * {
    box-sizing: border-box;
  }
`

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
  marks: number
  sectionId?: string
}

const CameraFeed = () => {
  const videoRef = React.useRef<HTMLVideoElement>(null)
  const [status, setStatus] = React.useState<'idle' | 'loading' | 'active' | 'error'>('idle')
  const [error, setError] = React.useState('')

  const initCamera = React.useCallback(async () => {
    setStatus('loading')
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Camera API not support')
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 320 },
          height: { ideal: 240 },
          facingMode: 'user'
        },
        audio: false
      })

      if (videoRef.current) {
        videoRef.current.srcObject = stream
        setStatus('active')
      }
    } catch (err: any) {
      console.error('Camera error:', err)
      setStatus('error')
      setError(err.message || 'Failed to access camera')
    }
  }, [])

  React.useEffect(() => {
    initCamera()
    return () => {
      if (videoRef.current?.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream
        stream.getTracks().forEach(t => t.stop())
      }
    }
  }, [initCamera])

  return (
    <div style={{
      marginBottom: '16px',
      borderRadius: '8px',
      overflow: 'hidden',
      backgroundColor: '#000',
      aspectRatio: '4/3',
      border: '2px solid #e5e7eb',
      position: 'relative',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center'
    }}>
      {status === 'active' && (
        <>
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              transform: 'scaleX(-1)'
            }}
          />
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
        </>
      )}

      {status === 'loading' && (
        <div className="text-gray-400 text-xs">Starting camera...</div>
      )}

      {status === 'error' && (
        <div className="flex flex-col items-center gap-2 p-4 text-center">
          <div className="text-red-400 text-xs">{error}</div>
          <button
            onClick={initCamera}
            className="px-3 py-1 bg-gray-800 text-white text-xs rounded hover:bg-gray-700"
          >
            Retry
          </button>
        </div>
      )}

      {status === 'idle' && (
        <button
          onClick={initCamera}
          className="px-3 py-1 bg-blue-600 text-white text-xs rounded hover:bg-blue-700"
        >
          Enable Camera
        </button>
      )}
    </div>
  )
}

export default function EduquityInterface({ ctx }: any) {
  if (!ctx) {
    return <div>Error: No context provided</div>
  }

  const {
    session,
    mockTest,
    timeLeft,
    isPaused,
    setIsPaused,
    visibleQuestions,
    currentQuestion,
    responses,
    visitedMap,
    setCurrentQuestion,
    handleAnswerSelect,
    handleMarkForReview,
    formatTime,
    setShowReviewModal,
    language,
    setLanguage,
  } = ctx

  // Side panel state - default to false on mobile, true on desktop
  const [isSidePanelOpen, setIsSidePanelOpen] = React.useState(false)

  // Set default panel state based on screen size
  React.useEffect(() => {
    const checkScreenSize = () => {
      if (window.innerWidth >= 640) { // sm breakpoint
        setIsSidePanelOpen(true)
      } else {
        setIsSidePanelOpen(false)
      }
    }
    checkScreenSize()
    window.addEventListener('resize', checkScreenSize)
    return () => window.removeEventListener('resize', checkScreenSize)
  }, [])

  if (!mockTest) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <div className="text-center">
          <p className="text-red-600 text-lg">Test data not available</p>
        </div>
      </div>
    )
  }

  const currentQ = visibleQuestions?.[currentQuestion] as Question | undefined
  const isCurrentMarked = !!responses.find((r: any) => r.questionId === currentQ?.id)?.isMarkedForReview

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

  // Watermark data URL
  const watermarkDataUrl = useMemo(() => {
    const text = session?.user?.email || 'Candidate'
    const svg =
      `<svg xmlns='http://www.w3.org/2000/svg' width='400' height='300' viewBox='0 0 400 300'>` +
      `<g transform='rotate(-45 200 150)' fill='rgba(0,0,0,0.05)' font-family='Arial, Helvetica, sans-serif'>` +
      `<text x='50' y='150' font-size='32' font-weight='bold'>${text}</text>` +
      `</g>` +
      `</svg>`
    return `data:image/svg+xml;base64,${typeof window !== 'undefined' ? btoa(svg) : ''}`
  }, [session])

  if (!currentQ) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <div className="text-center">
          <p className="text-red-600 text-lg">No question available</p>
        </div>
      </div>
    )
  }

  // Calculate header height for action bar positioning
  const headerRef = React.useRef<HTMLDivElement>(null)
  const [headerHeight, setHeaderHeight] = React.useState(80) // Default estimate

  useEffect(() => {
    const updateHeaderHeight = () => {
      if (headerRef.current) {
        setHeaderHeight(headerRef.current.offsetHeight)
      }
    }
    updateHeaderHeight()
    window.addEventListener('resize', updateHeaderHeight)
    return () => window.removeEventListener('resize', updateHeaderHeight)
  }, [])

  // Inject scoped styles
  useEffect(() => {
    const styleId = 'eduquity-interface-styles'
    if (!document.getElementById(styleId)) {
      const style = document.createElement('style')
      style.id = styleId
      style.textContent = eduquityStyles
      document.head.appendChild(style)
    }
    return () => {
      const style = document.getElementById(styleId)
      if (style) {
        document.head.removeChild(style)
      }
    }
  }, [])

  return (
    <div className="eduquity-interface-wrapper min-h-screen" style={{ backgroundColor: '#f3f4f6', isolation: 'isolate', position: 'relative' }}>
      {/* Header - Fixed at top */}
      <div
        ref={headerRef}
        style={{
          backgroundColor: '#ffffff',
          borderBottom: '1px solid #e5e7eb',
          padding: '8px 12px',
          position: 'sticky',
          top: 0,
          zIndex: 101,
          boxShadow: '0 2px 4px rgba(0,0,0,0.05)'
        }}
        className="sm:px-6"
      >
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 sm:gap-0">
          <div className="flex items-center space-x-2 sm:space-x-3 flex-1 min-w-0">
            <img
              src="/images/Sarkari Parcha.png"
              alt="Logo"
              className="hidden md:block"
              style={{ height: '48px', width: 'auto' }}
              onError={(e) => {
                // Fallback to a colored circle if logo doesn't load
                const target = e.target as HTMLImageElement
                target.style.display = 'none'
              }}
            />
            <div className="min-w-0 flex-1">
              <h1 style={{ fontSize: '16px', fontWeight: '600', color: '#111827', margin: 0 }}
                className="sm:text-lg truncate">
                {mockTest?.title}
              </h1>
              <p style={{ fontSize: '12px', color: '#6b7280', margin: 0 }}
                className="sm:text-sm truncate">
                {session?.user?.name || 'Admin User'}
              </p>
            </div>
          </div>
          <div className="flex items-center space-x-2 sm:space-x-4 w-full sm:w-auto justify-between sm:justify-end">
            <div style={{ textAlign: 'right' }}>
              <div style={{
                fontSize: '24px',
                fontWeight: '700',
                color: '#2563eb',
                fontFamily: 'monospace'
              }}
                className="sm:text-3xl">
                {Math.floor(timeLeft / 60)}:{(timeLeft % 60).toString().padStart(2, '0')}
              </div>
              <div style={{ fontSize: '11px', color: '#6b7280' }}
                className="sm:text-xs">Time Remaining</div>
            </div>
            <button
              onClick={() => setIsPaused && setIsPaused(!isPaused)}
              style={{
                padding: '8px 16px',
                backgroundColor: '#2563eb',
                color: '#ffffff',
                border: 'none',
                borderRadius: '8px',
                fontSize: '13px',
                fontWeight: '500',
                cursor: 'pointer'
              }}
              className="sm:px-5 sm:py-2.5 sm:text-sm"
            >
              {isPaused ? 'Resume' : 'Pause'}
            </button>
          </div>
        </div>
      </div>

      {/* Action Buttons Bar - Fixed below header */}
      <div style={{
        backgroundColor: '#ffffff',
        borderBottom: '1px solid #e5e7eb',
        padding: '8px 12px',
        display: 'flex',
        gap: '8px',
        flexWrap: 'wrap',
        position: 'sticky',
        top: `${headerHeight}px`, // Stick below header
        zIndex: 100,
        boxShadow: '0 2px 4px rgba(0,0,0,0.05)'
      }}
        className="sm:px-6 sm:gap-3"
      >
        <button
          onClick={() => { if (currentQuestion > 0) setCurrentQuestion(currentQuestion - 1) }}
          disabled={currentQuestion === 0}
          style={{
            padding: '6px 12px',
            backgroundColor: currentQuestion === 0 ? '#d1d5db' : '#9ca3af',
            color: '#ffffff',
            border: 'none',
            borderRadius: '6px',
            fontSize: '12px',
            cursor: currentQuestion === 0 ? 'not-allowed' : 'pointer',
            opacity: currentQuestion === 0 ? 0.6 : 1
          }}
          className="sm:px-4 sm:py-2 sm:text-sm flex-1 sm:flex-initial"
        >
          Previous
        </button>
        <button
          onClick={() => handleMarkForReview(currentQ.id)}
          style={{
            padding: '6px 12px',
            backgroundColor: isCurrentMarked ? '#9ca3af' : '#2563eb',
            color: '#ffffff',
            border: 'none',
            borderRadius: '6px',
            fontSize: '12px',
            fontWeight: '600',
            cursor: 'pointer'
          }}
          className="sm:px-4 sm:py-2 sm:text-sm flex-1 sm:flex-initial"
        >
          <span className="hidden sm:inline">{isCurrentMarked ? 'Unmark Review' : 'Mark for Review'}</span>
          <span className="sm:hidden">{isCurrentMarked ? 'Unmark' : 'Mark'}</span>
        </button>
        {session?.user && (
          <button
            onClick={handleToggleBookmark}
            disabled={isBookmarkLoading}
            style={{
              padding: '6px 12px',
              backgroundColor: 'transparent',
              color: isBookmarked ? '#fbbf24' : '#6b7280',
              border: '1px solid',
              borderColor: isBookmarked ? '#fbbf24' : '#d1d5db',
              borderRadius: '6px',
              fontSize: '12px',
              cursor: isBookmarkLoading ? 'not-allowed' : 'pointer',
              opacity: isBookmarkLoading ? 0.6 : 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              minWidth: '40px'
            }}
            className="sm:px-4 sm:py-2 sm:text-sm flex-1 sm:flex-initial"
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
          onClick={() => setShowReviewModal && setShowReviewModal(true)}
          style={{
            padding: '6px 12px',
            backgroundColor: '#2563eb',
            color: '#ffffff',
            border: 'none',
            borderRadius: '6px',
            fontSize: '12px',
            cursor: 'pointer'
          }}
          className="sm:px-4 sm:py-2 sm:text-sm flex-1 sm:flex-initial"
        >
          Submit
        </button>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 200px)' }}
        className="sm:flex-row relative">
        {/* Main Content */}
        <div style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          position: 'relative'
        }}
          className="transition-all duration-300">
          {/* Blur overlay on mobile when side panel is open */}
          {isSidePanelOpen && (
            <div
              className="fixed inset-0 bg-black/50 backdrop-blur-sm z-30 sm:hidden"
              onClick={() => setIsSidePanelOpen(false)}
              style={{ top: '140px' }}
            />
          )}
          {/* Watermark */}
          <div
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundImage: `url(${watermarkDataUrl})`,
              backgroundRepeat: 'repeat',
              backgroundSize: '300px 200px',
              opacity: 0.4,
              pointerEvents: 'none',
              zIndex: 1
            }}
          />

          <div style={{
            flex: 1,
            padding: '12px',
            overflowY: 'auto',
            position: 'relative',
            zIndex: 2
          }}
            className="sm:p-6">
            <div style={{ maxWidth: '1024px', margin: '0 auto' }}>
              {/* Question Card */}
              <div style={{
                backgroundColor: '#ffffff',
                borderRadius: '12px',
                border: '1px solid #e5e7eb',
                padding: '24px',
                marginBottom: '24px',
                boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
              }}>
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '16px'
                }}>
                  <span style={{
                    display: 'inline-block',
                    padding: '6px 16px',
                    backgroundColor: '#dbeafe',
                    color: '#1e40af',
                    borderRadius: '20px',
                    fontSize: '14px',
                    fontWeight: '500'
                  }}>
                    Question {currentQuestion + 1} of {visibleQuestions.length}
                  </span>
                  <span style={{
                    display: 'inline-block',
                    padding: '6px 16px',
                    backgroundColor: '#d1fae5',
                    color: '#065f46',
                    borderRadius: '20px',
                    fontSize: '14px',
                    fontWeight: '500'
                  }}>
                    {currentQ.marks} Mark{currentQ.marks !== 1 ? 's' : ''}
                  </span>
                </div>

                <p style={{
                  fontSize: '18px',
                  lineHeight: '28px',
                  color: '#374151',
                  marginBottom: '16px'
                }}>
                  {getQuestionText(currentQ, language)}
                </p>

                {currentQ.questionImage && (
                  <div style={{ marginTop: '16px', textAlign: 'center' }}>
                    <img
                      src={currentQ.questionImage}
                      alt="Question"
                      style={{
                        maxWidth: '100%',
                        height: 'auto',
                        maxHeight: '400px',
                        border: '1px solid #d1d5db',
                        borderRadius: '8px',
                        objectFit: 'contain'
                      }}
                    />
                  </div>
                )}
              </div>

              {/* Options Card */}
              <div style={{
                backgroundColor: '#ffffff',
                borderRadius: '12px',
                border: '1px solid #e5e7eb',
                padding: '24px',
                boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
              }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  {(['A', 'B', 'C', 'D'] as const).map((option) => {
                    type OptionImageKey = 'optionAImage' | 'optionBImage' | 'optionCImage' | 'optionDImage'

                    const optionImageKey = `option${option}Image` as OptionImageKey

                    const optionText = getOptionText(currentQ, option, language)
                    const optionImage = currentQ[optionImageKey]

                    if (!optionText) return null

                    const currentResponse = responses.find((r: any) => r.questionId === currentQ.id)
                    const isSelected = currentResponse?.selectedOption === option

                    return (
                      <label
                        key={option}
                        style={{
                          display: 'flex',
                          alignItems: 'flex-start',
                          padding: '16px',
                          border: isSelected ? '2px solid #3b82f6' : '2px solid #e5e7eb',
                          borderRadius: '8px',
                          backgroundColor: isSelected ? '#eff6ff' : '#ffffff',
                          cursor: 'pointer',
                          transition: 'all 0.2s'
                        }}
                      >
                        <input
                          type="radio"
                          name={`question_${currentQ.id}`}
                          value={option}
                          checked={isSelected}
                          onChange={() => handleAnswerSelect(currentQ.id, option)}
                          style={{
                            marginTop: '4px',
                            marginRight: '16px',
                            width: '20px',
                            height: '20px',
                            cursor: 'pointer'
                          }}
                        />
                        <div style={{ flex: 1 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: optionImage ? '12px' : '0' }}>
                            <span style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              width: '32px',
                              height: '32px',
                              backgroundColor: '#f3f4f6',
                              borderRadius: '50%',
                              fontSize: '14px',
                              fontWeight: '500',
                              color: '#374151'
                            }}>
                              {option}
                            </span>
                            <span style={{
                              fontSize: '16px',
                              lineHeight: '24px',
                              color: '#374151'
                            }}>
                              {optionText}
                            </span>
                          </div>

                          {optionImage && (
                            <div style={{ marginLeft: '44px', textAlign: 'center' }}>
                              <img
                                src={optionImage}
                                alt={`Option ${option}`}
                                style={{
                                  maxWidth: '100%',
                                  height: 'auto',
                                  maxHeight: '250px',
                                  border: '1px solid #d1d5db',
                                  borderRadius: '6px',
                                  objectFit: 'contain'
                                }}
                              />
                            </div>
                          )}
                        </div>
                      </label>
                    )
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Navigation Bar */}
          <div style={{
            backgroundColor: '#ffffff',
            borderTop: '1px solid #e5e7eb',
            padding: '12px 16px',
            position: 'relative'
          }}
            className="sm:px-6 sm:py-4">
            {/* Hamburger button on top of bottom bar - mobile only */}
            <div className="sm:hidden absolute -top-[50px] right-0 z-10">
              <button
                onClick={() => setIsSidePanelOpen(!isSidePanelOpen)}
                className="text-white p-2 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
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
            <div style={{
              maxWidth: '1024px',
              margin: '0 auto',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
              justifyContent: 'space-between',
              alignItems: 'stretch'
            }}
              className="sm:flex-row sm:items-center sm:gap-3">
              <button
                onClick={() => { if (currentQuestion > 0) setCurrentQuestion(currentQuestion - 1) }}
                disabled={currentQuestion === 0}
                style={{
                  padding: '8px 16px',
                  backgroundColor: currentQuestion === 0 ? '#d1d5db' : '#2563eb',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '8px',
                  fontSize: '13px',
                  fontWeight: '500',
                  cursor: currentQuestion === 0 ? 'not-allowed' : 'pointer',
                  opacity: currentQuestion === 0 ? 0.6 : 1
                }}
                className="sm:px-6 sm:py-2.5 sm:text-sm"
              >
                Previous
              </button>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}
                className="sm:gap-3">
                <button
                  onClick={() => handleMarkForReview(currentQ.id)}
                  style={{
                    padding: '8px 12px',
                    backgroundColor: isCurrentMarked ? '#9ca3af' : '#2563eb',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '8px',
                    fontSize: '13px',
                    fontWeight: '600',
                    cursor: 'pointer'
                  }}
                  className="sm:px-4 sm:py-2.5 sm:text-sm flex-1 sm:flex-initial"
                >
                  <span className="hidden sm:inline">{isCurrentMarked ? 'Unmark Review' : 'Mark for Review'}</span>
                  <span className="sm:hidden">{isCurrentMarked ? 'Unmark' : 'Mark'}</span>
                </button>
                <button
                  onClick={() => { if (currentQuestion < visibleQuestions.length - 1) setCurrentQuestion(currentQuestion + 1) }}
                  disabled={currentQuestion === visibleQuestions.length - 1}
                  style={{
                    padding: '8px 16px',
                    backgroundColor: currentQuestion === visibleQuestions.length - 1 ? '#d1d5db' : '#60a5fa',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '8px',
                    fontSize: '13px',
                    fontWeight: '500',
                    cursor: currentQuestion === visibleQuestions.length - 1 ? 'not-allowed' : 'pointer',
                    opacity: currentQuestion === visibleQuestions.length - 1 ? 0.6 : 1
                  }}
                  className="sm:px-6 sm:py-2.5 sm:text-sm flex-1 sm:flex-initial"
                >
                  Save & Next
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Question Palette Sidebar */}
        <div style={{
          width: '75%',
          backgroundColor: '#ffffff',
          borderTop: '1px solid #e5e7eb',
          borderLeft: 'none',
          overflowY: 'auto',
          boxShadow: '0 -2px 8px rgba(0,0,0,0.05)',
          maxHeight: '40vh'
        }}
          className={`fixed sm:relative top-[140px] right-0 bottom-0 z-40 sm:z-auto transition-transform duration-300 ${isSidePanelOpen ? 'translate-x-0' : 'translate-x-full'
            } sm:translate-x-0 sm:w-80 sm:border-t-0 sm:border-l sm:max-h-none sm:top-0`}>
          {/* Close button on mobile */}
          <button
            onClick={() => setIsSidePanelOpen(false)}
            className="sm:hidden absolute top-2 right-2 bg-gray-700 hover:bg-gray-800 text-white rounded-full p-1 z-50"
            aria-label="Close panel"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
          <div style={{ padding: '12px' }}
            className="sm:p-4">

            {/* Camera Feed */}
            <CameraFeed />

            <h3 style={{
              fontSize: '14px',
              fontWeight: '600',
              color: '#111827',
              marginBottom: '12px'
            }}
              className="sm:text-base sm:mb-4">
              Question Palette
            </h3>
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(5, 1fr)',
              gap: '6px',
              marginBottom: '16px'
            }}
              className="sm:gap-2 sm:mb-6">
              {visibleQuestions.map((question: any, index: number) => {
                const isCurrent = index === currentQuestion
                const response = responses.find((r: any) => r.questionId === question.id)
                const isAnswered = !!response?.selectedOption
                const isMarked = !!response?.isMarkedForReview
                const isVisited = visitedMap[question.id] || isAnswered || isMarked || isCurrent

                let bgColor = '#ffffff'
                let borderColor = '#3b82f6'
                let textColor = '#3b82f6'
                let borderRadius = '6px'

                if (isCurrent) {
                  bgColor = '#3b82f6'
                  textColor = '#ffffff'
                  borderRadius = '6px'
                } else if (isAnswered && isMarked) {
                  bgColor = '#a855f7'
                  textColor = '#ffffff'
                  borderRadius = '50%'
                } else if (isAnswered) {
                  bgColor = '#10b981'
                  textColor = '#ffffff'
                  borderRadius = '50% 50% 0 0'
                } else if (isMarked) {
                  bgColor = '#a855f7'
                  textColor = '#ffffff'
                  borderRadius = '50% 50% 0 0'
                } else if (isVisited) {
                  bgColor = '#ef4444'
                  textColor = '#ffffff'
                  borderRadius = '0 0 50% 50%'
                }

                return (
                  <div key={index} style={{ position: 'relative' }}>
                    <button
                      onClick={() => setCurrentQuestion(index)}
                      style={{
                        width: '36px',
                        height: '36px',
                        backgroundColor: bgColor,
                        color: textColor,
                        border: bgColor === '#ffffff' ? `2px solid ${borderColor}` : 'none',
                        borderRadius: borderRadius,
                        fontSize: '14px',
                        fontWeight: '500',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        transition: 'all 0.2s'
                      }}
                    >
                      {index + 1}
                    </button>
                    {isAnswered && isMarked && (
                      <div style={{
                        position: 'absolute',
                        top: '-4px',
                        right: '-4px',
                        width: '16px',
                        height: '16px',
                        backgroundColor: '#10b981',
                        borderRadius: '50%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '10px',
                        fontWeight: 'bold',
                        color: '#ffffff'
                      }}>
                        ✓
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}