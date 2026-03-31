'use client';

import { useState, useEffect } from 'react';
import { BookOpen, Check, X } from 'lucide-react';

interface SelectExamsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (examIds: string[]) => void;
  parentId: number | string | null;
}

interface ExamCategory {
  id: string;
  name: string;
  slug: string;
  examNames: ExamName[];
}

interface ExamName {
  id: string;
  name: string;
  slug: string;
  exams: Exam[];
}

interface Exam {
  id: string;
  title: string;
  slug: string;
  duration: number;
  totalMarks: number;
  examType: 'pyq' | 'live' | 'mock';
  isFree: boolean;
  isActive: boolean;
  examYear?: {
    year: number;
    category: {
      name: string;
      slug: string;
    };
  };
  examName?: {
    name: string;
    slug: string;
  };
  testSeries?: {
    category: {
      name: string;
      slug: string;
    };
  };
}

export default function SelectExamsModal({
  isOpen,
  onClose,
  onSelect,
  parentId
}: SelectExamsModalProps) {
  const [categories, setCategories] = useState<ExamCategory[]>([]);
  const [selectedExams, setSelectedExams] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set());
  const [expandedExamNames, setExpandedExamNames] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (isOpen) {
      fetchExams();
      // Don't expand by default - user can expand manually
      setExpandedCategories(new Set());
      setExpandedExamNames(new Set());
    } else {
      setSelectedExams(new Set());
      setSearchTerm('');
      setSelectedCategory('');
      setExpandedCategories(new Set());
      setExpandedExamNames(new Set());
    }
  }, [isOpen]);

  const fetchExams = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/admin/exams');
      if (response.ok) {
        const data = await response.json();
        const exams: Exam[] = data.exams || [];
        
        // Organize exams by category and exam name
        const categoryMap = new Map<string, ExamCategory>();
        
        exams.forEach((exam) => {
          // Determine category from exam
          let categorySlug = '';
          let categoryName = '';
          
          if (exam.examYear?.category) {
            categorySlug = exam.examYear.category.slug;
            categoryName = exam.examYear.category.name;
          } else if (exam.testSeries?.category) {
            categorySlug = exam.testSeries.category.slug;
            categoryName = exam.testSeries.category.name;
          }
          
          if (!categorySlug) return;
          
          // Get or create category
          if (!categoryMap.has(categorySlug)) {
            categoryMap.set(categorySlug, {
              id: categorySlug,
              name: categoryName,
              slug: categorySlug,
              examNames: []
            });
          }
          
          const category = categoryMap.get(categorySlug)!;
          
          // Get exam name
          const examNameStr = exam.examName?.name || 'Other';
          let examName = category.examNames.find(en => en.name === examNameStr);
          
          if (!examName) {
            examName = {
              id: `${categorySlug}-${examNameStr}`,
              name: examNameStr,
              slug: exam.examName?.slug || '',
              exams: []
            };
            category.examNames.push(examName);
          }
          
          examName.exams.push(exam);
        });
        
        // Sort categories, exam names, and exams
        const sortedCategories = Array.from(categoryMap.values()).sort((a, b) => {
          // Prioritize SSC, Railways, Banking
          const priority = ['ssc', 'railways', 'banking'];
          const aIndex = priority.indexOf(a.slug);
          const bIndex = priority.indexOf(b.slug);
          
          if (aIndex !== -1 && bIndex !== -1) return aIndex - bIndex;
          if (aIndex !== -1) return -1;
          if (bIndex !== -1) return 1;
          return a.name.localeCompare(b.name);
        });
        
        sortedCategories.forEach(category => {
          category.examNames.sort((a, b) => a.name.localeCompare(b.name));
          category.examNames.forEach(examName => {
            examName.exams.sort((a, b) => a.title.localeCompare(b.title));
          });
        });
        
        setCategories(sortedCategories);
      } else {
        setError('Failed to fetch exams');
      }
    } catch (err) {
      setError('Failed to fetch exams');
    } finally {
      setIsLoading(false);
    }
  };

  const toggleExam = (examId: string) => {
    setSelectedExams(prev => {
      const newSet = new Set(prev);
      if (newSet.has(examId)) {
        newSet.delete(examId);
      } else {
        newSet.add(examId);
      }
      return newSet;
    });
  };

  const toggleCategory = (categorySlug: string) => {
    setExpandedCategories(prev => {
      const newSet = new Set(prev);
      if (newSet.has(categorySlug)) {
        newSet.delete(categorySlug);
      } else {
        newSet.add(categorySlug);
      }
      return newSet;
    });
  };

  const toggleExamName = (examNameId: string) => {
    setExpandedExamNames(prev => {
      const newSet = new Set(prev);
      if (newSet.has(examNameId)) {
        newSet.delete(examNameId);
      } else {
        newSet.add(examNameId);
      }
      return newSet;
    });
  };

  const handleSubmit = () => {
    if (selectedExams.size === 0) {
      alert('Please select at least one exam');
      return;
    }
    onSelect(Array.from(selectedExams));
    handleClose();
  };

  const handleClose = () => {
    setSelectedExams(new Set());
    setSearchTerm('');
    setSelectedCategory('');
    onClose();
  };

  // Filter exams based on search and category
  const filteredCategories = categories.filter(category => {
    if (selectedCategory && category.slug !== selectedCategory) return false;
    
    if (!searchTerm) return true;
    
    const searchLower = searchTerm.toLowerCase();
    return category.name.toLowerCase().includes(searchLower) ||
           category.examNames.some(en => 
             en.name.toLowerCase().includes(searchLower) ||
             en.exams.some(exam => exam.title.toLowerCase().includes(searchLower))
           );
  });

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-6xl h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-blue-200">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-blue-600 to-blue-800 rounded-lg flex items-center justify-center shadow-md">
              <BookOpen className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-black">Select Exams</h2>
              <p className="text-sm text-gray-600">
                Choose exams to add to free materials ({selectedExams.size} selected)
              </p>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="text-gray-400 hover:text-blue-600 transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Search and Filter */}
        <div className="p-6 border-b border-blue-100">
          <div className="flex items-center gap-4">
            <div className="flex-1">
              <input
                type="text"
                placeholder="Search exams..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:border-transparent"
              />
            </div>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:border-transparent"
            >
              <option value="">All Categories</option>
              {categories.map(cat => (
                <option key={cat.id} value={cat.slug}>{cat.name}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {isLoading ? (
            <div className="flex items-center justify-center h-64">
              <div className="text-center">
                <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                <p className="text-gray-600">Loading exams...</p>
              </div>
            </div>
          ) : error ? (
            <div className="flex items-center justify-center h-64">
              <div className="text-center">
                <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <X className="w-8 h-8 text-red-600" />
                </div>
                <p className="text-red-600 mb-4">{error}</p>
                <button
                  onClick={fetchExams}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                >
                  Try Again
                </button>
              </div>
            </div>
          ) : filteredCategories.length === 0 ? (
            <div className="flex items-center justify-center h-64">
              <div className="text-center">
                <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <BookOpen className="w-8 h-8 text-gray-400" />
                </div>
                <p className="text-gray-600">No exams found</p>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredCategories.map((category) => (
                <div key={category.id} className="border border-gray-200 rounded-lg overflow-hidden">
                  {/* Category Header */}
                  <button
                    onClick={() => toggleCategory(category.slug)}
                    className="w-full px-4 py-3 bg-gray-50 hover:bg-gray-100 flex items-center justify-between transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <svg
                        className={`w-5 h-5 text-gray-600 transition-transform ${
                          expandedCategories.has(category.slug) ? 'rotate-90' : ''
                        }`}
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
                      </svg>
                      <h3 className="font-semibold text-gray-900">{category.name}</h3>
                      <span className="text-sm text-gray-500">
                        ({category.examNames.reduce((sum, en) => sum + en.exams.length, 0)} exams)
                      </span>
                    </div>
                  </button>

                  {/* Exam Names */}
                  {expandedCategories.has(category.slug) && (
                    <div className="bg-white">
                      {category.examNames.map((examName) => (
                        <div key={examName.id} className="border-t border-gray-100">
                          <button
                            onClick={() => toggleExamName(examName.id)}
                            className="w-full px-6 py-2 bg-gray-50 hover:bg-gray-100 flex items-center justify-between transition-colors"
                          >
                            <div className="flex items-center gap-3">
                              <svg
                                className={`w-4 h-4 text-gray-500 transition-transform ${
                                  expandedExamNames.has(examName.id) ? 'rotate-90' : ''
                                }`}
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                              >
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
                              </svg>
                              <span className="text-sm font-medium text-gray-700">{examName.name}</span>
                              <span className="text-xs text-gray-500">({examName.exams.length})</span>
                            </div>
                          </button>

                          {/* Exams */}
                          {expandedExamNames.has(examName.id) && (
                            <div className="bg-white">
                              {examName.exams.map((exam) => {
                                const isSelected = selectedExams.has(exam.id);
                                return (
                                  <div
                                    key={exam.id}
                                    onClick={() => toggleExam(exam.id)}
                                    className={`px-8 py-3 border-t border-gray-100 hover:bg-blue-50 cursor-pointer transition-colors ${
                                      isSelected ? 'bg-blue-50' : ''
                                    }`}
                                  >
                                    <div className="flex items-center justify-between">
                                      <div className="flex-1">
                                        <div className="flex items-center gap-2 mb-1">
                                          <h4 className="font-medium text-gray-900">{exam.title}</h4>
                                          <span className={`px-2 py-0.5 text-xs rounded-full ${
                                            exam.examType === 'pyq' ? 'bg-green-100 text-green-800' :
                                            exam.examType === 'live' ? 'bg-purple-100 text-purple-800' :
                                            'bg-blue-100 text-blue-800'
                                          }`}>
                                            {exam.examType.toUpperCase()}
                                          </span>
                                          {exam.isFree && (
                                            <span className="px-2 py-0.5 text-xs rounded-full bg-yellow-100 text-yellow-800">
                                              FREE
                                            </span>
                                          )}
                                        </div>
                                        <div className="flex items-center gap-4 text-sm text-gray-500">
                                          <span>{exam.duration} mins</span>
                                          <span>{exam.totalMarks} marks</span>
                                          {exam.examYear && <span>{exam.examYear.year}</span>}
                                        </div>
                                      </div>
                                      <div className={`w-6 h-6 rounded border-2 flex items-center justify-center ${
                                        isSelected
                                          ? 'bg-blue-600 border-blue-600'
                                          : 'border-gray-300'
                                      }`}>
                                        {isSelected && <Check className="w-4 h-4 text-white" />}
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-6 border-t border-gray-200 flex items-center justify-between">
          <div className="text-sm text-gray-600">
            {selectedExams.size} exam{selectedExams.size !== 1 ? 's' : ''} selected
          </div>
          <div className="flex gap-3">
            <button
              onClick={handleClose}
              className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              disabled={selectedExams.size === 0}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed"
            >
              Add {selectedExams.size} Exam{selectedExams.size !== 1 ? 's' : ''}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

