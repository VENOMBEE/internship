'use client';

import { useState } from 'react';
import AddMCQModal from './AddMCQModal';
import AddTrueFalseModal from './AddTrueFalseModal';
import AddIntegerTypeModal from './AddIntegerTypeModal';
import AddFillBlanksModal from './AddFillBlanksModal';

interface CreateQuestionsProps {
  examId: string;
  examData: any;
  onUpdate: () => void;
  selectedSection?: any;
}

export default function CreateQuestions({ examId, examData, onUpdate, selectedSection }: CreateQuestionsProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isMCQModalOpen, setIsMCQModalOpen] = useState(false);
  const [isTrueFalseModalOpen, setIsTrueFalseModalOpen] = useState(false);
  const [isIntegerTypeModalOpen, setIsIntegerTypeModalOpen] = useState(false);
  const [isFillBlanksModalOpen, setIsFillBlanksModalOpen] = useState(false);
  const [isComprehensionModalOpen, setIsComprehensionModalOpen] = useState(false);

  async function fetchSectionLatest() {
    if (!selectedSection?.id) return null;
    const res = await fetch(`/api/admin/studio/tests/${examId}/sections/${selectedSection.id}?ts=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return null;
    const data = await res.json();
    return data?.section || null;
  }

  // Right panel rule: newly created questions should be placed before the first comprehension paragraph
  async function moveLastNBeforeFirstParagraph(lastN: number) {
    try {
      const latest = await fetchSectionLatest();
      if (!latest?.questions) return;
      const sorted = [...latest.questions].sort((a:any,b:any)=>a.questionNumber-b.questionNumber);
      const lastIds = sorted.slice(-lastN).map((q:any)=>q.id);
      const baseIds = sorted.map((q:any)=>q.id).filter((id:string)=>!lastIds.includes(id));
      // find first paragraph index in baseIds
      let firstParaIndex = -1;
      for (let i = 0; i < baseIds.length; i++) {
        const q = sorted.find((qq:any)=>qq.id===baseIds[i]);
        if (q && typeof q.questionText === 'string' && q.questionText.startsWith('[PARA] ')) { firstParaIndex = i; break; }
      }
      let newOrder: string[];
      if (firstParaIndex === -1) {
        // No comprehension exists yet: append normally at end
        newOrder = [...baseIds, ...lastIds];
      } else {
        newOrder = [
          ...baseIds.slice(0, firstParaIndex),
          ...lastIds,
          ...baseIds.slice(firstParaIndex)
        ];
      }
      await fetch(`/api/admin/studio/tests/${examId}/sections/${selectedSection?.id}/questions/reorder`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ questionIds: newOrder })
      });
    } catch {}
  }

  const createComprehension = async () => {
    if (!selectedSection?.id) {
      alert('Please select a section first');
      return;
    }
    try {
      const res = await fetch(`/api/admin/studio/tests/${examId}/sections/${selectedSection.id}/questions/comprehension`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          paragraph: 'This is a dummy paragraph. Click options below to start adding questions here.',
          numberOfQuestions: '0',
          marksPerQuestion: '1'
        })
      });
      if (res.ok) {
        onUpdate();
      } else {
        // Fallback: create a paragraph using generic questions endpoint
        const fallback = await fetch(`/api/admin/studio/tests/${examId}/sections/${selectedSection.id}/questions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            numberOfQuestions: '1',
            marksPerQuestion: '0',
            questionText: '[PARA] This is a dummy paragraph. Click options below to start adding questions here.',
            optionA: '', optionB: '', optionC: '', optionD: '', correctOption: 'A'
          })
        });
        if (fallback.ok) {
          onUpdate();
        } else {
          let message = 'Failed to add comprehension';
          try {
            const err = await fallback.json();
            if (err?.error) message = err.error;
          } catch {}
          alert(message);
        }
      }
    } catch (e) {
      console.error('Failed to create comprehension', e);
      alert('Failed to add comprehension');
    }
  };

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
      {/* Header */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full flex items-center justify-between p-6 hover:bg-gradient-to-r hover:from-purple-50 hover:to-blue-50 transition-all"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-gradient-to-br from-purple-500 to-blue-600 rounded-lg flex items-center justify-center shadow-md">
            <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <span className="text-lg font-semibold text-black">Create Questions</span>
        </div>
        <svg
          className={`w-5 h-5 text-gray-500 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {/* Expanded Content */}
      {isExpanded && (
        <div className="border-t border-gray-200 p-6">
          <div className="max-w-2xl mx-auto space-y-3">
            {/* Multiple Choice Questions */}
            <button
              onClick={() => {
                console.log('MCQ button clicked in CreateQuestions');
                setIsMCQModalOpen(true);
              }}
              className="w-full flex items-center justify-between p-4 border border-gray-200 rounded-lg hover:bg-gradient-to-r hover:from-purple-50 hover:to-blue-50 hover:border-purple-300 transition-all group"
            >
              <span className="text-base font-medium text-black">
                Multiple Choice Questions
              </span>
              <svg className="w-5 h-5 text-gray-400 group-hover:text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
              </svg>
            </button>

            {/* True/False Questions */}
            <button
              onClick={() => {
                console.log('True/False button clicked in CreateQuestions');
                setIsTrueFalseModalOpen(true);
              }}
              className="w-full flex items-center justify-between p-4 border border-gray-200 rounded-lg hover:bg-gradient-to-r hover:from-purple-50 hover:to-blue-50 hover:border-purple-300 transition-all group"
            >
              <span className="text-base font-medium text-black">
                True/False Questions
              </span>
              <svg className="w-5 h-5 text-gray-400 group-hover:text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
              </svg>
            </button>

            {/* Comprehension Paragraph */}
            <button
              onClick={createComprehension}
              className="w-full flex items-center justify-between p-4 border border-gray-200 rounded-lg hover:bg-gradient-to-r hover:from-purple-50 hover:to-blue-50 hover:border-purple-300 transition-all group"
            >
              <span className="text-base font-medium text-black">
                Comprehension Paragraph
              </span>
              <svg className="w-5 h-5 text-gray-400 group-hover:text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
              </svg>
            </button>

            {/* Fill In The Blanks Questions */}
            <button
              onClick={() => {
                console.log('Fill in the Blanks button clicked in CreateQuestions');
                setIsFillBlanksModalOpen(true);
              }}
              className="w-full flex items-center justify-between p-4 border border-gray-200 rounded-lg hover:bg-gradient-to-r hover:from-purple-50 hover:to-blue-50 hover:border-purple-300 transition-all group"
            >
              <span className="text-base font-medium text-black">
                Fill In The Blanks Questions
              </span>
              <svg className="w-5 h-5 text-gray-400 group-hover:text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
              </svg>
            </button>

            {/* Integer Type Questions */}
            <button
              onClick={() => {
                console.log('Integer Type button clicked in CreateQuestions');
                setIsIntegerTypeModalOpen(true);
              }}
              className="w-full flex items-center justify-between p-4 border border-gray-200 rounded-lg hover:bg-gradient-to-r hover:from-purple-50 hover:to-blue-50 hover:border-purple-300 transition-all group"
            >
              <span className="text-base font-medium text-black">
                Integer Type Questions
              </span>
              <svg className="w-5 h-5 text-gray-400 group-hover:text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
              </svg>
            </button>

          </div>
        </div>
      )}

      {/* MCQ Modal */}
      <AddMCQModal
        isOpen={isMCQModalOpen}
        onClose={() => setIsMCQModalOpen(false)}
        examId={examId}
        sectionId={selectedSection?.id}
        onSuccess={async (count = 1) => {
          console.log('🔄 CreateQuestions: MCQ onSuccess called with count:', count);
          await onUpdate();
          console.log('✅ CreateQuestions: onUpdate completed');
          setIsMCQModalOpen(false);
        }}
      />

      {/* True/False Modal */}
      <AddTrueFalseModal
        isOpen={isTrueFalseModalOpen}
        onClose={() => setIsTrueFalseModalOpen(false)}
        examId={examId}
        sectionId={selectedSection?.id}
        onSuccess={async (count = 1) => {
          onUpdate();
          setIsTrueFalseModalOpen(false);
        }}
      />

      {/* Integer Type Modal */}
      <AddIntegerTypeModal
        isOpen={isIntegerTypeModalOpen}
        onClose={() => setIsIntegerTypeModalOpen(false)}
        examId={examId}
        sectionId={selectedSection?.id}
        onSuccess={async (count = 1) => {
          onUpdate();
          setIsIntegerTypeModalOpen(false);
        }}
      />

      {/* Fill in the Blanks Modal */}
      <AddFillBlanksModal
        isOpen={isFillBlanksModalOpen}
        onClose={() => setIsFillBlanksModalOpen(false)}
        examId={examId}
        sectionId={selectedSection?.id}
        onSuccess={async (count = 1) => {
          onUpdate();
          setIsFillBlanksModalOpen(false);
        }}
      />

      {/* Comprehension now created inline, no modal here */}

      {/* Import Questions moved to left panel (page.tsx) */}

    </div>
  );
}

