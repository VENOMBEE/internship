'use client';

import React, { useState, useRef, useEffect } from 'react';
import EditQuestionModal from './EditQuestionModal';
import AddMCQModal from './AddMCQModal';
import AddTrueFalseModal from './AddTrueFalseModal';
import AddIntegerTypeModal from './AddIntegerTypeModal';
import AddFillBlanksModal from './AddFillBlanksModal';
import EditParagraphModal from './EditParagraphModal';
import ComprehensionAddQuestionsModal from './ComprehensionAddQuestionsModal';
import ImportQuestionsModal from './ImportQuestionsModal';

interface Question {
  id: string;
  questionNumber: number;
  questionText: string;
  type: string;
  options?: string[];
  correctAnswer?: string;
  marks: number;
  negativeMarks?: number;
}

interface QuestionsListProps {
  examId: string;
  section: any;
  onUpdate: () => void;
}

export default function QuestionsList({ examId, section, onUpdate }: QuestionsListProps) {
  const [editingQuestion, setEditingQuestion] = useState<Question | null>(null);
  const [selectedQuestions, setSelectedQuestions] = useState<Set<string>>(new Set());
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isCreateDropdownOpen, setIsCreateDropdownOpen] = useState(false);
  const [isMCQModalOpen, setIsMCQModalOpen] = useState(false);
  const [isTrueFalseModalOpen, setIsTrueFalseModalOpen] = useState(false);
  const [isIntegerTypeModalOpen, setIsIntegerTypeModalOpen] = useState(false);
  const [isFillBlanksModalOpen, setIsFillBlanksModalOpen] = useState(false);
  const [isReordering, setIsReordering] = useState(false);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [reorderedQuestions, setReorderedQuestions] = useState<any[]>([]);
  const [paragraphToEdit, setParagraphToEdit] = useState<any | null>(null);
  const [openAddMenuFor, setOpenAddMenuFor] = useState<string | null>(null);
  const [localQuestions, setLocalQuestions] = useState<any[]>([]);
  const [mcqPopupFor, setMcqPopupFor] = useState<string | null>(null);
  const [tfPopupFor, setTfPopupFor] = useState<string | null>(null);
  const [fillPopupFor, setFillPopupFor] = useState<string | null>(null);
  const [integerPopupFor, setIntegerPopupFor] = useState<string | null>(null);
  const [comprehensionReordering, setComprehensionReordering] = useState<string | null>(null);
  const [questionAssociation, setQuestionAssociation] = useState<Record<string, string | null>>({});


  async function fetchSectionLatest() {
    const res = await fetch(`/api/admin/studio/tests/${examId}/sections/${section?.id}?ts=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return null;
    const data = await res.json();
    return data?.section || null;
  }

  // Helper function to get comprehension section boundaries
  function getComprehensionSection(paraId: string, questions: any[]) {
    const paraIndex = questions.findIndex(q => q && q.id === paraId);
    if (paraIndex === -1) return null;

    const startIndex = paraIndex + 1; // Start after the [PARA] question
    let endIndex = questions.length - 1; // Default to end of list

    // Find the next [PARA] question
    for (let i = startIndex; i < questions.length; i++) {
      const q = questions[i];
      if (q && typeof q.questionText === 'string' && q.questionText.startsWith('[PARA] ')) {
        endIndex = i - 1; // End before the next [PARA]
        break;
      }
    }

    const sectionQuestions = questions.slice(startIndex, endIndex + 1).filter(q => q && !(typeof q.questionText === 'string' && q.questionText.startsWith('[PARA] ')));

    return {
      startIndex,
      endIndex,
      questions: sectionQuestions
    };
  }

  // Helper function to check if a question belongs to a comprehension section
  function isWithinComprehensionSection(questionId: string, paraId: string, questions: any[]) {
    const section = getComprehensionSection(paraId, questions);
    if (!section) return false;
    
    return section.questions.some(q => q && q.id === questionId);
  }

  async function reorderMoveLastNIntoAfter(lastN: number, afterQuestionId: string | null) {
    const latest = await fetchSectionLatest();
    if (!latest) return;
    const list: any[] = latest.questions || [];
    const sorted = [...list].sort((a,b)=>a.questionNumber-b.questionNumber);
    const last = sorted.slice(-lastN).map(q=>q.id);
    const currentOrder = sorted.map(q=>q.id);
    // Remove new ids from end
    const base = currentOrder.filter(id => !last.includes(id));
    let insertIndex = afterQuestionId ? base.indexOf(afterQuestionId) + 1 : 0;
    if (insertIndex < 0) insertIndex = base.length;
    const newOrder = [
      ...base.slice(0, insertIndex),
      ...last,
      ...base.slice(insertIndex)
    ];
    await fetch(`/api/admin/studio/tests/${examId}/sections/${section?.id}/questions/reorder`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ questionIds: newOrder })
    });
    const refreshed = await fetchSectionLatest();
    if (refreshed?.questions) setLocalQuestions(refreshed.questions);
    // Also stamp explicit association for the moved questions when a paragraph is provided
    if (afterQuestionId) {
      setQuestionAssociation(prev => {
        const next = { ...prev } as Record<string, string | null>;
        for (const qid of last) {
          next[qid] = afterQuestionId;
        }
        return next;
      });
    }
    onUpdate();
  }

  // Right/Top panel rule: place the newest question(s) before the first comprehension paragraph
  async function moveLastNBeforeFirstParagraph(lastN: number) {
    const latest = await fetchSectionLatest();
    if (!latest?.questions) return;
    const sorted = [...latest.questions].sort((a: any, b: any) => a.questionNumber - b.questionNumber);
    const lastIds = sorted.slice(-lastN).map((q: any) => q.id);
    const baseIds = sorted.map((q: any) => q.id).filter((id: string) => !lastIds.includes(id));
    let firstParaIndex = -1;
    for (let i = 0; i < baseIds.length; i++) {
      const q = sorted.find((qq: any) => qq.id === baseIds[i]);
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
    await fetch(`/api/admin/studio/tests/${examId}/sections/${section?.id}/questions/reorder`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ questionIds: newOrder })
    });
    const refreshed = await fetchSectionLatest();
    if (refreshed?.questions) setLocalQuestions(refreshed.questions);
    onUpdate();
  }

  async function createQuestionsForType(
    type: 'mcq'|'truefalse'|'fill'|'integer',
    count: number,
    marks: number,
    afterQuestionId: string | null,
    source: 'comprehensionBar' | 'rightPanel' = 'rightPanel'
  ) {
    try {
      if (!examId) {
        alert('Exam ID is missing. Please refresh the page.');
        return;
      }
      if (!section?.id) {
        alert('Please select a section first');
        return;
      }
      
      let endpoint = '';
      if (type === 'mcq') endpoint = `/api/admin/studio/tests/${examId}/sections/${section.id}/questions`;
      if (type === 'truefalse') endpoint = `/api/admin/studio/tests/${examId}/sections/${section.id}/questions/true-false`;
      if (type === 'fill') endpoint = `/api/admin/studio/tests/${examId}/sections/${section.id}/questions/fill-blanks`;
      if (type === 'integer') endpoint = `/api/admin/studio/tests/${examId}/sections/${section.id}/questions/integer-type`;
      
      // console.log('Creating questions:', { type, endpoint, examId, sectionId: section.id });
      
      const body: any = { numberOfQuestions: String(count), marksPerQuestion: String(marks) };
      
      // For right panel adds, ask server to insert before first comprehension directly
      if (source === 'rightPanel') {
        body.insertBeforeFirstComprehension = true;
      }
      
      // For comprehension bar adds, use parentQuestionId approach
      if (source === 'comprehensionBar' && afterQuestionId) {
        body.parentQuestionId = afterQuestionId;
      }
      
      if (type === 'mcq') {
        // mcq generic endpoint needs default options
        Object.assign(body, { partialMarking: false });
      }
      const res = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      if (!res.ok) {
        const err = await res.json().catch(()=>({}));
        alert(err.error || 'Failed to create questions');
        return;
      }
      // No reordering needed - questions are inserted in the correct position by the API
      // Refresh latest to capture new IDs
      const latest = await fetchSectionLatest();
      if (latest?.questions) {
        setLocalQuestions(latest.questions);
      }
      // Ensure parent also refreshes any dependent state
      onUpdate();
    } catch (e) {
      alert('Failed to create questions');
    }
  }
  const dropdownRef = useRef<HTMLDivElement>(null);

  const questions = localQuestions || [];

  // Sync local questions when parent section changes
  useEffect(() => {
    setLocalQuestions(section?.questions || []);
  }, [section?.id, section?.questions]);

  // Update reorderedQuestions when questions change
  useEffect(() => {
    setReorderedQuestions(questions);
  }, [questions]);

  // No client-side association; use question.parentQuestionId directly from backend

  // Debug effects removed

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsCreateDropdownOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const questionTypes = [
    { 
      name: 'Multiple Choice Questions',
      onClick: () => {
        setIsMCQModalOpen(true);
      }
    },
    { 
      name: 'True / False Questions',
      onClick: () => {
        setIsTrueFalseModalOpen(true);
      }
    },
    { 
      name: 'Comprehension Questions',
      onClick: () => {
        // Create paragraph immediately with default text and 0 questions
         fetch(`/api/admin/studio/tests/${examId}/sections/${section?.id}/questions/comprehension`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            paragraph: 'This is a dummy paragraph. Click options below to start adding questions here.',
            numberOfQuestions: '0',
            marksPerQuestion: '1'
          })
        }).then(async (res) => {
          if (res.ok) {
            const latest = await fetchSectionLatest();
            if (latest?.questions) setLocalQuestions(latest.questions);
            onUpdate();
          } else {
            const err = await res.json();
            alert(err.error || 'Failed to add comprehension');
          }
        }).catch(() => alert('Failed to add comprehension'));
      }
    },
    { 
      name: 'Fill in the Blanks Questions',
      onClick: () => {
        setIsFillBlanksModalOpen(true);
      }
    },
    { 
      name: 'Integer Type Questions',
      onClick: () => {
        setIsIntegerTypeModalOpen(true);
      }
    }
  ];

  const handleSelectQuestion = (questionId: string) => {
    const newSelected = new Set(selectedQuestions);
    if (newSelected.has(questionId)) {
      newSelected.delete(questionId);
    } else {
      newSelected.add(questionId);
    }
    setSelectedQuestions(newSelected);
  };

  const handleSelectAll = () => {
    if (selectedQuestions.size === questions.length) {
      setSelectedQuestions(new Set());
    } else {
      setSelectedQuestions(new Set(questions.map((q: any) => q.id)));
    }
  };

  const handleDeleteSelected = async () => {
    if (selectedQuestions.size === 0) return;
    
    if (confirm(`Are you sure you want to delete ${selectedQuestions.size} question(s)?`)) {
      try {
        // Delete each question
        const deletePromises = Array.from(selectedQuestions).map(questionId =>
          fetch(`/api/admin/studio/questions/${questionId}`, {
            method: 'DELETE',
          })
        );
        
        await Promise.all(deletePromises);
        setSelectedQuestions(new Set());
        onUpdate();
      } catch (error) {
      
        alert('Failed to delete questions');
      }
    }
  };

  const handleCopyQuestion = async (question: any) => {
    try {
      // Create a copy by creating a new question with the same data
      const response = await fetch(`/api/admin/studio/tests/${examId}/sections/${section.id}/questions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          numberOfQuestions: '1',
          marksPerQuestion: question.marks.toString(),
          questionText: question.questionText + ' (Copy)',
          optionA: question.optionA,
          optionB: question.optionB,
          optionC: question.optionC,
          optionD: question.optionD,
          correctOption: question.correctOption,
          explanation: question.explanation,
          difficulty: question.difficulty,
        }),
      });

      if (response.ok) {
        const latest = await fetchSectionLatest();
        if (latest?.questions) setLocalQuestions(latest.questions);
        onUpdate();
      } else {
        alert('Failed to copy question');
      }
    } catch (error) {
      
      alert('Failed to copy question');
    }
  };

  const handleDeleteQuestion = async (questionId: string) => {
    try {
      const response = await fetch(`/api/admin/studio/questions/${questionId}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        const latest = await fetchSectionLatest();
        if (latest?.questions) setLocalQuestions(latest.questions);
        onUpdate();
      } else {
        alert('Failed to delete question');
      }
    } catch (error) {
      
      alert('Failed to delete question');
    }
  };

  const handleDragStart = (index: number) => {
    const list = isReordering ? reorderedQuestions : questions;
    
    // If we're in comprehension reordering mode, allow dragging within that section
    if (comprehensionReordering) {
      const question = list[index];
      const isWithin = isWithinComprehensionSection(question.id, comprehensionReordering, list);
      if (!question || !isWithin) {
        return; // Only allow dragging within the comprehension section
      }
    } else {
      // Regular reordering: allow dragging only for questions before the first comprehension
      const firstParaIndex = list.findIndex((q:any) => q && typeof q.questionText === 'string' && q.questionText.startsWith('[PARA] '));
      if (firstParaIndex !== -1 && index >= firstParaIndex) return;
    }
    
    setDraggedIndex(index);
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    if (draggedIndex === null || draggedIndex === index) return;
    
    const list = isReordering ? reorderedQuestions : questions;
    
    
    
    // If we're in comprehension reordering mode, only allow reordering within that section
    if (comprehensionReordering) {
      const draggedQuestion = list[draggedIndex];
      const targetQuestion = list[index];
      
      const draggedWithin = isWithinComprehensionSection(draggedQuestion.id, comprehensionReordering, list);
      const targetWithin = isWithinComprehensionSection(targetQuestion.id, comprehensionReordering, list);
      
      
      
      if (!draggedQuestion || !targetQuestion || !draggedWithin || !targetWithin) {
        
        return; // Only allow reordering within the comprehension section
      }
    } else {
      // Regular reordering: prevent moving items at/after the first comprehension
      const firstParaIndex = list.findIndex((q:any) => q && typeof q.questionText === 'string' && q.questionText.startsWith('[PARA] '));
      if (firstParaIndex !== -1 && (index >= firstParaIndex || draggedIndex >= firstParaIndex)) return;
    }
    
    const newQuestions = [...reorderedQuestions];
    const draggedItem = newQuestions[draggedIndex];
    newQuestions.splice(draggedIndex, 1);
    newQuestions.splice(index, 0, draggedItem);

    setReorderedQuestions(newQuestions);
    setDraggedIndex(index);
  };

  const handleDragEnd = () => {
    setDraggedIndex(null);
  };

  const handleSaveReorder = async () => {
    try {
      const questionIds = reorderedQuestions.map(q => q.id);
      
      const response = await fetch(`/api/admin/studio/tests/${examId}/sections/${section.id}/questions/reorder`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ questionIds }),
      });

      if (response.ok) {
        setIsReordering(false);
        const latest = await fetchSectionLatest();
        if (latest?.questions) setLocalQuestions(latest.questions);
        onUpdate();
      } else {
        alert('Failed to reorder questions');
      }
    } catch (error) {
      console.error('Error reordering questions:', error);
      alert('Failed to reorder questions');
    }
  };

  const handleCancelReorder = () => {
    setIsReordering(false);
    setReorderedQuestions(questions);
    setComprehensionReordering(null);
  };

  // Handle comprehension section reordering
  const handleComprehensionReorder = (paraId: string) => {
    const section = getComprehensionSection(paraId, questions);
    setComprehensionReordering(paraId);
    setIsReordering(true);
    setReorderedQuestions(questions);
  };

  // Save comprehension section reordering
  const handleSaveComprehensionReorder = async () => {
    if (!comprehensionReordering) return;
    
    try {
      const comprehensionSection = getComprehensionSection(comprehensionReordering, reorderedQuestions);
      if (!comprehensionSection) {
        alert('Could not find comprehension section');
        return;
      }

      // Extract only the questions from this comprehension section
      const comprehensionQuestions = comprehensionSection.questions.map(q => q.id);
      
      
      
      const response = await fetch(`/api/admin/studio/tests/${examId}/sections/${section?.id}/questions/reorder`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ 
          questionIds: comprehensionQuestions,
          isComprehensionReorder: true,
          paragraphId: comprehensionReordering
        }),
      });

      if (response.ok) {
        setIsReordering(false);
        setComprehensionReordering(null);
        const latest = await fetchSectionLatest();
        if (latest?.questions) setLocalQuestions(latest.questions);
        onUpdate();
      } else {
        const errorData = await response.json().catch(() => ({}));
        
        alert(`Failed to reorder comprehension questions: ${errorData.error || response.statusText}`);
      }
    } catch (error) {
      alert('Failed to reorder comprehension questions');
    }
  };

  if (questions.length === 0) {
    return (
      <>
        <div className="text-center py-12">
          <div className="inline-block p-4 bg-gradient-to-br from-purple-100 to-blue-100 rounded-2xl mb-4 shadow-md">
            <svg className="w-12 h-12 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <h4 className="text-xl font-semibold bg-gradient-to-r from-purple-600 to-blue-600 bg-clip-text text-transparent mb-2">
            Let's add questions
          </h4>
          <p className="text-black mb-6">
            You can use the '<span className="font-semibold text-purple-600">Create Questions</span>' & '<span className="font-semibold text-purple-600">Import Questions</span>'<br />
            panel on left to add questions to a section
          </p>
          <div className="flex items-center justify-center gap-4">
            {/* Create Questions Dropdown */}
            <div className="relative" ref={dropdownRef}>
              <button 
                onClick={() => setIsCreateDropdownOpen(!isCreateDropdownOpen)}
                className="px-6 py-2.5 bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-lg hover:shadow-lg transition-all font-medium flex items-center gap-2"
              >
                Create Questions
                <svg 
                  className={`w-4 h-4 transition-transform ${isCreateDropdownOpen ? 'rotate-180' : ''}`}
                  fill="none" 
                  stroke="currentColor" 
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                </svg>
              </button>
              
              {/* Dropdown Menu */}
              {isCreateDropdownOpen && (
                <div className="absolute left-0 mt-2 w-80 bg-white border border-gray-200 rounded-lg shadow-xl z-50 overflow-hidden">
                  {questionTypes.map((type, index) => (
                    <button
                      key={index}
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setIsCreateDropdownOpen(false);
                        type.onClick();
                      }}
                      className="w-full text-left px-6 py-4 hover:bg-gradient-to-r hover:from-purple-50 hover:to-blue-50 transition-colors border-b border-gray-100 last:border-b-0"
                    >
                      <span className="text-base font-medium text-black hover:text-purple-600">
                        {type.name}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            
            <span className="text-gray-500 font-medium">OR</span>
            <button 
              onClick={() => setIsImportModalOpen(true)}
              className="px-6 py-2.5 border-2 border-purple-600 text-purple-600 rounded-lg hover:bg-purple-50 transition-all font-medium"
            >
              Import Questions
            </button>
          </div>
        </div>

        {/* MCQ Modal - must be rendered even when no questions */}
        <AddMCQModal
          isOpen={isMCQModalOpen}
          onClose={() => setIsMCQModalOpen(false)}
          examId={examId}
          sectionId={section?.id}
          onSuccess={() => {
            setIsMCQModalOpen(false);
            // Ensure new question appears before first comprehension (or end if none)
            moveLastNBeforeFirstParagraph(1);
          }}
        />

        {/* True/False Modal - must be rendered even when no questions */}
        <AddTrueFalseModal
          isOpen={isTrueFalseModalOpen}
          onClose={() => setIsTrueFalseModalOpen(false)}
          examId={examId}
          sectionId={section?.id}
          onSuccess={() => {
            setIsTrueFalseModalOpen(false);
            moveLastNBeforeFirstParagraph(1);
          }}
        />

        {/* Integer Type Modal - must be rendered even when no questions */}
        <AddIntegerTypeModal
          isOpen={isIntegerTypeModalOpen}
          onClose={() => setIsIntegerTypeModalOpen(false)}
          examId={examId}
          sectionId={section?.id}
          onSuccess={() => {
            setIsIntegerTypeModalOpen(false);
            moveLastNBeforeFirstParagraph(1);
          }}
        />

        {/* Fill in the Blanks Modal - must be rendered even when no questions */}
        <AddFillBlanksModal
          isOpen={isFillBlanksModalOpen}
          onClose={() => setIsFillBlanksModalOpen(false)}
          examId={examId}
          sectionId={section?.id}
          onSuccess={() => {
            setIsFillBlanksModalOpen(false);
            moveLastNBeforeFirstParagraph(1);
          }}
        />

        {/* Import Questions Modal - ensure available even in empty state */}
        <ImportQuestionsModal
          isOpen={isImportModalOpen}
          onClose={() => setIsImportModalOpen(false)}
          examId={examId}
          sectionId={section?.id}
          onSuccess={() => {
            setIsImportModalOpen(false);
            onUpdate();
          }}
        />

      </>
    );
  }

  return (
    <div className="space-y-4">
      {/* Debug indicator */}
      {isMCQModalOpen && (
        <div className="fixed top-4 right-4 bg-red-500 text-white px-4 py-2 rounded z-[10000]">
          MCQ Modal should be open!
        </div>
      )}
      
      {/* Action Buttons */}
      <div className="flex items-center justify-between pb-4 border-b border-gray-200">
        <div className="flex items-center gap-3">
          <button
            onClick={handleSelectAll}
            className="text-sm font-medium text-black hover:text-purple-600 transition-colors"
          >
            {selectedQuestions.size === questions.length ? 'Deselect All' : 'Select All'}
          </button>
          {selectedQuestions.size > 0 && (
            <>
              <span className="text-sm text-gray-500">|</span>
              <button
                onClick={handleDeleteSelected}
                className="flex items-center gap-2 px-4 py-2 bg-red-50 text-red-600 rounded-lg hover:bg-red-100 transition-colors text-sm font-medium"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
                Delete Multiple Questions
              </button>
            </>
          )}
        </div>
        <div className="flex items-center gap-3">
          {!isReordering ? (
            <>
              <button 
                onClick={() => setIsReordering(true)}
                className="flex items-center gap-2 px-4 py-2 border border-purple-300 text-purple-600 rounded-lg hover:bg-purple-50 transition-colors text-sm font-medium"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                Reorder All
              </button>
              <button className="flex items-center gap-2 px-4 py-2 border border-purple-300 text-purple-600 rounded-lg hover:bg-purple-50 transition-colors text-sm font-medium">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                </svg>
                Edit Details
              </button>
            </>
          ) : (
            <>
              <button 
                onClick={handleCancelReorder}
                className="flex items-center gap-2 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors text-sm font-medium"
              >
                Cancel
              </button>
              <button 
                onClick={comprehensionReordering ? handleSaveComprehensionReorder : handleSaveReorder}
                className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-lg hover:shadow-lg transition-all text-sm font-semibold"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                </svg>
                {comprehensionReordering ? 'Save Comprehension Order' : 'Save Order'}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Questions List */}
      {(() => {
        const list = isReordering ? reorderedQuestions : questions;
        // Safety check to ensure list exists and is an array
        if (!list || !Array.isArray(list)) {
          return null;
        }
        const firstParaIndex = list.findIndex((q:any) => q && typeof q.questionText === 'string' && q.questionText.startsWith('[PARA] '));
        const idToQuestionNumber: Record<string, number> = {} as any;
        for (const q of list) {
          idToQuestionNumber[q.id] = q.questionNumber;
        }
        // Build paragraph -> children map using explicit association only
        const paragraphChildren: Record<string, string[]> = {} as any;
        const childToParent: Record<string, string> = {} as any;
        for (const q of list) {
          const parentId = (q as any).parentQuestionId as string | null;
          if (parentId) {
            if (!paragraphChildren[parentId]) paragraphChildren[parentId] = [];
            paragraphChildren[parentId].push(q.id);
            childToParent[q.id] = parentId;
          } else {
            // Ensure paragraph keys exist for rendering boundaries later
            const isPara = q && typeof q.questionText === 'string' && q.questionText.startsWith('[PARA] ');
            if (isPara && !paragraphChildren[q.id]) paragraphChildren[q.id] = [];
          }
        }
        let activeParagraphId: string | null = null;
        return list.map((question: any, index: number) => {
          // Safety check to ensure question exists
          if (!question) {
            return null;
          }
        // Detect question type based on question text pattern since there's no type field in database
          const isIntegerType = question.optionB === '' && question.optionC === '' && question.optionD === '' && question.questionText.includes('integer type question');
          const isFillBlanks = question.optionB === '' && question.optionC === '' && question.optionD === '' && question.questionText.includes('fill in the blanks question');

        // Format options array from database fields
          const options = [
            question.optionA,
            question.optionB,
            question.optionC,
            question.optionD
          ].filter(opt => opt); // Filter out any null/undefined options

          const isParagraph = question && typeof question.questionText === 'string' && question.questionText.startsWith('[PARA] ');
          const parentParagraphId = isParagraph ? null : (childToParent[question.id] || null);
          const withinComprehension = !!parentParagraphId;

          // Compute comprehension range for heading (start-end) using [PARA] tag positions
          let compRange: { start?: number; end?: number } = {};
          if (isParagraph) {
            const currentParaIndex = list.findIndex((q: any) => q.id === question.id);
            let startQuestion = null;
            let endQuestion = null;
            
            if (currentParaIndex !== -1) {
              // Find the start of questions for this comprehension
              for (let i = currentParaIndex + 1; i < list.length; i++) {
                const q = list[i];
                if (q && typeof q.questionText === 'string' && q.questionText.startsWith('[PARA] ')) {
                  // Found next comprehension, stop here
                  endQuestion = i - 1;
                  break;
                }
                if (startQuestion === null) {
                  startQuestion = i;
                }
              }
              
              // If no next comprehension found, go to end of list
              if (endQuestion === null) {
                endQuestion = list.length - 1;
              }
              
              // Collect question numbers (not paragraphs)
              const questionNumbers = [];
              if (startQuestion !== null) {
                for (let i = startQuestion; i <= (endQuestion ?? list.length - 1); i++) {
                  const q = list[i];
                  if (q && !(typeof q.questionText === 'string' && q.questionText.startsWith('[PARA] '))) {
                    questionNumbers.push(q.questionNumber);
                  }
                }
              }
              
              if (questionNumbers.length > 0) {
                questionNumbers.sort((a, b) => a - b);
                compRange = { start: questionNumbers[0], end: questionNumbers[questionNumbers.length - 1] };
              }
            }
          }

          // Determine group tail using explicit association: last child in paragraphChildren list
          const childrenOfParent = parentParagraphId ? (paragraphChildren[parentParagraphId] || []) : [];
          const isGroupTail = withinComprehension && childrenOfParent.length > 0 && childrenOfParent[childrenOfParent.length - 1] === question.id;
          const isEmptyParagraph = isParagraph && (!paragraphChildren[question.id] || paragraphChildren[question.id].length === 0);

          return (
          <React.Fragment key={question.id}>
          {/* Top line before comprehension paragraph */}
          {isParagraph && (
            <div className="my-3 border-t border-blue-300/70" />
          )}
          <div
            draggable={(() => {
              const isDraggable = isReordering && (
                comprehensionReordering 
                  ? isWithinComprehensionSection(question.id, comprehensionReordering, list)
                  : (firstParaIndex === -1 || index < firstParaIndex)
              );
              
              return isDraggable;
            })()}
            onDragStart={() => handleDragStart(index)}
            onDragOver={(e) => handleDragOver(e, index)}
            onDragEnd={handleDragEnd}
            className={`border rounded-lg p-6 transition-all ${
              selectedQuestions.has(question.id) ? 'border-purple-400 bg-purple-50' : 'border-gray-200'
            } ${isReordering && (firstParaIndex === -1 || index < firstParaIndex) ? 'cursor-move hover:shadow-lg' : ''} ${draggedIndex === index ? 'opacity-50' : ''} ${isParagraph ? 'bg-white' : withinComprehension ? 'bg-white/60 border-l-4 border-l-blue-200' : 'bg-white'}`}
          >
            {/* Question Header */}
            <div className="flex items-start gap-4 mb-4">
              {isReordering ? (
                <div className="mt-1 cursor-move text-gray-400">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 8h16M4 16h16" />
                  </svg>
                </div>
              ) : (
                <input
                  type="checkbox"
                  checked={selectedQuestions.has(question.id)}
                  onChange={() => handleSelectQuestion(question.id)}
                  className="mt-1 w-5 h-5 text-purple-600 border-gray-300 rounded focus:ring-purple-500"
                />
              )}
              <div className="flex-1">
                <div className="flex items-start justify-between">
                  <div>
                    {isParagraph ? (
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          {(() => {
                            // Prefer explicit association
                            const childIds = paragraphChildren[question.id] || [];
                            let nums = childIds.map((id: string) => idToQuestionNumber[id]).filter(Boolean);

                            // If no explicit children, fall back to positional scan until next paragraph
                            if (nums.length === 0) {
                              const currentParaIndex = list.findIndex((q: any) => q.id === question.id);
                              if (currentParaIndex !== -1) {
                                let endIndex = list.length - 1;
                                for (let i = currentParaIndex + 1; i < list.length; i++) {
                                  const q = list[i];
                                  if (q && typeof q.questionText === 'string' && q.questionText.startsWith('[PARA] ')) {
                                    endIndex = i - 1;
                                    break;
                                  }
                                }
                                const collected: number[] = [];
                                for (let i = currentParaIndex + 1; i <= endIndex; i++) {
                                  const q = list[i];
                                  if (q && !(typeof q.questionText === 'string' && q.questionText.startsWith('[PARA] '))) {
                                    collected.push(q.questionNumber);
                                  }
                                }
                                nums = collected;
                              }
                            }

                            let label: string;
                            if (nums.length === 0) {
                              label = 'Questions (0-0)';
                            } else if (nums.length === 1) {
                              label = `Questions (${nums[0]})`;
                            } else {
                              nums.sort((a: number, b: number) => a - b);
                              label = `Questions (${nums[0]}-${nums[nums.length - 1]})`;
                            }
                            return (
                              <div className="text-base font-semibold text-black">{label}</div>
                            );
                          })()}
                          <span className="px-3 py-1 border border-blue-400 text-blue-700 rounded">Comprehension</span>
                        </div>
                        <div className="whitespace-pre-wrap text-black">{question.questionText.replace('[PARA] ', '')}</div>
                        <div className="mt-3 flex items-center gap-4">
                          <button
                            onClick={() => setParagraphToEdit({ id: question.id, questionText: question.questionText })}
                            className="text-sm text-black hover:text-purple-600"
                          >
                            Edit Paragraph
                          </button>
                          {/* Add Questions dropdown (for comprehension only) */}
                          <div className="relative">
                            <button
                              onClick={() => setOpenAddMenuFor(openAddMenuFor === question.id ? null : question.id)}
                              className="text-sm text-black hover:text-purple-600"
                            >
                              Add Questions
                            </button>
                            {openAddMenuFor === question.id && (
                              <div className="absolute left-0 mt-2 w-72 bg-white border border-gray-200 rounded-lg shadow-xl z-20 overflow-hidden">
                                <div className="p-3 grid grid-cols-2 gap-3">
                                    {[
                                     { key:'mcq', label:'Multiple Choice' },
                                     { key:'truefalse', label:'True / False' },
                                     { key:'fill', label:'Fill in the Blanks' },
                                     { key:'integer', label:'Integer Type' },
                                   ].map((item) => (
                                    <button
                                      key={item.key}
                                      type="button"
                                      onClick={async () => {
                                        setOpenAddMenuFor(null);
                                        if (item.key === 'mcq') {
                                          setMcqPopupFor(question.id);
                                          return;
                                        }
                                        if (item.key === 'truefalse') { setTfPopupFor(question.id); return; }
                                        if (item.key === 'fill') { setFillPopupFor(question.id); return; }
                                        if (item.key === 'integer') { setIntegerPopupFor(question.id); return; }
                                      }}
                                      className="px-3 py-2 border rounded hover:bg-purple-50 text-sm text-black"
                                    >
                                      {item.label}
                                    </button>
                                  ))}
                                </div>
                                <div className="px-4 py-2 text-xs text-gray-500 border-t">Questions added here will be attached to this comprehension only.</div>
                              </div>
                            )}
                          </div>
                          {/* Reorder questions within this comprehension */}
                          <button
                            onClick={() => handleComprehensionReorder(question.id)}
                            className="text-sm text-black hover:text-purple-600"
                          >
                            Reorder Questions
                          </button>
                          <button
                            onClick={async () => {
                              // Get comprehension section to show how many questions will be deleted
                              const comprehensionSection = getComprehensionSection(question.id, questions);
                              const questionCount = comprehensionSection?.questions.length || 0;
                              
                              const confirmMessage = questionCount > 0 
                                ? `Delete this paragraph block and all ${questionCount} associated questions? This action cannot be undone.`
                                : 'Delete this paragraph block?';
                              
                              if (!confirm(confirmMessage)) return;
                              
                              try {
                                // Use the cascade delete API endpoint
                                const response = await fetch(`/api/admin/studio/questions/${question.id}/delete-comprehension`, {
                                  method: 'DELETE'
                                });
                                
                                if (response.ok) {
                                  const result = await response.json();
                                  onUpdate();
                                } else {
                                  const errorData = await response.json().catch(() => ({}));
                                  alert(`Failed to delete comprehension: ${errorData.error || response.statusText}`);
                                }
                              } catch (error) {
                                alert('Failed to delete comprehension and associated questions');
                              }
                            }}
                            className="text-sm text-black hover:text-red-600"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    ) : (
                      (() => {
                        // Compute section-relative display number (exclude paragraphs)
                        let displayNum = 0;
                        for (let i = 0; i <= index; i++) {
                          const qi = list[i];
                          const isParaI = qi && typeof qi.questionText === 'string' && qi.questionText.startsWith('[PARA] ');
                          if (!isParaI) displayNum += 1;
                        }
                        return (
                          <div>
                            <h4 className="text-base font-medium text-black mb-2">
                              {(isReordering ? (index + 1) : displayNum)}. {question.questionText}
                            </h4>
                            {question.questionImage && (
                              <img 
                                src={question.questionImage} 
                                alt="Question" 
                                className="mt-2 max-w-full h-auto rounded-lg border"
                                style={{ maxHeight: '400px', objectFit: 'contain' }}
                              />
                            )}
                          </div>
                        );
                      })()
                    )}
                  </div>
                </div>

                {/* Options for MCQ / True-False OR Integer/Fill Blanks Answer */}
                {!isParagraph && (isIntegerType ? (
                  /* Integer type - show answer in a text box */
                  <div className="mt-4">
                    <input
                      type="text"
                      value={question.optionA}
                      readOnly
                      className="w-64 px-4 py-3 border border-gray-300 rounded-lg bg-gray-100 text-gray-700 font-medium"
                    />
                  </div>
                ) : isFillBlanks ? (
                  /* Fill in the Blanks - show answer in a text box */
                  <div className="mt-4">
                    <input
                      type="text"
                      value={question.optionA}
                      readOnly
                      className="w-64 px-4 py-3 border border-gray-300 rounded-lg bg-gray-100 text-gray-700 font-medium"
                    />
                  </div>
                ) : options.length > 0 && (
                  <div className="space-y-2 mt-4">
                    {options.map((option: string, optIndex: number) => {
                      const optionLetter = String.fromCharCode(65 + optIndex) as 'A' | 'B' | 'C' | 'D';
                      const optionImageKey = `option${optionLetter}Image` as keyof typeof question;
                      const optionImage = question[optionImageKey] as string | undefined;
                      
                      return (
                        <div key={optIndex} className="flex items-start gap-3">
                          <div
                            className={`w-6 h-6 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${
                              optionLetter === question.correctOption
                                ? 'border-green-500 bg-green-100'
                                : 'border-gray-300'
                            }`}
                          >
                            {optionLetter === question.correctOption && (
                              <svg className="w-4 h-4 text-green-600" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                              </svg>
                            )}
                          </div>
                          <div className="flex-1">
                            {option && option.trim() && (
                              <span className="text-black block">{option}</span>
                            )}
                            {optionImage && (
                              <img 
                                src={optionImage} 
                                alt={`Option ${optionLetter}`} 
                                className={`max-w-full h-auto rounded border object-contain ${option && option.trim() ? 'mt-2' : ''}`}
                                style={{ maxHeight: '250px' }}
                              />
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ))}

                {/* Marks Info */}
                {!isParagraph && (
                  <div className="mt-4 flex items-center gap-2">
                    <span className="inline-flex items-center px-3 py-1 bg-green-100 text-green-700 rounded-full text-sm font-medium">
                      + {question.marks}
                    </span>
                    {question.hasNegativeMarks && question.negativeMarks && (
                      <span className="inline-flex items-center px-3 py-1 bg-red-100 text-red-700 rounded-full text-sm font-medium">
                        - {question.negativeMarks}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>

          {/* Action Buttons */}
          {!isReordering && !isParagraph && (
            <div className="flex items-center gap-4 mt-4 pt-4 border-t border-gray-200">
              <button
                onClick={() => setEditingQuestion(question)}
                className="flex items-center gap-2 text-sm text-black hover:text-purple-600 transition-colors"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                </svg>
                Edit
              </button>
              <button
                onClick={() => handleCopyQuestion(question)}
                className="flex items-center gap-2 text-sm text-black hover:text-purple-600 transition-colors"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                </svg>
                Copy
              </button>
              <button
                onClick={() => handleDeleteQuestion(question.id)}
                className="flex items-center gap-2 text-sm text-black hover:text-red-600 transition-colors"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
                Delete
              </button>
              <button className="flex items-center gap-2 text-sm text-black hover:text-purple-600 transition-colors ml-auto">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                </svg>
                Edit Marks
              </button>
            </div>
          )}
          </div>
          {/* Bottom line after all associated questions of a comprehension */}
          {isGroupTail && (
            <div className="my-3 border-t border-blue-300/70" />
          )}
          {/* Bottom line for a paragraph with zero associated questions */}
          {isEmptyParagraph && (
            <div className="my-3 border-t border-blue-300/70" />
          )}
          </React.Fragment>
          );
        });
      })()}

      {/* Edit Question Modal */}
      {editingQuestion && (
        <EditQuestionModal
          question={editingQuestion}
          onClose={() => setEditingQuestion(null)}
          onSave={() => {
            setEditingQuestion(null);
            onUpdate();
          }}
        />
      )}

      {/* MCQ Modal */}
      <AddMCQModal
        isOpen={isMCQModalOpen}
        onClose={() => setIsMCQModalOpen(false)}
        examId={section?.mockTestId || ''}
        sectionId={section?.id}
        onSuccess={(count = 1) => {
          setIsMCQModalOpen(false);
          // No client-side move needed; server inserts at correct spot
        }}
      />

      {/* True/False Modal */}
      <AddTrueFalseModal
        isOpen={isTrueFalseModalOpen}
        onClose={() => setIsTrueFalseModalOpen(false)}
        examId={section?.mockTestId || ''}
        sectionId={section?.id}
        onSuccess={(count = 1) => {
          setIsTrueFalseModalOpen(false);
          // No client-side move needed; server inserts at correct spot
        }}
      />

      {/* Integer Type Modal */}
      <AddIntegerTypeModal
        isOpen={isIntegerTypeModalOpen}
        onClose={() => setIsIntegerTypeModalOpen(false)}
        examId={section?.mockTestId || ''}
        sectionId={section?.id}
        onSuccess={(count = 1) => {
          setIsIntegerTypeModalOpen(false);
          // No client-side move needed; server inserts at correct spot
        }}
      />

      {/* Fill in the Blanks Modal */}
      <AddFillBlanksModal
        isOpen={isFillBlanksModalOpen}
        onClose={() => setIsFillBlanksModalOpen(false)}
        examId={section?.mockTestId || ''}
        sectionId={section?.id}
        onSuccess={(count = 1) => {
          setIsFillBlanksModalOpen(false);
          // No client-side move needed; server inserts at correct spot
        }}
      />

      {/* Edit Paragraph Modal */}
      <EditParagraphModal
        isOpen={!!paragraphToEdit}
        onClose={() => setParagraphToEdit(null)}
        question={paragraphToEdit}
        onSaved={() => onUpdate()}
      />

      {/* MCQ Add Questions Modal - scoped to a comprehension */}
      <ComprehensionAddQuestionsModal
        isOpen={!!mcqPopupFor}
        onClose={() => setMcqPopupFor(null)}
        examId={examId}
        onCreate={async ({ count, marks }) => {
          if (!mcqPopupFor) return;
          const paragraphId = mcqPopupFor;
          await createQuestionsForType('mcq', count, marks, paragraphId, 'comprehensionBar');
          // Refresh UI
          const latest = await fetchSectionLatest();
          if (latest?.questions) setLocalQuestions(latest.questions);
          setMcqPopupFor(null);
          onUpdate();
        }}
        modalTitle="Add Multiple Choice Questions"
      />

      <ComprehensionAddQuestionsModal
        isOpen={!!tfPopupFor}
        onClose={() => setTfPopupFor(null)}
        examId={examId}
        onCreate={async ({ count, marks }) => {
          if (!tfPopupFor) return;
          const paragraphId = tfPopupFor;
          await createQuestionsForType('truefalse', count, marks, paragraphId, 'comprehensionBar');
          const latest = await fetchSectionLatest();
          if (latest?.questions) setLocalQuestions(latest.questions);
          setTfPopupFor(null);
          onUpdate();
        }}
        modalTitle="Add True/False Questions"
      />

      <ComprehensionAddQuestionsModal
        isOpen={!!fillPopupFor}
        onClose={() => setFillPopupFor(null)}
        examId={examId}
        onCreate={async ({ count, marks }) => {
          if (!fillPopupFor) return;
          const paragraphId = fillPopupFor;
          await createQuestionsForType('fill', count, marks, paragraphId, 'comprehensionBar');
          const latest = await fetchSectionLatest();
          if (latest?.questions) setLocalQuestions(latest.questions);
          setFillPopupFor(null);
          onUpdate();
        }}
        modalTitle="Add Fill in the Blanks Questions"
      />

      <ComprehensionAddQuestionsModal
        isOpen={!!integerPopupFor}
        onClose={() => setIntegerPopupFor(null)}
        examId={examId}
        onCreate={async ({ count, marks }) => {
          if (!integerPopupFor) return;
          const paragraphId = integerPopupFor;
          await createQuestionsForType('integer', count, marks, paragraphId, 'comprehensionBar');
          const latest = await fetchSectionLatest();
          if (latest?.questions) setLocalQuestions(latest.questions);
          setIntegerPopupFor(null);
          onUpdate();
        }}
        modalTitle="Add Integer Type Questions"
      />

      <ImportQuestionsModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        examId={section?.mockTestId || ''}
        sectionId={section?.id}
        onSuccess={() => {
          setIsImportModalOpen(false);
          onUpdate();
        }}
      />

    </div>
  );
}

