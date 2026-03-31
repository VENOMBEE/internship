'use client';

import { useState, useEffect } from 'react';

interface Question {
  id: string;
  questionNumber: number;
  questionText: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctOption: string;
  explanation?: string;
  marks: number;
  subject?: string;
  difficulty?: string;
  sectionId?: string;
}

interface MockTest {
  id: string;
  publicCode?: number;
  title: string;
  category: string;
  examName?: string;
  duration: number;
  totalMarks: number;
  questionsCount: number;
  isFree: boolean;
  isActive: boolean;
  folderName?: string;
  createdAt: string;
}

interface QuestionSelectionProps {
  test: MockTest;
  examId: string;
  sectionId?: string;
  onBack: () => void;
  onSuccess: () => void;
  onClose: () => void;
}

export default function QuestionSelection({ 
  test, 
  examId, 
  sectionId, 
  onBack, 
  onSuccess, 
  onClose 
}: QuestionSelectionProps) {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [selectedQuestions, setSelectedQuestions] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'mcq' | 'comprehension'>('all');

  useEffect(() => {
    if (test?.id) {
      fetchQuestions();
    }
  }, [test?.id]);

  const fetchQuestions = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/admin/studio/tests/${(test as any).publicCode || test.id}/questions`);
      if (response.ok) {
        const data = await response.json();
        setQuestions(data.questions || []);
      } else {
        setError('Failed to fetch questions');
      }
    } catch (err) {
      setError('Failed to fetch questions');
    } finally {
      setIsLoading(false);
    }
  };

  const handleQuestionSelect = (questionId: string) => {
    const newSelected = new Set(selectedQuestions);
    if (newSelected.has(questionId)) {
      newSelected.delete(questionId);
    } else {
      newSelected.add(questionId);
    }
    setSelectedQuestions(newSelected);
  };

  const handleSelectAll = () => {
    if (selectedQuestions.size === filteredQuestions.length) {
      setSelectedQuestions(new Set());
    } else {
      setSelectedQuestions(new Set(filteredQuestions.map(q => q.id)));
    }
  };

  const handleImport = async () => {
    if (selectedQuestions.size === 0) {
      alert('Please select at least one question to import');
      return;
    }

    if (!sectionId) {
      alert('Please select a section first');
      return;
    }

    setIsImporting(true);
    setError(null);

    try {
      const selectedQuestionsData = questions.filter(q => selectedQuestions.has(q.id));
      
      const response = await fetch(`/api/admin/studio/tests/${examId}/sections/${sectionId}/questions/import`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          questions: selectedQuestionsData,
          sourceTestId: test.id
        })
      });

      if (response.ok) {
        // Success: silently close and refresh via onSuccess
        await response.json();
        onSuccess();
      } else {
        const errorData = await response.json();
        setError(errorData.error || 'Failed to import questions');
      }
    } catch (err) {
      setError('Failed to import questions');
    } finally {
      setIsImporting(false);
    }
  };

  const filteredQuestions = questions.filter(question => {
    const matchesSearch = question.questionText.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesFilter = filterType === 'all' || 
      (filterType === 'mcq' && !question.questionText.startsWith('[PARA]')) ||
      (filterType === 'comprehension' && question.questionText.startsWith('[PARA]'));
    return matchesSearch && matchesFilter;
  });

  const isComprehensionQuestion = (question: Question) => {
    return question.questionText.startsWith('[PARA]');
  };

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="p-6 border-b border-gray-200">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-lg font-semibold text-black">{test.title}</h3>
            <p className="text-sm text-gray-600">
              {questions.length} questions available • {selectedQuestions.size} selected
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={onBack}
              className="px-4 py-2 text-purple-700 border border-purple-300 rounded-lg hover:bg-purple-50 transition-colors"
            >
              Back
            </button>
            <button
              onClick={handleImport}
              disabled={selectedQuestions.size === 0 || isImporting}
              className="px-6 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {isImporting ? 'Importing...' : `Import ${selectedQuestions.size} Question${selectedQuestions.size !== 1 ? 's' : ''}`}
            </button>
          </div>
        </div>

        {/* Search and Filter */}
        <div className="flex items-center gap-4">
          <div className="flex-1">
            <input
              type="text"
              placeholder="Search questions..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-600 focus:border-transparent"
            />
          </div>
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value as any)}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-600 focus:border-transparent"
          >
            <option value="all">All Questions</option>
            <option value="mcq">MCQ Questions</option>
            <option value="comprehension">Comprehension</option>
          </select>
          <button
            onClick={handleSelectAll}
            className="px-4 py-2 text-purple-700 border border-purple-300 rounded-lg hover:bg-purple-50 transition-colors"
          >
            {selectedQuestions.size === filteredQuestions.length ? 'Deselect All' : 'Select All'}
          </button>
        </div>
      </div>

      {/* Error Message */}
      {error && (
        <div className="p-4 bg-red-50 border-l-4 border-red-400">
          <div className="flex">
            <div className="ml-3">
              <p className="text-sm text-red-700">{error}</p>
            </div>
          </div>
        </div>
      )}

      {/* Questions List */}
      <div className="flex-1 overflow-y-auto p-6">
        {isLoading ? (
          <div className="flex items-center justify-center h-64">
            <div className="text-center">
              <div className="w-8 h-8 border-4 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
              <p className="text-gray-600">Loading questions...</p>
            </div>
          </div>
        ) : filteredQuestions.length === 0 ? (
          <div className="flex items-center justify-center h-64">
            <div className="text-center">
              <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <p className="text-gray-600">No questions found</p>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredQuestions.map((question) => (
              <div
                key={question.id}
                className={`p-4 border rounded-lg transition-all cursor-pointer ${
                  selectedQuestions.has(question.id)
                    ? 'border-green-300 bg-green-50'
                    : 'border-gray-200 hover:border-gray-300'
                }`}
                onClick={() => handleQuestionSelect(question.id)}
              >
                <div className="flex items-start gap-4">
                  {/* Checkbox */}
                  <div className="flex-shrink-0 mt-1">
                    <input
                      type="checkbox"
                      checked={selectedQuestions.has(question.id)}
                      onChange={() => handleQuestionSelect(question.id)}
                      className="w-4 h-4 text-purple-600 border-gray-300 rounded focus:ring-purple-600"
                    />
                  </div>

                  {/* Question Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-sm font-medium text-purple-700">
                        Q{question.questionNumber}
                      </span>
                      <span className="text-xs px-2 py-1 bg-purple-100 text-purple-700 rounded">
                        {question.marks} mark{question.marks !== 1 ? 's' : ''}
                      </span>
                      {isComprehensionQuestion(question) && (
                        <span className="text-xs px-2 py-1 bg-purple-50 text-purple-700 rounded">
                          Comprehension
                        </span>
                      )}
                      {/* difficulty hidden */}
                    </div>

                    <div className="text-sm text-gray-800 mb-3">
                      {isComprehensionQuestion(question) ? (
                        <div>
                          <p className="font-medium text-blue-600 mb-2">Comprehension Paragraph:</p>
                          <p className="text-gray-700">{question.questionText.replace('[PARA] ', '')}</p>
                        </div>
                      ) : (
                        <p>{question.questionText}</p>
                      )}
                    </div>

                    {!isComprehensionQuestion(question) && (
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div className="flex items-center gap-2">
                          <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium ${
                            question.correctOption === 'A' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-600'
                          }`}>
                            A
                          </span>
                          <span className="text-gray-600">{question.optionA}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium ${
                            question.correctOption === 'B' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-600'
                          }`}>
                            B
                          </span>
                          <span className="text-gray-600">{question.optionB}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium ${
                            question.correctOption === 'C' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-600'
                          }`}>
                            C
                          </span>
                          <span className="text-gray-600">{question.optionC}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium ${
                            question.correctOption === 'D' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-600'
                          }`}>
                            D
                          </span>
                          <span className="text-gray-600">{question.optionD}</span>
                        </div>
                      </div>
                    )}

                    {question.explanation && (
                      <div className="mt-3 p-2 bg-gray-50 rounded text-xs">
                        <span className="font-medium text-gray-600">Explanation: </span>
                        <span className="text-gray-700">{question.explanation}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
