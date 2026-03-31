import React, { useMemo } from 'react'
import { MockTest, Question, QuestionResponse } from './types'

interface ReviewModalProps {
  showReviewModal: boolean
  setShowReviewModal: (show: boolean) => void
  handleSubmitTest: (confirmed: boolean) => void
  mockTest: MockTest | null
  visibleQuestions: Question[]
  responses: QuestionResponse[]
  visitedMap: Record<string, boolean>
}

export default function ReviewModal({
  showReviewModal,
  setShowReviewModal,
  handleSubmitTest,
  mockTest,
  visibleQuestions,
  responses,
  visitedMap,
}: ReviewModalProps) {
  const stats = useMemo(() => {
    // Prefer full test question list; fallback to currently visible questions
    const allQuestions: Question[] =
      (Array.isArray(mockTest?.questions) && mockTest.questions.length)
        ? mockTest.questions
        : visibleQuestions || []

    let answered = 0
    let marked = 0
    let markedAnswered = 0
    let notAnswered = 0
    let notVisited = 0

    allQuestions.forEach((q) => {
      const resp = responses.find((r) => r.questionId === q.id) || {
        selectedOption: null,
        isMarkedForReview: false,
      }
      const isAns = !!resp.selectedOption
      const isMark = !!resp.isMarkedForReview
      const isVisit = !!visitedMap[q.id] || isAns || isMark

      if (!isVisit) notVisited++
      else if (isAns && isMark) markedAnswered++
      else if (isAns) answered++
      else if (isMark) marked++
      else if (isVisit) notAnswered++
    })

    return {
      total: allQuestions.length,
      answered,
      marked,
      markedAnswered,
      notAnswered,
      notVisited,
    }
  }, [mockTest, visibleQuestions, responses, visitedMap])

  if (!showReviewModal) return null

  return (
    <div
      className="fixed inset-0 bg-black/80 backdrop-blur-xl flex items-center justify-center p-4 z-50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="review-modal-title"
    >
      <div className="bg-[#151a22] text-white rounded-xl shadow-xl w-full max-w-4xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-700">
          <h3 id="review-modal-title" className="text-lg font-semibold">
            Review test before submit
          </h3>
          <button
            onClick={() => setShowReviewModal(false)}
            className="text-gray-300 hover:text-white focus:outline-none focus:ring-2 focus:ring-gray-500 rounded"
            aria-label="Close review modal"
          >
            ✕
          </button>
        </div>
        <div className="p-6 overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="text-left text-gray-300">
                <th className="py-2 pr-4">Total Questions</th>
                <th className="py-2 pr-4">Answered</th>
                <th className="py-2 pr-4">Marked</th>
                <th className="py-2 pr-4">Marked + Answered</th>
                <th className="py-2 pr-4">Not Answered</th>
                <th className="py-2 pr-0">Not Visited</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-t border-gray-700 font-semibold">
                <td className="py-2 pr-4 text-white">{stats.total}</td>
                <td className="py-2 pr-4">{stats.answered}</td>
                <td className="py-2 pr-4">{stats.marked}</td>
                <td className="py-2 pr-4">{stats.markedAnswered}</td>
                <td className="py-2 pr-4">{stats.notAnswered}</td>
                <td className="py-2 pr-0">{stats.notVisited}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-800">
          <button
            onClick={() => setShowReviewModal(false)}
            className="px-4 py-2 rounded bg-gray-700 hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-gray-500"
          >
            Back
          </button>
          <button
            onClick={() => {
              setShowReviewModal(false)
              handleSubmitTest(false)
            }}
            className="px-4 py-2 rounded bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            Submit Test
          </button>
        </div>
      </div>
    </div>
  )
}

