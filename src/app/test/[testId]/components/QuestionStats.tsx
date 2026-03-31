import React, { useMemo } from 'react'
import { Question, QuestionResponse } from './types'

interface QuestionStatsProps {
  responses: QuestionResponse[]
  visibleQuestions: Question[]
  visitedMap: Record<string, boolean>
}

export default function QuestionStats({
  responses,
  visibleQuestions,
  visitedMap,
}: QuestionStatsProps) {
  const stats = useMemo(() => {
    const answered = responses.filter(
      (r) => ['A', 'B', 'C', 'D'].includes((r.selectedOption || '').toString()) && !r.isMarkedForReview
    ).length

    const marked = responses.filter(
      (r) => r.isMarkedForReview && !r.selectedOption
    ).length

    const markedAnswered = responses.filter(
      (r) => ['A', 'B', 'C', 'D'].includes((r.selectedOption || '').toString()) && r.isMarkedForReview
    ).length

    const notVisited = visibleQuestions.filter(
      (q) =>
        !visitedMap[q.id] &&
        !responses.find((r) => r.questionId === q.id)?.selectedOption &&
        !responses.find((r) => r.questionId === q.id)?.isMarkedForReview
    ).length

    const notAnswered = visibleQuestions.filter(
      (q) =>
        visitedMap[q.id] &&
        !responses.find((r) => r.questionId === q.id)?.selectedOption &&
        !responses.find((r) => r.questionId === q.id)?.isMarkedForReview
    ).length

    return { answered, marked, markedAnswered, notVisited, notAnswered }
  }, [responses, visibleQuestions, visitedMap])

  return (
    <div className="w-full py-[10px] pb-[8px]">
      <div className="flex flex-wrap -mx-4 text-sm">
        <div className="w-1/3 px-4 mb-2 min-w-0">
          <div className="flex items-center space-x-2 whitespace-nowrap">
            <div
              className="w-[20px] h-[18px] mt-[2px] mb-[4px] pt-[4px] bg-green-600 border border-green-600 text-white inline-block text-center align-baseline whitespace-nowrap rounded-t-full leading-[1] font-medium text-[12px] flex-shrink-0"
              aria-label={`${stats.answered} answered questions`}
            >
              {stats.answered}
            </div>
            <span className="text-gray-700 text-[80%] whitespace-nowrap" style={{ verticalAlign: '-1px' }}>
              Answered
            </span>
          </div>
        </div>
        <div className="w-1/3 px-4 mb-2 min-w-0">
          <div className="flex items-center space-x-2 whitespace-nowrap">
            <div
              className="w-[20px] h-[18px] mt-[2px] mb-[4px] pt-[4px] legend-purple border text-white inline-block text-center align-baseline whitespace-nowrap rounded-t-full leading-[1] font-medium text-[12px] flex-shrink-0"
              aria-label={`${stats.marked} marked questions`}
            >
              {stats.marked}
            </div>
            <span className="text-gray-700 text-[80%] whitespace-nowrap" style={{ verticalAlign: '-1px' }}>
              Marked
            </span>
          </div>
        </div>
        <div className="w-1/3 px-4 mb-2 min-w-0">
          <div className="flex items-center space-x-2 whitespace-nowrap">
            <div
              className="w-[20px] h-[18px] mt-[2px] mb-[4px] pt-[4px] bg-[#f9f9f9] border border-black text-black inline-block text-center align-baseline whitespace-nowrap rounded-[1px] leading-[1] font-medium text-[12px] flex-shrink-0"
              aria-label={`${stats.notVisited} not visited questions`}
            >
              {stats.notVisited}
            </div>
            <span className="text-gray-700 text-[80%] whitespace-nowrap" style={{ verticalAlign: '-1px' }}>
              Not Visited
            </span>
          </div>
        </div>
        <div className="w-[60%] px-4 mb-2 min-w-0">
          <div className="flex items-center space-x-2 whitespace-nowrap">
            <div
              className="w-[20px] h-[18px] mt-[2px] mb-[4px] pt-[4px] legend-purple border text-white inline-block text-center align-baseline whitespace-nowrap rounded-full leading-[1] font-medium text-[12px] relative flex-shrink-0"
              aria-label={`${stats.markedAnswered} marked and answered questions`}
            >
              {stats.markedAnswered}
              <div className="absolute -top-1 -right-1">
                <span className="text-green-500 text-sm font-bold" aria-hidden="true">
                  ✓
                </span>
              </div>
            </div>
            <span className="text-gray-700 text-[80%] whitespace-nowrap" style={{ verticalAlign: '-1px' }}>
              Marked and answered
            </span>
          </div>
        </div>
        <div className="w-[40%] px-4 mb-2 min-w-0">
          <div className="flex items-center space-x-2 whitespace-nowrap">
            <div
              className="w-[20px] h-[18px] mt-[2px] mb-[4px] pt-[4px] bg-red-600 border border-red-700 text-white inline-block text-center align-baseline whitespace-nowrap rounded-b-full leading-[1] font-medium text-[12px] flex-shrink-0"
              aria-label={`${stats.notAnswered} not answered questions`}
            >
              {stats.notAnswered}
            </div>
            <span className="text-gray-700 text-[80%] whitespace-nowrap" style={{ verticalAlign: '-1px' }}>
              Not Answered
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}

