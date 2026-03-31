'use client';

import { useState, useEffect } from 'react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (payload: { count: number; marks: number }) => Promise<void> | void;
  defaultMarks?: number;
  modalTitle?: string;
  examId?: string;
}

export default function ComprehensionAddQuestionsModal({ isOpen, onClose, onCreate, defaultMarks = 1, modalTitle = 'Add Questions', examId }: Props) {
  const [count, setCount] = useState('1');
  const [marks, setMarks] = useState(String(defaultMarks));
  const [saving, setSaving] = useState(false);

  // Fetch exam defaults when modal opens
  useEffect(() => {
    if (isOpen && examId) {
      fetch(`/api/admin/studio/tests/${examId}`)
        .then(res => res.json())
        .then(data => {
          if (data.defaultMarksPerQuestion !== undefined) {
            setMarks((data.defaultMarksPerQuestion || 1).toString());
          }
        })
        .catch(err => {
          console.error('Error fetching exam defaults:', err);
        });
    } else if (isOpen && defaultMarks) {
      setMarks(String(defaultMarks));
    }
  }, [isOpen, examId, defaultMarks]);

  if (!isOpen) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    await onCreate({ count: Math.max(1, parseInt(count || '1')), marks: Math.max(0, parseFloat(marks || '1')) });
    setSaving(false);
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-[1200]">
      <div className="bg-white w-full max-w-xl rounded-lg shadow-xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-black">{modalTitle}</h3>
          <button onClick={onClose} className="text-gray-500 hover:text-black">✕</button>
        </div>
        <form onSubmit={submit} className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">No. of questions</label>
            <input
              type="number"
              min={1}
              value={count}
              onChange={(e) => setCount(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Marks per question</label>
            <input
              type="number"
              step="0.5"
              min={0}
              value={marks}
              onChange={(e) => setMarks(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg"
              required
            />
          </div>
          <div className="col-span-2 flex items-center justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="px-4 py-2 border rounded-lg">Cancel</button>
            <button disabled={saving} className="px-4 py-2 bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-lg">{saving ? 'Creating...' : 'Create Questions'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}


