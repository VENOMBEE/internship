'use client';

import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import Header from '../components/Header';
import TestInterfaceModal, { TestInterfaceType } from '../components/TestInterfaceModal';
// import AutoLogoutTest from '@/components/AutoLogoutTest';

interface TestAttempt {
  id: string;
  attemptNumber: number;
  examName: string;
  category: string;
  examType: string;
  marks: number;
  percentage: number;
  isCompleted: boolean;
  startTime: string;
  endTime: string;
  mockTestCode: number;
  mockTestId: string;
  mockTest?: {
    totalMarks: number;
  };
}

export default function DashboardPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [attempts, setAttempts] = useState<TestAttempt[]>([]);
  const [loading, setLoading] = useState(true);
  const [isPatternModalOpen, setIsPatternModalOpen] = useState(false);
  const [selectedMockTestCode, setSelectedMockTestCode] = useState<number | null>(null);

  const handlePatternSelect = (interfaceType: TestInterfaceType) => {
    if (!selectedMockTestCode) return;
    const interfaceParam = interfaceType === 'eduquity' ? '?interface=eduquity' : '';
    router.push(`/instructions/${selectedMockTestCode}${interfaceParam}`);
  };

  const openPatternModal = (mockTestCode: number) => {
    setSelectedMockTestCode(mockTestCode);
    setIsPatternModalOpen(true);
  };

  useEffect(() => {
    if (status === 'loading') return; // Still loading
    if (!session) router.push('/auth/signin'); // Not logged in
  }, [session, status, router]);

  useEffect(() => {
    if (session) {
      fetchAttempts();
    }
  }, [session]);

  const fetchAttempts = async () => {
    try {
      const response = await fetch('/api/user/attempts');
      if (response.ok) {
        const data = await response.json();
        // Filter out incomplete attempts and only show completed ones
        const completedAttempts = (data.attempts || []).filter((attempt: TestAttempt) => attempt.isCompleted);
        setAttempts(completedAttempts);
      } else {
        console.error('Failed to fetch attempts');
      }
    } catch (error) {
      console.error('Error fetching attempts:', error);
    } finally {
      setLoading(false);
    }
  };

  if (status === 'loading') {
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
    return null; // Will redirect
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-blue-50/30 to-indigo-50/20">
      {/* Header */}
      <Header isMobileMenuOpen={isMobileMenuOpen} setIsMobileMenuOpen={setIsMobileMenuOpen} />


      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-10">
        {/* Dashboard Content */}
        <div className="space-y-6 md:space-y-8">
          {/* Header */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-200/50 p-6 md:p-8">
            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-12 h-12 md:w-14 md:h-14 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl flex items-center justify-center shadow-lg">
                    <svg className="w-6 h-6 md:w-7 md:h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                    </svg>
                  </div>
                  <div>
                    <h2 className="text-2xl md:text-3xl lg:text-4xl font-bold bg-gradient-to-r from-gray-900 to-gray-700 bg-clip-text text-transparent">
                      My Progress
                    </h2>
                    <p className="text-sm md:text-base text-gray-600 mt-1">Track your progress and analyze your performance</p>
                  </div>
                </div>
              </div>
              <Link
                href="/exam-categories"
                className="inline-flex items-center justify-center px-6 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl hover:from-blue-700 hover:to-indigo-700 transition-all font-semibold text-sm md:text-base shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-200"
              >
                <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
                </svg>
                Take New Test
              </Link>
            </div>
          </div>

          {/* Header Ribbon - Column Headers */}
          {!loading && attempts.length > 0 && (
            <div className="bg-gradient-to-r from-blue-600 to-indigo-600 rounded-lg border border-blue-700/30 shadow-sm overflow-hidden">
              <div className="px-4 md:px-6 py-2.5 md:py-3">
                {/* Mobile Layout */}
                <div className="block md:hidden">
                  <div className="grid grid-cols-4 gap-2">
                    <div className="text-center text-[10px] font-medium text-white">Attempt No</div>
                    <div className="text-center text-[10px] font-medium text-white">Exam Name</div>
                    <div className="text-center text-[10px] font-medium text-white">Marks</div>
                    <div className="text-center text-[10px] font-medium text-white">Actions</div>
                  </div>
                </div>

                {/* Desktop Layout - Matches card layout exactly */}
                <div className="hidden md:flex items-center gap-6">
                  {/* Attempt No - matches attempt number badge */}
                  <div className="w-14 h-14 flex-shrink-0 flex items-center justify-center">
                    <div className="text-xs font-medium text-white">Attempt No</div>
                  </div>

                  {/* Exam Name (matches card's exam name section) */}
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-medium text-white">Exam Name</div>
                  </div>

                  {/* Center: Marks (matches card's center section exactly) */}
                  <div className="flex-1 text-center min-w-[200px]">
                    <div className="text-xs font-medium text-white">Marks</div>
                  </div>

                  {/* Right: Actions (matches card's right section - two buttons with gap-3) */}
                  <div className="flex items-center justify-end gap-3 flex-shrink-0" style={{ minWidth: '280px' }}>
                    <div className="text-xs font-medium text-white">Actions</div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Loading State */}
          {loading ? (
            <div className="bg-white rounded-2xl shadow-lg border border-gray-200/50 p-12 md:p-16 text-center">
              <div className="w-16 h-16 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-6"></div>
              <p className="text-gray-700 text-base md:text-lg font-medium">Loading your test attempts...</p>
            </div>
          ) : attempts.length === 0 ? (
            /* Empty State */
            <div className="bg-white rounded-2xl shadow-lg border border-gray-200/50 p-8 md:p-16 text-center overflow-hidden relative">
              <div className="absolute inset-0 bg-gradient-to-br from-blue-50/50 to-indigo-50/50"></div>
              <div className="relative z-10">
                <div className="w-20 h-20 md:w-24 md:h-24 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg">
                  <svg className="w-10 h-10 md:w-12 md:h-12 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                </div>
                <h3 className="text-xl md:text-2xl font-bold text-gray-900 mb-3">No Test Attempts Yet</h3>
                <p className="text-sm md:text-base text-gray-600 mb-8 max-w-md mx-auto leading-relaxed">Start your exam preparation journey by taking your first test and track your progress over time!</p>
                <Link
                  href="/exam-categories"
                  className="inline-flex items-center px-8 py-3.5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl hover:from-blue-700 hover:to-indigo-700 transition-all font-semibold text-sm md:text-base shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-200"
                >
                  <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                  Browse Exams
                </Link>
              </div>
            </div>
          ) : (
            /* Test Attempts Cards */
            <div className="space-y-4">
              {attempts.map((attempt) => (
                <div key={attempt.id} className="bg-white rounded-2xl shadow-md border border-gray-200/50 hover:shadow-xl hover:border-blue-200/50 transition-all duration-300 overflow-hidden group">
                  <div className="p-4 md:p-6">
                    {/* Mobile Layout */}
                    <div className="block md:hidden space-y-4">
                      {/* Top Section: Exam Info */}
                      <div className="flex items-start gap-3">
                        <div className="w-12 h-12 rounded-xl flex items-center justify-center text-base font-bold bg-gradient-to-br from-green-500 to-emerald-600 text-white shadow-lg flex-shrink-0">
                          {attempt.attemptNumber}
                        </div>
                        <div className="flex-1 min-w-0">
                          <h4 className="text-base font-semibold text-gray-900 mb-1 truncate">{attempt.examName}</h4>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs text-gray-600">{attempt.examType}</span>
                            <span className="inline-flex px-2 py-0.5 text-xs font-medium bg-blue-100 text-blue-800 rounded-full">
                              {attempt.category}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Marks Section */}
                      <div className="bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 rounded-xl p-4 border border-blue-200/50 shadow-sm">
                        <div className="flex items-center justify-between mb-3">
                          <span className="text-xs font-semibold text-gray-700 uppercase tracking-wide">Score</span>
                          <span className="text-xs text-gray-500 font-medium">{new Date(attempt.startTime).toLocaleDateString()}</span>
                        </div>
                        <div className="flex items-baseline gap-2">
                          <div className="text-3xl font-bold text-gray-900">{attempt.marks}</div>
                          <div className="text-base text-gray-500">/ {attempt.mockTest?.totalMarks || 'N/A'}</div>
                          <div className="ml-auto text-xl font-bold bg-gradient-to-r from-green-600 to-emerald-600 bg-clip-text text-transparent">{attempt.percentage.toFixed(1)}%</div>
                        </div>
                      </div>

                      {/* Action Buttons */}
                      <div className="flex gap-2">
                        <Link
                          href={`/test-results/${attempt.mockTestCode}?attempt=${attempt.attemptNumber}`}
                          className="flex-1 px-4 py-3 text-sm font-semibold bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl hover:from-blue-700 hover:to-indigo-700 transition-all text-center shadow-md hover:shadow-lg transform hover:scale-105 transition-all duration-200"
                        >
                          View Analysis
                        </Link>
                        <button
                          onClick={() => {
                            if (attempt.mockTestCode) {
                              openPatternModal(attempt.mockTestCode);
                            } else {
                              alert('Test code not available for re-attempt');
                            }
                          }}
                          className="flex-1 px-4 py-3 text-sm font-semibold bg-gradient-to-r from-green-600 to-emerald-600 text-white rounded-xl hover:from-green-700 hover:to-emerald-700 transition-all shadow-md hover:shadow-lg transform hover:scale-105 transition-all duration-200"
                        >
                          Re-attempt
                        </button>
                      </div>
                    </div>

                    {/* Desktop Layout */}
                    <div className="hidden md:flex items-center justify-between gap-6">
                      {/* Left: Exam Name */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-4">
                          <div className="w-14 h-14 rounded-xl flex items-center justify-center text-base font-bold bg-gradient-to-br from-green-500 to-emerald-600 text-white shadow-lg flex-shrink-0 group-hover:scale-110 transition-transform duration-300">
                            {attempt.attemptNumber}
                          </div>
                          <div className="min-w-0">
                            <h4 className="text-lg font-semibold text-gray-900 mb-1 truncate">{attempt.examName}</h4>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm text-gray-600">{attempt.examType}</span>
                              <span className="inline-flex px-2.5 py-1 text-xs font-medium bg-blue-100 text-blue-800 rounded-full">
                                {attempt.category}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Center: Marks */}
                      <div className="flex-1 text-center min-w-[200px]">
                        <div className="bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 rounded-xl p-5 border border-blue-200/50 shadow-sm">
                          <div className="text-4xl font-bold text-gray-900 mb-2">{attempt.marks} / {attempt.mockTest?.totalMarks || 'N/A'}</div>
                          <div className="text-2xl font-bold bg-gradient-to-r from-green-600 to-emerald-600 bg-clip-text text-transparent mb-3">{attempt.percentage.toFixed(1)}%</div>
                          <div className="text-xs text-gray-500 font-medium">
                            {new Date(attempt.startTime).toLocaleDateString('en-US', {
                              year: 'numeric',
                              month: 'short',
                              day: 'numeric'
                            })}
                          </div>
                        </div>
                      </div>

                      {/* Right: Action Buttons */}
                      <div className="flex items-center gap-3 flex-shrink-0">
                        <Link
                          href={`/test-results/${attempt.mockTestCode}?attempt=${attempt.attemptNumber}`}
                          className="px-6 py-3 text-sm font-semibold bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl hover:from-blue-700 hover:to-indigo-700 transition-all shadow-md hover:shadow-lg transform hover:scale-105 transition-all duration-200"
                        >
                          View Analysis
                        </Link>
                        <button
                          onClick={() => {
                            if (attempt.mockTestCode) {
                              openPatternModal(attempt.mockTestCode);
                            } else {
                              alert('Test code not available for re-attempt');
                            }
                          }}
                          className="px-6 py-3 text-sm font-semibold bg-gradient-to-r from-green-600 to-emerald-600 text-white rounded-xl hover:from-green-700 hover:to-emerald-700 transition-all shadow-md hover:shadow-lg transform hover:scale-105 transition-all duration-200"
                        >
                          Re-attempt
                        </button>
                      </div>
                    </div>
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

      {/* Auto-Logout test widget removed per requirements */}
    </div>
  );
} 