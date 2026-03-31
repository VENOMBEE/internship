'use client';

import { useState, useEffect } from 'react';

interface AddComprehensionModalProps {
  isOpen: boolean;
  onClose: () => void;
  examId: string;
  sectionId?: string;
  onSuccess?: () => void;
}

export default function AddComprehensionModal({ isOpen, onClose, examId, sectionId, onSuccess }: AddComprehensionModalProps) {
  const [formData, setFormData] = useState({
    paragraph: '',
    numberOfQuestions: '3',
    marksPerQuestion: '1'
  });
  const [isSaving, setIsSaving] = useState(false);

  // Fetch exam defaults when modal opens
  useEffect(() => {
    if (isOpen && examId) {
      fetch(`/api/admin/studio/tests/${examId}`)
        .then(res => res.json())
        .then(data => {
          if (data.defaultMarksPerQuestion !== undefined) {
            setFormData(prev => ({
              ...prev,
              marksPerQuestion: (data.defaultMarksPerQuestion || 1).toString()
            }));
          }
        })
        .catch(err => {
          console.error('Error fetching exam defaults:', err);
        });
    }
  }, [isOpen, examId]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sectionId) {
      alert('Please select a section first');
      return;
    }
    setIsSaving(true);
    try {
      const res = await fetch(`/api/admin/studio/tests/${examId}/sections/${sectionId}/questions/comprehension`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });
      if (res.ok) {
        onSuccess && onSuccess();
        setFormData({ paragraph: '', numberOfQuestions: '3', marksPerQuestion: '1' });
        onClose();
      } else {
        const error = await res.json();
        alert(error.error || 'Failed to create comprehension');
      }
    } catch (err) {
      console.error(err);
      alert('Failed to create comprehension');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-[1000]">
      <div className="bg-white w-full max-w-2xl rounded-lg shadow-xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-black">Add Comprehension</h3>
          <button onClick={onClose} className="text-gray-500 hover:text-black">✕</button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Paragraph</label>
            <textarea
              value={formData.paragraph}
              onChange={(e) => setFormData({ ...formData, paragraph: e.target.value })}
              className="w-full h-32 px-3 py-2 border rounded-lg"
              placeholder="Paste or type the comprehension paragraph"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Number of Questions</label>
              <input
                type="number"
                min={1}
                value={formData.numberOfQuestions}
                onChange={(e) => setFormData({ ...formData, numberOfQuestions: e.target.value })}
                className="w-full px-3 py-2 border rounded-lg"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Marks per Question</label>
              <input
                type="number"
                step="0.5"
                min={0}
                value={formData.marksPerQuestion}
                onChange={(e) => setFormData({ ...formData, marksPerQuestion: e.target.value })}
                className="w-full px-3 py-2 border rounded-lg"
                required
              />
            </div>
          </div>
          <div className="flex items-center justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="px-4 py-2 border rounded-lg">Cancel</button>
            <button disabled={isSaving} className="px-4 py-2 bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-lg">
              {isSaving ? 'Saving...' : 'Save'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}


