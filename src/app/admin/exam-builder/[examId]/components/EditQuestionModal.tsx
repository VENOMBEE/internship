'use client';

import React, { useState, useRef } from 'react';

interface Question {
  id: string;
  questionNumber: number;
  questionText: string;
  questionImage?: string | null;
  optionA?: string;
  optionAImage?: string | null;
  optionB?: string;
  optionBImage?: string | null;
  optionC?: string;
  optionCImage?: string | null;
  optionD?: string;
  optionDImage?: string | null;
  correctOption?: string;
  marks: number;
  negativeMarks?: number;
  hasNegativeMarks?: boolean;
  negativeMarksIfUnattempted?: number;
  hasNegativeMarksIfUnattempted?: boolean;
  explanation?: string;
  solutionImage?: string | null;
  difficulty?: string;
  topic?: string;
}

interface EditQuestionModalProps {
  question: Question;
  onClose: () => void;
  onSave: () => void;
}

export default function EditQuestionModal({ question, onClose, onSave }: EditQuestionModalProps) {
  // Detect question type based on options and question text
  const isIntegerType = question.optionB === '' && question.optionC === '' && question.optionD === '' && question.questionText.includes('integer type question');
  const isFillBlanks = question.optionB === '' && question.optionC === '' && question.optionD === '' && question.questionText.includes('fill in the blanks question');
  const isTrueFalse = question.optionA === 'True' && question.optionB === 'False' && question.optionC === '' && question.optionD === '';
  
  // Initialize options from database fields
  const initialOptions = (() => {
    if (question.optionA === 'True' && question.optionB === 'False') {
      return ['True', 'False'];
    }
    return [
      question.optionA || '',
      question.optionB || '',
      question.optionC || '',
      question.optionD || ''
    ];
  })();

  const initialOptionImages = [
    question.optionAImage || null,
    question.optionBImage || null,
    question.optionCImage || null,
    question.optionDImage || null
  ];

  const [formData, setFormData] = useState({
    questionText: question.questionText || '',
    questionImage: question.questionImage || null,
    options: initialOptions,
    optionImages: initialOptionImages,
    correctAnswer: question.correctOption || '',
    integerAnswer: question.optionA || '1',
    fillBlanksAnswer: question.optionA || 'answer',
    explanation: question.explanation || '',
    solutionImage: question.solutionImage || null,
    marks: question.marks?.toString() || '1',
    negativeMarks: question.negativeMarks?.toString() || '0',
    hasNegativeMarks: question.hasNegativeMarks || false,
    negativeMarksIfUnattempted: question.negativeMarksIfUnattempted?.toString() || '0',
    hasNegativeMarksIfUnattempted: question.hasNegativeMarksIfUnattempted || false,
    difficulty: question.difficulty || '',
    topic: question.topic || '',
  });

  const [isSaving, setIsSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const solutionRef = useRef<HTMLTextAreaElement>(null);

  async function uploadImageAndGetUrl(file: File): Promise<string | null> {
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await fetch('/api/admin/uploads/image', { method: 'POST', body: form });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        alert(err.error || 'Image upload failed');
        return null;
      }
      const data = await res.json();
      return data.url as string;
    } catch {
      alert('Image upload failed');
      return null;
    }
  }

  const handleImageUpload = async (file: File, type: 'question' | 'solution' | string) => {
    setUploadingImage(type);
    try {
      const url = await uploadImageAndGetUrl(file);
      if (url) {
        // Use functional form of setFormData to avoid stale closure issues
        if (type === 'question') {
          setFormData(prev => ({ ...prev, questionImage: url }));
        } else if (type === 'solution') {
          setFormData(prev => ({ ...prev, solutionImage: url }));
        } else if (type.startsWith('option-')) {
          const index = parseInt(type.split('-')[1]);
          setFormData(prev => {
            const newOptionImages = [...prev.optionImages];
            newOptionImages[index] = url;
            return { ...prev, optionImages: newOptionImages };
          });
        }
      }
    } catch (error) {
      console.error('Error uploading image:', error);
      alert('Failed to upload image. Please try again.');
    } finally {
      setUploadingImage(null);
    }
  };

  const handleRemoveImage = (type: 'question' | 'solution' | string) => {
    // Use functional form of setFormData to avoid stale closure issues
    if (type === 'question') {
      setFormData(prev => ({ ...prev, questionImage: null }));
    } else if (type === 'solution') {
      setFormData(prev => ({ ...prev, solutionImage: null }));
    } else if (type.startsWith('option-')) {
      const index = parseInt(type.split('-')[1]);
      setFormData(prev => {
        const newOptionImages = [...prev.optionImages];
        newOptionImages[index] = null;
        return { ...prev, optionImages: newOptionImages };
      });
    }
  };

  const handleAddBlank = () => {
    if (textareaRef.current) {
      const textarea = textareaRef.current;
      const cursorPosition = textarea.selectionStart;
      setFormData(prev => {
        const textBefore = prev.questionText.substring(0, cursorPosition);
        const textAfter = prev.questionText.substring(cursorPosition);
        const blankPlaceholder = '________';
        const newText = textBefore + blankPlaceholder + textAfter;
        
        setTimeout(() => {
          textarea.focus();
          textarea.setSelectionRange(cursorPosition + blankPlaceholder.length, cursorPosition + blankPlaceholder.length);
        }, 0);
        
        return { ...prev, questionText: newText };
      });
    }
  };

  const handleOptionChange = (index: number, value: string) => {
    setFormData(prev => {
      const newOptions = [...prev.options];
      newOptions[index] = value;
      return { ...prev, options: newOptions };
    });
  };

  const handleAddOption = () => {
    setFormData(prev => ({ 
      ...prev, 
      options: [...prev.options, ''],
      optionImages: [...prev.optionImages, null]
    }));
  };

  const handleDeleteOption = (index: number) => {
    setFormData(prev => {
      if (prev.options.length <= 2) {
        alert('At least 2 options are required');
        return prev;
      }
      const newOptions = prev.options.filter((_, i) => i !== index);
      const newOptionImages = prev.optionImages.filter((_, i) => i !== index);
      return { ...prev, options: newOptions, optionImages: newOptionImages };
    });
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setIsSaving(true);

    try {
      const submitData: any = {
        questionText: formData.questionText,
        questionImage: formData.questionImage,
        explanation: formData.explanation,
        solutionImage: formData.solutionImage,
        marks: formData.marks,
        negativeMarks: formData.negativeMarks,
        hasNegativeMarks: formData.hasNegativeMarks,
        negativeMarksIfUnattempted: formData.negativeMarksIfUnattempted,
        hasNegativeMarksIfUnattempted: formData.hasNegativeMarksIfUnattempted,
        difficulty: formData.difficulty || null,
        topic: formData.topic || null,
      };

      if (isIntegerType) {
        submitData.options = [formData.integerAnswer, '', '', ''];
        submitData.correctAnswer = 'A';
      } else if (isFillBlanks) {
        submitData.options = [formData.fillBlanksAnswer, '', '', ''];
        submitData.correctAnswer = 'A';
      } else if (isTrueFalse) {
        submitData.options = ['True', 'False'];
        submitData.correctAnswer = formData.correctAnswer || 'A';
      } else {
        submitData.options = formData.options;
        submitData.correctAnswer = formData.correctAnswer;
        // Include option images
        submitData.optionAImage = formData.optionImages[0] || null;
        submitData.optionBImage = formData.optionImages[1] || null;
        submitData.optionCImage = formData.optionImages[2] || null;
        submitData.optionDImage = formData.optionImages[3] || null;
      }

      const response = await fetch(`/api/admin/studio/questions/${question.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(submitData),
      });

      if (response.ok) {
        const result = await response.json();
        // console.log('Question updated:', result);
        onSave();
      } else {
        const error = await response.json();
        alert(`Error: ${error.error || 'Failed to update question'}`);
      }
    } catch (error) {
      console.error('Error updating question:', error);
      alert('Failed to update question');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div 
        className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 bg-white z-10 border-b border-gray-200">
          <div className="flex justify-between items-center p-6">
            <div className="flex items-center gap-3">
              <h2 className="text-2xl font-bold bg-gradient-to-r from-purple-600 to-blue-600 bg-clip-text text-transparent">
                {Math.abs(question.questionNumber)}. {isIntegerType ? 'Integer Type' : isFillBlanks ? 'Fill in the Blanks' : isTrueFalse ? 'True/False' : 'Multiple Choice'}
              </h2>
              <span className="px-2 py-1 bg-green-100 text-green-700 rounded text-xs font-semibold">
                +{question.marks}
              </span>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={onClose}
                className="px-4 py-2 text-gray-600 hover:text-gray-800 font-medium transition-colors"
              >
                Previous
              </button>
              <button
                onClick={handleSubmit}
                disabled={isSaving}
                className="px-6 py-2 bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-lg hover:shadow-lg transition-all disabled:opacity-50 font-semibold"
              >
                {isSaving ? 'Saving...' : 'Save'}
              </button>
              <button
                onClick={onClose}
                className="px-4 py-2 text-gray-600 hover:text-gray-800 font-medium transition-colors"
              >
                Next
              </button>
              <button
                onClick={onClose}
                className="text-gray-400 hover:text-gray-600 transition-colors duration-200"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>
        </div>

        {/* Form Content */}
        <form onSubmit={handleSubmit} className="p-6">
          {/* Question Text */}
          <div className="mb-6">
            <label className="block text-sm font-semibold text-black mb-2">
              Question
            </label>
            <textarea
              ref={textareaRef}
              value={formData.questionText}
              onChange={(e) => setFormData({ ...formData, questionText: e.target.value })}
              rows={4}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent mb-2"
              placeholder="Enter your question here..."
              required
            />
            {isFillBlanks && (
              <button
                type="button"
                onClick={handleAddBlank}
                className="mb-2 px-4 py-2 bg-blue-500 text-white text-sm font-medium rounded-lg hover:bg-blue-600 transition-colors"
              >
                ADD BLANK
              </button>
            )}
            {/* Question Image */}
            <div className="mt-2 flex items-center gap-2">
              {formData.questionImage ? (
                <div className="relative inline-block group">
                  <img 
                    src={formData.questionImage} 
                    alt="Question" 
                    className="max-w-full h-auto max-h-48 rounded-lg border border-gray-300"
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveImage('question')}
                    className="absolute top-2 right-2 bg-red-500 text-white rounded-full p-1.5 hover:bg-red-600 opacity-0 group-hover:opacity-100 transition-opacity shadow-lg"
                    title="Remove image"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              ) : (
                <label className="inline-flex items-center gap-2 px-3 py-1.5 border border-gray-300 rounded-lg cursor-pointer hover:bg-gray-50 text-sm text-gray-600 hover:text-gray-800 transition-colors">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                  {uploadingImage === 'question' ? 'Uploading...' : 'Add Image'}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleImageUpload(file, 'question');
                    }}
                    disabled={uploadingImage === 'question'}
                  />
                </label>
              )}
            </div>
          </div>

          {/* Answers Section */}
          <div className="mb-6">
            <label className="block text-sm font-semibold text-black mb-3">
              Answers
            </label>

            {isIntegerType ? (
              <input
                type="number"
                value={formData.integerAnswer}
                onChange={(e) => setFormData({ ...formData, integerAnswer: e.target.value })}
                placeholder="Enter the correct integer answer"
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                required
              />
            ) : isFillBlanks ? (
              <input
                type="text"
                value={formData.fillBlanksAnswer}
                onChange={(e) => setFormData({ ...formData, fillBlanksAnswer: e.target.value })}
                placeholder="Enter the correct answer for the blank"
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                required
              />
            ) : (
              <>
                {!isTrueFalse && (
                  <div className="flex items-center justify-between mb-3">
                    <select
                      className="px-3 py-1.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent text-sm"
                      defaultValue="single"
                    >
                      <option value="single">Single</option>
                      <option value="multiple">Multiple</option>
                    </select>
                  </div>
                )}

                {isTrueFalse ? (
                  <div className="space-y-3">
                    {[{ label: 'True', key: 'A' }, { label: 'False', key: 'B' }].map((opt) => (
                      <label key={opt.key} className="flex items-center gap-3">
                        <input
                          type="radio"
                          name="correctAnswer"
                          checked={(formData.correctAnswer || 'A') === opt.key}
                          onChange={() => setFormData({ ...formData, correctAnswer: opt.key })}
                          className="w-5 h-5 text-purple-600 border-gray-300 focus:ring-purple-500"
                        />
                        <span className="px-4 py-3 border border-gray-300 rounded-lg bg-gray-50 text-black min-w-[120px]">
                          {opt.label}
                        </span>
                      </label>
                    ))}
                  </div>
                ) : (
                  <>
                    <div className="space-y-3">
                      {formData.options.map((option, index) => (
                        <div key={index} className="space-y-2">
                          <div className="flex items-center gap-3">
                            <input
                              type="radio"
                              name="correctAnswer"
                              checked={formData.correctAnswer === String.fromCharCode(65 + index)}
                              onChange={() => setFormData({ ...formData, correctAnswer: String.fromCharCode(65 + index) })}
                              className="w-5 h-5 text-purple-600 border-gray-300 focus:ring-purple-500"
                            />
                            <input
                              type="text"
                              value={option}
                              onChange={(e) => handleOptionChange(index, e.target.value)}
                              placeholder={`Option ${String.fromCharCode(65 + index)}`}
                              className="flex-1 px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                              required
                            />
                            {/* Option Image Upload Button - Inline */}
                            {!formData.optionImages[index] && (
                              <label className="flex items-center justify-center w-10 h-10 border border-gray-300 rounded-lg cursor-pointer hover:bg-gray-50 text-gray-500 hover:text-gray-700 transition-colors" title="Add image">
                                {uploadingImage === `option-${index}` ? (
                                  <svg className="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                  </svg>
                                ) : (
                                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                  </svg>
                                )}
                                <input
                                  type="file"
                                  accept="image/*"
                                  className="hidden"
                                  onChange={(e) => {
                                    const file = e.target.files?.[0];
                                    if (file) handleImageUpload(file, `option-${index}`);
                                  }}
                                  disabled={uploadingImage === `option-${index}`}
                                />
                              </label>
                            )}
                            {formData.options.length > 2 && (
                              <button
                                type="button"
                                onClick={() => handleDeleteOption(index)}
                                className="p-2 text-gray-400 hover:text-red-600 transition-colors"
                                title="Delete option"
                              >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                </svg>
                              </button>
                            )}
                          </div>
                          {/* Option Image Preview - Full size below if exists */}
                          {formData.optionImages[index] && (
                            <div className="relative inline-block ml-8 mt-2 group">
                              <img 
                                src={formData.optionImages[index]!} 
                                alt={`Option ${String.fromCharCode(65 + index)}`} 
                                className="max-w-full h-auto max-h-48 rounded-lg border border-gray-300"
                              />
                              <button
                                type="button"
                                onClick={() => handleRemoveImage(`option-${index}`)}
                                className="absolute top-2 right-2 bg-red-500 text-white rounded-full p-1.5 hover:bg-red-600 opacity-0 group-hover:opacity-100 transition-opacity shadow-lg"
                                title="Remove image"
                              >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                                </svg>
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={handleAddOption}
                      className="mt-3 w-full py-3 border-2 border-dashed border-purple-300 text-purple-600 rounded-lg hover:bg-purple-50 transition-colors flex items-center justify-center gap-2 font-medium"
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
                      </svg>
                      Add new option
                    </button>
                  </>
                )}
              </>
            )}
          </div>

          {/* Solution Section */}
          <div className="mb-6">
            <label className="block text-sm font-semibold text-black mb-2">
              Solution
            </label>
            <textarea
              ref={solutionRef}
              value={formData.explanation}
              onChange={(e) => setFormData({ ...formData, explanation: e.target.value })}
              rows={4}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent mb-2"
              placeholder="Enter detailed solution for your students"
            />
            
            {/* Difficulty and Topic Tags - Only visible in solution analysis */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
              <div>
                <label className="block text-sm font-medium text-black mb-2">
                  Difficulty Level (Optional)
                </label>
                <select
                  value={formData.difficulty}
                  onChange={(e) => setFormData({ ...formData, difficulty: e.target.value })}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                >
                  <option value="">Select difficulty</option>
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-black mb-2">
                  Topic Tag (Optional)
                </label>
                <input
                  type="text"
                  value={formData.topic}
                  onChange={(e) => setFormData({ ...formData, topic: e.target.value })}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                  placeholder="Enter topic tag"
                />
              </div>
            </div>
            {/* Solution Image */}
            <div className="mt-2 flex items-center gap-2">
              {formData.solutionImage ? (
                <div className="relative inline-block group">
                  <img 
                    src={formData.solutionImage} 
                    alt="Solution" 
                    className="max-w-full h-auto max-h-48 rounded-lg border border-gray-300"
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveImage('solution')}
                    className="absolute top-2 right-2 bg-red-500 text-white rounded-full p-1.5 hover:bg-red-600 opacity-0 group-hover:opacity-100 transition-opacity shadow-lg"
                    title="Remove image"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              ) : (
                <label className="inline-flex items-center gap-2 px-3 py-1.5 border border-gray-300 rounded-lg cursor-pointer hover:bg-gray-50 text-sm text-gray-600 hover:text-gray-800 transition-colors">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                  {uploadingImage === 'solution' ? 'Uploading...' : 'Add Image'}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleImageUpload(file, 'solution');
                    }}
                    disabled={uploadingImage === 'solution'}
                  />
                </label>
              )}
            </div>
          </div>

          {/* Tags Section */}
          <div className="mb-6">
            <label className="block text-sm font-semibold text-black mb-2">
              Tags
            </label>
            <input
              type="text"
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
              placeholder="Select or create tags"
            />
          </div>

          {/* Test Settings */}
          <div className="border-t border-gray-200 pt-6">
            <button
              type="button"
              className="flex items-center gap-2 text-purple-600 hover:text-purple-700 font-semibold mb-4"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              Advanced Settings
            </button>

            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-black mb-2">
                  Positive Marks
                </label>
                <input
                  type="number"
                  step="0.25"
                  min="0"
                  value={formData.marks}
                  onChange={(e) => setFormData({ ...formData, marks: e.target.value })}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-black mb-2">
                    Negative Marks (Wrong Answer)
                  </label>
                  <div className="space-y-3">
                    <div className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        id="hasNegativeMarks"
                        checked={formData.hasNegativeMarks}
                        onChange={(e) => setFormData({ 
                          ...formData, 
                          hasNegativeMarks: e.target.checked,
                          negativeMarks: e.target.checked ? formData.negativeMarks : '0'
                        })}
                        className="w-4 h-4 text-purple-600 border-gray-300 rounded focus:ring-purple-500"
                      />
                      <label htmlFor="hasNegativeMarks" className="text-sm text-gray-700">
                        Enable negative marking
                      </label>
                    </div>
                    
                    {formData.hasNegativeMarks && (
                      <input
                        type="number"
                        step="0.25"
                        min="0"
                        max={parseFloat(formData.marks) || 1}
                        value={formData.negativeMarks}
                        onChange={(e) => setFormData({ ...formData, negativeMarks: e.target.value })}
                        className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                        placeholder="Enter negative marks"
                      />
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-black mb-2">
                    Negative Marks (Unattempted)
                  </label>
                  <div className="space-y-3">
                    <div className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        id="hasNegativeMarksIfUnattempted"
                        checked={formData.hasNegativeMarksIfUnattempted}
                        onChange={(e) => setFormData({ 
                          ...formData, 
                          hasNegativeMarksIfUnattempted: e.target.checked,
                          negativeMarksIfUnattempted: e.target.checked ? formData.negativeMarksIfUnattempted : '0'
                        })}
                        className="w-4 h-4 text-purple-600 border-gray-300 rounded focus:ring-purple-500"
                      />
                      <label htmlFor="hasNegativeMarksIfUnattempted" className="text-sm text-gray-700">
                        Enable negative marking for unattempted
                      </label>
                    </div>
                    
                    {formData.hasNegativeMarksIfUnattempted && (
                      <input
                        type="number"
                        step="0.25"
                        min="0"
                        max={parseFloat(formData.marks) || 1}
                        value={formData.negativeMarksIfUnattempted}
                        onChange={(e) => setFormData({ ...formData, negativeMarksIfUnattempted: e.target.value })}
                        className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                        placeholder="Enter negative marks for unattempted"
                      />
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
