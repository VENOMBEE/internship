'use client';

import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import Header from '../components/Header';

interface BookmarkedTest {
  testId: string;
  testTitle: string;
  testType: 'mock' | 'exam';
  category: string;
  categorySlug?: string;
  examName?: string;
  examNameSlug?: string;
  year?: number;
  examPaperType?: string; // 'pyq', 'mock', 'live'
  testMode?: string; // 'full', 'sectional'
  duration?: number;
  bookmarkedCount: number;
  publicCode?: number;
}

interface CategorizedTests {
  category: string;
  tests: BookmarkedTest[];
}

export default function SavedQuestionsPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [tests, setTests] = useState<BookmarkedTest[]>([]);
  const [categorizedTests, setCategorizedTests] = useState<CategorizedTests[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (status === 'loading') return;
    if (!session) router.push('/auth/signin');
  }, [session, status, router]);

  useEffect(() => {
    if (session) {
      fetchBookmarkedTests();
    }
  }, [session]);

  const fetchBookmarkedTests = async () => {
    try {
      const response = await fetch('/api/bookmarks/library');
      if (response.ok) {
        const data = await response.json();
        setTests(data.tests || []);
        setCategorizedTests(data.categorizedTests || []);
      } else {
        console.error('Failed to fetch bookmarked tests');
      }
    } catch (error) {
      console.error('Error fetching bookmarked tests:', error);
    } finally {
      setLoading(false);
    }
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
            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-12 h-12 md:w-14 md:h-14 bg-gradient-to-br from-yellow-500 to-orange-600 rounded-xl flex items-center justify-center shadow-lg">
                    <svg className="w-6 h-6 md:w-7 md:h-7 text-white" fill="currentColor" viewBox="0 0 20 20">
                      <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                    </svg>
                  </div>
                  <div>
                    <h2 className="text-2xl md:text-3xl lg:text-4xl font-bold bg-gradient-to-r from-gray-900 to-gray-700 bg-clip-text text-transparent">
                      Saved Questions
                    </h2>
                    <p className="text-sm md:text-base text-gray-600 mt-1">Your bookmarked questions organized by test</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Tests List - Category Wise */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-200/50 p-6 md:p-8">
            {categorizedTests.length === 0 ? (
              <div className="text-center py-12">
                <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
                  </svg>
                </div>
                <h3 className="text-lg font-semibold text-gray-900 mb-2">No Bookmarked Questions</h3>
                <p className="text-gray-600 mb-6">Start bookmarking questions while taking tests to see them here.</p>
                <Link
                  href="/exam-categories"
                  className="inline-flex items-center px-6 py-3 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition-colors"
                >
                  Browse Tests
                </Link>
              </div>
            ) : (
              <div className="space-y-8">
                {categorizedTests.map((categoryGroup) => (
                  <div key={categoryGroup.category} className="space-y-4">
                    {/* Category Header */}
                    <div className="flex items-center gap-3 pb-2 border-b-2 border-gray-200">
                      <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-lg flex items-center justify-center">
                        <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                        </svg>
                      </div>
                      <h3 className="text-xl font-bold text-gray-900">{categoryGroup.category}</h3>
                      <span className="px-3 py-1 bg-gray-100 text-gray-700 rounded-full text-sm font-medium">
                        {categoryGroup.tests.length} {categoryGroup.tests.length === 1 ? 'test' : 'tests'}
                      </span>
                    </div>

                    {/* Tests in this category */}
                    <div className="space-y-3 pl-4">
                      {categoryGroup.tests.map((test) => {
                        // Build URL using publicCode if available, otherwise fallback to testId
                        const testIdentifier = test.publicCode || test.testId;
                        const url = `/saved-questions/${testIdentifier}${test.testType === 'mock' ? '?type=mock' : '?type=exam'}`;

                        return (
                          <Link
                            key={test.testId}
                            href={url}
                            className="block bg-gradient-to-r from-white to-gray-50 hover:from-blue-50 hover:to-indigo-50 rounded-xl border border-gray-200 hover:border-blue-300 p-5 transition-all duration-200 hover:shadow-md"
                          >
                            <div className="flex items-start justify-between">
                              <div className="flex-1">
                                <div className="flex items-center gap-3 mb-2 flex-wrap">
                                  <h4 className="text-lg font-semibold text-gray-900">{test.testTitle}</h4>
                                  <span className="px-2 py-1 bg-yellow-100 text-yellow-800 rounded-full text-xs font-semibold">
                                    {test.bookmarkedCount} {test.bookmarkedCount === 1 ? 'bookmark' : 'bookmarks'}
                                  </span>
                                </div>
                                <div className="flex items-center gap-2 text-sm text-gray-600 flex-wrap">
                                  {/* Exam Name */}
                                  {test.examName && (
                                    <span className="flex items-center gap-1">
                                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                      </svg>
                                      {test.examName}
                                    </span>
                                  )}
                                  {/* Year */}
                                  {test.year && (
                                    <span className="px-2 py-0.5 bg-gray-100 text-gray-700 rounded text-xs font-medium">
                                      {test.year}
                                    </span>
                                  )}
                                  {/* Exam Type Badge */}
                                  <span className={`px-2 py-0.5 rounded text-xs font-semibold ${test.examPaperType === 'pyq'
                                    ? 'bg-purple-100 text-purple-800'
                                    : test.examPaperType === 'live'
                                      ? 'bg-green-100 text-green-800'
                                      : 'bg-blue-100 text-blue-800'
                                    }`}>
                                    {test.examPaperType === 'pyq' ? 'PYQ' : test.examPaperType === 'live' ? 'Live' : 'Mock'}
                                  </span>
                                  {/* Test Mode Badge */}
                                  {test.testMode && (
                                    <span className={`px-2 py-0.5 rounded text-xs font-semibold ${test.testMode === 'sectional'
                                      ? 'bg-orange-100 text-orange-800'
                                      : 'bg-indigo-100 text-indigo-800'
                                      }`}>
                                      {test.testMode === 'sectional' ? 'Sectional' : 'Full'}
                                    </span>
                                  )}
                                  {/* Duration */}
                                  {test.duration && (
                                    <span className="text-xs text-gray-500">
                                      {test.duration} mins
                                    </span>
                                  )}
                                </div>
                              </div>
                              <svg className="w-5 h-5 text-gray-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                              </svg>
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

