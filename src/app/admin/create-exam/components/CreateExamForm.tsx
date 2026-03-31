'use client';

import { useEffect, useState, useRef } from 'react';

interface ExamCategory {
  id: string;
  name: string;
  slug: string;
  description?: string;
  isActive: boolean;
}

interface ExamName {
  id: string;
  name: string;
  categoryId: string;
  isActive: boolean;
}

interface CreateExamFormProps {
  categories: ExamCategory[];
  examNames: ExamName[];
  onSave: (formData: any) => void;
  isSaving: boolean;
  onClose: () => void;
  isLoading?: boolean;
}

// BlurBackground Component
function BlurBackground({ children, onClick }: { children: React.ReactNode; onClick?: () => void }) {
  return (
    <div 
      className="fixed inset-0 bg-black bg-opacity-50 backdrop-blur-sm flex items-center justify-center p-4 z-50"
      onClick={onClick}
    >
      {children}
    </div>
  );
}

// ModalContainer Component
function ModalContainer({ children }: { children: React.ReactNode }) {
  return (
    <div className="bg-white rounded-xl shadow-xl w-[600px] max-h-[90vh] overflow-y-auto">
      {children}
    </div>
  );
}

// ModalHeader Component
function ModalHeader({ title, onClose }: { title: string; onClose: () => void }) {
  return (
    <div className="flex justify-between items-center p-6 border-b border-gray-200">
      <h3 className="text-xl font-semibold text-gray-900">{title}</h3>
      <button
        onClick={onClose}
        className="text-gray-400 hover:text-gray-600 transition-colors duration-200"
      >
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </div>
  );
}

// Main CreateExamForm Component
export default function CreateExamForm({ categories, examNames, onSave, isSaving, onClose, isLoading = false }: CreateExamFormProps) {
  const [formData, setFormData] = useState({
    title: '',
    examType: 'mock',
    duration: { hours: 1, minutes: 30 },
    description: '',
    isFree: false,
    testMode: 'full',
    isActive: true,
    scheduledAt: '',
    examEndTime: '',
    examUrl: '',
    defaultMarksPerQuestion: 1,
    defaultHasNegativeMarks: false,
    defaultNegativeMarks: 0.5,
    defaultHasNegativeMarksIfUnattempted: false,
    defaultNegativeMarksIfUnattempted: 0
  });
  
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [selectedExamNames, setSelectedExamNames] = useState<string[]>([]);
  const [isTagMenuOpen, setIsTagMenuOpen] = useState(false);
  const [isExamNameMenuOpen, setIsExamNameMenuOpen] = useState(false);
  const [titleExists, setTitleExists] = useState(false);
  const titleCheckTimerRef = useRef<NodeJS.Timeout | null>(null);

  const handleInputChange = (field: string, value: any) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleDurationChange = (field: 'hours' | 'minutes', value: number) => {
    setFormData(prev => ({
      ...prev,
      duration: {
        ...prev.duration,
        [field]: value
      }
    }));
  };

  const addCategory = (categoryId: string) => {
    if (!selectedCategories.includes(categoryId)) {
      setSelectedCategories(prev => [...prev, categoryId]);
    }
  };

  const removeCategory = (categoryId: string) => {
    setSelectedCategories(prev => prev.filter(id => id !== categoryId));
    // Also remove exam names that belong to this category
    const examNamesToRemove = examNames
      .filter(en => en.categoryId === categoryId)
      .map(en => en.id);
    setSelectedExamNames(prev => prev.filter(id => !examNamesToRemove.includes(id)));
  };

  const addExamName = (examNameId: string) => {
    if (!selectedExamNames.includes(examNameId)) {
      setSelectedExamNames(prev => [...prev, examNameId]);
    }
  };

  const removeExamName = (examNameId: string) => {
    setSelectedExamNames(prev => prev.filter(id => id !== examNameId));
  };

  // Filter exam names based on selected categories
  const availableExamNames = examNames.filter(
    examName => selectedCategories.includes(examName.categoryId)
  );

  const handleSubmit = () => {
    if (!formData.title || selectedCategories.length === 0) {
      alert('Please fill in all required fields (Test Name and at least one Category)');
      return;
    }
    if (titleExists) {
      alert('Test already exists with this name');
      return;
    }

    // Validate live test specific fields
    if (formData.examType === 'live') {
      if (!formData.scheduledAt) {
        alert('Please enter the Scheduled At time for live tests');
        return;
      }
      if (!formData.examEndTime) {
        alert('Please enter the Exam End Time for live tests');
        return;
      }
    }

    const totalDuration = formData.duration.hours * 60 + formData.duration.minutes;
    
    onSave({
      title: formData.title,
      examType: formData.examType,
      description: formData.description,
      duration: totalDuration,
      totalMarks: 100,
      isActive: formData.isActive,
      isFree: formData.isFree,
      categories: selectedCategories,
      examNames: selectedExamNames,
      examUrl: formData.examType === 'live' ? formData.examUrl : undefined,
      scheduledAt: formData.examType === 'live' ? formData.scheduledAt : undefined,
      examEndTime: formData.examType === 'live' ? formData.examEndTime : undefined,
      defaultMarksPerQuestion: formData.defaultMarksPerQuestion,
      defaultHasNegativeMarks: formData.defaultHasNegativeMarks,
      defaultNegativeMarks: formData.defaultHasNegativeMarks ? formData.defaultNegativeMarks : null,
      defaultHasNegativeMarksIfUnattempted: formData.defaultHasNegativeMarksIfUnattempted,
      defaultNegativeMarksIfUnattempted: formData.defaultHasNegativeMarksIfUnattempted ? formData.defaultNegativeMarksIfUnattempted : null,
      sections: [{
        id: `section_${Date.now()}`,
        name: 'Main Section',
        description: 'Main exam section',
        totalQuestions: 0,
        totalMarks: 100,
        duration: totalDuration,
        questions: []
      }]
    });
  };

  // Debounced duplicate title check
  useEffect(() => {
    // Clear any existing timer
    if (titleCheckTimerRef.current) {
      clearTimeout(titleCheckTimerRef.current);
    }
    
    const title = (formData.title || '').trim();
    if (!title) {
      setTitleExists(false);
      return;
    }
    
    // Set new timer
    titleCheckTimerRef.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/admin/exams/check-title?title=${encodeURIComponent(title)}`);
        const data = await res.json();
        setTitleExists(Boolean(data.exists));
      } catch (error) {
        console.error('Error checking title:', error);
      }
    }, 500);
    
    // Cleanup function
    return () => {
      if (titleCheckTimerRef.current) {
        clearTimeout(titleCheckTimerRef.current);
        titleCheckTimerRef.current = null;
      }
    };
  }, [formData.title])

  return (
    <BlurBackground onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()}>
        <ModalContainer>
          <ModalHeader title="Create New Test" onClose={onClose} />
          
          <div className="p-6 space-y-4">
            {/* Test Name */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Test Name *
              </label>
              <input
                type="text"
                value={formData.title}
                onChange={(e) => handleInputChange('title', e.target.value)}
                placeholder="Enter test name"
                className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:border-transparent ${
                  titleExists 
                    ? 'border-red-500 focus:ring-red-500' 
                    : 'border-gray-300 focus:ring-blue-500'
                }`}
              />
              {titleExists && (
                <p className="mt-1 text-sm text-red-600">Test already exists with this name</p>
              )}
            </div>

            {/* Test Type */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Test Type *
              </label>
              <select
                value={formData.examType}
                onChange={(e) => handleInputChange('examType', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="mock">Mock Test</option>
                <option value="pyq">PYQ (Previous Year Questions)</option>
                <option value="live">Live Test</option>
              </select>
            </div>

            {/* Live Test Specific Fields */}
            {formData.examType === 'live' && (
              <>
                {/* Exam URL - Optional */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Exam URL (Optional)
                  </label>
                  <input
                    type="text"
                    value={formData.examUrl}
                    onChange={(e) => handleInputChange('examUrl', e.target.value)}
                    placeholder="e.g., /test/12345 or /instructions/12345"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                  <p className="mt-1 text-xs text-gray-500">Optionally enter a test URL to reuse an existing mock test. Leave empty to create a new test.</p>
                </div>

                {/* Scheduled At */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Scheduled At *
                  </label>
                  <input
                    type="datetime-local"
                    value={formData.scheduledAt}
                    onChange={(e) => handleInputChange('scheduledAt', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                  <p className="mt-1 text-xs text-gray-500">When the live test will start</p>
                </div>

                {/* Exam End Time */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Exam End Time *
                  </label>
                  <input
                    type="datetime-local"
                    value={formData.examEndTime}
                    onChange={(e) => handleInputChange('examEndTime', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                  <p className="mt-1 text-xs text-gray-500">When the submission window closes</p>
                </div>
              </>
            )}

            {/* Test Duration */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Test Duration *
              </label>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    value={formData.duration.hours}
                    onChange={(e) => handleDurationChange('hours', parseInt(e.target.value) || 0)}
                    min="0"
                    max="24"
                    className="w-16 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-center"
                  />
                  <span className="text-sm text-gray-600">Hour</span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    value={formData.duration.minutes}
                    onChange={(e) => handleDurationChange('minutes', parseInt(e.target.value) || 0)}
                    min="0"
                    max="59"
                    className="w-16 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-center"
                  />
                  <span className="text-sm text-gray-600">Minute</span>
                </div>
              </div>
            </div>

            {/* Categories - Multi-select */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Categories *
              </label>
              <div className="relative">
                <div
                  className={`min-h-[42px] flex items-center flex-wrap gap-2 border border-gray-300 rounded-lg px-2 py-2 cursor-pointer focus-within:ring-2 focus-within:ring-blue-500 focus-within:border-transparent ${isLoading ? 'opacity-50 cursor-wait' : ''}`}
                  onClick={() => !isLoading && setIsTagMenuOpen(!isTagMenuOpen)}
                >
                  {isLoading && categories.length === 0 ? (
                    <span className="text-gray-400 px-1 flex items-center gap-2">
                      <div className="w-4 h-4 border-2 border-gray-300 border-t-transparent rounded-full animate-spin"></div>
                      Loading categories...
                    </span>
                  ) : selectedCategories.length === 0 ? (
                    <span className="text-gray-400 px-1">Select categories...</span>
                  ) : (
                    selectedCategories.map(categoryId => {
                      const category = categories.find(c => c.id === categoryId);
                      return (
                        <span key={categoryId} className="inline-flex items-center gap-1 px-2 py-1 bg-blue-100 text-blue-800 rounded-full text-xs">
                          {category?.name}
                          <button
                            onClick={(e) => { e.stopPropagation(); removeCategory(categoryId); }}
                            className="text-blue-600 hover:text-blue-900"
                          >
                            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                            </svg>
                          </button>
                        </span>
                      );
                    })
                  )}
                  <button type="button" className="ml-auto px-2 text-gray-500">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                    </svg>
                  </button>
                </div>
                {isTagMenuOpen && (
                  <div className="absolute left-0 right-0 mt-2 max-h-64 overflow-auto bg-white border border-gray-200 rounded-lg shadow-lg z-10">
                    {categories.filter(c => !selectedCategories.includes(c.id)).length === 0 ? (
                      <div className="px-3 py-2 text-sm text-gray-500">All categories selected</div>
                    ) : (
                      categories
                        .filter(c => !selectedCategories.includes(c.id))
                        .map(category => (
                          <button
                            key={category.id}
                            type="button"
                            onClick={() => { addCategory(category.id); setIsTagMenuOpen(false); }}
                            className="w-full text-left px-3 py-2 hover:bg-blue-50 text-sm"
                          >
                            {category.name}
                          </button>
                        ))
                    )}
                  </div>
                )}
              </div>
              <p className="mt-1 text-xs text-gray-500">Select one or more categories</p>
            </div>

            {/* Exam Names - Multi-select */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Exam Names (Optional)
              </label>
              <div className="relative">
                <div
                  className={`min-h-[42px] flex items-center flex-wrap gap-2 border border-gray-300 rounded-lg px-2 py-2 cursor-pointer focus-within:ring-2 focus-within:ring-blue-500 focus-within:border-transparent ${
                    selectedCategories.length === 0 || isLoading ? 'bg-gray-100 cursor-not-allowed' : ''
                  }`}
                  onClick={() => selectedCategories.length > 0 && !isLoading && setIsExamNameMenuOpen(!isExamNameMenuOpen)}
                >
                  {isLoading && examNames.length === 0 ? (
                    <span className="text-gray-400 px-1 flex items-center gap-2">
                      <div className="w-4 h-4 border-2 border-gray-300 border-t-transparent rounded-full animate-spin"></div>
                      Loading exam names...
                    </span>
                  ) : selectedExamNames.length === 0 ? (
                    <span className="text-gray-400 px-1">
                      {selectedCategories.length === 0 ? 'Select categories first...' : 'Select exam names...'}
                    </span>
                  ) : (
                    selectedExamNames.map(examNameId => {
                      const examName = examNames.find(en => en.id === examNameId);
                      return (
                        <span key={examNameId} className="inline-flex items-center gap-1 px-2 py-1 bg-green-100 text-green-800 rounded-full text-xs">
                          {examName?.name}
                          <button
                            onClick={(e) => { e.stopPropagation(); removeExamName(examNameId); }}
                            className="text-green-600 hover:text-green-900"
                          >
                            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                            </svg>
                          </button>
                        </span>
                      );
                    })
                  )}
                  <button type="button" className="ml-auto px-2 text-gray-500" disabled={selectedCategories.length === 0}>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                    </svg>
                  </button>
                </div>
                {isExamNameMenuOpen && selectedCategories.length > 0 && (
                  <div className="absolute left-0 right-0 mt-2 max-h-64 overflow-auto bg-white border border-gray-200 rounded-lg shadow-lg z-10">
                    {availableExamNames.filter(en => !selectedExamNames.includes(en.id)).length === 0 ? (
                      <div className="px-3 py-2 text-sm text-gray-500">
                        {availableExamNames.length === 0 ? 'No exam names for selected categories' : 'All available exam names selected'}
                      </div>
                    ) : (
                      availableExamNames
                        .filter(en => !selectedExamNames.includes(en.id))
                        .map(examName => (
                          <button
                            key={examName.id}
                            type="button"
                            onClick={() => { addExamName(examName.id); setIsExamNameMenuOpen(false); }}
                            className="w-full text-left px-3 py-2 hover:bg-green-50 text-sm"
                          >
                            {examName.name}
                          </button>
                        ))
                    )}
                  </div>
                )}
              </div>
              <p className="mt-1 text-xs text-gray-500">
                {selectedCategories.length === 0 
                  ? 'Please select at least one category first' 
                  : 'Optionally select specific exam names from your selected categories'}
              </p>
            </div>

          {/* Default Marks Configuration */}
          <div className="border-t border-gray-200 pt-4">
            <h3 className="text-sm font-semibold text-gray-700 mb-4">Default Marks for All Questions</h3>
            
            {/* Positive Marks */}
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Positive Marks per Question *
              </label>
              <input
                type="number"
                min="0"
                step="0.25"
                value={formData.defaultMarksPerQuestion}
                onChange={(e) => handleInputChange('defaultMarksPerQuestion', parseFloat(e.target.value) || 1)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
              <p className="mt-1 text-xs text-gray-500">Default marks awarded for each correct answer</p>
            </div>

            {/* Negative Marks (Wrong Answer) */}
            <div className="mb-4">
              <div className="flex items-center gap-3 mb-2">
                <input
                  type="checkbox"
                  id="defaultHasNegativeMarks"
                  checked={formData.defaultHasNegativeMarks}
                  onChange={(e) => handleInputChange('defaultHasNegativeMarks', e.target.checked)}
                  className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                />
                <label htmlFor="defaultHasNegativeMarks" className="text-sm font-medium text-gray-700 cursor-pointer">
                  Enable Negative Marks (Wrong Answer)
                </label>
              </div>
              {formData.defaultHasNegativeMarks && (
                <div className="ml-7">
                  <input
                    type="number"
                    min="0"
                    step="0.25"
                    max={formData.defaultMarksPerQuestion}
                    value={formData.defaultNegativeMarks}
                    onChange={(e) => handleInputChange('defaultNegativeMarks', parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="0.5"
                  />
                  <p className="mt-1 text-xs text-gray-500">Marks deducted for each wrong answer</p>
                </div>
              )}
            </div>

            {/* Negative Marks (Unattempted) */}
            <div className="mb-4">
              <div className="flex items-center gap-3 mb-2">
                <input
                  type="checkbox"
                  id="defaultHasNegativeMarksIfUnattempted"
                  checked={formData.defaultHasNegativeMarksIfUnattempted}
                  onChange={(e) => handleInputChange('defaultHasNegativeMarksIfUnattempted', e.target.checked)}
                  className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                />
                <label htmlFor="defaultHasNegativeMarksIfUnattempted" className="text-sm font-medium text-gray-700 cursor-pointer">
                  Enable Negative Marks (Unattempted)
                </label>
              </div>
              {formData.defaultHasNegativeMarksIfUnattempted && (
                <div className="ml-7">
                  <input
                    type="number"
                    min="0"
                    step="0.25"
                    max={formData.defaultMarksPerQuestion}
                    value={formData.defaultNegativeMarksIfUnattempted}
                    onChange={(e) => handleInputChange('defaultNegativeMarksIfUnattempted', parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="0"
                  />
                  <p className="mt-1 text-xs text-gray-500">Marks deducted for each unattempted question</p>
                </div>
              )}
            </div>
          </div>

          {/* Free vs Premium + Test Mode */}
          <div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-2">
              <span className="block text-sm font-medium text-gray-700">Access</span>
              <span className="block text-sm font-medium text-gray-700">Test Mode</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="flex items-center gap-6">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="access"
                    checked={formData.isFree === true}
                    onChange={() => handleInputChange('isFree', true)}
                  />
                  <span className="text-sm text-gray-800">Free</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="access"
                    checked={formData.isFree === false}
                    onChange={() => handleInputChange('isFree', false)}
                  />
                  <span className="text-sm text-gray-800">Premium</span>
                </label>
              </div>
              <div className="flex items-center">
                <label className="inline-flex items-center gap-2 text-sm text-gray-700 mr-4">
                  <input type="radio" name="testmode_create" value="full" checked={formData.testMode === 'full'} onChange={(e) => handleInputChange('testMode', e.target.value)} />
                  Full Test
                </label>
                <label className="inline-flex items-center gap-2 text-sm text-gray-700">
                  <input type="radio" name="testmode_create" value="sectional" checked={formData.testMode === 'sectional'} onChange={(e) => handleInputChange('testMode', e.target.value)} />
                  Sectional Test
                </label>
              </div>
            </div>
            
          </div>

            {/* Action Buttons */}
            <div className="flex justify-end gap-3 pt-6 border-t border-gray-200">
              <button
                onClick={onClose}
                className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors duration-200"
              >
                Cancel
              </button>
              <button
                onClick={handleSubmit}
                disabled={isSaving}
                className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors duration-200 disabled:opacity-50 flex items-center gap-2"
              >
                {isSaving ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    Creating...
                  </>
                ) : (
                  'Create Test'
                )}
              </button>
            </div>
          </div>
        </ModalContainer>
      </div>
    </BlurBackground>
  );
}
