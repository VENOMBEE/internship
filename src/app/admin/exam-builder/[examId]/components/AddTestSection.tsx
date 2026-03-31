'use client';

import React, { useState } from 'react';
import EditSectionModal from './EditSectionModal';

interface AddTestSectionProps {
  examId: string;
  examData: any;
  onUpdate: (data?: any) => void;
  onSectionSelect?: (section: any) => void;
  selectedSection?: any;
}

export default function AddTestSection({ examId, examData, onUpdate, onSectionSelect, selectedSection }: AddTestSectionProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [editingSection, setEditingSection] = useState<any>(null);
  const [formData, setFormData] = useState({
    sectionName: '',
    description: '',
    totalQuestions: '',
    totalMarks: '',
    duration: ''
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);

    try {
      const response = await fetch(`/api/admin/studio/tests/${examId}/sections`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: formData.sectionName,
          description: formData.description,
          totalQuestions: parseInt(formData.totalQuestions) || 0,
          totalMarks: parseInt(formData.totalMarks) || 0,
          duration: parseInt(formData.duration) || 0
        }),
      });

      if (response.ok) {
        const result = await response.json();
        setFormData({
          sectionName: '',
          description: '',
          totalQuestions: '',
          totalMarks: '',
          duration: ''
        });
        setIsModalOpen(false);
        setShowSuccess(true);
        setTimeout(() => setShowSuccess(false), 3000);
        onUpdate(result);
        if (onSectionSelect && result.section) {
          onSectionSelect(result.section);
        }
      } else {
        const error = await response.json();
        alert(`Error: ${error.error || 'Failed to add section'}`);
      }
    } catch (error) {
      console.error('Error adding section:', error);
      alert('Failed to add section');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteSection = async (section: any) => {
    try {
      const response = await fetch(`/api/admin/studio/tests/${examId}/sections/${section.id}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        // Clear selected section if it's the one being deleted
        if (selectedSection?.id === section.id && onSectionSelect) {
          onSectionSelect(null);
        }
        onUpdate();
      } else {
        const error = await response.json();
        alert(`Error: ${error.error || 'Failed to delete section'}`);
      }
    } catch (error) {
      console.error('Error deleting section:', error);
      alert('Failed to delete section');
    }
  };

  const sections = examData?.sections || [];

  return (
    <React.Fragment>
      {/* Success Toast Notification */}
      {showSuccess && (
        <div className="fixed top-4 right-4 z-50 animate-fadeInScale">
          <div className="bg-gradient-to-r from-green-500 to-emerald-500 text-white px-6 py-4 rounded-xl shadow-strong flex items-center gap-3">
            <div className="flex-shrink-0 w-8 h-8 bg-white/20 rounded-full flex items-center justify-center">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <div>
              <p className="font-semibold">Section Added Successfully!</p>
            </div>
            <button 
              onClick={() => setShowSuccess(false)}
              className="ml-4 text-white/80 hover:text-white transition-colors"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
      )}

      {/* Main Card */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
        <div className="flex items-center justify-between p-6 border-b border-gray-200 bg-gradient-to-r from-purple-50 to-blue-50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-purple-500 to-blue-600 rounded-lg flex items-center justify-center shadow-md">
              <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <span className="text-lg font-semibold text-black">Test Sections</span>
          </div>
        </div>

        {/* Sections List */}
        <div className="p-6">
          {sections.length > 0 ? (
            <div className="space-y-3">
              {sections.map((section: any, index: number) => (
                <div
                  key={section.id || index}
                  className={`w-full flex items-center justify-between p-4 border rounded-lg transition-all cursor-pointer ${
                    selectedSection?.id === section.id 
                      ? 'border-purple-500 bg-gradient-to-r from-purple-50 to-blue-50 shadow-md' 
                      : 'border-gray-200 hover:border-purple-300 hover:shadow-sm'
                  }`}
                >
                        <div className="flex-1" onClick={() => onSectionSelect?.(section)}>
                          <div className="flex items-center gap-2">
                            <h4 className="font-medium text-black">{section.name}</h4>
                            <span className="text-sm text-gray-500">- {section._count?.questions || 0} Questions</span>
                          </div>
                          {section.description && (
                            <p className="text-sm text-black mt-1">{section.description}</p>
                          )}
                          <div className="flex gap-4 mt-2 text-xs text-black">
                            <span>Max. Section Marks: {section.totalMarks || 0}.00</span>
                          </div>
                        </div>
                  <div className="flex items-center gap-2">
                    <button 
                      className="p-2 text-gray-400 hover:text-purple-600 transition-colors hover:bg-purple-50 rounded-lg"
                      onClick={(e) => { 
                        e.stopPropagation(); 
                        setEditingSection(section);
                      }}
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                      </svg>
                    </button>
                    <button 
                      className="p-2 text-gray-400 hover:text-red-600 transition-colors hover:bg-red-50 rounded-lg"
                      onClick={(e) => { 
                        e.stopPropagation(); 
                        handleDeleteSection(section);
                      }}
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : null}

          {/* Add New Section Button */}
          <button
            onClick={() => setIsModalOpen(true)}
            className="w-full mt-4 flex items-center justify-center gap-2 px-6 py-3 border-2 border-dashed border-purple-300 text-purple-600 rounded-lg hover:bg-gradient-to-r hover:from-purple-50 hover:to-blue-50 hover:border-purple-400 transition-all font-medium"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
            </svg>
            <span>Add New Section</span>
          </button>
        </div>
      </div>

      {/* Modal Popup */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div 
            className="bg-white rounded-xl shadow-xl w-[800px] max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
                  {/* Modal Header */}
                  <div className="flex justify-between items-center p-6 border-b border-gray-200">
                    <h3 className="text-xl font-semibold text-black">Add New Section</h3>
                    <button
                      onClick={() => setIsModalOpen(false)}
                      className="text-gray-400 hover:text-black transition-colors duration-200"
                    >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Modal Content */}
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-black mb-2">
                        Section Name
                      </label>
                <input
                  type="text"
                  required
                  value={formData.sectionName}
                  onChange={(e) => setFormData({ ...formData, sectionName: e.target.value })}
                  placeholder="Enter the Section Name"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>

                <div>
                  <label className="block text-sm font-medium text-black mb-2">
                    Section Instructions
                  </label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder=""
                  rows={4}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>

              {/* Action Buttons */}
              <div className="flex justify-end pt-4">
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-8 py-2.5 bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-lg hover:shadow-lg transition-all disabled:opacity-50 font-semibold"
                >
                  {isSaving ? 'Adding Section...' : 'Add Section'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Section Modal */}
      <EditSectionModal
        isOpen={!!editingSection}
        onClose={() => setEditingSection(null)}
        section={editingSection}
        examId={examId}
        onSuccess={() => {
          // Clear selected section if it's the one being deleted
          if (selectedSection?.id === editingSection?.id && onSectionSelect) {
            onSectionSelect(null);
          }
          setEditingSection(null);
          onUpdate();
        }}
      />
    </React.Fragment>
  );
}

