import React from 'react'
import { TCSInterfaceContext } from './types'

interface PausedOverlayProps {
  isPaused: boolean
  setIsPaused: (paused: boolean) => void
  isPausedRef: React.MutableRefObject<boolean>
  manualPausedRef: React.MutableRefObject<boolean>
  attemptIdRef: React.MutableRefObject<string | null>
  responsesRef: React.MutableRefObject<import('./types').QuestionResponse[]>
  timeLeftRef: React.MutableRefObject<number>
  currentQuestionRef: React.MutableRefObject<number>
  windowSwitchCountRef: React.MutableRefObject<number>
  testId: string
}

export default function PausedOverlay({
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
}: PausedOverlayProps) {
  if (!isPaused) return null

  const handleResume = () => {
    const next = false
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
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-2xl flex items-center justify-center">
      <div className="bg-white rounded-xl shadow-2xl p-6 max-w-md w-full mx-4 text-center">
        <div className="mx-auto mb-4 w-14 h-14 rounded-full bg-yellow-100 flex items-center justify-center">
          <svg
            className="w-7 h-7 text-yellow-600"
            fill="currentColor"
            viewBox="0 0 20 20"
            aria-hidden="true"
          >
            <path
              fillRule="evenodd"
              d="M10 18a8 8 0 100-16 8 8 0 000 16zM7 8a1 1 0 012 0v4a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v4a1 1 0 102 0V8a1 1 0 00-1-1z"
              clipRule="evenodd"
            />
          </svg>
        </div>
        <h3 className="text-lg font-semibold text-gray-900">Test Paused</h3>
        <p className="text-sm text-gray-600 mt-1">
          Your timer is stopped. Click resume to continue the test.
        </p>
        <div className="mt-5 flex items-center justify-center gap-3">
          <button
            onClick={handleResume}
            className="px-4 py-2 rounded bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
            aria-label="Resume test"
          >
            Resume
          </button>
        </div>
      </div>
    </div>
  )
}

