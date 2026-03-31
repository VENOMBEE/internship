'use client';

import React, { useState, useEffect } from 'react';

interface AddMCQModalProps {
  isOpen: boolean;
  onClose: () => void;
  examId: string;
  sectionId?: string;
  onSuccess?: (count?: number) => void;
}

export default function AddMCQModal({ isOpen, onClose, examId, sectionId, onSuccess }: AddMCQModalProps) {
  const [formData, setFormData] = useState({
    numberOfQuestions: '1',
    marksPerQuestion: '1',
    hasNegativeMarks: false,
    negativeMarks: '0',
    hasNegativeMarksIfUnattempted: false,
    negativeMarksUnattempted: '0',
    difficulty: '',
    topic: ''
  });

  const [isSaving, setIsSaving] = useState(false);
  const [isLoadingDefaults, setIsLoadingDefaults] = useState(false);

  // Fetch exam defaults when modal opens
  useEffect(() => {
    if (isOpen && examId) {
      setIsLoadingDefaults(true);
      fetch(`/api/admin/studio/tests/${examId}`)
        .then(res => res.json())
        .then(data => {
          if (data.defaultMarksPerQuestion !== undefined) {
            setFormData(prev => ({
              ...prev,
              marksPerQuestion: (data.defaultMarksPerQuestion || 1).toString(),
              hasNegativeMarks: data.defaultHasNegativeMarks || false,
              negativeMarks: data.defaultNegativeMarks ? data.defaultNegativeMarks.toString() : '0',
              hasNegativeMarksIfUnattempted: data.defaultHasNegativeMarksIfUnattempted || false,
              negativeMarksIfUnattempted: data.defaultNegativeMarksIfUnattempted ? data.defaultNegativeMarksIfUnattempted.toString() : '0'
            }));
          }
        })
        .catch(err => {
          console.error('Error fetching exam defaults:', err);
        })
        .finally(() => {
          setIsLoadingDefaults(false);
        });
    }
  }, [isOpen, examId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!sectionId) {
      alert('Please select a section first');
      return;
    }

    setIsSaving(true);

    try {
      const response = await fetch(`/api/admin/studio/tests/${examId}/sections/${sectionId}/questions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...formData,
          insertBeforeFirstComprehension: true
        }),
      });

      if (response.ok) {
        const result = await response.json();
        console.log('✅ Questions created:', result);
        
        if (onSuccess) {
          const count = parseInt(formData.numberOfQuestions) || 1;
          console.log('🔄 AddMCQModal: Calling onSuccess with count:', count);
          await onSuccess(count);
          console.log('✅ AddMCQModal: onSuccess completed');
        }
        
        // Reset form to defaults (will be reloaded when modal reopens)
        setFormData({
          numberOfQuestions: '1',
          marksPerQuestion: '1',
          hasNegativeMarks: false,
          negativeMarks: '0',
          hasNegativeMarksIfUnattempted: false,
          negativeMarksUnattempted: '0',
          difficulty: '',
          topic: ''
        });
        
        onClose();
      } else {
        const error = await response.json();
        alert(`Error: ${error.error || 'Failed to create questions'}`);
      }
    } catch (error) {
      console.error('Error creating MCQ questions:', error);
      alert('Failed to create questions');
    } finally {
      setIsSaving(false);
    }
  };

  if (!isOpen) {
    console.log('AddMCQModal: not open');
    return null;
  }

  console.log('AddMCQModal: rendering', { isOpen, examId, sectionId });

  return (
    <div 
      className="fixed inset-0 bg-black bg-opacity-50 backdrop-blur-sm flex items-center justify-center p-4 z-[9999]"
      onClick={onClose}
    >
      <div 
        className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex justify-between items-center p-6 border-b border-gray-200">
          <h2 className="text-2xl font-bold bg-gradient-to-r from-purple-600 to-blue-600 bg-clip-text text-transparent">
            Add MCQ Questions
          </h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors duration-200"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Form Content */}
        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {/* Number of Questions and Marks per Question */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-semibold text-black mb-2">
                No. Of questions
              </label>
              <input
                type="number"
                min="1"
                value={formData.numberOfQuestions}
                onChange={(e) => setFormData({ ...formData, numberOfQuestions: e.target.value })}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent text-lg"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-black mb-2">
                Marks per question
              </label>
              <input
                type="number"
                step="0.25"
                min="0"
                value={formData.marksPerQuestion}
                onChange={(e) => setFormData({ ...formData, marksPerQuestion: e.target.value })}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent text-lg"
                required
              />
            </div>
          </div>

          {/* Negative Marks Checkbox */}
          <div className="flex items-center gap-4">
            <input
              type="checkbox"
              id="negativeMarks"
              checked={formData.hasNegativeMarks}
              onChange={(e) => setFormData({ ...formData, hasNegativeMarks: e.target.checked })}
              className="w-5 h-5 text-purple-600 border-gray-300 rounded focus:ring-purple-500 flex-shrink-0"
            />
            <label htmlFor="negativeMarks" className="text-base font-medium text-black cursor-pointer whitespace-nowrap">
              Negative Marks
            </label>
            {formData.hasNegativeMarks && (
              <input
                type="number"
                step="0.25"
                min="0"
                value={formData.negativeMarks}
                onChange={(e) => setFormData({ ...formData, negativeMarks: e.target.value })}
                className="w-full max-w-md px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                placeholder="0.5"
              />
            )}
          </div>

          {/* Negative Marks If Unattempted Checkbox */}
          <div className="flex items-center gap-4">
            <input
              type="checkbox"
              id="negativeMarksUnattempted"
              checked={formData.hasNegativeMarksIfUnattempted}
              onChange={(e) => setFormData({ ...formData, hasNegativeMarksIfUnattempted: e.target.checked })}
              className="w-5 h-5 text-purple-600 border-gray-300 rounded focus:ring-purple-500 flex-shrink-0"
            />
            <label htmlFor="negativeMarksUnattempted" className="text-base font-medium text-black cursor-pointer whitespace-nowrap">
              Negative Marks If unattempted
            </label>
            {formData.hasNegativeMarksIfUnattempted && (
              <input
                type="number"
                step="0.25"
                min="0"
                value={formData.negativeMarksUnattempted}
                onChange={(e) => setFormData({ ...formData, negativeMarksUnattempted: e.target.value })}
                className="w-full max-w-md px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                placeholder="0"
              />
            )}
          </div>

          {/* Difficulty and Topic Tags (Optional) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-gray-200">
            <div>
              <label className="block text-sm font-semibold text-black mb-2">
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
              <label className="block text-sm font-semibold text-black mb-2">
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

          {/* Action Buttons */}
          <div className="flex justify-end gap-4 pt-6 border-t border-gray-200">
            <button
              type="button"
              onClick={onClose}
              className="px-6 py-3 border-2 border-gray-300 text-black rounded-lg hover:bg-gray-50 transition-colors font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-8 py-3 bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-lg hover:shadow-lg transition-all disabled:opacity-50 font-semibold"
            >
              {isSaving ? 'Creating...' : 'Create Questions'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

