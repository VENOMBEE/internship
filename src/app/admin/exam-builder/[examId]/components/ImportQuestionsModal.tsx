'use client';

import { useState, useEffect } from 'react';
import QuestionSelection from './QuestionSelection';

interface ImportQuestionsModalProps {
  isOpen: boolean;
  onClose: () => void;
  examId: string;
  sectionId?: string;
  onSuccess: () => void;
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

export default function ImportQuestionsModal({ 
  isOpen, 
  onClose, 
  examId, 
  sectionId, 
  onSuccess 
}: ImportQuestionsModalProps) {
  const [mockTests, setMockTests] = useState<MockTest[]>([]);
  const [selectedTest, setSelectedTest] = useState<MockTest | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<'select-test' | 'select-questions'>('select-test');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');

  useEffect(() => {
    if (isOpen) {
      fetchMockTests();
    }
  }, [isOpen]);

  const fetchMockTests = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/admin/studio/tests');
      if (response.ok) {
        const data = await response.json();
        setMockTests(data.tests || []);
      } else {
        setError('Failed to fetch mock tests');
      }
    } catch (err) {
      setError('Failed to fetch mock tests');
    } finally {
      setIsLoading(false);
    }
  };

  const handleTestSelect = (test: MockTest) => {
    setSelectedTest(test);
    setStep('select-questions');
  };

  const handleBack = () => {
    setStep('select-test');
    setSelectedTest(null);
  };

  const handleClose = () => {
    setStep('select-test');
    setSelectedTest(null);
    setError(null);
    setSearchTerm('');
    setSelectedCategory('');
    onClose();
  };

  // Filter mock tests based on search term and category
  const filteredMockTests = mockTests.filter(test => {
    const matchesSearch = test.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         test.category.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         (test.examName && test.examName.toLowerCase().includes(searchTerm.toLowerCase()));
    // Allow shorthand category values like 'ssc' to match 'SSC Exams', etc.
    const matchesCategory = !selectedCategory || test.category.toLowerCase().includes(selectedCategory.toLowerCase());
    return matchesSearch && matchesCategory;
  });

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-6xl h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-purple-200">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-purple-600 to-purple-800 rounded-lg flex items-center justify-center shadow-md">
              <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M9 19l3 3m0 0l3-3m-3 3V10" />
              </svg>
            </div>
            <div>
              <h2 className="text-xl font-semibold text-black">Import Questions</h2>
              <p className="text-sm text-gray-600">
                {step === 'select-test' 
                  ? 'Select a question paper to import questions from'
                  : `Select questions from "${selectedTest?.title}"`
                }
              </p>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="text-gray-400 hover:text-purple-600 transition-colors"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-hidden">
          {step === 'select-test' && (
            <div className="h-full flex flex-col">
              {/* Search and Filter */}
              <div className="p-6 border-b border-purple-100">
                <div className="flex items-center gap-4">
                  <div className="flex-1">
                    <input
                      type="text"
                      placeholder="Search question papers..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-600 focus:border-transparent"
                    />
                  </div>
                  <select 
                    value={selectedCategory}
                    onChange={(e) => setSelectedCategory(e.target.value)}
                    className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-600 focus:border-transparent"
                  >
                    <option value="">All Categories</option>
                    <option value="ssc">SSC Exams</option>
                    <option value="banking">Banking</option>
                    <option value="railways">Railways</option>
                    <option value="defence">Defence</option>
                    <option value="teaching">Teaching</option>
                    <option value="upsc">UPSC</option>
                    <option value="state-psc">State PSC</option>
                    <option value="police">Police</option>
                  </select>
                </div>
              </div>

              {/* Mock Tests List */}
              <div className="flex-1 overflow-y-auto p-6">
                {isLoading ? (
                  <div className="flex items-center justify-center h-64">
                    <div className="text-center">
                      <div className="w-8 h-8 border-4 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                      <p className="text-gray-600">Loading question papers...</p>
                    </div>
                  </div>
                ) : error ? (
                  <div className="flex items-center justify-center h-64">
                    <div className="text-center">
                      <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                        <svg className="w-8 h-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                      </div>
                      <p className="text-red-600 mb-4">{error}</p>
                      <button
                        onClick={fetchMockTests}
                        className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
                      >
                        Try Again
                      </button>
                    </div>
                  </div>
                ) : filteredMockTests.length === 0 ? (
                  <div className="flex items-center justify-center h-64">
                    <div className="text-center">
                      <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                        <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                      </div>
                      <p className="text-gray-600">No question papers found</p>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredMockTests.map((test) => (
                      <div
                        key={test.id}
                        onClick={() => handleTestSelect(test)}
                        className="p-4 border border-gray-200 rounded-lg hover:border-purple-300 hover:shadow-md transition-all cursor-pointer group"
                      >
                        <div className="flex items-start justify-between mb-3">
                          <h3 className="font-semibold text-black group-hover:text-purple-600 transition-colors">
                            {test.title}
                          </h3>
                          <span className={`px-2 py-1 text-xs rounded-full ${
                            test.isActive 
                              ? 'bg-purple-100 text-purple-800' 
                              : 'bg-gray-100 text-gray-800'
                          }`}>
                            {test.isActive ? 'Active' : 'Inactive'}
                          </span>
                        </div>
                        
                        <div className="space-y-2 text-sm text-gray-600">
                          <div className="flex items-center gap-2">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                            </svg>
                            <span>{test.category}</span>
                            {test.examName && <span>• {test.examName}</span>}
                          </div>
                          
                          <div className="flex items-center gap-2">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                            <span>{test.duration} mins</span>
                          </div>
                          
                          <div className="flex items-center gap-2">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                            </svg>
                            <span>{test.questionsCount} questions</span>
                          </div>
                          
                          <div className="flex items-center gap-2">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                            </svg>
                            <span>{test.totalMarks} marks</span>
                          </div>
                        </div>
                        
                        <div className="mt-3 pt-3 border-t border-gray-100">
                          <div className="flex items-center justify-between text-xs text-gray-500">
                            <span>Created: {new Date(test.createdAt).toLocaleDateString()}</span>
                            <span className="text-purple-600 font-medium group-hover:text-purple-700">
                              Select →
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {step === 'select-questions' && selectedTest && (
            <QuestionSelection
              test={selectedTest}
              examId={examId}
              sectionId={sectionId}
              onBack={handleBack}
              onSuccess={onSuccess}
              onClose={handleClose}
            />
          )}
        </div>
      </div>
    </div>
  );
}
