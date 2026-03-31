'use client';

import { useState, useEffect } from 'react';

interface EditParagraphModalProps {
  isOpen: boolean;
  onClose: () => void;
  question: { id: string; questionText: string } | null;
  onSaved?: () => void;
}

export default function EditParagraphModal({ isOpen, onClose, question, onSaved }: EditParagraphModalProps) {
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (question?.questionText) {
      const raw = question.questionText.startsWith('[PARA] ')
        ? question.questionText.replace('[PARA] ', '')
        : question.questionText;
      setText(raw);
    }
  }, [question]);

  if (!isOpen || !question) return null;

  const handleSave = async () => {
    try {
      setSaving(true);
      const res = await fetch(`/api/admin/studio/questions/${question.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ questionText: `[PARA] ${text}` })
      });
      if (res.ok) {
        onSaved && onSaved();
        onClose();
      } else {
        const err = await res.json();
        alert(err.error || 'Failed to update paragraph');
      }
    } catch (e) {
      console.error(e);
      alert('Failed to update paragraph');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-[1100]">
      <div className="bg-white w-full max-w-2xl rounded-lg shadow-xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-black">Comprehension</h3>
          <button onClick={onClose} className="text-gray-500 hover:text-black">✕</button>
        </div>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Paragraph</label>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="w-full h-28 px-3 py-2 border rounded-lg"
              placeholder="Enter paragraph"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Tags</label>
            <input disabled className="w-full px-3 py-2 border rounded-lg bg-gray-100" placeholder="Select or create tags" />
          </div>
          <div className="flex items-center justify-end gap-3 pt-2">
            <button onClick={onClose} className="px-4 py-2 border rounded-lg">Previous</button>
            <button onClick={handleSave} disabled={saving} className="px-4 py-2 bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-lg">{saving ? 'Saving...' : 'Save'}</button>
            <button onClick={handleSave} disabled={saving} className="px-4 py-2 border rounded-lg">Next</button>
          </div>
        </div>
      </div>
    </div>
  );
}


