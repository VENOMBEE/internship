'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import Header from '../../../components/Header';
import UpgradeModal from '../../../components/UpgradeModal';
import PremiumPurchaseModal from '../../../components/PremiumPurchaseModal';
import TestInterfaceModal from '../../../components/TestInterfaceModal';
import { usePremiumAccess } from '../../../hooks/usePremiumAccess';
import type { TestInterfaceType } from '../../../components/TestInterfaceModal';
import { ChevronDown } from 'lucide-react';

type SortOption =
  | 'alphabetical'
  | 'recent'
  | 'popular'
  | 'duration-asc'
  | 'duration-desc'
  | 'marks-asc'
  | 'marks-desc'
  | 'free-first';

interface MockTest {
  id: string;
  title: string;
  slug: string;
  description?: string;
  examUrl: string;
  isFree: boolean;
  duration?: number;
  totalMarks?: number;
  testMode?: 'full' | 'sectional';
}

export default function ExamNameMockTestsPage() {
  const params = useParams();
  const router = useRouter();
  const { data: session } = useSession();
  const category = params.category as string;
  const examName = params.examName as string;

  const [tests, setTests] = useState<MockTest[]>([]);
  const [filteredTests, setFilteredTests] = useState<MockTest[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>('alphabetical');
  const [showFreeOnly, setShowFreeOnly] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [testMode, setTestMode] = useState<'full' | 'sectional'>('full'); // Default to full
  const [categoryName, setCategoryName] = useState<string>('');
  const [examDisplayName, setExamDisplayName] = useState<string>('');
  const [categoryShowDialog, setCategoryShowDialog] = useState<boolean>(true);
  const [showInterfaceModal, setShowInterfaceModal] = useState(false);
  const [selectedTest, setSelectedTest] = useState<MockTest | null>(null);
  const [selectedInterface, setSelectedInterface] = useState<TestInterfaceType>('tcs');

  const {
    checkPremiumAccess,
    handlePremiumAction,
    showUpgradeModal,
    showPremiumModal,
    closeUpgradeModal,
    handleUpgradeToPremium,
    closePremiumModal
  } = usePremiumAccess();

  useEffect(() => {
    fetchData();
  }, [category, examName]);

  useEffect(() => {
    applyFiltersAndSort();
  }, [tests, sortBy, showFreeOnly, searchTerm, testMode]);

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const res = await fetch(`/api/mock-tests/${category}/${examName}/tests`);
      if (res.ok) {
        const data = await res.json();
        setTests(data.tests || []);
        setCategoryName(data.category?.name || category);
        setExamDisplayName(data.examName?.name || examName);
        setCategoryShowDialog(data.category?.showDialog ?? true);
      }
    } catch (e) {
      console.error('Error fetching mock tests by exam name:', e);
    } finally {
      setIsLoading(false);
    }
  };

  const applyFiltersAndSort = () => {
    let filtered = [...tests];

    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter((t) => t.title.toLowerCase().includes(term) || t.description?.toLowerCase().includes(term));
    }

    if (showFreeOnly) {
      filtered = filtered.filter((t) => t.isFree);
    }

    // Apply test mode filter - filter by selected mode
    filtered = filtered.filter((t) => {
      const mode = (t.testMode || 'full').toLowerCase();
      return mode === testMode;
    });

    filtered.sort((a, b) => {
      switch (sortBy) {
        case 'alphabetical':
          return a.title.localeCompare(b.title);
        case 'popular':
          if (a.isFree !== b.isFree) return b.isFree ? 1 : -1;
          return a.title.localeCompare(b.title);
        case 'duration-asc':
          return (a.duration || 0) - (b.duration || 0);
        case 'duration-desc':
          return (b.duration || 0) - (a.duration || 0);
        case 'marks-asc':
          return (a.totalMarks || 0) - (b.totalMarks || 0);
        case 'marks-desc':
          return (b.totalMarks || 0) - (a.totalMarks || 0);
        case 'free-first':
          if (a.isFree !== b.isFree) return b.isFree ? 1 : -1;
          return a.title.localeCompare(b.title);
        default:
          return 0;
      }
    });

    setFilteredTests(filtered);
  };

  const handleTestAccess = (test: MockTest) => {
    handlePremiumAction(test.isFree, () => {
      setSelectedTest(test);
      // Check if category has showDialog enabled
      if (categoryShowDialog) {
        setShowInterfaceModal(true);
      } else {
        // Skip dialog and go directly to TCS interface
        handleInterfaceSelection('tcs');
      }
    });
  };

  const handleInterfaceSelection = (interfaceType: TestInterfaceType) => {
    setSelectedInterface(interfaceType);
    setShowInterfaceModal(false);

    const test = selectedTest;
    if (test) {
      // If internal test link like /test/12345 → route via instructions page
      const internalMatch = test.examUrl.match(/^\/test\/(\d{3,})$/)
      if (internalMatch) {
        // Only pass interface parameter if Eduquity is explicitly selected
        // Default to TCS by not passing the parameter
        const instructionsUrl = interfaceType === 'eduquity'
          ? `/instructions/${internalMatch[1]}?interface=${interfaceType}`
          : `/instructions/${internalMatch[1]}`;
        window.open(instructionsUrl, '_blank')
        setSelectedTest(null);
        return
      }
      // For external URLs, we can't control the interface, so just open normally
      window.open(test.examUrl, '_blank', 'noopener,noreferrer')
      setSelectedTest(null);
    }
  };

  const canUserAccess = (isFree: boolean) => checkPremiumAccess(isFree);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-3 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600">Loading tests...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <Header isMobileMenuOpen={isMobileMenuOpen} setIsMobileMenuOpen={setIsMobileMenuOpen} />

      {/* Hero */}
      <div className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-8">
            <div>
              <nav className="flex items-center gap-2 text-sm text-gray-500 mb-3">
                <Link href="/mock-tests" className="hover:text-blue-600 transition-colors">Mock Tests</Link>
                <span>/</span>
                <Link href={`/mock-tests/${category}`} className="hover:text-blue-600 transition-colors">{categoryName}</Link>
                <span>/</span>
                <span className="text-gray-900 font-medium">{examDisplayName}</span>
              </nav>
              <h1 className="text-3xl font-bold text-gray-900">{examDisplayName} - {categoryName}</h1>
              <p className="text-gray-600 mt-2">Practice tests for {examDisplayName}</p>
            </div>
            <Link
              href={`/mock-tests/${category}`}
              className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
            >
              ← Back to Exam Types
            </Link>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Filters and Search */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-8">
          <div className="flex flex-col lg:flex-row gap-4 items-start lg:items-center justify-between">
            <div className="flex flex-col sm:flex-row gap-4 flex-1">
              {/* Search */}
              <div className="relative flex-1 max-w-md">
                <svg className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <input
                  type="text"
                  placeholder="Search exams..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>

              {/* Sort */}
              <div className="relative">
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent appearance-none pr-10"
                >
                  <option value="alphabetical">Sort by Alphabetical A-Z</option>
                  <option value="popular">Sort by Most Popular</option>
                  <option value="duration-asc">Sort by Duration (Low to High)</option>
                  <option value="duration-desc">Sort by Duration (High to Low)</option>
                  <option value="marks-asc">Sort by Marks (Low to High)</option>
                  <option value="marks-desc">Sort by Marks (High to Low)</option>
                  <option value="free-first">Sort by Free First</option>
                </select>
                <ChevronDown className="absolute right-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-500 pointer-events-none" />
              </div>

              {/* Test Mode Filters */}
              <div className="flex items-center gap-4">
                <span className="text-sm text-gray-600">Test Mode:</span>
                <label className="flex items-center gap-2 cursor-pointer text-sm">
                  <input
                    type="radio"
                    name="testMode"
                    value="full"
                    checked={testMode === 'full'}
                    onChange={() => setTestMode('full')}
                    className="w-4 h-4 text-blue-600 border-gray-300 focus:ring-blue-500"
                  />
                  Full
                </label>
                <label className="flex items-center gap-2 cursor-pointer text-sm">
                  <input
                    type="radio"
                    name="testMode"
                    value="sectional"
                    checked={testMode === 'sectional'}
                    onChange={() => setTestMode('sectional')}
                    className="w-4 h-4 text-blue-600 border-gray-300 focus:ring-blue-500"
                  />
                  Sectional
                </label>
              </div>
            </div>

            {/* Free Only Filter */}
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={showFreeOnly}
                onChange={(e) => setShowFreeOnly(e.target.checked)}
                className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
              />
              <span className="text-sm font-medium text-gray-700">Free Only</span>
            </label>
          </div>

          <div className="mt-4 flex items-center justify-between text-sm text-gray-600">
            <span>Showing {filteredTests.length} of {tests.length} tests</span>
            <div className="flex items-center gap-4">
              <span className="flex items-center gap-1">
                <div className="w-3 h-3 bg-green-500 rounded-full"></div>
                Free
              </span>
              <span className="flex items-center gap-1">
                <div className="w-3 h-3 bg-orange-500 rounded-full"></div>
                Premium
              </span>
            </div>
          </div>
        </div>

        {/* Tests Grid */}
        {filteredTests.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredTests.map((test) => {
              const canAccess = canUserAccess(test.isFree);
              return (
                <div key={test.id} className="bg-white rounded-lg p-6 shadow-sm hover:shadow-md transition-all duration-200 border border-gray-200">
                  <div className="flex items-start gap-4 mb-4">
                    <div className="w-12 h-12 bg-blue-600 rounded-lg flex items-center justify-center flex-shrink-0">
                      <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                      </svg>
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="text-lg font-semibold text-gray-900 mb-1">{test.title}</h3>
                      <div className="flex items-center gap-2 mt-1">
                        {test.isFree ? (
                          <span className="px-2 py-1 bg-green-100 text-green-700 text-xs font-medium rounded">FREE</span>
                        ) : (
                          <span className="px-2 py-1 bg-orange-100 text-orange-700 text-xs font-medium rounded">PREMIUM</span>
                        )}
                        <span className="px-2 py-1 bg-gray-100 text-gray-700 text-xs font-medium rounded">
                          {(test.testMode || 'full') === 'sectional' ? 'Sectional' : 'Full'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {test.description && (
                    <p className="text-gray-600 text-sm mb-4 line-clamp-2">{test.description}</p>
                  )}

                  <div className="flex items-center justify-between mb-4 text-sm text-gray-500">
                    <div className="flex items-center gap-4">
                      {test.duration && (
                        <span className="flex items-center gap-1">
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                          {test.duration} mins
                        </span>
                      )}
                      {test.totalMarks && (
                        <span className="flex items-center gap-1">
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                          {test.totalMarks} marks
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      if (!session) {
                        router.push('/auth/signin');
                        return;
                      }
                      handleTestAccess(test);
                    }}
                    className={`w-full px-4 py-2 rounded-lg text-sm font-medium transition-colors ${!session
                      ? 'bg-gray-600 text-white hover:bg-gray-700'
                      : canAccess
                        ? 'bg-blue-600 text-white hover:bg-blue-700'
                        : 'bg-orange-500 text-white hover:bg-orange-600'
                      }`}
                  >
                    {!session
                      ? 'Login to Attempt'
                      : canAccess
                        ? 'Start Mock Test'
                        : 'Upgrade to Access'
                    }
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="text-center py-16">
            <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">No Tests Available</h3>
            <p className="text-gray-500">{searchTerm || showFreeOnly ? 'Try adjusting your filters.' : 'Tests for this exam type will be available soon.'}</p>
          </div>
        )}
      </div>

      {/* Premium Modals */}
      <UpgradeModal
        isOpen={showUpgradeModal}
        onClose={closeUpgradeModal}
        onUpgrade={handleUpgradeToPremium}
      />
      <PremiumPurchaseModal
        isOpen={showPremiumModal}
        onClose={closePremiumModal}
      />

      {/* Interface Selection Modal */}
      <TestInterfaceModal
        isOpen={showInterfaceModal}
        onClose={() => setShowInterfaceModal(false)}
        onSelect={handleInterfaceSelection}
        currentInterface={selectedInterface}
      />
    </div>
  );
}



