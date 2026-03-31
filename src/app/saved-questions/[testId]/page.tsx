'use client';

import { useSession } from 'next-auth/react';
import { useRouter, useParams, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import Header from '../../components/Header';
import TestInterfaceModal, { TestInterfaceType } from '../../components/TestInterfaceModal';
import { getQuestionText, getOptionText, getExplanation, type Language } from '@/lib/language-utils';

interface BookmarkedQuestion {
  id: string;
  questionNumber: number;
  displayNumber?: number;
  questionText: string;
  questionImage?: string;
  optionA: string;
  optionAImage?: string;
  optionB: string;
  optionBImage?: string;
  optionC: string;
  optionCImage?: string;
  optionD: string;
  optionDImage?: string;
  correctOption: string;
  explanation?: string;
  marks: number;
  sectionId?: string;
  section?: {
    name: string;
  };
}

interface TestInfo {
  id: string;
  title: string;
  category: string;
  categorySlug?: string;
  examName?: string;
  examNameSlug?: string;
  year?: number;
  examType?: string; // 'pyq', 'mock', 'live'
  testMode?: string; // 'full', 'sectional'
  duration?: number;
  publicCode?: number;
  testType: 'mock' | 'exam';
}

export default function BookmarkedQuestionsPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();
  const testId = params.testId as string;
  const testType = searchParams.get('type') || 'mock';

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [questions, setQuestions] = useState<BookmarkedQuestion[]>([]);
  const [language, setLanguage] = useState<Language>('en');
  const [sectionGroups, setSectionGroups] = useState<Array<{
    sectionId: string | null;
    sectionName: string;
    questions: BookmarkedQuestion[];
  }>>([]);
  const [testInfo, setTestInfo] = useState<TestInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [bookmarkedIds, setBookmarkedIds] = useState<Set<string>>(new Set());
  const [isPatternModalOpen, setIsPatternModalOpen] = useState(false);

  useEffect(() => {
    if (status === 'loading') return;
    if (!session) router.push('/auth/signin');
  }, [session, status, router]);

  useEffect(() => {
    if (session && testId) {
      fetchBookmarkedQuestions();
      fetchBookmarkStatus();
    }
  }, [session, testId, testType]);

  const fetchBookmarkedQuestions = async () => {
    try {
      const response = await fetch(`/api/bookmarks/test/${testId}?type=${testType}`);
      if (response.ok) {
        const data = await response.json();
        setQuestions(data.questions || []);
        setSectionGroups(data.sectionGroups || []);
        setTestInfo(data.testInfo || null);
      } else {
        console.error('Failed to fetch bookmarked questions');
      }
    } catch (error) {
      console.error('Error fetching bookmarked questions:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchBookmarkStatus = async () => {
    try {
      const response = await fetch('/api/bookmarks');
      if (response.ok) {
        const data = await response.json();
        setBookmarkedIds(new Set(data.questionIds || []));
      }
    } catch (error) {
      console.error('Error fetching bookmark status:', error);
    }
  };

  const handleToggleBookmark = async (questionId: string) => {
    const isBookmarked = bookmarkedIds.has(questionId);

    try {
      if (isBookmarked) {
        const response = await fetch(`/api/bookmarks?questionId=${questionId}`, {
          method: 'DELETE'
        });
        if (response.ok) {
          setBookmarkedIds(prev => {
            const newSet = new Set(prev);
            newSet.delete(questionId);
            return newSet;
          });
          // Remove from questions list
          setQuestions(prev => prev.filter(q => q.id !== questionId));
        }
      } else {
        const response = await fetch('/api/bookmarks', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ questionId })
        });
        if (response.ok) {
          setBookmarkedIds(prev => new Set(prev).add(questionId));
        }
      }
    } catch (error) {
      console.error('Error toggling bookmark:', error);
    }
  };

  const handlePatternSelect = (interfaceType: TestInterfaceType) => {
    if (!testInfo) return;
    const identifier = testInfo.publicCode || testInfo.id;
    const interfaceParam = interfaceType === 'eduquity' ? '?interface=eduquity' : '';
    router.push(`/instructions/${identifier}${interfaceParam}`);
  };

  if (status === 'loading' || loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  if (!session) {
    return null;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-blue-50/30 to-indigo-50/20">
      <Header isMobileMenuOpen={isMobileMenuOpen} setIsMobileMenuOpen={setIsMobileMenuOpen} />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-10">
        <div className="space-y-6 md:space-y-8">
          {/* Header */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-200/50 p-6 md:p-8">
            <div className="flex items-start gap-4 mb-4">
              <Link
                href="/saved-questions"
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors mt-1"
              >
                <svg className="w-6 h-6 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
              </Link>
              <div className="flex-1">
                <h2 className="text-2xl md:text-3xl font-bold text-gray-900">{testInfo?.title || 'Bookmarked Questions'}</h2>
                {testInfo && (
                  <div className="flex flex-wrap items-center gap-2 mt-3">
                    {/* Category */}
                    <span className="text-sm text-gray-600">{testInfo.category}</span>
                    {/* Exam Name */}
                    {testInfo.examName && (
                      <>
                        <span className="text-gray-400">•</span>
                        <span className="text-sm text-gray-600">{testInfo.examName}</span>
                      </>
                    )}
                    {/* Year */}
                    {testInfo.year && (
                      <>
                        <span className="text-gray-400">•</span>
                        <span className="px-2 py-1 bg-gray-100 text-gray-700 rounded text-xs font-medium">
                          {testInfo.year}
                        </span>
                      </>
                    )}
                    {/* Exam Type Badge */}
                    <span className={`px-2 py-1 rounded text-xs font-semibold ${testInfo.examType === 'pyq'
                      ? 'bg-purple-100 text-purple-800'
                      : testInfo.examType === 'live'
                        ? 'bg-green-100 text-green-800'
                        : 'bg-blue-100 text-blue-800'
                      }`}>
                      {testInfo.examType === 'pyq' ? 'PYQ' : testInfo.examType === 'live' ? 'Live Test' : 'Mock Test'}
                    </span>
                    {/* Test Mode Badge */}
                    {testInfo.testMode && (
                      <span className={`px-2 py-1 rounded text-xs font-semibold ${testInfo.testMode === 'sectional'
                        ? 'bg-orange-100 text-orange-800'
                        : 'bg-indigo-100 text-indigo-800'
                        }`}>
                        {testInfo.testMode === 'sectional' ? 'Sectional' : 'Full'}
                      </span>
                    )}
                    {/* Duration */}
                    {testInfo.duration && (
                      <span className="text-xs text-gray-500">
                        {testInfo.duration} mins
                      </span>
                    )}
                  </div>
                )}
              </div>
              {/* Reattempt Button */}
              {testInfo && (
                <button
                  onClick={() => setIsPatternModalOpen(true)}
                  className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition-colors shadow-sm"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                  <span className="hidden sm:inline">Reattempt</span>
                </button>
              )}
            </div>
            <div className="flex items-center justify-between flex-wrap gap-4">
              <div className="flex items-center gap-2 text-sm text-gray-600">
                <svg className="w-5 h-5 text-yellow-500" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                </svg>
                <span className="font-semibold">{questions.length} {questions.length === 1 ? 'Bookmarked Question' : 'Bookmarked Questions'}</span>
              </div>
              {/* Language Dropdown */}
              <div className="flex items-center gap-2">
                <label className="text-sm text-gray-600">Language:</label>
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

          {/* Questions List - Section Wise */}
          {sectionGroups.length === 0 ? (
            <div className="bg-white rounded-2xl shadow-sm border border-gray-200/50 p-12 text-center">
              <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
                </svg>
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">No Bookmarked Questions</h3>
              <p className="text-gray-600">This test has no bookmarked questions.</p>
            </div>
          ) : (
            <div className="space-y-8">
              {sectionGroups.map((sectionGroup) => (
                <div key={sectionGroup.sectionId || 'no-section'} className="space-y-4">
                  {/* Section Header */}
                  <div className="flex items-center gap-3 pb-2 border-b-2 border-gray-200">
                    <div className="w-10 h-10 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-lg flex items-center justify-center">
                      <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                      </svg>
                    </div>
                    <h3 className="text-xl font-bold text-gray-900">{sectionGroup.sectionName}</h3>
                    <span className="px-3 py-1 bg-indigo-100 text-indigo-800 rounded-full text-sm font-medium">
                      {sectionGroup.questions.length} {sectionGroup.questions.length === 1 ? 'question' : 'questions'}
                    </span>
                  </div>

                  {/* Questions in this section */}
                  <div className="space-y-6 pl-4">
                    {sectionGroup.questions.map((question) => {
                      const isBookmarked = bookmarkedIds.has(question.id);
                      const correctOption = question.correctOption?.toUpperCase();

                      return (
                        <div
                          key={question.id}
                          className="bg-white rounded-2xl shadow-sm border border-gray-200/50 p-6 md:p-8"
                        >
                          <div className="flex items-start justify-between mb-4">
                            <div className="flex items-center gap-3">
                              <span className="px-3 py-1 bg-blue-100 text-blue-800 rounded-lg text-sm font-semibold">
                                Question {question.displayNumber || question.questionNumber}
                              </span>
                              <span className="px-2 py-1 bg-green-100 text-green-800 rounded text-xs font-semibold">
                                +{question.marks} marks
                              </span>
                            </div>
                            <button
                              onClick={() => handleToggleBookmark(question.id)}
                              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                              aria-label={isBookmarked ? 'Remove bookmark' : 'Add bookmark'}
                            >
                              {isBookmarked ? (
                                <svg className="w-6 h-6 text-yellow-500" fill="currentColor" viewBox="0 0 20 20">
                                  <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                                </svg>
                              ) : (
                                <svg className="w-6 h-6 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
                                </svg>
                              )}
                            </button>
                          </div>

                          <div className="prose max-w-none mb-6">
                            <p className="text-gray-900 text-base leading-relaxed whitespace-pre-wrap">
                              {getQuestionText(question, language)}
                            </p>
                            {question.questionImage && (
                              <img
                                src={question.questionImage}
                                alt="Question"
                                className="mt-4 max-w-full h-auto rounded-lg"
                              />
                            )}
                          </div>

                          <div className="space-y-3 mb-6">
                            {['A', 'B', 'C', 'D'].map((option) => {
                              const optionImageKey = `${option}Image` as 'optionAImage' | 'optionBImage' | 'optionCImage' | 'optionDImage';
                              const isCorrect = correctOption === option;
                              const optionText = getOptionText(question, option as 'A' | 'B' | 'C' | 'D', language);
                              const optionImage = question[optionImageKey];

                              return (
                                <div
                                  key={option}
                                  className={`p-4 rounded-lg border-2 ${isCorrect
                                    ? 'bg-green-50 border-green-500'
                                    : 'bg-gray-50 border-gray-200'
                                    }`}
                                >
                                  <div className="flex items-start gap-3">
                                    <span
                                      className={`px-2 py-1 rounded text-sm font-semibold ${isCorrect
                                        ? 'bg-green-500 text-white'
                                        : 'bg-gray-200 text-gray-700'
                                        }`}
                                    >
                                      {option}
                                    </span>
                                    <div className="flex-1">
                                      <p className="text-gray-900">{optionText}</p>
                                      {optionImage && (
                                        <img
                                          src={optionImage}
                                          alt={`Option ${option}`}
                                          className="mt-2 max-w-full h-auto rounded"
                                        />
                                      )}
                                    </div>
                                    {isCorrect && (
                                      <svg className="w-5 h-5 text-green-600 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                                      </svg>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          {getExplanation(question, language) && (
                            <div className="mt-6 p-4 bg-blue-50 rounded-lg border border-blue-200">
                              <h4 className="font-semibold text-blue-900 mb-2">Explanation</h4>
                              <p className="text-blue-800 whitespace-pre-wrap">{getExplanation(question, language)}</p>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Pattern Selection Modal */}
      <TestInterfaceModal
        isOpen={isPatternModalOpen}
        onClose={() => setIsPatternModalOpen(false)}
        onSelect={handlePatternSelect}
      />
    </div>
  );
}

